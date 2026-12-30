/* Originals and pending uploads are isolated by the signed-in account in IndexedDB. */
(() => {
    const sync=window.PetCareSync, urls=new Set(),handlers=new Map();
    let running=null,queueVersion=0,warmDocuments=false,staleListFor=null;
    let retryTimer=null,retryAfter=1500;
    const BUCKETS=new Set(['petcare-documents','petcare-stories']);
    const directStorage='https://qexiyikdmdbdxgusqnee.storage.supabase.co';
    const sameJob=(current,job)=>current?.generation===job.generation&&current?.version===job.version&&current?.createdAt===job.createdAt;
    const updateJob=(job,change)=>sync.mutate('outbox',job.key,current=>sameJob(current,job)?change(current):undefined);
    const fileKey=(uid,bucket,path)=>`${uid}:${bucket}:${path}`;
    const goodPath=(uid,path)=>typeof path==='string'&&path.startsWith(uid+'/')&&!/[\\\u0000-\u001f]/.test(path)&&!path.split('/').some(p=>p==='..'||p==='.');
    const check=result=>{if(result.error)throw result.error;return result.data};
    // The Storage SDK normally has no deadline. Keep the queue lock bounded
    // through the response body and leave the original in IndexedDB on failure.
    async function fileRequest(input,init={},guard) {
        guard();
        const signal=init.signal||input?.signal;
        if(!sync.online() || signal?.aborted)throw new DOMException('Interrupted','AbortError');
        const storage=typeof input==='string' && input.startsWith(SUPABASE_URL+'/storage/v1/object/');
        const rest=typeof input==='string' && input.startsWith(SUPABASE_URL+'/rest/v1/petcare_documents');
        const payload=init.body instanceof FormData?init.body.get(''):init.body;
        const bytes=payload?.size??payload?.byteLength;
        const timeout=storage?(bytes!=null && bytes<=256*1024?12000:90000):15000;
        const attempt=async url=>{
            guard();
            if(signal?.aborted || !sync.online())throw new DOMException('Interrupted','AbortError');
            const controller=new AbortController(),cancel=()=>controller.abort();
            signal?.addEventListener('abort',cancel,{once:true});
            try {
                return await sync.withDeadline(async transport=>{
                    if(rest)return sync.transport(input.slice(SUPABASE_URL.length+1),{...init,signal:transport});
                    const response=await fetch(url,{...init,signal:transport,cache:'no-store',credentials:'omit',redirect:'error'});
                    if(!response.body)return response;
                    const body=await response.blob();
                    guard();
                    return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
                },timeout,controller);
            } finally { signal?.removeEventListener('abort',cancel); }
        };
        // Only replay object reads and create-only uploads to this same project's
        // storage host. REST mutations and streamed bodies must never be replayed.
        const method=(init.method||'GET').toUpperCase();
        const replayable=method==='GET' || (method==='POST' && new Headers(init.headers).get('x-upsert')==='false' &&
            (payload instanceof Blob || payload instanceof ArrayBuffer || ArrayBuffer.isView(payload)));
        if(!storage || !replayable)return attempt(input);
        const direct=directStorage+input.slice(SUPABASE_URL.length);
        const useDirect=sync.backupActive() || bytes>256*1024;
        try {
            const result=await attempt(useDirect?direct:input);
            if(result.status!==408 && result.status<500)return result;
        } catch(error) {
            if(error.message!=='sync_timeout' && !['AbortError','TypeError','NetworkError','TimeoutError'].includes(error.name))throw error;
        }
        return attempt(useDirect?input:direct);
    }
    async function bound(uid) {
        const guard=sync.accountGuard(uid);
        const session=await sync.withDeadline(()=>sync.session(uid),10000);
        guard();
        return window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{
            global:{headers:{Authorization:`Bearer ${session.access_token}`},fetch:(input,init)=>fileRequest(input,init,guard)},
            auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
        });
    }
    function original(uid,bucket,path,blob) {
        if(!uid||!BUCKETS.has(bucket)||!goodPath(uid,path))throw new Error('invalid_file_path');
        return {key:fileKey(uid,bucket,path),userId:uid,bucket,path,blob,cachedAt:Date.now()};
    }
    async function cache(uid,bucket,path,blob) {
        const guard=sync.accountGuard(uid),file=original(uid,bucket,path,blob);
        guard();
        await sync.queueOriginal(file);
        guard();
    }
    async function download(bucket,path,uid=activeUserId) {
        if(!uid||uid!==activeUserId||!BUCKETS.has(bucket)||!goodPath(uid,path))throw new Error('Войдите в аккаунт владельца файла.');
        const guard=sync.accountGuard(uid);
        const cached=await sync.get('files',fileKey(uid,bucket,path));
        guard();
        if(cached?.blob)return cached.blob;
        if(!sync.online())throw new Error('Этот файл ещё не сохранён для работы без связи. Подключитесь к интернету и откройте его один раз.');
        const client=await bound(uid),blob=check(await client.storage.from(bucket).download(path));
        guard();
        await cache(uid,bucket,path,blob);
        guard();
        return blob;
    }
    function queued() {
        queueVersion++;
        window.dispatchEvent(new Event('petcare:files-changed'));flush();
    }
    async function enqueue(job,file) {
        const guard=sync.accountGuard(job.userId);
        guard();
        const key=job.key||`${job.userId}:${crypto.randomUUID()}`;
        const entry={...job,key,generation:crypto.randomUUID(),createdAt:Date.now()};
        if(file)await sync.queueOriginal(file,entry);
        else await sync.put('outbox',key,entry,guard);
        guard();
        queued();
    }
    async function upload(bucket,path,blob,options={}) {
        const uid=activeUserId;
        await enqueue({key:`${uid}:upload:${bucket}:${path}`,userId:uid,type:'upload',bucket,path,options},original(uid,bucket,path,blob));
        return {path};
    }
    async function recoverOriginal({bucket,path,row,blob},uid) {
        const guard=sync.accountGuard(uid);
        guard();
        const file=original(uid,bucket,path,blob);
        if(row && (row.user_id!==uid || row.storage_path!==path))throw new Error('invalid_file_owner');
        const job=row
            ? {type:'document-put',key:`${uid}:document-put:${row.id}`,row}
            : {type:'upload',key:`${uid}:upload:${bucket}:${path}`,bucket,path,options:{contentType:blob.type}};
        try { await enqueue({...job,userId:uid,recovered:true},file); }
        catch(error){ if(error.name==='ConstraintError')return false;throw error; }
        guard();
        return true;
    }
    async function cachedRows(uid) {return (await sync.get('preferences',`documents:${uid}`))?.rows||[];}
    async function documentRows(uid=activeUserId, refresh=true) {
        const guard=sync.accountGuard(uid);
        guard();
        let rows=await cachedRows(uid);
        guard();
        if(refresh&&sync.online()) {
            try {
                // A background list refresh shares the file queue. Give it the
                // same deadline and disconnect handling as profile reads.
                const fresh=await sync.request(uid,`rest/v1/petcare_documents?select=*&user_id=eq.${encodeURIComponent(uid)}&order=document_date.desc`);
                guard();
                if(!Array.isArray(fresh)||fresh.some(row=>row?.user_id!==uid||!row.id))throw new Error('invalid_document_list');
                const key=`documents:${uid}`;
                await sync.put('preferences',key,{key,userId:uid,rows:fresh},guard);
                guard();
                rows=fresh;
                staleListFor=null;
            }catch{
                guard();
                staleListFor=uid;
                if(sync.online())window.dispatchEvent(new CustomEvent('petcare:files-error',{detail:{code:'file_list_unavailable'}}));
            }
        }
        const byId=new Map(rows.map(r=>[r.id,r]));
        for(const job of (await sync.all('outbox',uid)).sort((a,b)=>a.createdAt-b.createdAt)) {
            if(job.type==='document-put')byId.set(job.row.id,{...job.row,pending:true});
            if(job.type==='document-edit')byId.set(job.id,{...(byId.get(job.id)||job.row),...job.fields,deleted_at:job.conflict?.deleted?null:byId.get(job.id)?.deleted_at,pending:true,pendingConflict:!!job.conflict});
            if(job.type==='document-delete')byId.delete(job.id);
            if(job.type==='pet-documents-delete')for(const [id,row] of byId)if(row.pet_id===job.petId)byId.delete(id);
        }
        guard();
        return [...byId.values()].filter(r=>!r.deleted_at);
    }
    async function putDocument(row,blob) {
        const uid=activeUserId;if(uid!==row.user_id)throw new Error('Аккаунт изменился.');
        await enqueue({key:`${uid}:document-put:${row.id}`,userId:uid,type:'document-put',row},original(uid,'petcare-documents',row.storage_path,blob));
    }
    const metadata=row=>Object.fromEntries(['title','category','document_date','record_id','extracted_text'].map(key=>[key,row[key]??(key==='extracted_text'?'':null)]));
    async function editDocument(row,fields) {
        const uid=activeUserId,key=`${uid}:document-edit:${row.id}`;
        if(!uid||row.user_id!==uid)throw new Error('Аккаунт изменился.');
        const patch=Object.fromEntries(Object.entries(fields).filter(([key])=>Object.hasOwn(metadata(row),key)));
        await sync.mutate('outbox',key,old=>{
            if(activeUserId!==uid)throw new Error('Аккаунт изменился.');
            return {key,userId:uid,type:'document-edit',id:row.id,petId:row.pet_id,row:old?.row||row,base:old?.base||metadata(row),fields:{...metadata(row),...old?.fields,...patch},conflict:old?.conflict,generation:crypto.randomUUID(),createdAt:Date.now()};
        });
        queued();
    }
    async function deleteDocument(row) {if(row.user_id!==activeUserId)throw new Error('Аккаунт изменился.');await enqueue({userId:activeUserId,type:'document-delete',id:row.id,petId:row.pet_id});}
    async function removePet(petId,uid) {await enqueue({userId:uid,type:'pet-documents-delete',petId});}
    // Supabase's TUS endpoint requires 6 MiB PATCHes except the last one.
    // The local checkpoint never contains a token, credential or signed URL.
    const blockSize=6*1024*1024;
    const resumable='/storage/v1/upload/resumable';
    const endpoint=directStorage+resumable;
    const httpFailure=status=>Object.assign(new Error('file_http_'+status),{status});
    function resumeURL(value) {
        if(typeof value!=='string' || value.length>4096)return null;
        const url=new URL(value,endpoint+'/');
        if(![SUPABASE_URL,directStorage].includes(url.origin) || url.username || url.password ||
            url.search || url.hash || !url.pathname.startsWith(resumable+'/') ||
            url.pathname===resumable+'/' || /%2e|%5c/i.test(url.pathname))return null;
        return url.href;
    }
    async function mediaRequest(uid,url,method,headers,body,read) {
        const guard=sync.accountGuard(uid);
        guard();
        return sync.withDeadline(async signal=>{
            const auth=await sync.session(uid);
            guard();
            if(signal.aborted)throw new Error('sync_timeout');
            const r=await fetch(url,{method,signal,redirect:'error',cache:'no-store',credentials:'omit',
                headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+auth.access_token,...headers},body});
            guard();
            try {return await read(r);}
            finally {await r.body?.cancel().catch(()=>{});}
        },body?100000:12000);
    }
    async function resumeMedia(job,bucket,path,original,size,mime) {
        const uid=job.userId,guard=sync.accountGuard(uid);
        const headers={'Tus-Resumable':'1.0.0'};
        let url=job.resume && resumeURL(job.resume.location),offset=0;
        const track=async()=>{
            guard();
            const updated=await updateJob(job,current=>({...current,resume:{location:url,offset,size}}));
            if(!updated)throw new Error('stale_upload');
            guard();
            window.dispatchEvent(new CustomEvent('petcare:upload-progress',{detail:{key:job.key,offset,size}}));
        };
        const position=r=>{
            const value=r.headers.get('upload-offset');
            if(!/^\d+$/.test(value||'') || Number(value)>size)throw new Error('invalid_upload_offset');
            return Number(value);
        };
        if(url && job.resume.size===size){
            const latest=await mediaRequest(uid,url,'HEAD',headers,undefined,r=>{
                if([404,410].includes(r.status))return null;
                if(!r.ok)throw httpFailure(r.status);
                if(Number(r.headers.get('upload-length'))!==size)throw new Error('file_mismatch');
                return position(r);
            });
            if(latest===null)url=null;
            else offset=latest;
        }else url=null;
        if(!url){
            const metadata={bucketName:bucket,objectName:path,contentType:mime,cacheControl:'3600'};
            const encoded=Object.entries(metadata).map(([k,v])=>k+' '+btoa(String.fromCharCode(...new TextEncoder().encode(v)))).join(',');
            url=await mediaRequest(uid,endpoint,'POST',{...headers,'Upload-Length':String(size),
                'Upload-Metadata':encoded,'x-upsert':'false'},undefined,r=>{
                if(r.status!==201)throw httpFailure(r.status);
                const location=resumeURL(r.headers.get('location'));
                if(!location)throw new Error('invalid_upload_location');
                return location;
            });
        }
        await track();
        while(offset<size){
            guard();
            const end=Math.min(offset+blockSize,size);
            const next=await mediaRequest(uid,url,'PATCH',{...headers,'Upload-Offset':String(offset),
                'Content-Type':'application/offset+octet-stream'},original.slice(offset,end),r=>{
                if(r.status!==204)throw httpFailure(r.status);
                return position(r);
            });
            if(next!==end)throw new Error('invalid_upload_offset');
            offset=next;
            await track();
        }
    }
    async function sendViaFunction(uid,bucket,path,body,mime){
        return mediaRequest(uid,sync.mediaRoute,'POST',{'Content-Type':mime,'x-petcare-object':bucket+'/'+path},body,r=>{
            if(r.headers.get('x-petcare-source')!=='storage')throw new Error('file_route_unavailable');
            if(!r.ok)throw httpFailure(r.status);
        });
    }
    async function sendFile(client,job,bucket,path,options={}) {
        const uid=job.userId, document=job.type==='document-put'?job.row:null;
        const guard=sync.accountGuard(uid);
        if(!BUCKETS.has(bucket) || !goodPath(uid,path) || (document && document.user_id!==uid))throw new Error('invalid_file_path');
        const item=await sync.get('files',fileKey(uid,bucket,path),{rawFile:true});
        guard();
        const body=item?.bytes??item?.blob;
        const bytes=body?.size??body?.byteLength;
        if(!bytes)throw new Error('missing_local_original');
        if(document && bytes!==document.file_size)throw new Error('file_mismatch');
        async function receipt() {
            const state=await sync.request(uid,'rest/v1/rpc/petcare_upload_receipt',{
                p_bucket:bucket,p_path:path,p_bytes:bytes,p_document_id:document?.id??null
            },{timeout:6000});
            if(state==='conflict')throw new Error('file_mismatch');
            if(!['missing','stored','saved'].includes(state))throw new Error('invalid_upload_receipt');
            return state;
        }
        // A previous upload or document insert may have succeeded before
        // the connection closed. Do not send the original a second time.
        if(job.errorCode || job.recovered || job.resume) {
            try {
                const prior=await receipt();
                if(prior!=='missing')return prior;
            } catch(error) {
                guard();
                // Only a transiently unreachable receipt may fall through to
                // create-only Storage. A duplicate still requires proof below.
                if(!sync.online() || !sync.transient(error))throw error;
            }
        }
        const contentType=(options.contentType||item.mime||item.blob?.type||'application/octet-stream').split(';')[0].trim();
        const retry=job.errorCode==='transfer_interrupted';
        const alternate=retry && sync.mediaRoute && (!job.resume || job.stalls>=2) && !job.triedMediaRoute &&
            /^[\w./-]+$/.test(path) && path.length<=980;
        const resumableUpload=job.resume || bytes>blockSize;
        try {
            if(alternate){
                // If neither Storage hostname worked, try this project's
                // authenticated, create-only upload handler once before reverting.
                const saved=await updateJob(job,current=>({...current,triedMediaRoute:true}));
                if(!saved)throw new Error('stale_upload');
                await sendViaFunction(uid,bucket,path,body,contentType);
            } else if(resumableUpload && !job.useStandard){
                try {await resumeMedia(job,bucket,path,body,bytes,contentType);}
                catch(error){
                    // Some mobile networks do not support HEAD or PATCH.
                    // Retry normally on a later pass if TUS itself is unsupported.
                    if([404,405,501].includes(error.status) || error.message==='invalid_upload_location'){
                        await updateJob(job,current=>({...current,resume:null,useStandard:true}));
                        throw new Error('tus_unavailable');
                    }
                    throw error;
                }
            } else {
                const file=body instanceof Blob && body.type!==contentType ? body.slice(0,bytes,contentType) : body;
                const result=await client.storage.from(bucket).upload(path,file,{...options,contentType,upsert:false});
                guard();
                if(!result.error)return 'stored';
                throw result.error;
            }
        } catch(error) {
            guard();
            if(Number(error.statusCode||error.status)!==409 && !/already exists|duplicate/i.test(error.message||''))throw error;
        }
        // A duplicate response alone does not establish that the object is ours.
        const actual=await receipt();
        if(actual==='missing')throw new Error('missing_upload_receipt');
        return actual;
    }
    async function process(job,client) {
        const uid=job.userId;
        if(handlers.has(job.type)){await handlers.get(job.type)(job,client);return;}
        if(!['upload','document-put','document-edit','document-delete','pet-documents-delete','legacy-pet-delete','remove'].includes(job.type))throw new Error('unknown_pending_operation');
        if(job.type==='upload')await sendFile(client,job,job.bucket,job.path,job.options);
        if(job.type==='document-put') {
            const row=job.row;
            const receipt=await sendFile(client,job,'petcare-documents',row.storage_path,{contentType:row.mime_type});
            if(receipt==='saved')return;
            const result=await client.from('petcare_documents').insert(row);
            if(result.error) {
                const existing=check(await client.from('petcare_documents').select('id,storage_path,file_size,deleted_at').eq('user_id',uid).eq('id',row.id).maybeSingle());
                if(!existing||existing.storage_path!==row.storage_path||existing.file_size!==row.file_size||existing.deleted_at)throw result.error;
            }
        }
        if(job.type==='document-edit'){
            const remote=check(await client.from('petcare_documents').select('*').eq('user_id',uid).eq('id',job.id).eq('pet_id',job.petId).maybeSingle());
            if(!remote||remote.deleted_at){await updateJob(job,current=>({...current,conflict:{remote:remote?metadata(remote):null,deleted:true,missing:!remote},errorCode:'document_deleted'}));throw new Error('document_deleted');}
            const conflicts=[],fields=sync.merge(job.base,job.fields,metadata(remote),'document',conflicts);
            if(conflicts.length){await updateJob(job,current=>({...current,conflict:{remote:metadata(remote),revision:remote.revision}}));throw new Error('document_conflict');}
            const updated=check(await client.from('petcare_documents').update(fields).eq('user_id',uid).eq('id',job.id).eq('revision',remote.revision).is('deleted_at',null).select('id'));
            if(!updated.length)throw new Error('document_conflict');
            // Rebase a newer local edit onto this acknowledged version. An older
            // response must never replace the newer draft or conflict with itself.
            await sync.mutate('outbox',job.key,latest=>{
                if(!latest||sameJob(latest,job))return;
                const sent={...metadata(remote),...fields},rebaseConflicts=[];
                const rebased=sync.merge(job.fields,latest.fields,sent,'document',rebaseConflicts);
                return {...latest,base:sent,fields:rebased,conflict:rebaseConflicts.length?{remote:sent}:null};
            });
        }
        if(job.type==='document-delete')check(await client.from('petcare_documents').update({deleted_at:new Date().toISOString()}).eq('user_id',uid).eq('id',job.id).eq('pet_id',job.petId));
        if(job.type==='pet-documents-delete')check(await client.from('petcare_documents').update({deleted_at:new Date().toISOString()}).eq('user_id',uid).eq('pet_id',job.petId));
        if(job.type==='legacy-pet-delete')check(await client.from('pets').delete().eq('user_id',uid).eq('id',job.id));
        if(job.type==='remove')await platform('trash-files',{bucket:job.bucket,paths:job.paths},uid);
    }
    const platform=sync.platform;
    function resetRetry(){
        clearTimeout(retryTimer);retryTimer=null;retryAfter=1500;
    }
    function retryPending(uid){
        if(retryTimer || uid!==activeUserId || !sync.online())return;
        retryTimer=setTimeout(()=>{
            retryTimer=null;
            if(uid===activeUserId)flush();
        },retryAfter);
        retryAfter=Math.min(30000,retryAfter*2);
    }
    const priority=type=>type==='support-report'?0:['analytics','client-error'].includes(type)?2:1;
    function fileFailure(error) {
        const status=Number(error.statusCode||error.status);
        if(error.message==='missing_local_original')return 'original_missing';
        if(error.message==='file_mismatch')return 'file_mismatch';
        if(status===401 || error.message==='authentication_required')return 'session_expired';
        if(status===403 || error.code==='42501')return 'access_denied';
        if(status===413 || error.error==='EntityTooLarge')return 'file_too_large';
        if(status===415 || error.error==='InvalidMimeType')return 'file_type';
        if(status===429)return 'rate_limit';
        if(status>=400 && status<500 && status!==408)return 'file_rejected';
        return 'transfer_interrupted';
    }
    async function flush() {
        if(running||!sync.online()||!activeUserId)return running;
        const uid=activeUserId,guard=sync.accountGuard(uid);
        let checkedVersion=queueVersion;
        const work=async()=>{
            guard();
            let hasJobs=false,documentsChanged=false,retry=false;
            do {
                checkedVersion=queueVersion;
                const blockedDocs=new Set();
                let blockedUpload=false;
                // Preserve dependent job order. Diagnostics must never block user files.
                const jobs=(await sync.all('outbox',uid)).sort((a,b)=>
                    priority(a.type)-priority(b.type) || a.createdAt-b.createdAt ||
                    Number(b.type==='document-put')-Number(a.type==='document-put'));
                guard();
                if(!jobs.length)break;
                hasJobs=true;
                const client=await bound(uid);
                for(const job of jobs) {
                    guard();
                    // Keep dependent edits and removals behind their original.
                    // An unrelated document can still be saved during this pass.
                    if(job.id && blockedDocs.has(job.id))continue;
                    if((job.type==='pet-documents-delete' && blockedDocs.size) ||
                        (job.type==='remove' && blockedUpload))break;
                    try{await process(job,client);}catch(error){
                        guard();
                        if(job.type==='support-report'){
                            window.dispatchEvent(new CustomEvent('petcare:files-error',{detail:{code:'support_send_failed'}}));
                            continue;
                        }
                        if(['document_conflict','document_deleted','care_conflict','care_access_denied'].includes(error.message)){await updateJob(job,current=>({...current,errorCode:error.message}));window.dispatchEvent(new CustomEvent('petcare:files-error',{detail:{code:error.message}}));continue;}
                        if((job.type==='upload' || job.type==='document-put') && sync.online()){
                            const code=fileFailure(error);
                            if(code==='transfer_interrupted'){
                                // A new route can be needed even after a successful part.
                                // Prefer resuming until repeated attempts make no progress.
                                await updateJob(job,current=>({...current,errorCode:code,
                                    triedMediaRoute:job.triedMediaRoute?false:current.triedMediaRoute,
                                    stalls:current.resume && current.resume.offset===(job.resume?.offset||0)
                                        ? (job.stalls||0)+1 : 0}));
                            } else if(job.errorCode!==code)await updateJob(job,current=>({...current,errorCode:code}));
                            guard();
                            if(job.type==='document-put')blockedDocs.add(job.row.id);
                            else blockedUpload=true;
                            window.dispatchEvent(new CustomEvent('petcare:files-error',{detail:{code}}));
                            if(code==='session_expired')break;
                            if(code==='transfer_interrupted' || code==='rate_limit')retry=true;
                            continue;
                        }
                        throw error;
                    }
                    await updateJob(job,()=>null);
                    guard();
                    if(job.type==='upload' || job.type==='document-put')window.dispatchEvent(new Event('petcare:queue-check'));
                    documentsChanged ||= job.type.startsWith('document-') || job.type==='pet-documents-delete';
                }
            }while(checkedVersion!==queueVersion);
            guard();
            if(retry)retryPending(uid);else resetRetry();
            // A peer may have emptied the shared outbox. Refresh its count
            // before a slower document-list read can delay the indicator.
            if(hasJobs || document.getElementById('fileQueueStatus')?.textContent)
                window.dispatchEvent(new Event('petcare:queue-check'));
            if(documentsChanged || warmDocuments) {
                warmDocuments=false;
                await documentRows(uid,true);
                guard();
                hasJobs=true;
            }
            if(hasJobs)window.dispatchEvent(new Event('petcare:files-changed'));
        };
        // A tab can sleep with a lock held. Do not send non-idempotent jobs in
        // parallel and do not leave this tab waiting indefinitely for the lock.
        running=(navigator.locks?navigator.locks.request('petcare-files-'+uid,{ifAvailable:true},
            lock=>lock?work():retryPending(uid)):work())
            .catch(error=>{
                if(activeUserId!==uid || !sync.online())return;
                window.dispatchEvent(new CustomEvent('petcare:files-error',{detail:{code:'file_sync_failed'}}));
                const code=Number(error.statusCode||error.status);
                if(error.message!=='authentication_required' && (!code || code===408 || code>=500))retryPending(uid);
            })
            .finally(()=>{running=null;if(activeUserId && (activeUserId!==uid || checkedVersion!==queueVersion))flush();});
        return running;
    }
    const originalFrom=supabaseClient.storage.from.bind(supabaseClient.storage);
    supabaseClient.storage.from=bucket=>{
        const original=originalFrom(bucket);if(!BUCKETS.has(bucket))return original;
        return new Proxy(original,{get(target,name){
            if(name==='upload')return async(path,file,options)=>{try{return {data:await upload(bucket,path,file,options),error:null}}catch(error){return {data:null,error}}};
            if(name==='download')return async path=>{try{return {data:await download(bucket,path),error:null}}catch(error){return {data:null,error}}};
            if(name==='createSignedUrl')return async path=>{try{const uid=activeUserId,guard=sync.accountGuard(uid);const blob=await download(bucket,path,uid);guard();const url=URL.createObjectURL(blob);urls.add(url);return {data:{signedUrl:url},error:null}}catch(error){return {data:null,error}}};
            if(name==='remove')return async paths=>{try{await enqueue({userId:activeUserId,type:'remove',bucket,paths});return {data:paths.map(name=>({name})),error:null}}catch(error){return {data:null,error}}};
            const value=target[name];return typeof value==='function'?value.bind(target):value;
        }});
    };
    window.addEventListener('petcare:flush-files',flush);
    window.addEventListener('petcare:account-ready',()=>{warmDocuments=true;queueVersion++;flush();});
    window.addEventListener('petcare:account-reset',()=>{resetRetry();warmDocuments=false;staleListFor=null;urls.forEach(url=>URL.revokeObjectURL(url));urls.clear()});
    function resumeFiles(){
        if(!activeUserId || !sync.online())return;
        resetRetry();
        if(staleListFor===activeUserId)warmDocuments=true;
        // An offline abort may still be releasing the lock on a quick reconnect.
        queueVersion++;
        return flush();
    }
    window.addEventListener('online',resumeFiles);
    window.addEventListener('petcare:resume-files',resumeFiles);
    setInterval(()=>{
        if(!activeUserId || !sync.online())return;
        if(!document.hidden && ['documentsPage','assistantPage'].some(id=>document.getElementById(id)?.style.display==='block'))warmDocuments=true;
        flush();
    },30000);
    window.PetCareFiles={resumeFiles,download,upload,documentRows,putDocument,editDocument,deleteDocument,removePet,flush,platform,cache,recoverOriginal,
        get documentListStale(){return !sync.online() || Boolean(activeUserId && activeUserId===staleListFor);},
        async resolveDocument(id,choice){const uid=activeUserId;for(const job of await sync.all('outbox',uid))if(job.type==='document-edit'&&job.id===id){if(activeUserId!==uid)throw new Error('Аккаунт изменился.');if(choice==='remote')await updateJob(job,()=>null);else if(choice==='local'&&job.conflict&&!job.conflict.missing){if(job.conflict.deleted)await platform('restore-document',{id},uid);await updateJob(job,current=>({...current,base:job.conflict.remote,conflict:null,errorCode:null,generation:crypto.randomUUID(),createdAt:Date.now()}));}}await flush();window.dispatchEvent(new Event('petcare:files-changed'));},
        register:(type,handler)=>handlers.set(type,handler),
        queue:enqueue,
        legacyDelete:id=>enqueue({userId:activeUserId,type:'legacy-pet-delete',id}),
        async pending(uid=activeUserId){return uid ? sync.count('outbox',uid) : 0;}};
})();
