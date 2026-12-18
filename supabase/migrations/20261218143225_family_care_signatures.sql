-- Display names are the only owner-profile field visible to the family.
create or replace function petcare_private.family_roster()
returns jsonb language sql stable security definer set search_path = '' as $$
  with visible as (
    select distinct owner_id,pet_id from public.petcare_care_members
    where (owner_id=auth.uid() or member_id=auth.uid()) and petcare_private.account_active()
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'owner_id',v.owner_id,'pet_id',v.pet_id,
    'pet_name',left(pet->>'name',160),
    'owner_name',nullif(left(btrim(o.data#>>'{ownerProfile,name}'),60),''),
    'members',(select jsonb_agg(jsonb_build_object(
        'member_id',case when v.owner_id=auth.uid() or m.member_id=auth.uid() then m.member_id end,
        'name',nullif(left(btrim(a.data#>>'{ownerProfile,name}'),60),''),
        'self',m.member_id=auth.uid()) order by m.created_at,m.member_id)
      from public.petcare_care_members m left join public.petcare_data a on a.user_id=m.member_id
      where m.owner_id=v.owner_id and m.pet_id=v.pet_id)
  )), '[]'::jsonb)
  from visible v join public.petcare_data o on o.user_id=v.owner_id
  cross join lateral jsonb_array_elements(o.data->'pets') pet
  where coalesce(pet->>'dbId',pet->>'id')=v.pet_id;
$$;
create or replace function public.petcare_family_roster()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select petcare_private.family_roster()
$$;
revoke all on function public.petcare_family_roster(), petcare_private.family_roster() from public, anon;
grant execute on function public.petcare_family_roster(), petcare_private.family_roster() to authenticated;

-- One identity for each occurrence, including each step of a daily task.
create or replace function petcare_private.care_mark_key(section text, item jsonb)
returns text language sql immutable set search_path = '' as $$
  select case when item->>'id' is not null and (
    section='completedTasks'
    or (section='activityHistory' and item->>'kind' in ('task','reminder'))
    or (section='medicationIntakes' and item->>'status' in ('taken','skipped'))
    or (section='reminders' and (item->'completed'='true'::jsonb or nullif(item->>'completedForDate','') is not null))
  ) then jsonb_build_array(item->>'petId',item->>'id',
      case when section='reminders' then coalesce(item->>'completedForDate',item->>'date') else item->>'date' end,
      case when section='medicationIntakes' then item->>'status' when section='activityHistory' then item->>'kind' end
  )::text end;
$$;
revoke all on function petcare_private.care_mark_key(text,jsonb) from public,anon,authenticated;

-- Stamp both ordinary profile writes and family edits. Unchanged marks keep
-- their original author even when saved by an older client without bylines.
create or replace function petcare_private.stamp_care_marks()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
    actor uuid := auth.uid();
    person text;
    section text;
    prior jsonb;
    previous_marks jsonb;
    signature jsonb;
    stamped jsonb;
begin
    if actor is null then return new; end if;
    if tg_op='UPDATE' then prior:=old.data; end if;
    if actor=new.user_id then person:=new.data#>>'{ownerProfile,name}';
    else select data#>>'{ownerProfile,name}' into person from public.petcare_data where user_id=actor;
    end if;
    person:=coalesce(nullif(left(btrim(person),60),''),case when actor=new.user_id then 'Владелец' else 'Участник семьи' end);
    signature:=jsonb_build_object('markedBy',actor,'markedByName',person);
    foreach section in array array['completedTasks','activityHistory','reminders','medicationIntakes'] loop
        if jsonb_typeof(new.data->section) is distinct from 'array' or prior->section is not distinct from new.data->section then continue; end if;
        select coalesce(jsonb_object_agg(k, jsonb_strip_nulls(jsonb_build_object(
            'markedBy',r->'markedBy','markedByName',r->'markedByName'))) filter(where k is not null),'{}')
        into previous_marks from (
            select r,petcare_private.care_mark_key(section,r) k
            from jsonb_array_elements(case when jsonb_typeof(prior->section)='array' then prior->section else '[]' end) r
        ) old_rows;

        select coalesce(jsonb_agg(
            case when jsonb_typeof(r)<>'object' then r
                 when k is null then r-'markedBy'-'markedByName'
                 else (r-'markedBy'-'markedByName') || coalesce(previous_marks->k,signature) end
            order by pos),'[]')
        into stamped from (
            select r,pos,petcare_private.care_mark_key(section,r) k
            from jsonb_array_elements(new.data->section) with ordinality as n(r,pos)
        ) new_rows;
        if stamped is distinct from new.data->section then new.data:=jsonb_set(new.data,array[section],stamped); end if;
    end loop;
    return new;
end $$;
revoke all on function petcare_private.stamp_care_marks() from public,anon,authenticated;
create trigger petcare_author_marks before insert or update of data on public.petcare_data
for each row execute function petcare_private.stamp_care_marks();

CREATE OR REPLACE FUNCTION petcare_private.pet_slice(p_data jsonb, p_pet text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
select jsonb_build_object(
 'pet',(select pet from jsonb_array_elements(coalesce(p_data->'pets','[]')) pet where coalesce(pet->>'dbId',pet->>'id')=p_pet limit 1),
 'completedTasks',(select coalesce(jsonb_agg(r),'[]') from jsonb_array_elements(coalesce(p_data->'completedTasks','[]')) r where r->>'petId'=p_pet),
 'activityHistory',(select coalesce(jsonb_agg(r),'[]') from jsonb_array_elements(coalesce(p_data->'activityHistory','[]')) r where r->>'petId'=p_pet and r->>'kind' in ('task','reminder')),
 'healthRecords',(select coalesce(jsonb_agg(r),'[]') from jsonb_array_elements(coalesce(p_data->'healthRecords','[]')) r where r->>'petId'=p_pet),
 'reminders',(select coalesce(jsonb_agg(r),'[]') from jsonb_array_elements(coalesce(p_data->'reminders','[]')) r where r->>'petId'=p_pet),
 'medicationCourses',(select coalesce(jsonb_agg(r),'[]') from jsonb_array_elements(coalesce(p_data->'medicationCourses','[]')) r where r->>'petId'=p_pet),
 'medicationIntakes',(select coalesce(jsonb_agg(r),'[]') from jsonb_array_elements(coalesce(p_data->'medicationIntakes','[]')) r where r->>'petId'=p_pet)
) $function$
;

CREATE OR REPLACE FUNCTION petcare_private.care_profile(p_owner uuid, p_pet text, p_revision bigint DEFAULT NULL::bigint, p_data jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid:=auth.uid(); v_row public.petcare_data%rowtype; v_next jsonb; v_key text; v_items jsonb; v_pet jsonb;
begin
 if p_owner is null or p_pet is null or not petcare_private.account_active() then
   raise exception 'Access denied' using errcode='42501'; end if;
 if v_user<>p_owner and not exists(select 1 from public.petcare_care_members where owner_id=p_owner and pet_id=p_pet and member_id=v_user) then
   raise exception 'Access denied' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,42));
 select * into v_row from public.petcare_data where user_id=p_owner for update;
 if v_user<>p_owner then
   perform 1 from public.petcare_care_members where owner_id=p_owner and pet_id=p_pet and member_id=v_user for share;
   if not found then raise exception 'Access denied' using errcode='42501'; end if;
 end if;
 if v_row.user_id is null or petcare_private.pet_slice(v_row.data,p_pet)->'pet'='null'::jsonb then raise exception 'Pet not found' using errcode='22023'; end if;
 if p_data is not null then
   if p_revision is null or p_revision<0 then raise exception 'Invalid revision' using errcode='22023'; end if;
   if v_row.revision<>p_revision then return jsonb_build_object('conflict',true,'revision',v_row.revision,'data',petcare_private.pet_slice(v_row.data,p_pet)); end if;
   perform petcare_private.assert_profile_payload(p_owner,p_data);
   v_next:=v_row.data;
   v_pet:=p_data->'pet';
   if jsonb_typeof(v_pet) is distinct from 'object' or coalesce(v_pet->>'dbId',v_pet->>'id') is distinct from p_pet then raise exception 'Invalid pet' using errcode='22023'; end if;
   if jsonb_typeof(v_pet->'name') is distinct from 'string' or length(trim(v_pet->>'name')) not between 1 and 160 then raise exception 'Invalid pet name' using errcode='22023';end if;
   select jsonb_agg(case when coalesce(r->>'dbId',r->>'id')=p_pet then v_pet else r end) into v_items from jsonb_array_elements(v_next->'pets') r;
   v_next:=jsonb_set(v_next,'{pets}',v_items);
   if coalesce(v_next->'pet'->>'dbId',v_next->'pet'->>'id')=p_pet then v_next:=jsonb_set(v_next,'{pet}',v_pet); end if;
   foreach v_key in array array['healthRecords','reminders','medicationCourses','medicationIntakes','completedTasks','activityHistory'] loop
     -- Older installed clients do not include these arrays.
     if v_key in ('completedTasks','activityHistory') and not (p_data ? v_key) then continue; end if;
     if jsonb_typeof(p_data->v_key) is distinct from 'array' or exists(select 1 from jsonb_array_elements(p_data->v_key) r where jsonb_typeof(r) is distinct from 'object' or r->>'petId' is distinct from p_pet or r->>'id' is null) then
        raise exception 'Invalid pet records' using errcode='22023'; end if;
     if v_key in ('healthRecords','reminders','medicationCourses') and exists(select 1 from jsonb_array_elements(p_data->v_key) r where jsonb_typeof(r->'name') is distinct from 'string') then raise exception 'Invalid record name' using errcode='22023';end if;
     if v_key='medicationCourses' and exists(select 1 from jsonb_array_elements(p_data->v_key) r where jsonb_typeof(r->'times') is distinct from 'array' or jsonb_typeof(r->'dosage') is distinct from 'string') then raise exception 'Invalid course' using errcode='22023';end if;
     if v_key='medicationIntakes' and exists(select 1 from jsonb_array_elements(p_data->v_key) r where coalesce(r->>'status','') not in ('taken','skipped')) then raise exception 'Invalid intake' using errcode='22023';end if;
     if v_key='activityHistory' and exists(select 1 from jsonb_array_elements(p_data->v_key) r where coalesce(r->>'kind','') not in ('task','reminder')) then
        raise exception 'Invalid activity' using errcode='22023'; end if;
     if v_key in ('completedTasks','activityHistory') and exists(select 1 from jsonb_array_elements(p_data->v_key) r where coalesce(r->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then
        raise exception 'Invalid day' using errcode='22023'; end if;
     select coalesce(jsonb_agg(r),'[]') into v_items from jsonb_array_elements(coalesce(v_next->v_key,'[]')) r where r->>'petId' is distinct from p_pet
       or (v_key='activityHistory' and coalesce(r->>'kind','') not in ('task','reminder'));
     v_next:=jsonb_set(v_next,array[v_key],v_items||(p_data->v_key));
   end loop;
   perform petcare_private.assert_profile_payload(p_owner,v_next);
   update public.petcare_data set data=v_next where user_id=p_owner returning * into v_row;
 end if;
 return jsonb_build_object('conflict',false,'revision',v_row.revision,'data',petcare_private.pet_slice(v_row.data,p_pet));
end $function$;
