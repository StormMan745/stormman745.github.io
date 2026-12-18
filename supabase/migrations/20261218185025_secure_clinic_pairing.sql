-- A short-lived invitation and a separate PIN are exchanged once for a write-only key.
alter table petcare_private.clinic_connections
  add column transfer_mode text not null default 'auto' check (transfer_mode in ('once','auto')),
  add column pin_hash text check (pin_hash ~ '^[a-f0-9]{64}$'),
  add column failed_pins smallint not null default 0 check (failed_pins between 0 and 5),
  add column paired_at timestamptz;

create function public.petcare_clinic_invite(p_user uuid,p_pet text,p_name text,p_hash text,p_pin_hash text,p_mode text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare grant_info jsonb; deadline timestamptz;
begin
 if p_mode is null or p_mode not in ('once','auto') or p_pin_hash is null or p_pin_hash !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('error','invalid_invite');
 end if;
 grant_info:=public.petcare_clinic_connect(p_user,p_pet,p_name,p_hash);
 if grant_info ? 'error' then return grant_info;end if;
 update petcare_private.clinic_connections
 set expires_at=clock_timestamp()+interval '15 minutes',pin_hash=p_pin_hash,transfer_mode=p_mode
 where id=(grant_info->>'id')::uuid and user_id=p_user returning expires_at into strict deadline;
 return grant_info||jsonb_build_object('expiresAt',deadline);
end $$;

create function public.petcare_clinic_pair(p_hash text,p_pin_hash text,p_write_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare owner uuid; c petcare_private.clinic_connections%rowtype; pet_name text; deadline timestamptz;
begin
 select user_id into owner from petcare_private.clinic_connections
 where token_hash=p_hash and pin_hash is not null and revoked_at is null and expires_at>clock_timestamp();
 if not found then return jsonb_build_object('error','connection_unavailable');end if;
 perform pg_advisory_xact_lock(hashtextextended(owner::text,42));
 select * into c from petcare_private.clinic_connections where token_hash=p_hash for update;
 if not found or c.pin_hash is null or c.revoked_at is not null or c.expires_at<=clock_timestamp()
    or not petcare_private.clinic_owner_enabled(owner) then return jsonb_build_object('error','connection_unavailable'); end if;
 if c.pin_hash is distinct from p_pin_hash then
    update petcare_private.clinic_connections set failed_pins=failed_pins+1,
        revoked_at=case when failed_pins>=4 then clock_timestamp() end where id=c.id;
    return jsonb_build_object('error','connection_unavailable');
 end if;
 select left(p->>'name',160) into pet_name from public.petcare_data d
 cross join lateral jsonb_array_elements(d.data->'pets') p
 where d.user_id=owner and coalesce(p->>'dbId',p->>'id')=c.pet_id limit 1;
 if pet_name is null then return jsonb_build_object('error','connection_unavailable');end if;
 update petcare_private.clinic_connections set pin_hash=null,token_hash=p_write_hash,paired_at=clock_timestamp(),
    expires_at=clock_timestamp()+case when c.transfer_mode='once' then interval '30 minutes' else interval '1 year' end
 where id=c.id returning expires_at into strict deadline;
 return jsonb_build_object('mode',c.transfer_mode,'petName',pet_name,'clinicName',c.clinic_name,'expiresAt',deadline);
end $$;

revoke all on function public.petcare_clinic_invite(uuid,text,text,text,text,text),public.petcare_clinic_pair(text,text,text) from public,anon,authenticated;
grant execute on function public.petcare_clinic_invite(uuid,text,text,text,text,text),public.petcare_clinic_pair(text,text,text) to service_role;

CREATE OR REPLACE FUNCTION public.petcare_clinic_connections(p_user uuid, p_pet text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'mode',c.transfer_mode,'pending',c.pin_hash is not null,'clinic_name',c.clinic_name,'pet_id',c.pet_id,
   'created_at',c.created_at,'expires_at',c.expires_at,'revoked_at',c.revoked_at,
   'last_received_at',c.last_received_at,'received_count',c.received_count) order by c.created_at desc),'[]'::jsonb)
 from petcare_private.clinic_connections c where c.user_id=p_user and c.pet_id=p_pet;
$function$;

