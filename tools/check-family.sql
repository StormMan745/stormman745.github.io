-- Synthetic accounts only. No changes survive this test.
begin;
insert into auth.users(id) values ('a3200000-0000-4000-8000-000000000001'), ('b3200000-0000-4000-8000-000000000001');
insert into auth.sessions(id,user_id,created_at) values
 ('a3200000-0000-4000-8000-000000000009','a3200000-0000-4000-8000-000000000001',now()),
 ('b3200000-0000-4000-8000-000000000009','b3200000-0000-4000-8000-000000000001',now());
insert into public.petcare_data(user_id,data) values
 ('a3200000-0000-4000-8000-000000000001','{
    "ownerProfile":{"name":"Мария","photoData":"PRIVATE","phone":"PRIVATE"},
    "pets":[{"dbId":"puppy","name":"Рекс"},{"dbId":"kitten","name":"PRIVATE"}],
    "activityHistory":[{"id":"other","kind":"weight","petId":"puppy","note":"PRIVATE"}],
    "completedTasks":[{"id":"walk","date":"2026-12-01","petId":"puppy"},{"id":"feed","date":"2026-12-01","petId":"kitten"}]}'),
 ('b3200000-0000-4000-8000-000000000001','{"ownerProfile":{"name":"Иван","city":"PRIVATE"}}');
set local role authenticated;
select set_config('request.jwt.claim.sub','b3200000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"b3200000-0000-4000-8000-000000000001","session_id":"b3200000-0000-4000-8000-000000000009"}',true);
do $$begin
 if public.petcare_family_roster()<>'[]'::jsonb then raise exception 'Stranger saw family';end if;
 begin
  perform public.petcare_care_profile('a3200000-0000-4000-8000-000000000001','puppy');
  raise exception 'Access allowed without invitation';
 exception when insufficient_privilege then null;end;
end$$;
reset role;
insert into public.petcare_care_members(owner_id,pet_id,member_id) values
 ('a3200000-0000-4000-8000-000000000001','puppy','b3200000-0000-4000-8000-000000000001');
set local role authenticated;
do $$declare a uuid:='a3200000-0000-4000-8000-000000000001'; r jsonb; p jsonb; begin
 r:=public.petcare_family_roster();
 if r#>>'{0,owner_name}' is distinct from 'Мария' or r#>>'{0,members,0,name}' is distinct from 'Иван' or r::text like '%PRIVATE%' then raise exception 'Roster scope';end if;
 r:=public.petcare_care_profile(a,'puppy');p:=r->'data';
 if p::text like '%PRIVATE%' or jsonb_array_length(p->'completedTasks')<>1 then raise exception 'Pet scope';end if;
 begin
  perform public.petcare_care_profile(a,'puppy',(r->>'revision')::bigint,jsonb_set(p,'{completedTasks,0,petId}','"kitten"'));
  raise exception 'Wrote to foreign pet';
 exception when invalid_parameter_value then null;end;
 p:=p||'{"activityHistory":[{"id":"event","petId":"puppy","kind":"task","date":"2026-12-02"}],
         "reminders":[{"id":"vet","name":"Врач","petId":"puppy","completed":true,"date":"2026-12-02"}],
         "medicationIntakes":[{"id":"dose","status":"taken","petId":"puppy","date":"2026-12-02"}]}'::jsonb;
 p:=jsonb_set(p,'{completedTasks}',p->'completedTasks'||'[{"id":"walk","petId":"puppy","date":"2026-12-02","markedByName":"Мария","markedBy":"fake"}]');
 r:=public.petcare_care_profile(a,'puppy',(r->>'revision')::bigint,p);
 if r#>>'{data,completedTasks,1,markedBy}' is distinct from auth.uid()::text
    or r#>>'{data,completedTasks,1,markedByName}' is distinct from 'Иван'
    or r#>>'{data,completedTasks,0,markedByName}' is not null
    or r#>>'{data,reminders,0,markedByName}' is distinct from 'Иван'
    or r#>>'{data,medicationIntakes,0,markedByName}' is distinct from 'Иван'
    or r#>>'{data,activityHistory,0,markedByName}' is distinct from 'Иван' then raise exception 'Signature mismatch';end if;
 r:=public.petcare_care_profile(a,'puppy',(r->>'revision')::bigint,p-'completedTasks'-'activityHistory');
 if jsonb_array_length(r#>'{data,completedTasks}')<>2 then raise exception 'Old app lost history';end if;
end$$;
select set_config('request.jwt.claim.sub','a3200000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"a3200000-0000-4000-8000-000000000001","session_id":"a3200000-0000-4000-8000-000000000009"}',true);
do $$declare r jsonb; p jsonb; v bigint;begin
 select data,revision into strict p,v from public.petcare_data where user_id=auth.uid();
 if p#>>'{activityHistory,0,note}' is distinct from 'PRIVATE' or p#>>'{ownerProfile,phone}' is distinct from 'PRIVATE' then raise exception 'Private records lost';end if;
 p:=jsonb_set(p,'{completedTasks,2,markedByName}','"fake"');
 p:=jsonb_set(p,'{completedTasks}',p->'completedTasks'||'[{"id":"walk::check:2","petId":"puppy","date":"2026-12-02"}]');
 r:=public.petcare_sync_profile(v,p);
 if r#>>'{data,completedTasks,2,markedByName}' is distinct from 'Иван' or r#>>'{data,completedTasks,3,markedByName}' is distinct from 'Мария' then raise exception 'Concurrent authors';end if;
 if public.petcare_family_roster()::text like '%PRIVATE%' then raise exception 'Member contact leak';end if;
end$$;
rollback;
