-- Keep the original API for installed versions. Only the authenticated user's
-- own RLS-visible row can be used as the base for a top-level change set.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

create or replace function public.petcare_sync_delta(p_revision bigint, p_changes jsonb, p_removed text[])
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
    prior jsonb;
    rev bigint;
    proposed jsonb;
    saved jsonb;
    corrections jsonb;
begin
    perform public.petcare_require_session();
    if p_revision is null or p_revision < 0 or jsonb_typeof(p_changes) is distinct from 'object'
       or p_removed is null or coalesce(array_ndims(p_removed),1) <> 1
       or array_position(p_removed,null) is not null then
        raise exception 'Invalid profile change' using errcode = '22023';
    end if;
    select data,revision into prior,rev from public.petcare_data where user_id=auth.uid();
    if coalesce(rev,0) <> p_revision then
        return jsonb_build_object('conflict',true,'revision',coalesce(rev,0));
    end if;
    proposed := (coalesce(prior,'{}'::jsonb) - p_removed) || p_changes;
    -- The existing writer rechecks the revision under its lock, enforces
    -- quotas and runs the same backup and family attribution triggers.
    saved := public.petcare_sync_profile(p_revision,proposed);
    if saved->'conflict' is distinct from 'false'::jsonb then
        return saved - 'data';
    end if;
    if jsonb_typeof(saved->'data') is distinct from 'object' then
        raise exception 'Invalid profile receipt';
    end if;
    -- Only send server corrections (for example family signatures) back.
    select coalesce(jsonb_object_agg(k,v),'{}'::jsonb) into corrections
        from jsonb_each(saved->'data') e(k,v) where proposed->k is distinct from v;
    return (saved - 'data') || jsonb_build_object('corrections',corrections,
        'removed',array(select k from jsonb_object_keys(proposed) k where not ((saved->'data') ? k)));
end $$;

-- Used only after a failed full read. Each response contains at most 8 KiB
-- of base64. Revision and byte offset bind parts to a single snapshot.
create or replace function public.petcare_profile_part(p_offset integer, p_revision bigint)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
    payload bytea;
    rev bigint;
begin
    perform public.petcare_require_session();
    if p_offset is null or p_offset < 0 or p_offset % 6144 <> 0 or (p_offset > 0 and p_revision is null) then
        raise exception 'Invalid offset' using errcode = '22023';
    end if;
    select convert_to(data::text,'UTF8'),revision into payload,rev
        from public.petcare_data where user_id=auth.uid();
    rev := coalesce(rev,0);
    if p_revision is not null and rev <> p_revision then
        return jsonb_build_object('conflict',true,'revision',rev);
    end if;
    payload := coalesce(payload,convert_to('{}','UTF8'));
    if p_offset >= octet_length(payload) then
        raise exception 'Invalid offset' using errcode = '22023';
    end if;
    return jsonb_build_object('revision',rev,'offset',p_offset,'size',octet_length(payload),
        'part',replace(encode(substr(payload,p_offset+1,6144),'base64'),E'\n',''));
end $$;

revoke all on function public.petcare_sync_delta(bigint,jsonb,text[]), public.petcare_profile_part(integer,bigint) from public,anon;
grant execute on function public.petcare_sync_delta(bigint,jsonb,text[]), public.petcare_profile_part(integer,bigint) to authenticated;

-- A returning device already has a confirmed base revision. Only compare
-- that user's versions, without granting clients access to backup contents.
create or replace function petcare_private.profile_changed_keys(p_since bigint)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
    before_data jsonb;
    current_data jsonb;
begin
    perform public.petcare_require_session();
    select b.data,d.data into before_data,current_data
        from public.petcare_data d join petcare_private.profile_backups b on b.user_id=d.user_id
        where d.user_id=auth.uid() and b.revision=p_since;
    if not found then return null; end if;
    return array(select k from jsonb_object_keys(before_data || current_data) k
                 where before_data->k is distinct from current_data->k);
end $$;
revoke all on function petcare_private.profile_changed_keys(bigint) from public,anon;
grant execute on function petcare_private.profile_changed_keys(bigint) to authenticated;

-- Both reads use the same statement snapshot. All values delivered to a
-- device come from the RLS-protected live row, never from an old backup.
create or replace function public.petcare_profile_updates(p_since bigint)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
    current_data jsonb;
    rev bigint;
    keys text[];
begin
    perform public.petcare_require_session();
    select data,revision into current_data,rev from public.petcare_data where user_id=auth.uid();
    if rev is null or p_since is null or p_since < 1 or rev < p_since then
        return jsonb_build_object('full',true);
    end if;
    keys := petcare_private.profile_changed_keys(p_since);
    if keys is null then return jsonb_build_object('full',true); end if;
    return jsonb_build_object('revision',rev,'base',p_since,
        'changes',coalesce((select jsonb_object_agg(k,current_data->k) from unnest(keys) k where current_data ? k),'{}'::jsonb),
        'removed',array(select k from unnest(keys) k where not (current_data ? k)));
end $$;
revoke all on function public.petcare_profile_updates(bigint) from public,anon;
grant execute on function public.petcare_profile_updates(bigint) to authenticated;
notify pgrst, 'reload schema';
