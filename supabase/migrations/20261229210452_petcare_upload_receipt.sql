-- After an interrupted upload, check the signed-in owner's file without
-- downloading it again. Storage objects are read-only for this function.
set local lock_timeout = '5s';
set local statement_timeout = '20s';

create function public.petcare_upload_receipt(
    p_bucket text, p_path text, p_bytes bigint, p_document_id uuid default null
) returns text language plpgsql stable security invoker set search_path = '' as $$
declare
    uid uuid := auth.uid();
    actual_size text;
    actual_owner text;
    doc public.petcare_documents%rowtype;
begin
    perform public.petcare_require_session();
    if uid is null or p_bucket is null or p_bucket not in ('petcare-documents','petcare-stories')
       or p_path is null or split_part(p_path,'/',1) <> uid::text
       or length(p_path) > 1024 or p_path ~ '(^|/)[.]{1,2}(/|$)'
       or p_bytes is null or p_bytes <= 0
       or (p_document_id is not null and (p_bucket <> 'petcare-documents'
           or split_part(p_path,'/',2) <> p_document_id::text)) then
        raise exception 'Invalid upload receipt' using errcode = '22023';
    end if;
    select o.owner_id, o.metadata->>'size' into actual_owner, actual_size
      from storage.objects o where o.bucket_id=p_bucket and o.name=p_path;
    if not found then return 'missing'; end if;
    if actual_owner is distinct from uid::text or actual_size is distinct from p_bytes::text then
        return 'conflict';
    end if;
    if p_document_id is null then return 'stored'; end if;
    select * into doc from public.petcare_documents d
        where d.id=p_document_id and d.user_id=uid;
    if not found then return 'stored'; end if;
    if doc.storage_path <> p_path or doc.file_size <> p_bytes or doc.deleted_at is not null then
        return 'conflict';
    end if;
    return 'saved';
end $$;

revoke all on function public.petcare_upload_receipt(text,text,bigint,uuid) from public, anon;
grant execute on function public.petcare_upload_receipt(text,text,bigint,uuid) to authenticated;
notify pgrst, 'reload schema';
