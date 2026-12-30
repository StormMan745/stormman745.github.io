/* Durable, account-scoped offline snapshots. No credentials or file bytes enter logs. */
(() => {
    const DB = 'petcare-offline-v1';
    let database;
    const queues = new Map(), flushing = new Map(), epochs = new Map(), timers = new Map(),seen=new Map();
    const locallyRendered = new WeakSet();
    let retryDelay = 1000, unconfirmed = null;
    let displayed = { phase: 'loading', pending: 0 };
    let realtime=null, accountGeneration=0, stopUpdates=()=>{}, revisionCheck=null;
    const stores=['profiles','files','outbox','preferences'];
    function accountGuard(uid) {
        const generation=accountGeneration;
        return () => {
            if (!uid || uid!==activeUserId || generation!==accountGeneration) throw new Error('Аккаунт изменился.');
        };
    }
    const accountChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('petcare-account-control'):null;
    window.addEventListener('petcare:local-signout',event=>accountChannel?.postMessage({type:'signed-out',userId:event.detail.userId,all:event.detail.all===true}));
    // Signal another tab without copying medical records or photos into Web Storage.
    const noticeKey='petcare-profile-notice';
    async function peerSaved(uid) {
        if (!uid || uid!==activeUserId || !seen.has(uid)) return;
        const generation=accountGeneration, petId=assistantLive.petId, epoch=epochs.get(uid);
        const state=await get('profiles',uid);
        if (!state || generation!==accountGeneration || activeUserId!==uid || epoch!==epochs.get(uid)) return;
        if (assistantLive.userId===uid && assistantLive.petId===petId
            && getAssistantLocalProfileKey(state.data,petId)!==assistantLive.cloudKey) scheduleAssistantProfileRefresh();
        if (queues.has(uid) || state.conflict) return;
        // The writer can be suspended or closed after committing to IndexedDB.
        if (state.pending && online()) { schedule(uid); return; }
        if (!same(seen.get(uid),state.data)) {
            publishSnapshot(uid,state.data);
            status(online()?'saved':'offline',Number(state.pending));
        }
    }
    function signalSave(uid) {
        try {
            if (accountChannel) accountChannel.postMessage({type:'profile-saved',userId:uid});
            else { localStorage.setItem(noticeKey,uid); localStorage.removeItem(noticeKey); }
        } catch { /* The profile is already durable. */ }
    }
    window.addEventListener('storage',event=>{if(event.key===noticeKey && event.newValue)peerSaved(event.newValue).catch(()=>{});});
    if(accountChannel)accountChannel.onmessage=event=>{
        if(event.data?.type==='profile-saved')peerSaved(event.data.userId).catch(()=>{});
        if(event.data?.type==='signed-out'&&(event.data.all||event.data.userId===activeUserId))showSignedOut();
    };
    const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
    // PostgreSQL jsonb may reorder object keys, but array order is meaningful.
    function same(a,b) {
        if(a===b)return true;
        if(!a || !b || typeof a!=='object' || typeof b!=='object' || Array.isArray(a)!==Array.isArray(b))return false;
        const keys=Object.keys(a);
        return keys.length===Object.keys(b).length && keys.every(k=>Object.prototype.hasOwnProperty.call(b,k) && same(a[k],b[k]));
    }
    function publishSnapshot(uid,data) {
        seen.set(uid,canonical(data));
        window.dispatchEvent(new CustomEvent('petcare:snapshot',{detail:{userId:uid,data}}));
    }
    // A checklist entry identifies one task on one day for one pet, not just a task.
    const keyOf = (row, path = '') => row && typeof row === 'object'
        ? path.endsWith('/completedTasks') && row.id && row.petId && row.date
            ? JSON.stringify([String(row.petId), String(row.date), String(row.id)])
            : String(row.dbId ?? row.id ?? '')
        : '';
    const canonical = value => {
        const data = clone(value || {});
        if (Array.isArray(data.pets)) {data.pet = clone(data.pets.find(p=>keyOf(p)===String(data.activePetId)) || data.pets[0] || data.pet);if(data.pet)delete data.pet.photoData;}
        return data;
    };
    function merge(base, local, remote, path = '', conflicts = []) {
        if(same(local,remote))return clone(local);
        if(same(local,base))return clone(remote);
        if(same(remote,base))return clone(local);
        if(Array.isArray(local) && Array.isArray(remote) && (!base || Array.isArray(base)) && [...local,...remote,...(base||[])].every(x=>keyOf(x,path))) {
            const maps=[base||[],local,remote].map(a=>new Map(a.map(x=>[keyOf(x,path),x])));
            const ids=new Set([...maps[2].keys(),...maps[1].keys(),...maps[0].keys()]);
            return [...ids].map(id=>merge(maps[0].get(id),maps[1].get(id),maps[2].get(id),`${path}/${id}`,conflicts)).filter(x=>x!==undefined);
        }
        const object = x=>x && typeof x==='object' && !Array.isArray(x);
        if(object(local) && object(remote) && (!base || object(base))) {
            const result={};
            for(const key of new Set([...Object.keys(base||{}),...Object.keys(local),...Object.keys(remote)])) {
                if(['__proto__','constructor','prototype'].includes(key))continue;
                if(path==='' && key==='pet')continue;
                if(path==='' && key==='activePetId'){result[key]=local[key]??remote[key];continue;}
                const value=merge(base?.[key],local[key],remote[key],`${path}/${key}`,conflicts);
                if(value!==undefined)result[key]=value;
            }
            return result;
        }
        conflicts.push(path);
        return clone(local);
    }
    function openDB() {
        if(!database)database=new Promise((resolve,reject)=>{
            const request=indexedDB.open(DB,2);
            request.onupgradeneeded=()=>{ for(const name of stores) {const store=request.result.objectStoreNames.contains(name)?request.transaction.objectStore(name):request.result.createObjectStore(name);if(!store.indexNames.contains('userId'))store.createIndex('userId','userId');} };
            request.onsuccess=()=>{request.result.onversionchange=()=>{request.result.close();database=null};resolve(request.result)};request.onerror=()=>reject(request.error);
        }).catch(error=>{database=null;throw error});
        return database;
    }
    async function store(name, mode, action) {
        const db=await openDB();
        return new Promise((resolve,reject)=>{
            const tx=db.transaction(name,mode);let result;
            const request=action(tx.objectStore(name));if(request){request.onsuccess=()=>{result=request.result};}
            tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('local_write_failed'));
        });
    }
    function restoreFile(row) {
        if(row?.bytes instanceof ArrayBuffer) {
            row.blob=new Blob([row.bytes],{type:row.mime||''});
            delete row.bytes;
        }
        return row;
    }
    async function get(name,key,{rawFile=false}={}) {
        const row=await store(name,'readonly',s=>s.get(key));
        return name==='files' && !rawFile?restoreFile(row):row;
    }
    const put=(name,key,value,guard)=>store(name,'readwrite',s=>{guard?.();return s.put(value,key);});
    const remove=(name,key)=>store(name,'readwrite',s=>s.delete(key));
    async function writeStores(names, action) {
        const db=await openDB();
        return new Promise((resolve,reject)=>{
            const tx=db.transaction(names,'readwrite');
            let failure;
            tx.oncomplete=()=>resolve();
            tx.onabort=()=>reject(failure || tx.error || new Error('local_write_failed'));
            try { action(tx); } catch(error) { failure=error; tx.abort(); }
        });
    }
    async function queueOriginal(file,job) {
        const guard=accountGuard(file.userId);
        const commit=row=>writeStores(job?['files','outbox']:['files'],tx=>{
            guard();
            if(job && file.userId!==job.userId)throw new Error('invalid_file_owner');
            // A device import cannot overwrite a file or a newer queued edit.
            const write=job?.recovered?'add':'put';
            tx.objectStore('files')[write](row,file.key);
            if(job)tx.objectStore('outbox')[write](job,job.key);
        });
        try { await commit(file); }
        catch(error) {
            // Some WebKit stores cannot persist Blob objects. Retry the
            // entire aborted transaction using lossless bytes, never on quota.
            if(!['UnknownError','DataCloneError'].includes(error?.name) || !(file.blob instanceof Blob))throw error;
            guard();
            const {blob,...metadata}=file,bytes=await blob.arrayBuffer();
            if(bytes.byteLength!==blob.size)throw new Error('incomplete_local_original');
            await commit({...metadata,bytes,mime:blob.type});
        }
    }
    // The comparison and write share one transaction, including across tabs.
    // undefined keeps the row; null deletes it; any other value replaces it.
    async function mutate(name,key,change) {
        const db=await openDB();
        return new Promise((resolve,reject)=>{
            const tx=db.transaction(name,'readwrite'),table=tx.objectStore(name);let result,failure;
            const read=table.get(key);
            read.onsuccess=()=>{try{result=change(read.result);if(result===null)table.delete(key);else if(result!==undefined)table.put(result,key);}catch(error){failure=error;tx.abort();}};
            tx.oncomplete=()=>resolve(result);
            tx.onerror=tx.onabort=()=>reject(failure||tx.error||new Error('local_write_failed'));
        });
    }
    async function all(name,uid) {
        const rows=await store(name,'readonly',s=>s.index('userId').getAll(IDBKeyRange.only(uid)));
        return name==='files'?rows.map(restoreFile):rows;
    }
    const count=(name,uid)=>store(name,'readonly',s=>s.index('userId').count(IDBKeyRange.only(uid)));
    function serial(uid, action) {
        const result=(queues.get(uid)||Promise.resolve()).catch(()=>{}).then(()=>navigator.locks?navigator.locks.request('petcare-local-'+uid,action):action())
            .finally(()=>{if(queues.get(uid)===result)queues.delete(uid);});
        queues.set(uid,result);return result;
    }
    async function session(uid) {
        const {data,error}=await supabaseClient.auth.getSession();
        // A temporary refresh failure must keep the queue eligible for retry.
        if(error && (error.name==='AuthRetryableFetchError' || error.status===0 || error.status>=500))throw new Error('sync_timeout');
        if(error || !data?.session || data.session.user.id!==uid || activeUserId!==uid)throw new Error('authentication_required');
        return data.session;
    }
    // A cached profile opens before the SDK has necessarily restored its
    // session. Do not join the private change feed as an anonymous visitor.
    async function authorizeRealtime(uid){
        const guard=accountGuard(uid);
        await withDeadline(async signal=>{
            const auth=await session(uid);
            guard();
            if(signal.aborted || !auth.access_token)throw new Error('authentication_required');
            await supabaseClient.realtime.setAuth(auth.access_token);
            guard();
        },8000);
    }
    // Bound the entire request, including the SDK session lock and the response
    // stream. Some mobile transports leave fetch pending even after abort().
    async function withDeadline(run,timeout,controller=new AbortController()) {
        const {signal}=controller;
        if(signal.aborted || !online())throw new Error('sync_timeout');
        const cancel=()=>controller.abort();
        const timer=setTimeout(()=>controller.abort(new DOMException('Timed out','TimeoutError')),timeout);
        window.addEventListener('offline',cancel);
        window.addEventListener('petcare:account-reset',cancel);
        let interrupt;
        try {
            const interrupted=new Promise((_,reject)=>{
                interrupt=()=>reject(new Error('sync_timeout'));
                signal.addEventListener('abort',interrupt,{once:true});
            });
            return await Promise.race([interrupted,run(signal)]);
        } finally {
            clearTimeout(timer);
            signal.removeEventListener('abort',interrupt);
            window.removeEventListener('offline',cancel);
            window.removeEventListener('petcare:account-reset',cancel);
        }
    }
    // This project's second endpoint only accepts session renewal and a fixed
    // set of profile/document requests. Never route passwords or arbitrary URLs.
    const functionsHost='https://qexiyikdmdbdxgusqnee.functions.supabase.co';
    const fallbackOrigins=new Set(['https://my-petcare.ru','https://stormman745.github.io','https://localhost','capacitor://localhost','ionic://localhost','petcare://localhost']);
    const refreshPath='auth/v1/token?grant_type=refresh_token';
    const supported=fallbackOrigins.has(location.origin) || fallbackOrigins.has(location.protocol+'//'+location.host);
    let fallbackUntil=0,reachableUntil=0,probe=null,lastProbe=0;
    const backupActive=()=>supported && Date.now()<fallbackUntil;
    const online=()=>navigator.onLine || Date.now()<reachableUntil;
    function rememberRoute(secondary,ok){
        if(!supported)return;
        if(secondary)fallbackUntil=ok?Date.now()+120000:0;
        else if(!ok)fallbackUntil=Date.now()+120000;
    }
    // Some mobile WebViews report offline until the OS validates the new
    // network. Never infer connectivity from a cached page or a captive portal.
    async function checkLink(force=false) {
        if(online() || !supported)return online();
        if(probe)return probe;
        if(!force && Date.now()-lastProbe<30000)return false;
        lastProbe=Date.now();
        const controller=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),4000);
        const generation=accountGeneration;
        probe=(async()=>{
            try{
                const r=await fetch(functionsHost+'/petcare-sync',{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
                if(!r.ok || (await r.json()).service!=='petcare-sync' || controller.signal.aborted || generation!==accountGeneration)return false;
                reachableUntil=Date.now()+60000;
                rememberRoute(true,true);
                return true;
            } catch {return false;}
            finally {clearTimeout(timeout);probe=null;}
        })();
        return probe;
    }
    async function transport(path,init) {
        const {signal}=init;
        const renewal=path===refreshPath;
        const platform=path==='functions/v1/petcare-platform';
        const supportedPath=renewal || platform || /^rest\/v1\/(?:petcare_(?:documents|data)\?|petcare_documents$|rpc\/petcare_(?:sync_delta|sync_profile|profile_(?:updates|part)|upload_receipt|family_roster|care_profile)$)/.test(path);
        const secondary=supportedPath && backupActive();
        let url=SUPABASE_URL+'/'+path, options=init;
        if(secondary && platform)url=functionsHost+'/petcare-platform';
        else if(secondary) {
            const input=new Headers(init.headers);
            const headers={'Content-Type':'application/json',apikey:SUPABASE_KEY};
            if(!renewal)headers.Authorization=input.get('authorization');
            const body=init.body===undefined || init.body===null?undefined:JSON.parse(init.body);
            url=functionsHost+'/petcare-sync';
            options={signal,method:'POST',headers,body:JSON.stringify({path,method:(init.method||'GET').toUpperCase(),
                body,rows:input.get('prefer')?.includes('return=representation')===true})};
        }
        // Select the next route only. A timeout may occur after a successful
        // write. Revision checks, object receipts and Auth's SDK own all retries.
        const failed=()=>{
            if(supportedPath && online() && (!signal?.aborted || signal.reason?.name==='TimeoutError'))rememberRoute(secondary,false);
        };
        signal?.addEventListener('abort',failed,{once:true});
        try {
            const response=await fetch(url,{...options,cache:'no-store',credentials:'omit',redirect:'error'});
            if(secondary && !platform && response.headers.get('x-petcare-source')!=='api'){
                // A gateway error must never sign the user out or select the
                // legacy writer. Only accept responses from the upstream API.
                throw new TypeError('sync_route_unavailable');
            }
            const bytes=response.body?await response.arrayBuffer():null;
            if(signal?.aborted)throw new DOMException('Interrupted','AbortError');
            if(response.status===408 || response.status>=500)failed();
            else if(secondary && response.ok && !backupActive())rememberRoute(true,true);
            return new Response(bytes,{status:response.status,statusText:response.statusText,headers:response.headers});
        } catch(error) {
            if(!signal?.aborted)failed();
            throw error;
        } finally {signal?.removeEventListener('abort',failed);}
    }
    async function request(uid,path,body,{controller,timeout=15000,upload=false}={}) {
        const guard=accountGuard(uid);
        guard();
        const payload=body===undefined?undefined:JSON.stringify(body);
        if(upload && payload.length>16384)timeout=30000;
        return withDeadline(async signal=>{
            const auth=await session(uid);
            guard();
            // A late session refresh must not launch an abandoned write.
            if(signal.aborted)throw new Error('sync_timeout');
            const response=await transport(path,{method:body===undefined?'GET':'POST',
                headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${auth.access_token}`,'Content-Type':'application/json'},
                body:payload,signal,cache:'no-store'});
            if(!response.ok)throw new Error([401,403].includes(response.status)?'authentication_required':`sync_http_${response.status}`);
            const result=await response.json();
            guard();
            return result;
        },timeout,controller);
    }
    function checkedProfile(row,minRevision=0,revisionOnly=false) {
        if(!Number.isSafeInteger(row?.revision) || row.revision<minRevision ||
            (!revisionOnly && (!row.data || typeof row.data!=='object' || Array.isArray(row.data))))throw new Error('invalid_cloud_profile');
        return row;
    }
    // Keep an incomplete transfer in memory only. Never publish or cache a
    // partial profile. The server checks its revision again for every part.
    let download=null, legacyWriter=false;
    window.addEventListener('petcare:account-reset',()=>{download=null;unconfirmed=null;legacyWriter=false;});
    async function resumeDownload(uid,minRevision) {
        const guard=accountGuard(uid);
        guard();
        if(download?.uid!==uid || download.revision<minRevision)download=null;
        const transfer=download || {uid,offset:0,revision:null,parts:[]};
        let failures=0;
        for(;;) {
            let row;
            try {
                row=await request(uid,'rest/v1/rpc/petcare_profile_part',{
                    p_offset:transfer.offset,p_revision:transfer.revision
                },{timeout:6500});
            } catch(error) {
                guard();
                // Progress resets the retry budget. A long first download
                // must survive more than one interrupted connection overall.
                if(!transfer.offset || !online() || !transient(error) || failures>=2)throw error;
                await new Promise(resolve=>setTimeout(resolve,500 * ++failures));
                guard();
                continue;
            }
            guard();
            failures=0;
            download=null;
            if(row?.conflict===true)throw new Error('sync_busy');
            checkedProfile(row,minRevision,true);
            if(row.offset!==transfer.offset || !Number.isSafeInteger(row.size) || row.size<=row.offset ||
                (transfer.offset && (row.revision!==transfer.revision || row.size!==transfer.size)) ||
                typeof row.part!=='string' || row.part.length>8192)throw new Error('invalid_cloud_profile');
            const bytes=Uint8Array.from(atob(row.part),c=>c.charCodeAt(0));
            if(bytes.length!==Math.min(6144,row.size-row.offset))throw new Error('invalid_cloud_profile');
            transfer.parts.push(bytes);
            transfer.offset+=bytes.length;
            transfer.revision=row.revision;
            transfer.size=row.size;
            if(transfer.offset===row.size) {
                const buffer=await new Blob(transfer.parts).arrayBuffer();
                guard();
                const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer));
                return checkedProfile({revision:row.revision,data},minRevision);
            }
            download=transfer;
        }
    }
    async function remote(uid, revisionOnly=false, minRevision=0, controller) {
        if(!revisionOnly && download?.uid===uid)return resumeDownload(uid,minRevision);
        const fields=revisionOnly?'revision':'data,revision';
        const guard=accountGuard(uid);
        let rows;
        try {
            rows=await request(uid,`rest/v1/petcare_data?select=${fields}&user_id=eq.${encodeURIComponent(uid)}&limit=1`,
                undefined,{controller,timeout:revisionOnly?5500:9500});
        } catch(error) {
            if(revisionOnly || !online() || !interruptedRead(error))throw error;
            guard();
            return resumeDownload(uid,minRevision);
        }
        if(!Array.isArray(rows))throw new Error('invalid_cloud_profile');
        // An empty result is normal only before this account has a server revision.
        return checkedProfile(rows.length?rows[0]:{data:{},revision:0},minRevision,revisionOnly);
    }
    function applyPatch(base,changes,removed) {
        if(!changes || typeof changes!=='object' || Array.isArray(changes) ||
            !Array.isArray(removed) || !removed.every(key=>typeof key==='string'))throw new Error('invalid_sync_patch');
        const result={...base,...changes};
        for(const key of removed)delete result[key];
        return result;
    }
    async function changesSince(uid,base,revision,minRevision) {
        const guard=accountGuard(uid);
        if(base && revision>0 && download?.uid!==uid) {
            let patch;
            try {
                patch=await request(uid,'rest/v1/rpc/petcare_profile_updates',{p_since:revision},{timeout:7500});
            } catch(error) {
                guard();
                if(online() && interruptedRead(error))
                    return resumeDownload(uid,minRevision);
                if(error.message!=='sync_http_404')throw error;
            }
            guard();
            if(patch && patch.full!==true) {
                if(patch.base!==revision)throw new Error('invalid_sync_base');
                return checkedProfile({revision:patch.revision,data:applyPatch(base,patch.changes,patch.removed)},minRevision);
            }
        }
        return remote(uid,false,minRevision);
    }
    async function sendProfile(uid,revision,base,data) {
        const guard=accountGuard(uid);
        if(!legacyWriter) {
            const changes=Object.fromEntries(Object.entries(data).filter(([key,value])=>!same(base[key],value)));
            const removed=Object.keys(base).filter(key=>!Object.hasOwn(data,key));
            let receipt;
            try {
                receipt=await request(uid,'rest/v1/rpc/petcare_sync_delta',{
                    p_revision:revision,p_changes:changes,p_removed:removed
                },{timeout:7500,upload:true});
            } catch(error) {
                // Only an absent RPC means it is safe to use the old endpoint.
                // A lost response is recovered via the next revision check.
                if(error.message!=='sync_http_404')throw error;
                guard();
                legacyWriter=true;
            }
            if(!legacyWriter) {
                guard();
                checkedProfile(receipt,revision,true);
                if(receipt.conflict===true)return {...await changesSince(uid,base,revision,receipt.revision),conflict:true};
                if(receipt.conflict!==false)throw new Error('invalid_sync_ack');
                const accepted=applyPatch(data,receipt.corrections,receipt.removed);
                return {revision:receipt.revision,data:accepted,conflict:false};
            }
        }
        return request(uid,'rest/v1/rpc/petcare_sync_profile',{p_revision:revision,p_data:data});
    }
    function interruptedRead(error) {
        return ['AbortError','TimeoutError','TypeError','NetworkError','SyntaxError'].includes(error.name) ||
            error.message==='sync_timeout';
    }
    function transient(error) {
        return interruptedRead(error) || /^sync_http_(408|5\d\d)$/.test(error.message);
    }
    // Platform actions share a POST endpoint. Only retry known, read-only
    // operations. Recheck the account and reacquire a session for the retry.
    const readOnlyActions=new Set(['backups','deleted-documents','share-list','care-list','collar-get','push-health','support-history']);
    async function platform(action,body={},uid=activeUserId) {
        const path='functions/v1/petcare-platform', payload={...body,action};
        if(!readOnlyActions.has(action))return request(uid,path,payload);
        const guard=accountGuard(uid);
        guard();
        try { return await request(uid,path,payload,{timeout:8500}); }
        catch(error) {
            if(!transient(error) || !online())throw error;
            await new Promise(resolve=>setTimeout(resolve,700));
            guard();
            return request(uid,path,payload);
        }
    }
    // Retry only the initial read, never a password submission or a write.
    async function initialProfile(uid,guard) {
        for(let attempt=0;attempt<2;attempt++) {
            guard();
            if(!online())throw new Error('profile_not_cached');
            try { return await remote(uid); }
            catch(error) {
                if(!transient(error) && error.message!=='sync_busy')throw error;
                if(attempt || !online())throw new Error('profile_unavailable',{cause:error});
                await new Promise(resolve=>setTimeout(resolve,450));
            }
        }
    }
    function status(phase,pending=0) {
        displayed={phase,pending};
        window.dispatchEvent(new CustomEvent('petcare:sync-status',{detail:displayed}));
        const bar=document.getElementById('syncStatusBar');if(!bar)return;
        bar.hidden=!activeUserId;
        const labels={loading:'Проверяю сохранение…',saved:'Сохранено',pending:'Сохранено на устройстве · отправляем в облако',offline:'Нет связи · изменения сохраняются на устройстве',auth:'Войдите в аккаунт снова для отправки. Изменения сохранены на устройстве.',error:'Не удалось синхронизировать',conflict:'Есть изменения с другого устройства',storage:'Не удалось сохранить на устройстве. Освободите место и повторите действие.'};
        if(phase==='error')labels.error=pending
            ? 'Сохранено на устройстве. Повторим отправку автоматически.'
            : 'Облако временно недоступно. Показываем данные с устройства.';
        // The file queue is counted asynchronously. Do not flash a green
        // acknowledgement while originals are still waiting in IndexedDB.
        if(phase==='saved'){
            bar.dataset.phase='loading';
            bar.querySelector('[role="status"]').textContent=labels.loading;
            bar.querySelector('button').hidden=true;
            return;
        }
        bar.querySelector('[role="status"]').textContent=labels[phase]||labels.pending;
        bar.dataset.phase=phase;
        bar.querySelector('button').hidden=phase==='saved'||phase==='loading';
    }
    function schedule(uid,slow=false) {
        if(activeUserId!==uid || !online() || timers.has(uid))return;
        const delay=slow?60000:Math.min(retryDelay,displayed.pending && !document.hidden?12000:60000);
        timers.set(uid,setTimeout(()=>{timers.delete(uid);flush(uid);},delay));
        retryDelay=Math.min(60000,retryDelay*2);
    }
    function confirmed(uid) {
        clearTimeout(timers.get(uid));timers.delete(uid);
        retryDelay=1000;
        if(displayed.phase!=='saved')status('saved');
        window.dispatchEvent(new Event('petcare:flush-files'));
        return true;
    }
    async function load(uid,legacy) {
        const guard=accountGuard(uid);
        let state=await get('profiles',uid);
        guard();
        if(!state) {
            const local=legacy && typeof legacy==='object'?canonical(legacy):null;
            // Only a first visit without any local copy needs a server round trip.
            // A failed read must never seed a blank profile over an existing account.
            const cloud=local?null:await initialProfile(uid,guard);
            guard();
            state={userId:uid,data:local||canonical(cloud.data),base:cloud?canonical(cloud.data):null,
                revision:cloud?.revision??null,pending:Boolean(local),savedAt:Date.now()};
            // Another tab may have saved a first edit while the initial network read was in flight.
            const seeded=await mutate('profiles',uid,current=>{guard();return current?undefined:state;});
            state=seeded || await get('profiles',uid);
        }
        guard();
        if(!state || state.userId!==uid || !state.data)throw new Error('profile_not_cached');
        // A previous process may have closed between the server commit and
        // its acknowledgement. Check the revision before resuming the queue.
        if(state.pending && state.revision!=null)unconfirmed={uid,revision:state.revision};
        // Only retire an older version's copy after its IndexedDB replacement has committed.
        try{localStorage.removeItem(`petcareData:${uid}`);}catch{}
        status(state.conflict?'conflict':online()?(state.pending?'pending':'loading'):'offline',Number(state.pending));
        seen.set(uid,canonical(state.data));
        return clone(state.data);
    }
    async function save(data,uid,{onStored,routineMark}={}) {
        if(!uid || uid!==activeUserId)return false;
        const generation=accountGeneration, epoch=(epochs.get(uid)||0)+1;
        epochs.set(uid,epoch);
        const previous=seen.get(uid),snapshot=canonical(data);seen.set(uid,snapshot);
        if(routineMark)locallyRendered.add(snapshot);
        try {
            await serial(uid,()=>mutate('profiles',uid,current=>{
                if(generation!==accountGeneration || uid!==activeUserId)return;
                const old=current||{userId:uid,base:null,revision:null};
                const conflicts=[];
                // Only a concurrent local edit requires a three-way merge.
                const merged=previous && old.data && !same(previous,old.data)
                    ? canonical(merge(previous,snapshot,old.data,'',conflicts)) : snapshot;
                const conflict=conflicts.length?{remote:old.data,base:old.base,revision:old.revision,peer:true,paths:conflicts}:old.conflict;
                return {...old,data:merged,conflict,pending:true,savedAt:Date.now()};
            }));
            if(generation!==accountGeneration || uid!==activeUserId)return false;
        } catch(error){
            if(generation===accountGeneration && uid===activeUserId){
                if(epochs.get(uid)===epoch)seen.set(uid,previous);
                status('storage',1);
            }
            throw error;
        }
        // The transaction has committed. Its cloud acknowledgement is a separate step.
        signalSave(uid);
        status(online()?'pending':'offline',1);
        // A slow background poll must not hold up a committed edit. The write
        // still checks its revision on the server and handles conflicts below.
        if(revisionCheck?.uid===uid)revisionCheck.supersede();
        const sending=online() && flush(uid);
        onStored?.();
        window.PetCareNative?.syncReminders();
        if(!sending)return false;
        const synced=await sending;
        const latest=await get('profiles',uid);
        if(generation!==accountGeneration || uid!==activeUserId)return false;
        if(latest?.pending){if(!latest.conflict && displayed.phase!=='auth')schedule(uid);return false;}
        return synced;
    }
    async function runFlush(uid) {
        if(activeUserId!==uid || !online())return false;
        const generation=accountGeneration;
        const current=()=>activeUserId===uid && accountGeneration===generation;
        let collision=null;
        try {
            for(let attempt=0;attempt<8;attempt++) {
                await (queues.get(uid)||Promise.resolve()).catch(()=>{});
                let state=await get('profiles',uid);if(!state || !current())return false;
                if(state.conflict){status('conflict',1);return false;}
                const epoch=epochs.get(uid)||0;
                let minRevision=state.revision??0;
                const pendingReceipt=state.pending && unconfirmed?.uid===uid &&
                    unconfirmed.revision===state.revision ? unconfirmed : null;
                if (!collision && (!state.pending || pendingReceipt) && state.revision!=null) {
                    let head, superseded=false;
                    const controller=new AbortController();
                    const check={uid,supersede(){superseded=true;controller.abort();}};
                    revisionCheck=check;
                    try { head=await remote(uid,true,state.revision,controller); }
                    catch(error) {
                        if(superseded && current() && online())continue;
                        if(!current() || !online() || !interruptedRead(error) || !state.base)throw error;
                        // Some links lose the REST GET while the compact POST
                        // still works. It checks the same account and revision.
                        revisionCheck=null;
                        head=await changesSince(uid,state.base,state.revision,state.revision);
                        if(head.revision>state.revision)collision=head;
                    } finally { if(revisionCheck===check)revisionCheck=null; }
                    if(!current())return false;
                    minRevision=head.revision;
                    if(!state.pending && head.revision===state.revision){
                        const latest=await get('profiles',uid);
                        if(!current() || !latest)return false;
                        if(latest.pending || latest.conflict || latest.revision!==head.revision || (epochs.get(uid)||0)!==epoch)continue;
                        // A peer tab can acknowledge a new revision before this tab gets its realtime event.
                        if(!same(seen.get(uid),latest.data))publishSnapshot(uid,latest.data);
                        return confirmed(uid);
                    }
                }
                // Normal writes use the server's revision check. A collision includes the newer profile.
                const directWrite=state.pending && !collision && state.base!=null && state.revision===minRevision;
                const cloud=collision || (directWrite
                    ? {data:state.base,revision:state.revision} : await changesSince(uid,state.base,state.revision,minRevision));
                collision=null;
                if(!current())return false;
                const local=canonical(state.data),server=directWrite?state.base:canonical(cloud.data);
                let conflicts=[];
                let merged=local;
                if(state.pending && !directWrite) {
                    // A second local edit may be newer than the missing receipt.
                    // Only use our submitted snapshot as a base on an exact match.
                    const acknowledged=pendingReceipt?.data && same(pendingReceipt.data,server);
                    const base=acknowledged?server:state.base===null?{}:canonical(state.base);
                    merged=canonical(merge(base,local,server,'',conflicts));
                    if(state.base===null && Object.keys(server).length && !same(local,server))conflicts=['migration'];
                }
                if(conflicts.length) {
                    const recorded=await serial(uid,()=>mutate('profiles',uid,latest=>{
                        if(!current() || !latest || latest.revision!==state.revision || !same(latest.data,state.data))return;
                        return {...latest,conflict:{remote:server,revision:cloud.revision,paths:conflicts}};
                    }));
                    if(!current())return false;
                    if(!recorded)continue;
                    status('conflict',1);return false;
                }
                let result={data:server,revision:cloud.revision};
                if(state.pending && (directWrite || !same(merged,server))) {
                    // A timeout is not proof of failure. Never re-send a write
                    // with an unknown outcome before checking the live revision.
                    unconfirmed={uid,revision:state.revision,data:merged};
                    const sent=await sendProfile(uid,cloud.revision,server,merged);
                    if(!current())return false;
                    checkedProfile(sent,cloud.revision);
                    if(typeof sent.conflict!=='boolean')throw new Error('invalid_sync_ack');
                    if(sent.conflict){unconfirmed=null;collision=sent;continue;}
                    result=sent;
                }
                const accepted=canonical(result.data);
                const ack=await serial(uid,()=>mutate('profiles',uid,latest=>{
                    if(!current() || !latest || latest.conflict || latest.revision>result.revision)return;
                    if((epochs.get(uid)||0)!==epoch || !same(latest.data,local)){
                        if(!latest.pending)return;
                        const overlaps=[];
                        const data=canonical(merge(local,latest.data,accepted,'',overlaps));
                        return {...latest,data,base:accepted,revision:result.revision,pending:true,
                            conflict:overlaps.length?{remote:accepted,revision:result.revision,paths:overlaps}:null};
                    }
                    return {...latest,data:accepted,base:accepted,revision:result.revision,pending:false,conflict:null};
                }));
                if(!current())return false;
                if(!ack)continue;
                unconfirmed=null;
                if(ack.pending || (epochs.get(uid)||0)!==epoch)continue;
                // Only checklist clicks already render their entire change locally.
                // Other saves (notably attachment repairs) still need a full refresh.
                const last=seen.get(uid);
                const refresh=!locallyRendered.has(last) || !same(last,accepted);
                seen.set(uid,accepted);
                if(refresh)window.dispatchEvent(new CustomEvent('petcare:snapshot',{detail:{userId:uid,data:clone(accepted)}}));
                signalSave(uid);
                return confirmed(uid);
            }
            throw new Error('sync_busy');
        } catch(error) {
            if(current()) {
                const auth=error.message==='authentication_required';
                status(online()?(auth?'auth':'error'):'offline',displayed.pending);
                if(!auth)schedule(uid,error.message==='sync_http_429');
            }
            return false;
        }
    }
    // Frozen browser tabs sometimes retain Web Locks. A profile still has
    // atomic IndexedDB checks and a server-side compare-and-set revision.
    async function runLocked(uid,job) {
        if(!navigator.locks)return job();
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),6000);
        try {
            return await navigator.locks.request(`petcare-sync-${uid}`,{signal:controller.signal},()=>{
                clearTimeout(timer);
                return job();
            });
        } catch(error) {
            if(!controller.signal.aborted && error.name!=='SecurityError')throw error;
            return job();
        } finally { clearTimeout(timer); }
    }
    function flush(uid=activeUserId) {
        if(!uid)return Promise.resolve(false);
        if(!flushing.has(uid)) {
            const generation=accountGeneration;
            const job=()=>generation===accountGeneration && runFlush(uid);
            const result=runLocked(uid,job)
                .finally(()=>{if(flushing.get(uid)===result)flushing.delete(uid);});
            flushing.set(uid,result);
        }
        return flushing.get(uid);
    }
    async function resolveConflict(choice) {
        const uid=activeUserId,guard=accountGuard(uid);
        if(!uid || !['local','remote'].includes(choice))return;
        const saved=await serial(uid,()=>mutate('profiles',uid,state=>{
            guard();
            if(!state?.conflict)return;
            const {remote,base,revision,peer}=state.conflict;
            return {...state,data:choice==='remote'?remote:state.data,base:peer?base:remote,
                revision,conflict:null,pending:Boolean(peer)||choice==='local'};
        }));
        guard();
        if(!saved)return;
        publishSnapshot(uid,saved.data);
        signalSave(uid);
        await flush(uid);
    }
    async function purge(uid,{onlyIfSynced=false}={}) {
        if(!uid)return false;
        clearTimeout(timers.get(uid));
        let cleared=false;
        await serial(uid,()=>writeStores(stores,tx=>{
            const profiles=tx.objectStore('profiles');
            const clear=()=>{
                cleared=true;
                profiles.delete(uid);
                for(const name of ['files','outbox','preferences']){
                    const table=tx.objectStore(name);
                    const request=table.index('userId').openKeyCursor(IDBKeyRange.only(uid));
                    request.onsuccess=()=>{const cursor=request.result;if(cursor){table.delete(cursor.primaryKey);cursor.continue();}};
                }
            };
            if(!onlyIfSynced){clear();return;}
            const profile=profiles.get(uid);
            const jobs=tx.objectStore('outbox').index('userId').count(uid);
            jobs.onsuccess=()=>{if(!profile.result?.pending && !profile.result?.conflict && !jobs.result)clear();};
        }));
        if(!cleared)return false;
        seen.delete(uid);epochs.delete(uid);
        localStorage.removeItem(`petcareData:${uid}`);
        return true;
    }
    window.addEventListener('online',()=>{
        retryDelay=1000;
        if(activeUserId){
            clearTimeout(timers.get(activeUserId));timers.delete(activeUserId);
            if(displayed.phase==='offline')status(displayed.pending?'pending':'loading',displayed.pending);
            flush();
        }
        window.dispatchEvent(new Event('petcare:flush-files'));
    });
    window.addEventListener('offline',()=>{
        reachableUntil=0;
        lastProbe=0;
        status('offline',displayed.pending);
    });
    window.addEventListener('petcare:account-ready',()=>{
        stopUpdates();
        const uid=activeUserId;if(!uid)return;
        const generation=accountGeneration;
        let queued=false, connected=false, timer, resumeTimer, stopped=false;
        const current=()=>!stopped && generation===accountGeneration && activeUserId===uid;
        // A change can arrive while a revision check is in flight. Coalesce
        // events, then recheck once the previous request has settled.
        async function catchUp() {
            if (!current() || queued || !online()) return;
            queued=true;
            connect();
            try { await flushing.get(uid); } finally { queued=false; }
            if (current() && online()) flush(uid);
        }
        // Mobile browsers can silently suspend a socket. Only poll the revision
        // while visible, less often when Realtime is connected.
        function arm() {
            clearTimeout(timer);
            if (!current() || document.hidden) return;
            timer=setTimeout(()=>{
                if (!online()) wake();
                else if (!flushing.has(uid) && !timers.has(uid) && !['auth','conflict','storage'].includes(displayed.phase)) catchUp();
                arm();
            },connected?60000:15000);
        }
        async function wake(){
            if(!current() || document.hidden || !await checkLink() || !current() || document.hidden)return;
            retryDelay=1000;
            clearTimeout(timers.get(uid));timers.delete(uid);
            if(displayed.phase==='offline')status(displayed.pending?'pending':'loading',displayed.pending);
            // Files have a separate lock and must not wait for a profile read or conflict.
            window.dispatchEvent(new Event('petcare:resume-files'));
            catchUp();
        }
        function resume() {
            arm();
            // Returning from another app can fire all three events together.
            clearTimeout(resumeTimer);
            if (!document.hidden) resumeTimer=setTimeout(wake,200);
        }
        document.addEventListener('visibilitychange',resume);
        window.addEventListener('pageshow',resume);
        window.addEventListener('focus',resume);
        window.addEventListener('petcare:native-resume',resume);
        navigator.connection?.addEventListener?.('change',resume);
        stopUpdates=()=>{
            stopped=true;clearTimeout(timer);clearTimeout(resumeTimer);
            document.removeEventListener('visibilitychange',resume);
            window.removeEventListener('pageshow',resume);
            window.removeEventListener('online',connect);
            window.removeEventListener('focus',resume);
            window.removeEventListener('petcare:native-resume',resume);
            navigator.connection?.removeEventListener?.('change',resume);
            if(realtime)supabaseClient.removeChannel(realtime);
            realtime=null;
        };
        let connecting=false;
        async function connect(){
            if(!current() || realtime || connecting || !online())return;
            connecting=true;
            try {
                await authorizeRealtime(uid);
                if(!current() || !online())return;
                const channel=supabaseClient.channel('petcare-profile-sync-'+uid);
                realtime=channel;
                channel.on('postgres_changes',{event:'*',schema:'public',table:'petcare_data',filter:'user_id=eq.'+uid},catchUp)
                    .subscribe(state=>{
                        if(!current() || realtime!==channel)return;
                        const next=state==='SUBSCRIBED';
                        if(next!==connected){connected=next;arm();}
                        if(connected)catchUp();
                        if(state==='CHANNEL_ERROR' || state==='CLOSED'){
                            realtime=null;
                            supabaseClient.removeChannel(channel).catch(()=>{});
                        }
                    });
            } catch {
                if(current()){connected=false;realtime=null;}
            } finally { connecting=false; }
        }
        window.addEventListener('online',connect);
        arm();
        if(!online())resume();
        else if(displayed.phase!=='conflict')flush(uid);
        connect();
    });
    window.addEventListener('petcare:account-reset',()=>{accountGeneration++;stopUpdates();lastProbe=reachableUntil=fallbackUntil=0;flushing.clear();seen.clear();epochs.clear();retryDelay=1000;displayed={phase:'loading',pending:0};for(const timer of timers.values())clearTimeout(timer);timers.clear();document.getElementById('syncStatusBar')?.setAttribute('hidden','')});
    window.PetCareSync={load,save,flush,transport,checkLink,online,backupActive,transient,resolveConflict,purge,get,put,remove,mutate,all,count,queueOriginal,accountGuard,merge,canonical,request,status,session,platform,withDeadline,authorizeRealtime,
        async purgeAll(){await Promise.allSettled([...queues.values()]);await writeStores(stores,tx=>{for(const name of stores)tx.objectStore(name).clear()});seen.clear();epochs.clear();for(const key of Object.keys(localStorage))if(key===STORAGE_KEY||key.startsWith(STORAGE_KEY+':'))localStorage.removeItem(key);},
        get mediaRoute(){return supported?functionsHost+'/petcare-sync':null;},
        get state(){return displayed},get version(){return '2026.12.30-sync.2'}};
})();
