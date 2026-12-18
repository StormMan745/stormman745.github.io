-- Only synthetic test data. Exercise the same role as the clinic receiver.
begin;
do $$
declare u uuid:='a9410000-0000-4000-8000-000000000001'; info jsonb; response jsonb;
  h text:=repeat('1',64); pin text:=repeat('2',64); k text:=repeat('3',64);
  item jsonb:='{"name":"Sample","type":"Анализы","date":"2026-12-01"}';
begin
 insert into auth.users(id) values (u);
 insert into public.petcare_data(user_id,data) values (u,'{"pets":[{"id":"p","name":"Sample pet"}],"healthRecords":[]}');
 perform set_config('role','service_role',true);
 if has_function_privilege('authenticated','public.petcare_clinic_pair(text,text,text)','execute')
 or has_function_privilege('anon','public.petcare_clinic_invite(uuid,text,text,text,text,text)','execute') then raise exception 'grant exposed';end if;
 info:=public.petcare_clinic_invite(u,'p','Test',h,pin,'once');
 if public.petcare_clinic_receive(h,'a',pin,item)->>'error' is distinct from 'connection_unavailable' then raise exception 'pending grant active';end if;
 for i in 1..5 loop perform public.petcare_clinic_pair(h,repeat('4',64),k);end loop;
 if public.petcare_clinic_pair(h,pin,k)->>'error' is distinct from 'connection_unavailable' then raise exception 'PIN limit';end if;
 h:=repeat('5',64);
 info:=public.petcare_clinic_invite(u,'p','Test',h,pin,'once');
 response:=public.petcare_clinic_pair(h,pin,k);
 if response->>'mode' is distinct from 'once' or response->>'petName' is distinct from 'Sample pet' then raise exception 'pair failed';end if;
 if public.petcare_clinic_pair(h,pin,repeat('6',64))->>'error' is distinct from 'connection_unavailable' then raise exception 'replay';end if;
 if public.petcare_clinic_receive(k,'a',pin,item)->>'accepted' is distinct from 'true' then raise exception 'first delivery';end if;
 if public.petcare_clinic_receive(k,'b',pin,item)->>'duplicate' is distinct from 'true' then raise exception 'duplicate';end if;
 if public.petcare_clinic_receive(k,'x',repeat('7',64),item)->>'error' is distinct from 'event_conflict' then raise exception 'second delivery';end if;
 h:=repeat('8',64); k:=repeat('9',64);
 info:=public.petcare_clinic_invite(u,'p','Test',h,pin,'auto');
 response:=public.petcare_clinic_pair(h,pin,k);
 if response->>'mode' is distinct from 'auto' then raise exception 'auto pairing';end if;
 perform public.petcare_clinic_receive(k,'a',pin,item);
 perform public.petcare_clinic_receive(k,'b',pin,item);
 if (select jsonb_array_length(data->'healthRecords') from public.petcare_data where user_id=u) is distinct from 3 then raise exception 'wrong number of records';end if;
 if public.petcare_clinic_connections(u,'p')::text like '%hash%' then raise exception 'secret leak';end if;
 perform public.petcare_clinic_revoke(u,(info->>'id')::uuid);
 if public.petcare_clinic_receive(k,'c',pin,item)->>'error' is distinct from 'connection_unavailable' then raise exception 'revocation';end if;
end $$;
rollback;
select 'PASS: scoped single and automatic clinic delivery, PIN attempts, one-time exchange and revocation' as result;