CREATE OR REPLACE FUNCTION public.petcare_clinic_receive(p_hash text, p_event text, p_payload_hash text, p_record jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_user uuid;v_connection petcare_private.clinic_connections%rowtype;v_account public.petcare_data%rowtype;
 v_existing petcare_private.clinic_events%rowtype;v_id text;v_now timestamptz:=clock_timestamp();v_record jsonb;
begin
 if p_hash !~ '^[a-f0-9]{64}$' or length(p_event) not between 1 and 160 or p_payload_hash !~ '^[a-f0-9]{64}$'
   or jsonb_typeof(p_record) is distinct from 'object' or octet_length(p_record::text)>65536 then
   return jsonb_build_object('error','invalid_record');
 end if;
 select user_id into v_user from petcare_private.clinic_connections where token_hash=p_hash and revoked_at is null and expires_at>v_now;
 if v_user is null then return jsonb_build_object('error','connection_unavailable');end if;
 -- Match the existing profile sync lock order; a concurrent edit cannot be lost.
 perform pg_advisory_xact_lock(hashtextextended(v_user::text,42));
 select * into v_connection from petcare_private.clinic_connections where token_hash=p_hash for update;
 v_now:=clock_timestamp();
 if not found or v_connection.pin_hash is not null or v_connection.revoked_at is not null or v_connection.expires_at<=v_now or not petcare_private.clinic_owner_enabled(v_user) then
   return jsonb_build_object('error','connection_unavailable');
 end if;
 -- A one-off grant always maps to a single receipt, even with a different eventId.
 if v_connection.transfer_mode='once' then p_event:='single';end if;
 select * into v_account from public.petcare_data where user_id=v_user for update;
 if not exists(select 1 from jsonb_array_elements(coalesce(v_account.data->'pets','[]')) p
   where coalesce(p->>'dbId',p->>'id')=v_connection.pet_id) then
   return jsonb_build_object('error','connection_unavailable');
 end if;
 if (v_connection.minute_started=date_trunc('minute',v_now) and v_connection.minute_count>=60)
   or (v_connection.day_started=(v_now at time zone 'UTC')::date and v_connection.day_count>=1000) then
   return jsonb_build_object('error','rate_limited');
 end if;
 update petcare_private.clinic_connections set
   minute_count=case when minute_started=date_trunc('minute',v_now) then minute_count+1 else 1 end,
   minute_started=date_trunc('minute',v_now),day_count=case when day_started=(v_now at time zone 'UTC')::date then day_count+1 else 1 end,
   day_started=(v_now at time zone 'UTC')::date where id=v_connection.id;
 select * into v_existing from petcare_private.clinic_events where connection_id=v_connection.id and external_event_id=p_event;
 if found then
   if v_existing.payload_hash<>p_payload_hash then return jsonb_build_object('error','event_conflict');end if;
   return jsonb_build_object('accepted',true,'duplicate',true,'recordId',v_existing.record_id);
 end if;
 if not coalesce(p_record->>'type' in ('Ветеринар','Анализы'),false) or jsonb_typeof(p_record->'name') is distinct from 'string'
   or length(trim(p_record->>'name')) not between 1 and 160 or jsonb_typeof(p_record->'date') is distinct from 'string' or p_record->>'date' !~ '^\d{4}-\d{2}-\d{2}$' then
   return jsonb_build_object('error','invalid_record');
 end if;
 perform (p_record->>'date')::date;
 v_id:='clinic-'||gen_random_uuid()::text;
 v_record:=p_record||jsonb_build_object('id',v_id,'petId',v_connection.pet_id,'photos','[]'::jsonb,
   'clinic',v_connection.clinic_name,'importedAt',v_now,'source',jsonb_build_object('kind','clinic-connection',
   'connectionId',v_connection.id,'clinicName',v_connection.clinic_name,'eventId',p_event));
 begin
   update public.petcare_data set data=jsonb_set(data,'{healthRecords}',coalesce(data->'healthRecords','[]'::jsonb)||jsonb_build_array(v_record)) where user_id=v_user;
 exception when sqlstate '22023' or check_violation then
   -- Keep the attempt counter, but roll back the profile write and its triggers.
   return jsonb_build_object('error','profile_limit_or_invalid_record');
 end;
 insert into petcare_private.clinic_events(connection_id,external_event_id,payload_hash,record_id)
   values(v_connection.id,p_event,p_payload_hash,v_id);
 update petcare_private.clinic_connections set last_received_at=v_now,received_count=received_count+1 where id=v_connection.id;
 return jsonb_build_object('accepted',true,'duplicate',false,'recordId',v_id);
end $function$;
