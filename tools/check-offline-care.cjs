const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('../.tools/preview/node_modules/playwright');
const uid='a3000000-0000-4000-8000-000000000001',other='b3000000-0000-4000-8000-000000000002';
const user=id=>({id,aud:'authenticated',role:'authenticated',email:id===uid?'owner@example.test':'other@example.test',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()});
const token=id=>[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:id,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+3600,session_id:'c3000000-0000-4000-8000-000000000003'})).toString('base64url'),Buffer.from('test-only-signature').toString('base64url')].join('.');
const session=id=>({access_token:token(id),refresh_token:'test-refresh',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user:user(id)});
const initial=()=>({pet:{id:'pet-one',name:'Барни',animal:'🐶'},pets:[{id:'pet-one',name:'Барни',animal:'🐶'}],activePetId:'pet-one',healthRecords:[],reminders:[],completedTasks:[],activityHistory:[],assistantConversation:[],storyProjects:[],legacyPetsImported:true,preferences:{onboardingDismissed:true}});
function zipEntries(buffer){const result=[];let cursor=0;while(buffer.readUInt32LE(cursor)===0x04034b50){const size=buffer.readUInt32LE(cursor+18),length=buffer.readUInt16LE(cursor+26),extra=buffer.readUInt16LE(cursor+28),name=buffer.subarray(cursor+30,cursor+30+length).toString('utf8'),start=cursor+30+length+extra;result.push({name,bytes:buffer.subarray(start,start+size)});cursor=start+size;}assert.equal(buffer.readUInt32LE(cursor),0x02014b50);return result;}
(async()=>{
 const root=path.resolve(__dirname,'..'),profiles=new Map([[uid,{data:initial(),revision:1}],[other,{data:{...initial(),pets:[{id:'pet-other',name:'Other private'}],pet:{id:'pet-other',name:'Other private'},activePetId:'pet-other'},revision:1}]]),documents=[],objects=new Map(),reports=[],events=[];
 let available=true,consent=false,deleted=false,holdSync=false,releaseSync=null,recoveryRequests=0,holdDocument=false,releaseDocument=null,revoked=false;
 const sharedMembers=[{owner_id:other,member_id:uid,pet_id:'pet-other'}],collars=[],invitations=[];
 if(process.argv.includes('--dogs')){
  const data=profiles.get(uid).data;
  data.pets.push({id:'older-dog',name:'Рэй',animal:'🐕',breed:'Корги',dogModel:'corgi',birthDate:'2025-03-10'});
  data.healthRecords.push({id:'visit',petId:'older-dog',name:'Осмотр',date:'2025-10-10'});
 }
 if(process.argv.includes('--clinic-connections')){
  profiles.get(uid).data.healthRecords.push({id:'previous-clinic-visit',petId:'pet-one',type:'Ветеринар',
   date:'2026-11-12',name:'Ранее полученный приём',clinic:'Тестовая клиника',source:{kind:'clinic-connection'}});
 }
 profiles.get(other).data.pets.push({id:'pet-b-private',name:'Never shared'});
 profiles.get(other).data.healthRecords=[{id:'b-allowed',petId:'pet-other',name:'Shared visit',date:'2026-11-04'},{id:'b-private',petId:'pet-b-private',name:'Never shared visit',date:'2026-11-04'}];
 const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname;const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(error,bytes)=>{if(error)return res.writeHead(404).end();res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'});res.end(bytes)})});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']});
 try{
  const mobile=process.argv.includes('--map-mobile')?{isMobile:true,hasTouch:true,userAgent:process.argv.includes('--iphone')?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1':'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36'}:{};
  const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Moscow',...mobile}),errors=[];
  const phoneSync=process.argv.includes('--phone-sync'),routed=[];
  const autoRecover=process.argv.includes('--auto-recover');
  const recovery=autoRecover||process.argv.includes('--domain-recovery');
  const compact=process.argv.includes('--compact-sync'),offsets=[],writes=[];
  if(compact){
    profiles.get(uid).data.largeField='Питомец 🐕'.repeat(2600);
    profiles.get(uid).data.obsolete=true;
  }
  let profileReads=0,passwordCalls=0,assistantCalls=0,readMode='interrupted';
  const assistantRequests=[];
  // Inject faults after dispatch, for both the primary and recovery hosts.
  let failRevision=null,deltaReply=null,failWrite=false;
  context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
  await context.addInitScript(({auth,uid})=>{try{if(!localStorage.getItem('test-seeded')){localStorage.setItem('sb-qexiyikdmdbdxgusqnee-auth-token',JSON.stringify(auth));localStorage.setItem('test-seeded','yes');}}catch{}window.print=()=>{window.testPrintCalls=(window.testPrintCalls||0)+1};},{auth:session(uid),uid});
  await context.route(/^https:\/\/qexiyikdmdbdxgusqnee(?:\.(?:storage|functions))?\.supabase\.co\//,async route=>{
   if(!available)return route.abort('internetdisconnected');
   const request=route.request();
   let url=new URL(request.url()),method=request.method();
   const secondary=url.host.includes('.functions.');
   const fromApi=secondary?{'X-PetCare-Source':'api','Access-Control-Expose-Headers':'X-PetCare-Source'}:{};
   const reply=(data,status=200,headers={})=>route.fulfill({status,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*',...fromApi,...headers},body:data==null?'':JSON.stringify(data)});
   if(method==='OPTIONS')return reply(null,204,{'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, POST, PATCH, DELETE, PUT'});
   let actor=uid;try{actor=JSON.parse(Buffer.from(request.headers().authorization.split(' ')[1].split('.')[1],'base64url')).sub}catch{}
   let body={};try{body=request.postDataJSON()||{}}catch{}
   if(secondary && url.pathname==='/petcare-sync'){
    if(method==='GET')return phoneSync?reply({service:'petcare-sync'}):route.abort('internetdisconnected');
    assert.equal(method,'POST');
    routed.push(body.path);
    url=new URL('/'+body.path,url.origin);method=body.method;body=body.body||{};
   }else if(secondary)url.pathname='/functions/v1'+url.pathname.slice(1);
   if(failRevision && url.pathname==='/rest/v1/petcare_data' && url.searchParams.get('select')==='revision'){
    const fault=failRevision;failRevision=null;
    return fault==='empty'?reply([]):route.abort('timedout');
   }
   if(deltaReply && url.pathname==='/rest/v1/rpc/petcare_profile_updates'){
    const answer=deltaReply;deltaReply=null;return reply(answer(body));
   }
   if(failWrite && url.pathname==='/rest/v1/rpc/petcare_sync_delta'){failWrite=false;return reply({},503);}
   if(url.pathname==='/auth/v1/user')return reply(user(actor));
   if(url.pathname==='/auth/v1/token'){passwordCalls++;return reply({...session(actor)});}
   if(url.pathname==='/auth/v1/logout')return reply(null,204);
   if(url.pathname==='/auth/v1/recover'){recoveryRequests++;return reply({});}
   if(url.pathname==='/auth/v1/signup')return reply(session('c3000000-0000-4000-8000-000000000003'));
   if(url.pathname==='/rest/v1/rpc/petcare_profile_updates'){
    const {revision,data}=profiles.get(actor);
    if(compact && revision===2 && body.p_since===1)
      return reply({revision,base:1,changes:{healthRecords:data.healthRecords,signature:data.signature},removed:['obsolete']});
    return reply({full:true});
   }
   if(url.pathname==='/rest/v1/rpc/petcare_profile_part'){
    if(recovery)return reply({},503);
    const {revision,data}=profiles.get(actor),offset=body.p_offset;
    offsets.push(offset);
    if(compact && offsets.length===2)return route.abort('timedout');
    if(body.p_revision!==null && body.p_revision!==revision)return reply({conflict:true,revision});
    const bytes=Buffer.from(JSON.stringify(data));
    return reply({revision,offset,size:bytes.length,part:bytes.subarray(offset,offset+6144).toString('base64')});
   }
   if(url.pathname==='/rest/v1/rpc/petcare_sync_delta'){
    if(holdSync){holdSync=false;await new Promise(resolve=>{releaseSync=resolve;});}
    writes.push(body);
    const old=profiles.get(actor)||{data:{},revision:0};
    if(old.revision!==body.p_revision)return reply({revision:old.revision,conflict:true});
    const data={...old.data,...body.p_changes};
    for(const key of body.p_removed)delete data[key];
    const corrections=compact?{signature:'Владелец'}:{};
    Object.assign(data,corrections);
    const revision=old.revision+(JSON.stringify(old.data)!==JSON.stringify(data)?1:0);
    profiles.set(actor,{data,revision});
    if(compact && writes.length===1)return route.abort('timedout');
    return reply({revision,corrections,removed:[],conflict:false});
   }
   if(url.pathname==='/rest/v1/rpc/petcare_sync_profile'){
    if(holdSync){holdSync=false;await new Promise(resolve=>{releaseSync=resolve;});}
    const old=profiles.get(actor)||{data:{},revision:0};if(old.revision!==body.p_revision)return reply({...old,conflict:true});
    const next={data:body.p_data,revision:old.revision+1};profiles.set(actor,next);return reply({...next,conflict:false});
   }
   if(url.pathname==='/rest/v1/rpc/petcare_family_roster'){
    return reply(sharedMembers.filter(m=>[m.owner_id,m.member_id].includes(actor)).map(m=>({
     owner_id:m.owner_id,pet_id:m.pet_id,owner_name:profiles.get(m.owner_id).data.ownerProfile?.name,
     pet_name:profiles.get(m.owner_id).data.pets.find(p=>p.id===m.pet_id)?.name,
     members:[{member_id:m.member_id,self:m.member_id===actor,name:profiles.get(m.member_id).data.ownerProfile?.name}]
    })));
   }
   if(url.pathname==='/rest/v1/rpc/petcare_care_profile'){
    if(!sharedMembers.some(m=>m.owner_id===body.p_owner&&m.member_id===actor&&m.pet_id===body.p_pet))return reply({code:'42501',message:'Access denied'},403);
    const profile=profiles.get(body.p_owner);
    const keys=['healthRecords','reminders','medicationCourses','medicationIntakes','completedTasks','activityHistory'];
    const visible=(key,r)=>r.petId===body.p_pet&&(key!=='activityHistory'||['task','reminder'].includes(r.kind));
    if(body.p_data){if(profile.revision!==body.p_revision)return reply({conflict:true,revision:profile.revision});const next=body.p_data;profile.data.pets=profile.data.pets.map(p=>p.id===body.p_pet?next.pet:p);if(profile.data.activePetId===body.p_pet)profile.data.pet=next.pet;for(const key of keys)profile.data[key]=[...(profile.data[key]||[]).filter(r=>!visible(key,r)),...(next[key]||[])];profile.revision++;}
    const data={pet:profile.data.pets.find(p=>p.id===body.p_pet)};for(const key of keys)data[key]=(profile.data[key]||[]).filter(r=>visible(key,r));return reply({conflict:false,data,revision:profile.revision});
   }
   if(compact && url.pathname==='/rest/v1/petcare_data' && url.searchParams.get('select')==='data,revision')return route.abort('timedout');
   if(recovery && url.pathname==='/rest/v1/petcare_data' && url.searchParams.get('select')==='data,revision'){
    profileReads++;
    if(readMode==='denied')return reply({},403);
    if(readMode==='interrupted' && profileReads===1)return route.abort('timedout');
    if(readMode==='interrupted' && profileReads===2)return reply({},503);
   }
   if(url.pathname==='/rest/v1/petcare_data')return revoked?reply({code:'42501',message:'Authentication required'},403):reply(profiles.has(actor)?[profiles.get(actor)]:[]);
   if(url.pathname==='/rest/v1/petcare_documents'){
    if(method==='PATCH'&&holdDocument){holdDocument=false;await new Promise(resolve=>{releaseDocument=resolve;});}
    const id=url.searchParams.get('id')?.replace('eq.',''),pet=url.searchParams.get('pet_id')?.replace('eq.','');
    const matches=r=>r.user_id===actor&&(!id||r.id===id)&&(!pet||r.pet_id===pet);
    if(method==='POST'){const rows=Array.isArray(body)?body:[body];for(const row of rows)if(!documents.some(r=>r.id===row.id))documents.push({...row,revision:1,deleted_at:null});return reply(rows,201);}
    if(method==='PATCH'){const revision=url.searchParams.get('revision')?.replace('eq.','');const updated=documents.filter(r=>matches(r)&&(!revision||r.revision===Number(revision))&&(!url.searchParams.has('deleted_at')||r.deleted_at===null));updated.forEach(r=>Object.assign(r,body,{revision:r.revision+1}));return reply(updated);}
    const found=documents.filter(matches);return reply(request.headers().accept?.includes('vnd.pgrst.object')?found[0]||null:found);
   }
   if(url.pathname==='/rest/v1/pets')return reply([]);
   if(url.pathname==='/rest/v1/rpc/petcare_upload_receipt'){
    const file=objects.get(body.p_bucket+'/'+body.p_path);
    if(!body.p_path.startsWith(actor+'/'))return reply({message:'foreign file'},403);
    if(!file)return reply('missing');
    if(file.length!==body.p_bytes)return reply('conflict');
    return reply(documents.some(d=>d.id===body.p_document_id && d.storage_path===body.p_path && d.user_id===actor)?'saved':'stored');
   }
   if(url.pathname.startsWith('/rest/v1/rpc/'))return reply(url.pathname.includes('consume')?{allowed:true}:false);
   if(url.pathname.startsWith('/storage/v1/object/')){
    let name=decodeURIComponent(url.pathname.replace('/storage/v1/object/','').replace(/^authenticated\//,''));
    if(method==='POST'){
     let blob=new Blob([request.postDataBuffer()]);if(request.headers()['content-type']?.startsWith('multipart/form-data')){const form=await new Request('http://test.invalid',{method:'POST',headers:{'Content-Type':request.headers()['content-type']},body:request.postDataBuffer()}).formData();for(const item of form.values())if(typeof item!=='string'){blob=item;break;}}
     objects.set(name,Buffer.from(await blob.arrayBuffer()));return reply({Key:name},200);
    }
    if(!objects.has(name))return reply({message:'not found'},404);
    return route.fulfill({status:200,headers:{'Content-Type':name.endsWith('.png')?'image/png':'application/pdf','Access-Control-Allow-Origin':'*'},body:objects.get(name)});
   }
   if(url.pathname==='/functions/v1/petcare-assistant'){
    assistantCalls++;
    assistantRequests.push(body.action);
    if(recovery && assistantCalls===1 && body.action==='profile-status')return reply({},503);
    return reply({profileContext:{source:'account',petId:body.petId,petName:'Барни',availableEntries:0,signature:'revision-'+profiles.get(actor).revision},answer:'Тестовый ответ'});
   }
   if(url.pathname==='/functions/v1/petcare-platform'){
    if(body.action==='collar-get')return reply(collars.find(c=>c.user_id===actor&&c.pet_id===body.petId&&!c.revoked_at)||{});
    if(body.action==='collar-save'){let c=collars.find(c=>c.user_id===actor&&c.pet_id===body.petId);if(!c){c={id:'collar-'+collars.length,user_id:actor,pet_id:body.petId};collars.push(c);}Object.assign(c,{card:body.card,token_hash:body.tokenHash,revoked_at:null});return reply({id:c.id});}
    if(body.action==='collar-revoke'){const c=collars.find(c=>c.user_id===actor&&c.pet_id===body.petId);if(c)c.revoked_at=new Date().toISOString();return reply({ok:true});}
    if(body.action==='collar-view'){const hash=require('node:crypto').createHash('sha256').update(body.token||'').digest('hex'),c=collars.find(c=>c.token_hash===hash&&!c.revoked_at);return c?reply({card:c.card}):reply({error:'card_unavailable'},404);}
    if(body.action==='analytics-status')return reply({enabled:consent});
    if(body.action==='analytics-consent'){consent=body.enabled;return reply({ok:true});}
    if(body.action==='analytics-event'){events.push(body);return reply({ok:true});}
    if(body.action==='care-list')return reply({memberships:sharedMembers.filter(m=>m.owner_id===actor||m.member_id===actor),invites:[]});
    if(body.action==='care-invite'){invitations.push({owner_id:actor,pet_id:body.petId,hash:body.tokenHash});return reply({ok:true});}
    if(body.action==='care-accept'){
      const hash=require('node:crypto').createHash('sha256').update(body.token).digest('hex');
      const i=invitations.findIndex(invite=>invite.hash===hash&&invite.owner_id!==actor);
      if(i<0)return reply({error:'invite_unavailable'},404);
      const {owner_id,pet_id}=invitations.splice(i,1)[0];sharedMembers.push({owner_id,pet_id,member_id:actor});return reply({ok:true});
    }
    if(body.action==='care-revoke'){
      const i=sharedMembers.findIndex(m=>m.owner_id===actor&&m.pet_id===body.petId&&m.member_id===body.memberId);
      if(i>=0)sharedMembers.splice(i,1);return reply({ok:true});
    }
    if(body.action==='share-list')return reply([]);
    if(body.action?.startsWith('clinic-'))throw Error('Unexpected request from retired clinic import UI');
    if(body.action==='support'){
     if(!reports.some(row=>row.id===body.id))reports.push({...body,actor});
     return reply({id:body.id,created_at:new Date().toISOString()});
    }
    if(body.action==='support-history'){
     const canReview=actor===uid,staff=body.scope==='inbox';
     if(staff&&!canReview)return reply({error:'forbidden'},403);
     if(body.scope==='access')return reply({canReview});
     const items=reports.filter(row=>staff||row.actor===actor).filter(row=>!body.search||row.id.startsWith(body.search)||row.message.includes(body.search))
       .map(({id,message,topic,diagnostics})=>({id,message,topic,createdAt:new Date().toISOString(),diagnostics:staff?diagnostics:null})).reverse();
     return reply({items:items.slice(body.offset,body.offset+20),canReview,more:items.length>body.offset+20});
    }
    if(body.action==='export-manifest')return reply({format:'petcare-export-v1',profile:profiles.get(actor),documents,files:[...objects.keys()].map(name=>({bucket_id:name.split('/')[0],name:name.split('/').slice(1).join('/')})),backups:[]});
    if(body.action==='export-file'){const bytes=objects.get(body.bucket+'/'+body.path);return route.fulfill({status:200,headers:{'Content-Type':'application/octet-stream','Access-Control-Allow-Origin':'*'},body:bytes});}
    if(body.action==='backups')return reply([]);
    if(body.action==='deleted-documents')return reply(documents.filter(d=>d.deleted_at));
    if(body.action==='restore-document'){documents.find(d=>d.id===body.id).deleted_at=null;return reply({ok:true});}
    if(body.action==='delete-account'){deleted=true;profiles.delete(actor);return reply({ok:true});}
    if(body.action==='trash-files')return reply({ok:true});
    return reply({error:'unhandled '+body.action},400);
   }
   return reply({error:'unhandled '+url.pathname},404);
  });
  // Do not open a real socket with simulated credentials in any scenario.
  await context.routeWebSocket('**/realtime/v1/websocket**',()=>{});
  const page=await context.newPage();page.on('dialog',dialog=>dialog.accept());
  const base=`http://127.0.0.1:${server.address().port}`;
  if(phoneSync || process.argv.includes('--media-sync') || process.argv.includes('--transfer')){
    await context.route('https://my-petcare.ru/**',async route=>{
      const url=new URL(route.request().url());
      await route.fulfill({response:await route.fetch({url:base+url.pathname+url.search})});
    });
    await context.route('https://stormman745.github.io/manifest.webmanifest*',route=>
      route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},body:''}));
    await page.goto('https://my-petcare.ru/');
  }else await page.goto(base);
  if(recovery){
    const retry=page.locator('#retryProfileButton');
    await retry.waitFor({timeout:6000});
    assert.equal(profileReads,2);
    assert.equal(profiles.get(uid).revision,1);
    assert.equal(await page.evaluate(async id=>PetCareSync.get('profiles',id),uid),undefined);
    assert.equal(await page.evaluate(()=>activeUserId),null);
    if(autoRecover){
      assert.equal(await page.evaluate(()=>navigator.onLine),true);
      await page.waitForFunction(()=>activeUserId && PetCareSync.state.phase==='saved',null,{timeout:10000});
      assert.equal(await page.evaluate(()=>appData.pet.id),'pet-one');
      assert.equal(profileReads,3);
      assert.equal(passwordCalls,0);
      // A retry scheduled for a former account must not interrupt typing.
      await page.evaluate(async id=>{await logoutUser();await PetCareSync.purge(id)},uid);
      profileReads=0;
      await page.locator('#loginEmail').fill('owner@example.test');
      await page.locator('#loginPassword').fill('test-only-password');
      await page.locator('#loginButton').click();
      await retry.waitFor({timeout:6000});
      await page.locator('#loginEmail').fill('other@example.test');
      await page.locator('#loginEmail').blur();
      await page.waitForTimeout(5400);
      assert.equal(await page.locator('#loginEmail').inputValue(),'other@example.test');
      assert.equal(profileReads,2);
      assert.equal(passwordCalls,1);
      assert.deepEqual(errors,[]);
      console.log('PASS: first download resumes while still online, no password replay or interruption of an edited login.');
      return;
    }
    await page.locator('#loginEmail').fill('other@example.test');
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    assert(await retry.isVisible(),'An edited login must not be interrupted by reconnect');
    await page.locator('#loginEmail').fill('');
    await context.setOffline(true);
    await context.setOffline(false);
  }
  await page.waitForFunction(()=>window.PetCareCare&&activeUserId&&document.getElementById('homePage').style.display==='block');
  await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
  if(process.argv.includes('--media-sync')){
    page.setDefaultTimeout(16000);
    const part=6*1024*1024, size=part+320001;
    const target='petcare-stories/'+uid+'/winter/movie.webm';
    const make=offset=>offset===0?Buffer.alloc(part,7):Buffer.alloc(size-part,13);
    const offsets=[],chunks=[];
    const until=async condition=>{
      const end=Date.now()+14000;
      do {if(await page.evaluate(condition,part))return;await page.waitForTimeout(70);}while(Date.now()<end);
      throw new Error('Pending media: '+JSON.stringify(await page.evaluate(async()=>(await PetCareSync.all('outbox',activeUserId)).map(j=>[j.type,j.resume?.offset,j.errorCode])))+' offsets='+offsets);
    };
    const saved=()=>until(async()=>!await PetCareFiles.pending() && document.getElementById('syncStatusBar').dataset.phase==='saved');
    let interrupt=true,starts=0,probes=0,bytes=0;
    await context.route('**/storage/v1/upload/resumable**',async r=>{
      const req=r.request(),method=req.method(),headers=req.headers();
      const reply=(status,extra={})=>r.fulfill({status,headers:{
        'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'HEAD, POST, PATCH',
        'Access-Control-Allow-Headers':'*','Access-Control-Expose-Headers':'Location, Upload-Offset, Upload-Length',
        'Tus-Resumable':'1.0.0',...extra}});
      if(method==='OPTIONS')return reply(204);
      assert.equal(JSON.parse(Buffer.from(headers.authorization.split('.')[1],'base64url')).sub,uid);
      assert.equal(headers['tus-resumable'],'1.0.0');
      if(method==='POST'){
        starts++;
        assert.equal(headers['x-upsert'],'false');
        assert.equal(Number(headers['upload-length']),size);
        const metadata=Object.fromEntries(headers['upload-metadata'].split(',').map(p=>{const [key,value]=p.split(' ');return [key,Buffer.from(value,'base64').toString()]}));
        assert.equal(metadata.bucketName+'/'+metadata.objectName,target);
        assert.equal(metadata.contentType,'video/webm');
        return reply(201,{Location:req.url()+'/test-checkpoint'});
      }
      if(method==='HEAD'){probes++;return reply(200,{'Upload-Offset':String(bytes),'Upload-Length':String(size)})}
      assert.equal(method,'PATCH');
      const start=Number(headers['upload-offset']);
      offsets.push(start);
      assert.equal(start,bytes);
      if(start && interrupt)return r.abort('failed');
      const chunk=req.postDataBuffer();
      assert(chunk && chunk.equals(make(start)),'The bytes in this part must match the original exactly');
      chunks.push(chunk);bytes+=chunk.length;
      if(bytes===size)objects.set(target,Buffer.concat(chunks));
      return reply(204,{'Upload-Offset':String(bytes)});
    });
    await page.evaluate(async({part,size,uid})=>{
      const file=new Uint8Array(size);file.fill(7,0,part);file.fill(13,part);
      await PetCareFiles.upload('petcare-stories',uid+'/winter/movie.webm',new Blob([file],{type:'video/webm;codecs=vp8,opus'}));
    },{part,size,uid});
    await until(async part=>(await PetCareSync.all('outbox',activeUserId)).some(j=>j.resume?.offset===part&&j.errorCode==='transfer_interrupted'));
    assert.equal(bytes,part);assert.notEqual(await page.locator('#syncStatusBar').getAttribute('data-phase'),'saved');
    interrupt=false;
    await page.reload();
    await page.waitForFunction(()=>window.PetCareCare&&activeUserId);
    await saved();
    assert.equal(starts,1);assert(probes>=1);assert.equal(offsets.filter(n=>!n).length,1);
    assert.equal(objects.get(target).length,size);
    // Both object endpoints fail. The authenticated fallback is create-only,
    // with an independent receipt, and must not retry a successful write.
    let redirects=0,blocked=0;
    await page.route('**/storage/v1/object/**',r=>{if(r.request().method()==='POST'){blocked++;return r.abort('failed')}return r.fallback()});
    const key='petcare-documents/'+uid+'/scan/original.pdf';
    await page.route('**/petcare-sync',r=>{
      const req=r.request(),h=req.headers();
      if(!h['x-petcare-object'])return r.fallback();
      assert.equal(h['x-petcare-object'],key);assert.equal(h['content-type'],'application/pdf');
      assert(!objects.has(key));redirects++;
      objects.set(key,req.postDataBuffer());
      return r.fulfill({status:200,json:{Key:key},headers:{'Access-Control-Allow-Origin':'*','X-PetCare-Source':'storage','Access-Control-Expose-Headers':'X-PetCare-Source'}});
    });
    await page.evaluate(async uid=>{
      const row={id:'scan',user_id:uid,pet_id:'pet-one',title:'Пример',file_name:'doc.pdf',file_size:8,mime_type:'application/pdf',storage_path:uid+'/scan/original.pdf'};
      await PetCareFiles.putDocument(row,new Blob(['original'],{type:row.mime_type}));
    },uid);
    await saved();
    assert.equal(blocked,2);
    assert.equal(redirects,1);
    assert.equal(objects.get(key).toString(),'original');
    assert.equal(documents.filter(d=>d.id==='scan').length,1);
    assert.deepEqual(errors,[]);
    console.log('PASS: 6 MiB + 320001 byte video, interrupted PATCH, restart, server offset, verified bytes, PDF via independent route after both storage hosts failed.');
    return;
  }
  if(phoneSync){
    page.setDefaultTimeout(11000);
    const saved=()=>page.waitForFunction(()=>PetCareSync.state.phase==='saved' && document.getElementById('syncStatusBar').dataset.phase==='saved');
    await saved();
    const dropped=[],storage=[];
    await page.route('**/rest/v1/**',r=>{dropped.push(new URL(r.request().url()).pathname);return r.abort('failed')});
    await page.route('**/storage/v1/object/**',r=>{
      const req=r.request();
      if(available && req.method()==='POST')storage.push(new URL(req.url()).host);
      return req.url().includes('.storage.')?r.fallback():r.abort('failed');
    });
    const first=await page.evaluate(async()=>{
      appData.healthRecords.push({id:'local-phone',petId:getActivePetKey(),name:'Дома'});
      await saveData();
      return (await PetCareSync.get('profiles',activeUserId)).pending;
    });
    assert(first);
    await saved();
    assert(dropped.some(s=>s.endsWith('petcare_sync_delta')));
    assert.equal(profiles.get(uid).data.healthRecords.filter(item=>item.id==='local-phone').length,1);
    assert.equal(routed.filter(p=>p.endsWith('petcare_sync_delta')).length,1);
    assert(routed.some(p=>p.startsWith('rest/v1/petcare_data?select=revision')));
    // Session renewal can use this project's fallback. Passwords cannot.
    await page.evaluate(async()=>{
      const session=await supabaseClient.auth.refreshSession();
      if(session.error)throw session.error;
    });
    assert(routed.includes('auth/v1/token?grant_type=refresh_token'));
    const calls=routed.length;
    await page.evaluate(()=>petCareFetch(SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',body:'{}'}));
    assert(!routed.slice(calls).some(p=>p.includes('password')));
    // Switching networks while the WebView thinks it is offline. Keep the
    // pending profile and original through a reload and then wake the app.
    available=false;
    await context.setOffline(true);
    await page.evaluate(async uid=>{
      appData.reminders.push({id:'phone-walk',petId:getActivePetKey(),name:'Прогулка'});
      await saveOnDevice();
      const row={id:'mobile',user_id:uid,pet_id:'pet-one',title:'Осмотр',file_name:'mobile.pdf',file_size:8,mime_type:'application/pdf',storage_path:uid+'/mobile/original.pdf'};
      await PetCareFiles.putDocument(row,new Blob(['original'],{type:row.mime_type}));
    },uid);
    assert.equal(await page.evaluate(()=>PetCareFiles.pending()),1);
    await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false}));
    await context.setOffline(false);
    await page.reload();
    await page.waitForFunction(()=>window.PetCareCare&&activeUserId&&appData.reminders.some(r=>r.id==='phone-walk'));
    assert.equal(await page.evaluate(()=>PetCareFiles.pending()),1);
    assert.equal(await page.evaluate(()=>PetCareSync.state.phase),'offline');
    available=true;
    await page.locator('#syncStatusBar [data-care="sync-retry"]').evaluate(b=>b.click());
    await saved();
    assert.equal(await page.evaluate(()=>PetCareFiles.pending()),0);
    assert.equal(profiles.get(uid).data.reminders.filter(r=>r.id==='phone-walk').length,1);
    assert.equal(documents.filter(row=>row.id==='mobile').length,1);
    assert.equal(objects.get('petcare-documents/'+uid+'/mobile/original.pdf').toString(),'original');
    assert(storage.some(s=>s.includes('.storage.')));
    assert(routed.includes('rest/v1/petcare_documents'));
    await page.evaluate(async()=>{
      for(const type of ['focus','pageshow','petcare:native-resume'])window.dispatchEvent(new Event(type));
    });
    await page.waitForTimeout(500);
    assert.equal(storage.filter(s=>s.includes('.storage.')).length,1);
    // A failure checking a previously queued original must not prevent a
    // create-only upload. A duplicate cannot be acknowledged without proof.
    await page.evaluate(async uid=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});
      const original=PetCareSync.request;
      PetCareSync.request=async(...args)=>{
        if(args[1].endsWith('petcare_upload_receipt'))throw new TypeError('network');
        return original(...args);
      };
      const path=uid+'/unconfirmed/phone.jpg';
      await PetCareFiles.recoverOriginal({bucket:'petcare-stories',path,blob:new Blob(['photo'],{type:'image/jpeg'})},uid);
      await PetCareFiles.flush();
    },uid);
    await saved();
    assert.equal(objects.get('petcare-stories/'+uid+'/unconfirmed/phone.jpg')?.toString(),'photo');
    assert.deepEqual(errors,[]);
    console.log('PASS: blocked primary route, SDK renewal, local restart, stale offline signal, original PDF, profile, wake and no duplicates.');
    return;
  }
  if(process.argv.includes('--transfer')){
    page.setDefaultTimeout(7500);
    const link=page.locator('#transferNotice a');
    await link.waitFor({state:'visible'});
    assert.equal(await link.getAttribute('href'),'https://stormman745.github.io/?start=github');
    const direct=[],primary=[];
    let block=true,dependentEdits=0;
    await page.route('**/storage/v1/object/**',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(request.method()==='POST'){
        const storage=url.host.includes('.storage.');
        (storage?direct:primary).push(url.pathname);
        if(block && url.pathname.includes('/first/'))return route.fulfill({status:403,json:{message:'Access denied',statusCode:'403'},headers:{'Access-Control-Allow-Origin':'*'}});
        if(!storage && url.pathname.includes('/second/'))return route.abort('timedout');
      }
      await route.fallback();
    });
    page.on('request',req=>{if(req.url().includes('petcare_documents')&&req.method()==='PATCH')dependentEdits++});
    await context.setOffline(true);
    await link.waitFor({state:'detached'});
    await page.evaluate(async uid=>{
      for(const id of ['first','second']){
        const row={id,user_id:uid,pet_id:'pet-one',title:id,file_name:id+'.pdf',file_size:('bytes-'+id).length,mime_type:'application/pdf',storage_path:uid+'/'+id+'/original.pdf'};
        await PetCareFiles.putDocument(row,new Blob(['bytes-'+id],{type:row.mime_type}));
        if(id==='first')await PetCareFiles.editDocument(row,{title:'Новая версия'});
      }
    },uid);
    await context.setOffline(false);
    await page.waitForFunction(()=>document.getElementById('fileQueueStatus').textContent.endsWith('· 2') &&
      document.getElementById('syncStatusBar').dataset.phase==='error',null,{timeout:8500});
    assert.equal(await page.evaluate(()=>PetCareFiles.pending()),2);
    assert.equal(dependentEdits,0);
    assert.deepEqual(documents.map(d=>d.id),['second']);
    assert.equal(objects.get('petcare-documents/'+uid+'/second/original.pdf')?.toString(),'bytes-second');
    assert(primary.some(p=>p.includes('/first/')));
    assert.equal(direct.length,1);
    assert(direct[0].includes('/second/'));
    assert.equal(await link.count(),0);
    await page.evaluate(()=>PetCareCare.openPrivacy());
    await page.locator('[data-care="show-pending"]').click();
    await page.locator('#carePendingOperations').getByText('Хранилище отказало',{exact:false}).waitFor();
    const download=page.waitForEvent('download');
    await page.locator('#carePendingOperations [data-care="export-local-archive"]').click();
    const zip=new Map(zipEntries(fs.readFileSync(await (await download).path())).map(e=>[e.name,e.bytes]));
    assert.equal(zip.get('cached/petcare-documents/'+uid+'/first/original.pdf')?.toString(),'bytes-first');
    assert.equal(JSON.parse(zip.get('device.json')).pendingOperations.length,2);
    block=false;
    await page.locator('#carePendingOperations [data-care="retry-files"]').click();
    await link.waitFor({state:'attached'});
    assert.equal(await page.evaluate(()=>PetCareFiles.pending()),0);
    assert.equal(documents.find(d=>d.id==='first').title,'Новая версия');
    assert.equal(documents.length,2);
    assert.equal(dependentEdits,1);
    // The domains do not share cookies, IndexedDB or the service worker.
    await context.route('https://stormman745.github.io/**',async route=>{
      const url=new URL(route.request().url());
      if(url.pathname==='/manifest.webmanifest')return route.fallback();
      await route.fulfill({response:await route.fetch({url:base+url.pathname+url.search})});
    });
    const incoming=await context.newPage();
    incoming.setDefaultTimeout(7500);
    await incoming.goto('https://stormman745.github.io/');
    await incoming.waitForFunction(()=>window.PetCareSync?.state.phase==='saved');
    assert.equal(await incoming.locator('#transferNotice').count(),0);
    await incoming.evaluate(()=>PetCareCare.openPrivacy());
    const recovery=incoming.locator('details').filter({has:incoming.locator('#deviceCopyPicker')});
    await recovery.locator('summary').click();
    const choose=buffer=>incoming.locator('#deviceCopyPicker').setInputFiles({name:'PetCare-device.zip',mimeType:'application/zip',buffer});
    const add=recovery.getByRole('button',{name:'Добавить в очередь'});
    const docId='34806366-e5e0-421c-a9ca-ab942e32dd7c';
    const original='%PDF-1.6 test original';
    await context.setOffline(true);
    await page.evaluate(async({uid,docId,original})=>{
      const row={id:docId,user_id:uid,pet_id:'pet-one',title:'Тест',category:'other',document_date:'2026-03-04',
        file_name:'file.pdf',file_size:original.length,mime_type:'application/pdf',storage_path:uid+'/'+docId+'/original.pdf'};
      await PetCareFiles.putDocument(row,new Blob([original],{type:row.mime_type}));
      await PetCareFiles.editDocument(row,{title:'Новый заголовок'});
    },{uid,docId,original});
    const archive=page.waitForEvent('download');
    await page.locator('#privacyPage [data-care="export-local-archive"]').first().click();
    const backup=fs.readFileSync(await (await archive).path());
    const damaged=Buffer.from(backup);
    assert(damaged.indexOf(original)>0);
    damaged[damaged.indexOf(original)]^=1;
    await choose(damaged);
    await recovery.getByText('Не удалось прочитать',{exact:false}).waitFor();
    assert.equal(await add.count(),0);
    await choose(backup);
    await add.waitFor();
    assert.equal(await incoming.evaluate(()=>PetCareFiles.pending()),0);
    await add.click();
    await recovery.getByText('Добавлено в очередь · 1',{exact:false}).waitFor();
    await choose(backup);
    await add.click();
    await recovery.getByText('Уже на устройстве · 1',{exact:false}).waitFor();
    assert.equal(await incoming.evaluate(()=>PetCareFiles.pending()),1);
    // Simulate the original device going to sleep without a server response.
    await page.close();
    const fileKey='petcare-documents/'+uid+'/'+docId+'/original.pdf';
    objects.set(fileKey,Buffer.from(original));
    let uploads=0;
    incoming.on('request',req=>{if(req.url().endsWith(fileKey) && req.method()==='POST')uploads++});
    await context.setOffline(false);
    await incoming.waitForFunction(()=>document.querySelector('#syncStatusBar').dataset.phase==='saved' && !document.getElementById('fileQueueStatus').textContent);
    assert.equal(await incoming.evaluate(()=>PetCareFiles.pending()),0);
    assert.equal(documents.find(d=>d.id===docId)?.title,'Новый заголовок');
    assert.equal(uploads,0,'The original already exists, send metadata only');
    await incoming.evaluate(auth=>localStorage.setItem(AUTH_STORAGE_KEY,JSON.stringify(auth)),session(other));
    await incoming.reload();
    await incoming.waitForFunction(id=>activeUserId===id && PetCareSync.state.phase==='saved',other);
    await incoming.evaluate(()=>PetCareCare.openPrivacy());
    await recovery.locator('summary').click();
    await choose(backup);
    await recovery.getByText('другому аккаунту',{exact:false}).waitFor();
    assert.equal(await add.count(),0);
    assert.equal(await incoming.evaluate(()=>PetCareFiles.pending()),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: offline documents, retry via same project, isolated 403, dependent edit order, ZIP integrity and account isolation, two-origin transfer, no duplicates after a lost receipt.');
    return;
  }
  if(process.argv.includes('--care-ui')){
    page.setDefaultTimeout(7500);
    await page.emulateMedia({reducedMotion:'reduce'});
    const el=css=>page.locator(css);
    const dates=await page.evaluate(()=>{
      const key=getActivePetKey(),today=new Date();
      const day=i=>getLocalDateInputValue(new Date(today.getFullYear(),today.getMonth(),today.getDate()+i));
      const row=(id,time,date,options={})=>({id,petId:key,name:'Событие '+id,type:'Уход',repeat:'once',date,time,...options});
      appData.reminders=[
        row(1,'20:00',day(0)),row(2,'14:00',day(0),{completed:true}),
        row(3,'10:00',day(0)),row(4,'08:00',day(0),{petId:'another'}),
        row(5,'15:00',day(-1)),row(6,'',day(0)),
        row(7,'12:00',day(-7),{repeat:'weekly',completedForDate:day(0),endDate:day(9)}),
        row(8,'19:00',day(-1),{repeat:'weekly',endDate:day(2)}),
        row(9,'18:00',day(0),{repeat:undefined,completed:true})
      ];
      appData.pet.weight=25;
      appData.pet.weightHistory=[{value:25,date:day(0),id:'today'},{value:24.5,date:day(-4),id:'before'}];
      updatePetOnScreen();showHome();
      return [day(0),day(-10),day(7)];
    });
    const names=['Событие 5','Событие 3','Событие 1','Событие 6'];
    assert.deepEqual(await el('#homeRemindersList .record-info strong').allTextContents(),names);
    await el('.home-calendar').click();
    await el('#calendarSection').waitFor();
    assert(await el('#calendarSection').evaluate(s=>s.getBoundingClientRect().top<innerHeight-100));
    assert.deepEqual(await el('#remindersList .record-info strong').allTextContents(),names);
    assert.equal(await el('#activeReminderCount').textContent(),'4');
    assert.equal(await el('#calendarGrid .selected').getAttribute('data-date'),dates[0]);
    assert.deepEqual(await el('.calendar-event-row span:first-child').allTextContents(),['10:00','20:00','Весь день']);
    await el('#calendarGrid .selected').focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await el('#calendarGrid .selected').getAttribute('data-date'),dates[2]);
    assert.equal(await el('.calendar-event-row span:last-child').textContent(),'Событие 7');
    await el('[data-pc-click=calendar-next]').click();
    await el('#calendarGrid button').last().click();
    await page.keyboard.press('ArrowRight');
    assert.equal(await el('#calendarGrid .selected').textContent(),'1');
    assert(await el('#calendarGrid .selected').evaluate(b=>b===document.activeElement));
    const selected=await el('#calendarGrid .selected').getAttribute('data-date');
    await el('[data-calendar-add]').click();
    await el('#reminderForm').waitFor();
    assert.equal(await el('#reminderDate').inputValue(),selected);
    await el('#reminderType').fill('Уход');
    await el('#reminderName').fill('Из календаря');
    await el('#reminderTime').fill('11:30');
    await el('[data-pc-click=reminder-save]').click();
    await el('#calendarSection').waitFor();
    assert.equal(await el('#calendarGrid .selected').getAttribute('data-date'),selected);
    assert.equal(await el('.calendar-event-row span:last-child').textContent(),'Из календаря');
    await el('[data-pc-click=calendar-today]').click();
    assert.equal(await el('#calendarGrid .selected').getAttribute('data-date'),dates[0]);
    await el('#remindersPage > [data-pc-click=reminder-add]').click();
    assert.equal(await el('#reminderDate').inputValue(),dates[0]);
    await page.evaluate(()=>showHealth());
    const points=el('.weight-plot button');
    assert.equal(await points.count(),2);
    assert((await el('.weight-readout small').textContent()).includes('+0,5 кг'));
    await points.first().click();
    assert.equal(await el('.weight-readout strong').textContent(),'24,5 кг');
    await points.first().press('ArrowRight');
    assert.equal(await el('.weight-readout strong').textContent(),'25 кг');
    await page.keyboard.press('Home');
    assert.equal(await el('.weight-readout strong').textContent(),'24,5 кг');
    await el('.weight-current').click();
    assert.equal(await el('.weight-readout strong').textContent(),'25 кг');
    await el('#weightLogValue').fill('23.2');
    await el('#weightLogDate').fill(dates[1]);
    await el('[data-pc-click=pet-weight-save]').click();
    await page.waitForFunction(()=>document.querySelectorAll('.weight-plot button').length===3);
    assert.equal(await page.evaluate(()=>appData.pet.weight),25);
    await page.evaluate(()=>showStories());
    assert(await el('.memory-library-toolbar').isHidden());
    await page.evaluate(()=>showAssistant());
    await el('.assistant-welcome button').first().click();
    assert.equal(await el('#assistantQuestion').inputValue(),'Что в планах на сегодня?');
    assert(assistantRequests.every(action=>action==='profile-status'),'Suggestions may check the profile but must not send a message');
    assert(await el('.assistant-welcome').isVisible());
    await page.evaluate(()=>resetActiveAccountData());
    assert.equal(await el('#calendarDayEvents, #weightChart, #activeReminderCount').evaluateAll(nodes=>nodes.map(el=>el.textContent).join('')),'');
    assert.deepEqual(errors,[]);
    console.log('PASS: calendar navigation, recurrence, time ordering, ownership, new reminder, backdated weight, photo and assistant empty states.');
    return;
  }
  if(process.argv.includes('--pet-studio')){
    page.setDefaultTimeout(7500);
    await page.emulateMedia({reducedMotion:'reduce'});
    const launch=page.locator('#openPetStudio'), studio=page.locator('#petStudio');
    const canvas=page.locator('.hero-pet-scene canvas');
    const label=await canvas.getAttribute('data-model');
    const original=await canvas.elementHandle();
    // Keep focus outlines and the floating orbit controls out of pose comparisons.
    const frame=async()=>{
      // WebKit can present the previous WebGL buffer until the next paint.
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const {x,y,width,height}=await studio.locator('canvas').boundingBox();
      return page.screenshot({clip:{x:x+width*.22,y:y+height*.09,width:width*.56,height:height*.72}});
    };
    const pause=page.locator('#studioPause');
    const spin=studio.locator('#studioSpin'),center=studio.locator('#studioCenter');
    const beforeDrag=await canvas.screenshot();
    const hero=await launch.boundingBox();
    await page.mouse.move(hero.x+hero.width*.76,hero.y+hero.height*.48);
    await page.mouse.down();
    await page.mouse.move(hero.x+hero.width*.43,hero.y+hero.height*.48,{steps:5});
    await page.mouse.up();
    assert(!await studio.isVisible(),'Dragging on the home screen should not open the studio');
    assert(!beforeDrag.equals(await canvas.screenshot()),'Home drag must turn the model');
    await launch.click();
    await studio.locator('canvas').waitFor();
    assert.equal(await studio.locator('canvas').getAttribute('data-model'),label);
    assert.equal(await page.locator('.pet-scene canvas').count(),1);
    assert.equal(await pause.getAttribute('aria-label'),'Продолжить анимацию');
    assert.equal(await studio.locator('#studioTitle').textContent(),await page.locator('#homePetName').textContent());
    const rest=await frame();
    assert.equal(await spin.getAttribute('aria-pressed'),'false');
    await page.keyboard.press('ArrowUp');
    assert(!rest.equals(await frame()),'Keyboard elevation must move the camera');
    await center.click();
    assert(rest.equals(await frame()),'Reset should restore the initial view');
    for(let i=0;i<4;i++)await studio.locator('#studioTurn').click();
    assert(rest.equals(await frame()),'A 360 degree turn must restore the pose and camera');
    const area=await studio.locator('canvas').boundingBox();
    await page.mouse.move(area.x+area.width*.5,area.y+area.height*.28);
    await page.mouse.down();
    await page.mouse.move(area.x+area.width*.5,area.y+area.height*.72,{steps:6});
    await page.mouse.up();
    assert(!rest.equals(await frame()),'Vertical drag changes elevation');
    await page.keyboard.press('Home');
    assert(rest.equals(await frame()),'Vertical drag must not trigger greeting');
    await studio.locator('#studioGreet').click();
    const paw=await frame();
    assert(!rest.equals(paw),'Gesture must change the pose');
    await page.waitForTimeout(200);
    assert(paw.equals(await frame()),'Reduced motion must keep the pose still');
    await page.keyboard.press('ArrowRight');
    const side=await frame();
    assert(!paw.equals(side),'Keyboard turn must update the model');
    const rect=await studio.locator('canvas').boundingBox();
    const x=rect.x+rect.width*.31,y=rect.y+rect.height*.5;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+rect.width*.37,y,{steps:5});
    await page.mouse.up();
    assert(!side.equals(await frame()),'Dragging should turn the pet');
    await pause.click();
    assert.equal(await pause.getAttribute('aria-label'),'Приостановить анимацию');
    const playing=await frame();
    await page.waitForTimeout(240);
    assert(!playing.equals(await frame()),'Play must animate the model');
    await spin.click();
    assert.equal(await spin.getAttribute('aria-pressed'),'true');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await spin.getAttribute('aria-pressed'),'false');
    await spin.click();
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+rect.width*.19,y+20,{steps:3});
    await page.mouse.up();
    assert.equal(await spin.getAttribute('aria-pressed'),'false','Manual orbit takes priority');
    await spin.click();
    await pause.click();
    assert.equal(await spin.getAttribute('aria-pressed'),'false','Pause stops automatic orbit');
    const frozen=await frame();
    await page.waitForTimeout(240);
    assert(frozen.equals(await frame()),'Pause must hold the pose');
    await page.keyboard.press('Escape');
    await canvas.waitFor();
    assert(await original.evaluate(node=>node.closest('.hero-pet-scene')!==null));
    await page.waitForFunction(()=>document.activeElement?.id==='openPetStudio');
    await page.emulateMedia({reducedMotion:'no-preference'});
    for (const [width,height] of [[320,568],[390,565],[740,360],[1440,900]]){
      await page.setViewportSize({width,height});
      await launch.click();
      await studio.locator('canvas').waitFor();
      assert(await studio.evaluate(el=>el.clientHeight>=el.scrollHeight-1&&el.clientWidth>=el.scrollWidth-1),'Dialog overflow at '+width);
      await studio.locator('#studioTurn').click();
      await studio.locator('#studioGreet').click();
      await studio.locator('#studioClose').click();
      await canvas.waitFor();
      assert.equal(await page.locator('.pet-scene canvas').count(),1);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: 360 degree studio, dashboard drag, elevation, reset, auto orbit, gesture, keyboard, pause, reduced motion, phone and desktop layout, shared canvas and focus.');
    return;
  }
  if(process.argv.includes('--quick-create')){
    page.setDefaultTimeout(7500);
    const add=page.locator('#homePage .home-create');
    const menu=page.getByRole('dialog',{name:'Что добавить?'});
    const launch=async kind=>{
      await add.click();
      await menu.locator('[data-target="new-'+kind+'"]').click();
      await menu.waitFor({state:'hidden'});
    };
    for (const width of [320,375,390,768,1024,1161,1280,1331,1366,1440,1536,1600]){
      await page.setViewportSize({width,height:width<=375?568:850});
      await page.evaluate(()=>showProfile());
      assert.equal(await page.locator('#profilePage .profile-item:visible').count(),8);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.evaluate(()=>showHome());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width>1160)assert(await page.evaluate(async()=>{
        await document.fonts.ready;
        const header=document.querySelector('#homePage .top-header');
        const rects=[...header.children].map(element=>element.getBoundingClientRect());
        return Math.max(...rects.map(r=>r.top)) < Math.min(...rects.map(r=>r.bottom));
      }),'Desktop actions should stay on one row at '+width);
      await add.focus();
      await page.keyboard.press('Enter');
      await menu.waitFor();
      assert.equal(await menu.locator('#careQuickAdd button').count(),6);
      assert.equal(await menu.locator('.quick-pet').textContent(),'Барни');
      assert(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await page.keyboard.press('Escape');
      await menu.waitFor({state:'hidden'});
      assert(await add.evaluate(el=>el===document.activeElement));
    }
    await page.setViewportSize({width:390,height:844});
    for(const [kind,id] of [['task','routineDialog'],['health','healthForm'],['reminder','reminderForm'],['visit','appointmentForm'],['document','documentEditor']]){
      await launch(kind);
      await page.locator('#'+id).waitFor();
      if(kind==='task')await page.keyboard.press('Escape');
      if(kind==='document'){
        assert(await page.locator('#documentEditor').evaluate(el=>el.open));
        await page.locator('#documentsPage .page-header button').first().click();
        await add.waitFor();
      }
      await page.evaluate(()=>showHome());
    }
    await launch('expense');
    await page.fill('#expenseTitle','Миска');
    await page.fill('#expenseAmount','120,50');
    await page.click('#extrasDialog button[type="submit"]');
    await page.locator('#extrasDialog').waitFor({state:'hidden'});
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    const expenses=profiles.get(uid).data.expenses;
    assert.equal(expenses.length,1);
    assert.equal(expenses[0].amountKopecks,12050);
    assert.equal(expenses[0].petId,'pet-one');
    await page.clock.setFixedTime(new Date('2026-12-28T11:00:00+03:00'));
    await page.evaluate(()=>{
      appData.pet.dailyRoutine=[
        {id:'walk',name:'Прогулка',time:'08:00',checks:3,times:['08:00','19:00','12:00'],icon:'🚶'},
        {id:'meal',name:'Обед',time:'13:00',checks:1,icon:'🍖'}
      ];
      PetCareRoutine.render(true);
    });
    const upcoming=page.locator('#dailyTaskList time[aria-current="time"]');
    assert.equal(await upcoming.textContent(),'12:00');
    await page.click('[data-task-id="walk"][data-step="3"]');
    await page.waitForFunction(()=>document.querySelector('.task.upcoming')?.dataset.task==='meal');
    assert.equal(await upcoming.textContent(),'13:00');
    await page.clock.setFixedTime(new Date('2026-12-28T13:01:00+03:00'));
    await page.evaluate(()=>PetCareRoutine.render());
    assert.equal(await upcoming.textContent(),'19:00');
    await page.clock.setFixedTime(new Date('2026-12-28T20:01:00+03:00'));
    await page.evaluate(()=>PetCareRoutine.render());
    assert.equal(await upcoming.count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: quick creation, keyboard return, six editors, account expense, profile layout and upcoming unfinished time slots.');
    return;
  }
  if(process.argv.includes('--reconnect')){
    page.setDefaultTimeout(14000);
    const saved=()=>page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    const profile=()=>page.evaluate(()=>PetCareSync.get('profiles',activeUserId));
    const saveEdit=name=>page.evaluate(value=>{
      appData.healthRecords=[{id:'one-visit',petId:getActivePetKey(),name:value}];
      return saveOnDevice();
    },name);
    const loseReceipt=()=>page.evaluate(()=>{
      const original=window.fetch;
      window.receiptLost=false;
      window.fetch=async(url,options)=>{
        const isWrite=String(url).endsWith('/rpc/petcare_sync_delta') ||
          (String(url).endsWith('/petcare-sync') && options?.body && JSON.parse(options.body).path?.endsWith('/rpc/petcare_sync_delta'));
        if(!isWrite)return original(url,options);
        window.fetch=original;
        const response=await original(url,options);
        await response.json();
        window.receiptLost=true;
        // Simulate a stalled response reader which ignores AbortSignal.
        return {ok:true,headers:response.headers,body:{},arrayBuffer:()=>new Promise(()=>{}),json:()=>new Promise(()=>{})};
      };
    });
    const before=writes.length;
    await loseReceipt();
    assert(await saveEdit('Осмотр'));
    await page.waitForFunction(()=>window.receiptLost);
    assert.equal((await profile()).pending,true);
    assert.notEqual(await page.evaluate(()=>PetCareSync.state.phase),'saved');
    await saved();
    assert.equal(writes.length,before+1,'Verify a lost receipt without submitting the same change again');
    assert.equal((await profile()).revision,profiles.get(uid).revision);
    // A mobile link may interrupt the revision GET while the authenticated
    // read-only delta RPC remains available.
    const state=profiles.get(uid), prior=state.revision;
    state.data.reminders.push({id:'another-device',petId:'pet-one',name:'Запись с телефона',date:'2030-01-01'});
    state.revision++;
    let checkedDelta=false;
    failRevision='interrupted';
    deltaReply=body=>{
      checkedDelta=body.p_since===prior;
      return {base:prior,revision:state.revision,changes:{reminders:state.data.reminders},removed:[]};
    };
    assert(await page.evaluate(()=>PetCareSync.flush()));
    assert(checkedDelta);
    assert.equal(await page.evaluate(()=>appData.reminders.at(-1).name),'Запись с телефона');
    assert.equal(writes.length,before+1);
    await loseReceipt();
    await saveEdit('Повторный осмотр');
    await page.waitForFunction(()=>window.receiptLost);
    await saveEdit('Осмотр и анализы');
    await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
    await page.evaluate(()=>window.dispatchEvent(new Event('online')));
    await saved();
    assert.deepEqual(profiles.get(uid).data.healthRecords.map(row=>row.name),['Осмотр и анализы']);
    assert.equal((await profile()).pending,false);
    // A real 503 before the database sees the write must still resend it.
    failWrite=true;
    await saveEdit('После восстановления связи');
    await saved();
    assert.equal(profiles.get(uid).data.healthRecords[0].name,'После восстановления связи');
    const count=writes.length;
    await page.evaluate(async()=>{
      const auth=supabaseClient.auth, original=auth.getSession;
      let release;
      auth.getSession=()=>new Promise(resolve=>{release=resolve;});
      const task=PetCareSync.request(activeUserId,'rest/v1/rpc/petcare_sync_delta',{}, {timeout:80});
      auth.getSession=original;
      await task.then(()=>{throw Error('Missing timeout')},error=>{if(error.message!=='sync_timeout')throw error});
      release(await auth.getSession());
    });
    await page.waitForTimeout(120);
    assert.equal(writes.length,count,'A late token must never start an abandoned write');
    if(await page.evaluate(()=>!!navigator.locks)){
      await page.evaluate(()=>new Promise(resolve=>{
        navigator.locks.request('petcare-sync-'+activeUserId,()=>new Promise(release=>{
          window.releaseSleepingTab=release;resolve();
        }));
      }));
      await saveEdit('Сохранено при спящей вкладке');
      await saved();
      await page.evaluate(()=>window.releaseSleepingTab());
      assert.equal(profiles.get(uid).data.healthRecords[0].name,'Сохранено при спящей вкладке');
    }
    // File transfers retry even without a browser offline/online event.
    const key='petcare-stories/'+uid+'/retry-live.jpg';
    await page.route('**/storage/v1/object/'+key,r=>r.abort('timedout'),{times:1});
    const uploaded=page.waitForResponse(r=>r.url().endsWith(key) && r.request().method()==='POST' && r.ok(),{timeout:8500});
    await page.evaluate(id=>PetCareFiles.upload('petcare-stories',id+'/retry-live.jpg',
      new Blob(['image-bytes'],{type:'image/jpeg'})),uid);
    await uploaded;
    await page.waitForFunction(()=>document.querySelector('#syncStatusBar').dataset.phase==='saved' && !document.querySelector('#fileQueueStatus').textContent);
    assert.equal(await page.evaluate(()=>PetCareFiles.pending()),0);
    assert.equal(objects.get(key)?.toString(),'image-bytes');
    assert.deepEqual(errors,[]);
    console.log('PASS: bounded response, lost receipt, concurrent edit, retry after 503, late session, sleeping tab and file recovery.');
    return;
  }
  if(process.argv.includes('--local-first')){
    const stored=()=>page.evaluate(()=>PetCareSync.get('profiles',activeUserId));
    const saveHealth=page.locator('[data-pc-click="health-save"]');
    const closed={state:'hidden',timeout:2200};
    // Keep the first upload pending while a second form is completed.
    let release,started=false;
    const hold=new Promise(resolve=>{release=resolve});
    await page.route('**/rest/v1/rpc/petcare_sync_delta',async route=>{
      started=true;
      await hold;
      await route.abort('timedout');
    },{times:1});
    await page.evaluate(()=>openHealthForm());
    await page.fill('#recordName','Осмотр');
    await page.fill('#recordNextDate','2031-02-25');
    await saveHealth.click();
    await page.locator('#healthForm').waitFor(closed);
    await page.evaluate(()=>openReminderForm());
    await page.fill('#reminderType','Уход');
    await page.fill('#reminderName','Прогулка');
    await page.click('[data-pc-click="reminder-save"]');
    await page.locator('#reminderForm').waitFor(closed);
    const pending=await stored();
    assert(started && pending.pending);
    assert.equal(pending.data.healthRecords.length,1);
    assert.equal(pending.data.reminders.length,2);
    assert.equal(profiles.get(uid).revision,1);
    assert.notEqual(await page.evaluate(()=>PetCareSync.state.phase),'saved');
    available=false;
    await context.setOffline(true);
    release();
    await page.waitForFunction(()=>PetCareSync.state.phase==='offline');
    if(await page.evaluate(()=>!!navigator.serviceWorker?.controller)){
      await page.reload();
      await page.waitForFunction(()=>window.PetCareSync && activeUserId && appData.reminders.length===2);
      assert.equal((await stored()).pending,true);
    }
    available=true;
    await context.setOffline(false);
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.equal((await stored()).pending,false);
    assert.deepEqual(profiles.get(uid).data.healthRecords,pending.data.healthRecords);
    assert.deepEqual(profiles.get(uid).data.reminders,pending.data.reminders);
    // Quota failure must keep the draft, with no phantom entry or follow-up.
    await page.evaluate(()=>{
      openHealthForm();
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args){
        if(this.name==='profiles'){
          IDBObjectStore.prototype.put=put;
          throw new DOMException('Full','QuotaExceededError');
        }
        return put.apply(this,args);
      };
    });
    await page.fill('#recordName','Ещё один осмотр');
    await page.fill('#recordNextDate','2031-02-26');
    await saveHealth.click();
    await page.waitForFunction(()=>PetCareSync.state.phase==='storage' && appData.healthRecords.length===1 && appData.reminders.length===2);
    assert(await page.isVisible('#healthForm'));
    assert.equal(await page.inputValue('#recordName'),'Ещё один осмотр');
    assert.equal((await stored()).data.healthRecords.length,1);
    await saveHealth.click();
    await page.locator('#healthForm').waitFor(closed);
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.equal(profiles.get(uid).data.healthRecords.length,2);
    assert.equal(profiles.get(uid).data.reminders.length,3);
    assert.deepEqual(errors,[]);
    console.log('PASS: offline queue during stalled upload, automatic reconnect, quota failure and retry without duplicates.');
    return;
  }
  if(compact){
    assert.deepEqual(offsets.slice(0,4),[0,6144,6144,12288],'Resume at the interrupted byte');
    assert.equal(await page.evaluate(()=>appData.largeField),profiles.get(uid).data.largeField);
    const priorParts=offsets.length;
    const saved=()=>page.waitForFunction(()=>PetCareSync.state.phase==='saved',null,{timeout:8500});
    assert.equal(await page.evaluate(()=>{
      delete appData.obsolete;
      appData.healthRecords.push({id:'local',petId:'pet-one',name:'Осмотр'});
      return saveData();
    }),false,'Lost receipt must leave a pending draft');
    assert(!Object.hasOwn(writes[0].p_changes,'largeField'));
    assert.deepEqual(writes[0].p_removed,['obsolete']);
    await saved();
    assert.equal(profiles.get(uid).revision,2,'Lost response must not duplicate a write');
    assert.equal(offsets.length,priorParts,'Catch up from the base revision without downloading unchanged fields');
    assert.equal(await page.evaluate(()=>appData.signature),'Владелец');
    assert.equal(profiles.get(uid).data.healthRecords.length,1);
    assert(!Object.hasOwn(profiles.get(uid).data,'obsolete'));
    const parts='**/rest/v1/rpc/petcare_profile_part';
    const state=profiles.get(uid);
    state.revision++;state.data.largeField='Промежуточный текст'.repeat(900);
    await page.route(parts,route=>{
      if(route.request().postDataJSON().p_offset===6144){
        state.revision++;state.data.largeField='Новое значение 🐈'.repeat(1200);
        return route.fulfill({json:{conflict:true,revision:state.revision}});
      }
      return route.fallback();
    });
    assert.equal(await page.evaluate(()=>PetCareSync.flush()),false);
    assert.equal(await page.evaluate(()=>appData.largeField),'Питомец 🐕'.repeat(2600));
    await page.unroute(parts);
    await saved();
    assert.equal(await page.evaluate(()=>appData.largeField),state.data.largeField);
    // A mobile network disappears during an upload, then returns. The SDK
    // must release the queue and send the same cached original automatically.
    await page.evaluate(async id=>{
      const original=window.fetch;
      window.uploadTest='ready';
      window.fetch=(url,options)=>{
        if(!String(url).includes('/storage/v1/object/') || options.method!=='POST')return original(url,options);
        window.fetch=original;
        window.uploadTest='sending';
        return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{
          window.uploadTest='aborted';reject(new DOMException('Interrupted','AbortError'));
        },{once:true}));
      };
      await PetCareFiles.upload('petcare-stories',id+'/retry.jpg',new Blob(['original-bytes'],{type:'image/jpeg'}));
    },uid);
    await page.waitForFunction(()=>window.uploadTest==='sending',null,{timeout:4500});
    await context.setOffline(true);
    await page.waitForFunction(()=>window.uploadTest==='aborted',null,{timeout:4500});
    assert.equal(await page.evaluate(()=>PetCareFiles.pending()),1);
    await context.setOffline(false);
    for(let n=0;n<100 && await page.evaluate(id=>PetCareFiles.pending(id),uid);n++)await new Promise(r=>setTimeout(r,60));
    assert.equal(await page.evaluate(id=>PetCareFiles.pending(id),uid),0);
    assert.equal(objects.get('petcare-stories/'+uid+'/retry.jpg')?.toString(),'original-bytes');
    await saved();
    // Exercise the non-Blob path in every browser, including Chromium. A
    // quota refusal must still roll back the file and its outbox operation.
    const binaryPath=uid+'/binary-fallback.png';
    const originalBytes=[137,80,78,71,13,10,26,10,0,254,255];
    await context.setOffline(true);
    const cached=await page.evaluate(async ({uid,binaryPath,originalBytes})=>{
      const put=IDBObjectStore.prototype.put, bucket='petcare-stories';
      const original=new Blob([Uint8Array.from(originalBytes)],{type:'image/png'});
      let quota=true,refused=false;
      IDBObjectStore.prototype.put=function(value,...args){
        if(this.name==='files'&&value.blob instanceof Blob)throw new DOMException('Blob unsupported','DataCloneError');
        if(this.name==='outbox'&&quota)throw new DOMException('Out of space','QuotaExceededError');
        return put.call(this,value,...args);
      };
      try{
        try{await PetCareFiles.upload(bucket,binaryPath,original)}catch(error){refused=error.name==='QuotaExceededError'}
        const key=uid+':'+bucket+':'+binaryPath;
        const rolledBack=!await PetCareSync.get('files',key) && !await PetCareFiles.pending(uid);
        quota=false;
        await PetCareFiles.upload(bucket,binaryPath,original);
        const file=await PetCareFiles.download(bucket,binaryPath,uid);
        const exported=(await PetCareSync.all('files',uid)).find(row=>row.key===key).blob;
        return {refused,rolledBack,type:file.type,bytes:[...new Uint8Array(await file.arrayBuffer())],
          exportBytes:[...new Uint8Array(await exported.arrayBuffer())],pending:await PetCareFiles.pending(uid)};
      }finally{IDBObjectStore.prototype.put=put}
    },{uid,binaryPath,originalBytes});
    assert.deepEqual(cached,{refused:true,rolledBack:true,type:'image/png',bytes:originalBytes,exportBytes:originalBytes,pending:1});
    const uploaded=page.waitForRequest(r=>r.method()==='POST'&&r.url().endsWith(binaryPath),{timeout:8000});
    await context.setOffline(false);
    assert.equal((await uploaded).headers()['content-type'],'image/png');
    await page.evaluate(()=>PetCareFiles.flush());
    assert.deepEqual(objects.get('petcare-stories/'+binaryPath),Buffer.from(originalBytes));
    assert.equal(await page.evaluate(id=>PetCareFiles.pending(id),uid),0);
    await saved();
    await page.route('**/rest/v1/rpc/petcare_sync_delta',route=>route.fulfill({status:404,json:{}}),{times:1});
    assert.equal(await page.evaluate(()=>{appData.legacyTest=true;return saveData()}),true);
    assert.equal(profiles.get(uid).data.legacyTest,true);
    assert.deepEqual(errors,[]);
    console.log('PASS: partial reads, compact writes, removals, lost receipt, changing revision, corrections, offline upload retry, binary fallback, quota rollback and legacy API.');
    return;
  }
  if(recovery){
    assert.equal(passwordCalls,0);
    assert.equal(assistantCalls,0,'Signing in must not request the assistant profile');
    assert.equal(await page.evaluate(()=>assistantLiveChannel===null),true);
    assert.equal(await page.evaluate(()=>appData.pet.id),'pet-one');
    assert.equal(await page.evaluate(()=>activeUserId),uid);
    const login=async()=>{
      await page.locator('#loginEmail').fill('owner@example.test');
      await page.locator('#loginPassword').fill('test-only-password');
      await page.locator('#loginButton').click();
      await page.waitForFunction(()=>!authSubmitting && document.getElementById('authMessage').textContent.includes('Не удалось'));
    };
    await page.evaluate(async id=>{await logoutUser();await PetCareSync.purge(id)},uid);
    profileReads=0;readMode='denied';
    await login();
    assert.equal(profileReads,1,'Do not repeat a denied request');
    assert.equal(await page.locator('#retryProfileButton').count(),0);
    profileReads=0;readMode='interrupted';
    await login();
    assert.equal(profileReads,2);
    assert.equal(await page.locator('#loginPassword').inputValue(),'');
    await page.locator('#retryProfileButton').click();
    await page.waitForFunction(()=>document.getElementById('homePage').style.display==='block' && PetCareSync.state.phase==='saved');
    assert.equal(passwordCalls,2,'Only two explicit password submissions');
    assert.equal(await page.evaluate(()=>appData.pet.id),'pet-one');
    assert.deepEqual(errors,[]);
    await page.evaluate(()=>showAssistant());
    await page.waitForFunction(()=>assistantLive.snapshot?.petId==='pet-one');
    assert.equal(assistantCalls,2,'Retry a transient assistant profile lookup once');
    console.log('PASS: interrupted reads, 503, recovery on reconnect, manual retry, no password replay or retry after 403, lazy assistant with profile retry.');
    return;
  }
  if(process.argv.includes('--domain-connection')){
    page.setDefaultTimeout(5000);
    const saved=()=>page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    const stallPoll=async()=>{
      await page.evaluate(()=>{
        const original=window.fetch;
        window.pollTest='ready';
        window.fetch=(url,options)=>{
          if(!String(url).includes('petcare_data?select=revision'))return original(url,options);
          window.fetch=original;
          window.pollTest='waiting';
          return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{
            window.pollTest='cancelled';reject(new DOMException('Interrupted','AbortError'));
          },{once:true}));
        };
        PetCareSync.flush();
      });
      await page.waitForFunction(()=>window.pollTest==='waiting');
    };
    await stallPoll();
    const state=profiles.get(uid);
    state.data.reminders.push({id:'another-device',petId:'pet-one',name:'С другого устройства',date:'2030-01-01'});
    state.revision++;
    await page.evaluate(()=>{appData.healthRecords.push({id:'here',petId:'pet-one',name:'Запись'});saveData()});
    await page.waitForFunction(()=>window.pollTest==='cancelled');
    await saved();
    assert.deepEqual(profiles.get(uid).data.healthRecords.map(r=>r.id),['here']);
    assert.deepEqual(profiles.get(uid).data.reminders.map(r=>r.id),['another-device']);
    await stallPoll();
    await context.setOffline(true);
    await page.waitForFunction(()=>window.pollTest==='cancelled'&&PetCareSync.state.phase==='offline');
    assert.equal(await page.evaluate(()=>PetCareSync.state.pending),0);
    await context.setOffline(false);
    await saved();
    const list='**/rest/v1/petcare_documents**';
    await page.route(list,r=>r.fulfill({status:503,body:'{}'}));
    await page.evaluate(()=>PetCareDocuments.open());
    await page.locator('#documentStatus[data-kind=error]').waitFor();
    assert.match(await page.locator('#documentStatus').innerText(),/Список из облака/);
    assert.equal(await page.locator('#syncStatusBar').getAttribute('data-phase'),'saved');
    await page.unroute(list);
    await page.locator('[data-document-action=refresh]').click();
    await page.waitForFunction(()=>!PetCareFiles.documentListStale && !document.getElementById('documentStatus').textContent);
    const calls=[];
    await page.route('**/functions/v1/petcare-platform',async route=>{
      const {action}=route.request().postDataJSON();
      if(!['backups','care-list','analytics-consent'].includes(action))return route.fallback();
      calls.push(action);
      if(action==='care-list')return route.fulfill({status:403,json:{}});
      if(action==='backups' && calls.length===2)return route.fulfill({json:[]});
      return route.fulfill({status:503,json:{}});
    });
    assert.deepEqual(await page.evaluate(()=>PetCareFiles.platform('backups')),[]);
    await assert.rejects(page.evaluate(()=>PetCareFiles.platform('care-list')),/authentication_required/);
    await assert.rejects(page.evaluate(()=>PetCareFiles.platform('analytics-consent',{enabled:false})),/sync_http_503/);
    assert.deepEqual(calls,['backups','backups','care-list','analytics-consent'],'Retry only interrupted reads');
    assert.equal(passwordCalls,0);
    assert.deepEqual(errors,[]);
    console.log('PASS: edits during hung polls, merge with remote edits, offline cancellation, reconnect and document fallback without false upload warnings.');
    return;
  }
  if(process.argv.includes('--cloud-sync')){
    const saved=()=>page.waitForFunction(()=>PetCareSync.state.phase==='saved',null,{timeout:6000});
    const cloudEdit=edit=>{const state=profiles.get(uid);edit(state.data);state.revision++};
    const home=label=>page.waitForFunction(label=>document.getElementById('homeRemindersList').textContent.includes(label),label,{timeout:5000});
    assert.equal(await page.evaluate(()=>PETCARE_SITE),'https://stormman745.github.io/');
    assert.equal(await page.locator('#installPublishedLink').getAttribute('href'),'https://stormman745.github.io/');
    cloudEdit(data=>data.reminders.push({id:'remote-1',petId:'pet-one',name:'Облачное дело',date:'2030-01-01',time:'09:00'}));
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await home('Облачное дело');
    await page.evaluate(()=>{appData.healthRecords.push({id:'local-1',petId:'pet-one',name:'Запись на телефоне'})});
    // A transient upload error must retry without another edit.
    failWrite=true;
    assert.equal(await page.evaluate(()=>saveData()),false);
    await saved();
    assert(profiles.get(uid).data.healthRecords.some(r=>r.id==='local-1'));
    // Missing/malformed cloud data cannot replace a known profile or acknowledge a write.
    failRevision='empty';
    assert.equal(await page.evaluate(()=>PetCareSync.flush()),false);
    assert.equal(await page.evaluate(()=>appData.pet.id),'pet-one');
    await saved();
    available=false;await context.setOffline(true);
    await page.evaluate(async()=>{appData.healthRecords.push({id:'offline-2',name:'Без сети',petId:'pet-one'});await saveData()});
    cloudEdit(data=>{data.reminders[0].name='Новая версия дела';data.pets[0].name='Боня';data.pet=data.pets[0]});
    available=true;await context.setOffline(false);
    await saved();
    await home('Новая версия дела');
    assert.equal(await page.evaluate(()=>appData.pet.name),'Боня');
    assert.deepEqual(profiles.get(uid).data.healthRecords.map(r=>r.id),['local-1','offline-2']);
    const peer=await context.newPage();await peer.goto(page.url());
    await peer.waitForFunction(()=>window.PetCareSync&&activeUserId&&PetCareSync.state.phase==='saved');
    await peer.evaluate(async()=>{appData.reminders[0].name='Из соседней вкладки';await saveData()});
    await home('Из соседней вкладки');
    await peer.close();await page.bringToFront();
    await page.evaluate(()=>PetCareSync.flush());
    const revision=profiles.get(uid).revision;
    cloudEdit(data=>{data.reminders[0].name='Без сокета'});
    await page.waitForFunction(()=>document.getElementById('homeRemindersList').textContent.includes('Без сокета'),null,{timeout:23000});
    assert.equal(profiles.get(uid).revision,revision+1,'A read-only refresh must not upload the view');
    assert.deepEqual(errors,[]);
    console.log('PASS: resume, home reminders, retry, missing cloud row, offline merge, peer tab and automatic refresh without Realtime.');
    return;
  }
  if(process.argv.includes('--attachments')){
    page.setDefaultTimeout(10000);
    const control=selector=>page.locator(selector);
    const picture=async(width,height,color)=>{
      const data=await page.evaluate(([w,h,fill])=>{
        const c=document.createElement('canvas');c.width=w;c.height=h;
        const ctx=c.getContext('2d');ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
        return c.toDataURL('image/png').split(',')[1];
      },[width,height,color]);
      return {name:color+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
    };
    const photos=[await picture(1440,960,'red'),await picture(300,600,'lime'),await picture(240,240,'blue')];
    const expected=[[720,480,0],[300,600,1],[240,240,2]];
    // Test actual decoded pixels, including the first image of each batch.
    const check=async(selector,sizes)=>{
      const images=control(selector);
      await images.nth(sizes.length-1).waitFor();
      const result=await images.evaluateAll(nodes=>Promise.all(nodes.map(async img=>{
        await img.decode();
        const c=document.createElement('canvas'),ctx=c.getContext('2d');
        ctx.drawImage(img,0,0,1,1);
        const rgb=Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);
        return [img.naturalWidth,img.naturalHeight,rgb.findIndex(v=>v>220)];
      })));
      assert.deepEqual(result,sizes);
    };
    const history='#eventHistory',active='#remindersList';
    const viewer=control('#attachmentViewer'),full='#attachmentViewer img';
    const closeViewer=async()=>{
      await viewer.locator('.attachment-close').click();
      await viewer.waitFor({state:'hidden'});
      assert.equal(await control(full).getAttribute('src'),null);
    };
    const checkGallery=async area=>{
      const tiles=control(area+' .attachment-open');
      assert(await tiles.evaluateAll(nodes=>nodes.every(button=>{
        const img=button.querySelector('img');
        return getComputedStyle(img).objectFit==='contain' && img.clientWidth>0 &&
          button.getBoundingClientRect().right<=innerWidth+1;
      })), 'Attachments should fit the card without cropping');
      await tiles.nth(1).click();
      await check(full,[expected[1]]);
      assert.equal(await viewer.locator('.attachment-navigation span').textContent(),'2 из 3');
      const width=await control(full).evaluate(el=>el.clientWidth);
      await viewer.locator('.attachment-zoom').click();
      assert(await control(full).evaluate((el,w)=>el.clientWidth>w*1.9,width));
      await viewer.locator('[data-icon="forward"]').click();
      await check(full,[expected[2]]);
      assert.equal(await viewer.locator('.zoomed').count(),0);
      await page.keyboard.press('ArrowRight');
      await check(full,[expected[0]]);
      assert(await control(full).evaluate(img=>img.width<=img.parentElement.clientWidth+1 &&
        img.height<=img.parentElement.clientHeight+1 && Math.abs(img.width/img.height-1.5)<.02));
      await page.keyboard.press('Escape');
      await viewer.waitFor({state:'hidden'});
    };
    const open=section=>page.evaluate(s=>s==='health'?openHealthForm():openReminderForm(),section);
    const show=section=>page.evaluate(s=>s==='health'?openEntryHistory():showReminders(),section);
    for (const [section,id,list,area] of [['health','record','healthRecords',history],['reminder','reminder','reminders',active]]) {
      await open(section);
      const input=control('#'+id+'PhotoInput');
      await input.setInputFiles([photos[0],{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('bad')}]);
      await control('#'+id+'PhotoInputError').waitFor();
      await check('#'+id+'PhotoPreview img',expected.slice(0,1));
      await control('#'+id+'PhotoPreview .attachment-open').click();
      await check(full,[expected[0]]);
      assert(await viewer.locator('.attachment-navigation').isHidden());
      await closeViewer();
      await control('#'+id+'PhotoPreview .attachment-remove-button').click();
      await input.setInputFiles(photos.slice(0,2));
      await check('#'+id+'PhotoPreview img',expected.slice(0,2));
      await control('#'+id+'Name').fill('Снимки');
      if(section==='reminder')await control('#reminderType').fill('Уход');
      await input.setInputFiles(photos[2]);
      await control('[data-pc-click="'+section+'-save"]').click();
      await control('#'+section+'Form').waitFor({state:'hidden'});
      await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
      assert.equal(profiles.get(uid).data[list].length,1);
      const saved=await page.evaluate(list=>appData[list][0],list);
      assert.deepEqual(profiles.get(uid).data[list][0].photos,saved.photos);
      assert.equal(saved.photos.length,3);
      await show(section);
      await check(area+' .record-attachment', expected);
      await checkGallery(area);
      // Simulate a damaged old attachment and replace just that slot.
      await page.evaluate(async list=>{
        const c=document.createElement('canvas');c.width=c.height=1;
        appData[list][0].photos[1]=c.toDataURL('image/jpeg');
        await saveData();
      },list);
      await control(area+' .repair-photo input').setInputFiles(photos[1]);
      await check(area+' .record-attachment',expected);
      assert.deepEqual(profiles.get(uid).data[list][0],saved);
    }
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    available=false;await context.setOffline(true);
    await page.reload();await control('#homePage').waitFor();
    await show('health');await check(history+' .record-attachment',expected);
    await checkGallery(history);
    await show('reminder');await check(active+' .record-attachment',expected);
    await page.evaluate(()=>{changeReminderMark(appData,appData.reminders[0],getActivePetKey());openEntryHistory({dataset:{historyType:'reminder'}});});
    await checkGallery(history);
    await control(history+' .attachment-open').first().click();
    await page.evaluate(()=>resetActiveAccountData());
    assert(await viewer.isHidden());
    assert.equal(await control(full).getAttribute('src'),null);
    assert.deepEqual(errors,[]);
    console.log('PASS: uncropped previews, zoom, navigation, removal, replacement, completed reminders, reload and account reset.');
    return;
  }
  if(process.argv.includes('--support')){
    page.setDefaultTimeout(7500);
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    const control=selector=>page.locator(selector);
    const tab=name=>control('[data-support="'+name+'"]');
    const send=control('#careSupportForm button[type=submit]');
    const field=control('#careSupportMessage');
    const cards=control('#supportList .support-ticket');
    const capture=async name=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'No page overflow: '+name);
      await page.screenshot({path:path.join(root,'.tools/support-'+name+'.png')});
    };
    for(let n=0;n<22;n++)reports.push({actor:other,message:'Ошибка '+n+' <img onerror=alert(1)> '+'д'.repeat(90),id:crypto.randomUUID(),topic:'records'});
    await control('.care-nav-more').click();
    await control('#careMoreMenu [data-target="support"]').click();
    await tab('inbox').waitFor();
    await capture('form');
    await field.fill('   ');await send.click();assert.equal(reports.length,22);
    await field.fill('Черновик');await tab('inbox').click();
    await cards.first().waitFor();assert.equal(await cards.count(),20);
    await cards.first().locator('summary').click();assert.equal(await control('#supportList img').count(),0);
    await page.setViewportSize({width:320,height:790});await capture('inbox');
    await control('#supportNext').click();await page.waitForFunction(()=>document.querySelectorAll('.support-ticket').length===22);
    await control('#supportFind input').fill('Ошибка 17 ');await control('#supportFind button').click();
    await page.waitForFunction(()=>document.querySelectorAll('.support-ticket').length===1);
    await tab('mine').click();await control('.support-empty').waitFor();
    await tab('write').click();assert.equal(await field.inputValue(),'Черновик');
    await control('#supportAttach').uncheck();
    await control('#supportTopic').selectOption('reminders');
    await field.fill('Моё обращение');
    available=false;await context.setOffline(true);
    await send.evaluate(button=>{button.click();button.click()});
    await control('.support-ticket.is-pending').waitFor();
    assert.equal(await cards.count(),1);
    await page.reload();await page.waitForFunction(()=>activeUserId&&document.getElementById('homePage').style.display==='block');
    await page.evaluate(()=>showProfile());await control('#profilePage [data-care="support"]').click();await tab('mine').click();
    await control('.support-ticket.is-pending').waitFor();assert.equal(await tab('inbox').isVisible(),false);
    available=true;await context.setOffline(false);
    await page.waitForFunction(()=>document.querySelector('.ticket-state')?.textContent==='Доставлено');
    assert.equal(reports.length,23);assert.equal(reports.at(-1).diagnostics,null);assert.equal(reports.at(-1).topic,'reminders');
    await page.setViewportSize({width:1280,height:940});await capture('desktop');
    await tab('inbox').click();await cards.first().waitFor();
    await page.evaluate(auth=>supabaseClient.auth.setSession({access_token:auth.access_token,refresh_token:auth.refresh_token}),session(other));
    await page.waitForFunction(id=>activeUserId===id&&document.getElementById('homePage').style.display==='block',other);
    assert.equal(await control('#supportPageContent').textContent(),'');
    await page.evaluate(()=>showProfile());await control('#profilePage [data-care="support"]').click();await tab('mine').click();
    await cards.first().waitFor();assert.equal(await tab('inbox').isVisible(),false);
    assert(!(await control('#supportList').textContent()).includes('Моё обращение'));
    assert.deepEqual(errors,[]);
    console.log('PASS: support entry, personal reports, staff inbox and search, pagination, draft, offline queue, privacy, reconnect, account isolation and layouts.');
    return;
  }
  if(process.argv.includes('--instant-start')){
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    const key='sb-qexiyikdmdbdxgusqnee-auth-token';
    const home=()=>page.waitForFunction(id=>window.PetCareSync && activeUserId===id &&
      document.getElementById('homePage').style.display==='block' && appData.pet.id==='pet-one',uid,{timeout:3500});
    const signedOut=()=>page.waitForFunction(()=>window.PetCareSync&&!activeUserId&&
      document.getElementById('authPage').style.display==='flex',null,{timeout:3500});
    await page.addInitScript(()=>{
      window.sawLogin=false;
      function watch(){
        if(document.getElementById('authPage')?.offsetWidth)window.sawLogin=true;
        if(!document.getElementById('homePage')?.offsetWidth)requestAnimationFrame(watch);
      }
      requestAnimationFrame(watch);
    });
    const expire=()=>page.evaluate(key=>{
      const session=JSON.parse(localStorage.getItem(key));
      session.expires_at=Math.floor(Date.now()/1000)-120;
      localStorage.setItem(key,JSON.stringify(session));
    },key);
    // The device claims to be online, but auth refresh cannot complete yet.
    let resume,started;
    const stalled=new Promise(resolve=>{resume=resolve});
    const authURL='**/auth/v1/token**';
    const delay=async route=>{started=true;await stalled;await route.fallback()};
    await context.route(authURL,delay);
    await expire();
    await page.reload({waitUntil:'domcontentloaded'});
    try {
      await home();
      for(let n=0;n<100&&!started;n++)await new Promise(resolve=>setTimeout(resolve,10));
      assert(started,'Refresh request should be pending');
      assert.equal(await page.evaluate(()=>sawLogin),false,'No login flash during restore');
      assert.equal(await page.locator('#syncStatusBar').getAttribute('data-phase'),'loading');
    } finally {resume();await context.unroute(authURL,delay)}
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    available=false;
    await page.reload({waitUntil:'domcontentloaded'});
    await home();
    await page.waitForFunction(()=>PetCareSync.state.phase==='error');
    available=true;
    await page.locator('#syncStatusBar button').click();
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    await expire();
    available=false;await context.setOffline(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await home();
    assert.equal(await page.evaluate(()=>sawLogin),false);
    assert.equal(await page.locator('#syncStatusBar').getAttribute('data-phase'),'offline');
    await page.locator('#dailyTaskList .task-complete').first().click();
    await page.waitForFunction(()=>PetCareSync.state.pending===1);
    await page.reload({waitUntil:'domcontentloaded'});
    await home();
    assert.equal(await page.locator('#dailyTaskList .task-complete').first().getAttribute('aria-pressed'),'true');
    available=true;await context.setOffline(false);
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved',null,{timeout:20000});
    assert.equal(profiles.get(uid).data.completedTasks.length,1);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    available=false;await context.setOffline(true);
    await page.evaluate(()=>logoutUser());
    await page.reload({waitUntil:'domcontentloaded'});
    await signedOut();
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
    assert(await page.evaluate(async uid=>Boolean(await PetCareSync.get('profiles',uid)),uid),'A snapshot alone must not grant access');
    await page.evaluate(({key,session})=>localStorage.setItem(key,JSON.stringify(session)),{key,session:session(other)});
    await page.reload({waitUntil:'domcontentloaded'});
    await signedOut();
    assert.equal(await page.evaluate(async id=>await PetCareSync.get('profiles',id),other),undefined,'No fake empty profile on first offline visit');
    await page.evaluate(key=>localStorage.removeItem(key),key);
    available=true;await context.setOffline(false);
    await page.reload();
    await signedOut();
    await page.locator('#loginEmail').fill('owner@example.test');
    await page.locator('#loginPassword').fill('test-only-password');
    await page.locator('#loginButton').click();
    await home();
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.equal(await page.locator('#loginPassword').inputValue(), '');
    await page.evaluate(()=>{
      document.getElementById('recordNote').value='private note';
      document.getElementById('registerPassword').value='test-only-password';
      document.getElementById('eventHistory').textContent='private history';
      document.getElementById('healthExportDialog').showModal();
    });
    await page.evaluate(()=>logoutUser());
    await signedOut();
    assert.equal(await page.locator('#recordNote').inputValue(), '');
    assert.equal(await page.locator('#registerPassword').inputValue(), '');
    assert.equal(await page.locator('#eventHistory').textContent(), '');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    await page.reload();
    await signedOut();
    assert.deepEqual(errors,[]);
    console.log('PASS: startup during stalled refresh, no login flash, retry, expired session offline, edit/reload, reconnect, uncached profile, password login and offline/online sign-out.');
    return;
  }
  if(process.argv.includes('--routine-feedback')){
    if(process.argv.includes('--desktop'))await page.setViewportSize({width:1440,height:940});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{
      appData.pet.dailyRoutine=PetCareRoutine.items().map(task=>task.id==='walk'?{...task,checks:2}:task);
      PetCareRoutine.render();
      window.pulses=[];
      document.addEventListener('animationstart',event=>{
        if(event.animationName==='pc-marked')pulses.push(event.target.dataset.taskId);
      });
    });
    const buttons=page.locator('#dailyTaskList .task-complete');
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    await page.evaluate(async()=>{
      await document.fonts.ready;
      document.querySelector('#homePage section.today').scrollIntoView({block:'center',behavior:'instant'});
    });
    // Measure layout, not the intentional transform of a pulsing check.
    const layout=()=>buttons.evaluateAll(list=>({
      scroll:window.scrollY,top:document.querySelector('#homePage section.today').offsetTop,
      height:document.getElementById('dailyTaskList').offsetHeight,
      checks:list.map(b=>[b.offsetLeft,b.offsetTop])
    }));
    const before=await layout();
    const progressState=()=>page.locator('#routineArc').evaluate(arc=>[
      Number(arc.getAttribute('stroke-dashoffset')),
      arc.closest('.routine-progress').classList.contains('is-complete')
    ]);
    assert.deepEqual(await progressState(),[100,false]);
    holdSync=true;
    const feedback=await buttons.evaluateAll(([feeding,first,second])=>{
      const active=button=>{
        const pulse=button.getAnimations().find(a=>a.animationName==='pc-marked')?.effect.getTiming();
        return button.isConnected&&button.disabled&&button.getAttribute('aria-pressed')==='true'&&
          pulse?.delay===0&&pulse.duration>=350&&pulse.duration<=600;
      };
      feeding.click();
      const immediate=active(feeding);
      first.click(); second.click(); second.click();
      return [immediate,active(feeding),active(first),active(second),document.getElementById('routineProgress').value];
    });
    assert.deepEqual(feedback,[true,true,true,true,3],'Each pulse starts immediately, lasts 350–600 ms and survives adjacent taps');
    assert.deepEqual(await progressState(),[25,false],'The ring counts individual marks, including repeated tasks');
    const locallyReady=()=>page.waitForFunction(()=>!document.querySelector('#dailyTaskList .task-complete:disabled'),null,{timeout:3500});
    const stored=()=>page.evaluate(async()=>{
      const state=await PetCareSync.get('profiles',activeUserId);
      return [state.pending,state.data.completedTasks.length,state.data.activityHistory.filter(row=>row.kind==='task').length];
    });
    await locallyReady();
    assert.deepEqual(await stored(),[true,3,3],'All three marks must be durable before the controls unlock');
    await page.waitForFunction(()=>pulses.length===3&&!document.querySelector('.just-marked'));
    assert(releaseSync,'Server response should still be pending');
    assert.equal(profiles.get(uid).data.completedTasks.length,0);
    assert.equal(await page.evaluate(()=>PetCareSync.state.phase),'pending');
    assert.deepEqual(await layout(),before,'Saving and showing authors should not move the page or checks');
    // Undo an individual mark while the older snapshot is still in flight.
    await buttons.nth(1).click();
    await locallyReady();
    assert.deepEqual(await stored(),[true,2,2]);
    assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'false');
    releaseSync();releaseSync=null;
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.deepEqual(await stored(),[false,2,2]);
    assert.deepEqual(profiles.get(uid).data.completedTasks.map(row=>row.id).sort(),['feeding','walk::check:2']);
    assert.equal(profiles.get(uid).data.activityHistory.filter(row=>row.kind==='task').length,2);
    assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'false');
    assert.equal(await page.evaluate(()=>pulses.length),3,'No replay when sync completes');
    assert.deepEqual(await layout(),before,'Undo and server acknowledgement should keep the same layout');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>{
      const save=PetCareSync.save;
      PetCareSync.save=async()=>{PetCareSync.save=save;throw Error('test_storage_failure')};
    });
    await buttons.nth(1).click();
    await page.waitForFunction(()=>document.getElementById('routineStatus').textContent.includes('не сохранена'));
    assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'false');
    assert.deepEqual(await page.evaluate(()=>[pulses.length,appData.completedTasks.length,document.getElementById('routineProgress').value]),[3,2,2]);
    assert.deepEqual(await progressState(),[50,false],'The ring rolls back on a failed local save');
    await buttons.evaluateAll(list=>list.filter(b=>b.getAttribute('aria-pressed')==='false').forEach(b=>b.click()));
    await locallyReady();
    assert.deepEqual(await progressState(),[0,true]);
    assert.equal(await page.locator('.routine-progress').evaluate(el=>el.getAnimations({subtree:true}).length),0);
    assert.deepEqual(await layout(),before,'The final mark must not shift the checklist');
    assert.deepEqual(errors,[]);
    console.log('PASS: immediate feedback, unlock after local commit, undo before network acknowledgement, concurrent taps, no replay, reduced motion and rollback.');
    return;
  }
  if(process.argv.includes('--phone')){
    await require('./check-phone.cjs')({page,context,profiles,uid,other,session,setAvailable:value=>{available=value;}});
    assert.deepEqual(errors,[]);
    return;
  }
  if(process.argv.includes('--small-pets')){
    await require('./check-small-pets.cjs')({page,context,profiles,uid,setAvailable:value=>{available=value;}});
    assert.deepEqual(errors,[]);
    return;
  }
  if(process.argv.includes('--cats')){
    await require('./check-cat-models.cjs')({page,context,profiles,uid,setAvailable:value=>{available=value;}});
    assert.deepEqual(errors,[]);
    return;
  }
  if(process.argv.includes('--dogs')){
    page.setDefaultTimeout(10000);
    await page.emulateMedia({reducedMotion:'reduce'});
    const canvas=async (key,slot='profile')=>{
      await page.locator('[data-pet-scene="'+slot+'"] canvas[data-model="'+key+'"]').waitFor();
      assert.equal(await page.locator('.pet-scene canvas').count(),1);
    };
    const selectDog=id=>page.locator('#dogChoices [data-dog="'+id+'"]').click();
    const open=async()=>{
      await page.locator('#coverOpen').click();
      await page.locator('#coverModes [aria-controls="dogChoices"]').click();
    };
    const save=async()=>{
      await page.locator('#coverSave').click();
      await page.locator('#coverDialog').waitFor({state:'hidden'});
    };
    await canvas('dog:classic');
    await open();
    const ids=await page.evaluate(()=>PetCareDogs.models.map(d=>d.id));
    assert(ids.length>=132 && new Set(ids).size===ids.length);
    assert.deepEqual(await page.evaluate(()=>PetCareDogs.models.flatMap(d=>d.words.filter(w=>
      PetCareDogs.match(w)!==d || !PetCareDogs.search(w).includes(d)))),[]);
    assert.equal(await page.locator('#dogBreeds option').count(),ids.length-1);
    assert.equal(await page.locator('#dogChoices button').count(),ids.length+1);
    await page.evaluate(async()=>{
      const buttons=document.querySelectorAll('#dogChoices button[data-dog]');
      for (const button of buttons) {
        const id=button.dataset.dog;
        if (!id) continue;
        button.click();
        const start=performance.now();
        while (document.querySelector('[data-pet-scene="cover"] canvas')?.dataset.model!=='dog:'+id) {
          if(performance.now()-start>5000)throw Error('Missing 3D model '+id);
          await new Promise(requestAnimationFrame);
        }
        if (button.getAttribute('aria-pressed')!=='true'||document.querySelectorAll('.pet-scene canvas').length!==1)
          throw Error('Invalid selection '+id);
      }
    });
    const search=page.locator('#dogSearch');
    await search.fill('pomeranian');await selectDog('pomeranian');await canvas('dog:pomeranian','cover');
    await search.fill('неттакойпороды');
    assert.equal(await page.locator('#dogChoices button').count(),0);
    await canvas('dog:pomeranian','cover');
    await search.fill('шпиц');assert(await page.locator('#dogChoices [data-dog="pomeranian"]').isVisible());
    await search.fill('');
    assert.equal(await page.locator('#dogChoices [aria-pressed=true]').getAttribute('data-dog'),'pomeranian');
    for (const [width,height] of [[320,568],[390,844],[1280,720]]) {
      await page.setViewportSize({width,height});
      assert(await page.locator('#dogChoices').evaluate(el=>el.clientWidth>=el.scrollWidth-1),'Grid at '+width);
    }
    await page.locator('#coverCancel').click();await canvas('dog:classic');
    await page.evaluate(()=>openPetForm(false));
    const breed=page.locator('#breedInput'),petType=page.locator('#animalInput'),model=page.locator('#dogModelInput');
    assert.deepEqual(await petType.locator('option').evaluateAll(options=>options.map(o=>o.value)),
      ['🐶','🐱','🐰','🐹','🐦','🦜','🐢','🐠']);
    for(const [text,id] of [['Вельш-корги пемброк','corgi'],['Siberian Husky','husky'],['Шиба ину','shiba'],
      ['Немецкая овчарка','shepherd'],['Далматинец','dalmatian'],['Щенок бордер-колли','border'],
      ['корги кардиган','cardigan'],['АЛАБАЙ','alabai'],['Йорк','yorkie'],['Той пудель','toy-poodle'],
      ['Русская цветная болонка','bolonka'],['Хаски, метис','husky'],['Такса длинношёрстная','long-dachshund'],
      ['Bichon Frisé','bichon'],['Джек-рассел-терьер','jack'],['Метис','classic'],['Лабрадор-ретривер','labrador']]){
      await breed.fill(text);await canvas('dog:'+id,'preview');
    }
    await page.locator('#dogSelector button').last().click();await canvas('dog:classic','preview');
    await page.locator('#dogSelector button').first().click();await canvas('dog:labrador','preview');
    await page.locator('#savePetButton').click();await page.locator('#petPage').waitFor();
    await page.evaluate(()=>showHome());await canvas('dog:labrador');
    await open();await selectDog('husky');await save();await canvas('dog:husky');
    assert.equal(profiles.get(uid).data.pet.breed,'Лабрадор-ретривер');
    assert.equal(profiles.get(uid).data.pets[0].dogModel,'husky');
    await page.evaluate(()=>openPetForm(true));
    assert.equal(await model.inputValue(),'');
    assert.equal(await petType.inputValue(),'🐶');
    await page.locator('#nameInput').fill('Луна');
    await petType.selectOption('🐱');assert(await model.isVisible());await canvas('cat:tabby','preview');
    await petType.selectOption('🐰');assert(await model.isVisible());await canvas('rabbit:snow','preview');
    await petType.selectOption('🐶');await breed.fill('Мальтипу');await canvas('dog:maltipoo','preview');
    await breed.fill('Такса');await canvas('dog:dachshund','preview');
    await page.locator('#savePetButton').click();await page.locator('#petPage').waitFor();
    const newDog=await page.evaluate(()=>getActivePetKey());
    await page.evaluate(()=>showHome());await canvas('dog:dachshund');
    await page.evaluate(()=>switchPet('older-dog'));await canvas('dog:corgi');
    await page.evaluate(()=>openPetForm(false));
    assert.equal(await petType.inputValue(),'🐶');
    assert.equal(await breed.inputValue(),'Корги');
    assert.equal(await model.inputValue(),'corgi');
    await page.locator('#savePetButton').click();await page.locator('#petPage').waitFor();
    const saved=profiles.get(uid).data;
    assert.equal(saved.pet.id,'older-dog');
    assert.equal(saved.pet.animal,'🐶');
    assert.equal(saved.pet.birthDate,'2025-03-10');
    assert.equal(saved.pet.dogModel,'corgi');
    assert.equal(saved.healthRecords.find(r=>r.id==='visit').petId,'older-dog');
    await page.evaluate(()=>showHome());
    await page.evaluate(()=>switchPet('pet-one'));await canvas('dog:husky');
    await open();await selectDog('');await save();await canvas('dog:labrador');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    available=false;await context.setOffline(true);
    await open();await search.fill('йорк');await selectDog('yorkie');await save();await canvas('dog:yorkie');
    await page.reload();await canvas('dog:yorkie');
    await page.evaluate(async()=>{
      const image=new Image();
      image.src=getComputedStyle(document.querySelector('.hero-pet-scene .dog-portrait')).backgroundImage.split('"')[1];
      await image.decode();
      if(image.width!==128*PetCareDogs.columns||image.height!==128*Math.ceil(PetCareDogs.models.length/PetCareDogs.columns))
        throw Error('Stale dog portraits');
    });
    available=true;await context.setOffline(false);await page.evaluate(()=>PetCareSync.flush());
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.equal(profiles.get(uid).data.pet.dogModel,'yorkie');
    await page.evaluate(()=>switchPet('older-dog'));await canvas('dog:corgi');
    await page.evaluate(id=>switchPet(id),newDog);await canvas('dog:dachshund');
    await open();await selectDog('corgi');
    await page.evaluate(auth=>supabaseClient.auth.setSession({access_token:auth.access_token,refresh_token:auth.refresh_token}),session(other));
    await page.waitForFunction(id=>activeUserId===id && appData.pet.id==='pet-other',other);
    await page.locator('#coverDialog').waitFor({state:'hidden'});
    await canvas('dog:classic');
    assert.deepEqual(errors,[]);
    console.log('PASS:',ids.length,'dog models, single dog option, legacy puppy profiles, non-dog, search, automatic and manual previews, cancellation, offline sync, pet and account isolation.');
    return;
  }
  if(process.argv.includes('--vethelp')){
    await page.emulateMedia({reducedMotion:'reduce'});
    const section=page.locator('#vetHelpPage'),links=section.locator('.vet-services a'),back=section.locator('.page-header button');
    const urls=['televet','pet-insurance','test-checker','emergency-care-course'].map(path=>'https://petstory.ru/'+path+'/');
    const requests=[];
    await context.route('https://petstory.ru/**',route=>{
      requests.push([route.request().url(),route.request().headers().referer]);
      return route.fulfill({contentType:'text/html',body:'Petstory'});
    });
    for(const width of [1440,900,760,600,390,320]){
      await page.setViewportSize({width,height:844});
      if(width<760){
        await page.locator('.care-nav-more').click();
        await page.locator('#careMoreMenu [data-target="nav-vethelp"]').click();
      }else await page.locator('.bottom-menu [data-pc-click="nav-vethelp"]').click();
      await section.waitFor();
      assert(await section.getByText('Ресурс предоставляется через Petstory.').isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout at '+width);
      assert.equal(await links.count(),4);
      if(width===390){
        for(const link of await links.all()){
          const [tab]=await Promise.all([context.waitForEvent('page'),link.click()]);
          await tab.waitForLoadState();
          assert.equal(await tab.evaluate(()=>window.opener),null);
          await tab.close();
          assert(await section.isVisible());
        }
        assert.deepEqual(requests,urls.map(url=>[url,undefined]));
      }
      await back.click();
      await page.locator('#homePage').waitFor();
    }
    await page.locator('.bottom-menu [data-pc-click="nav-health"]').click();
    await page.locator('#healthPage [data-pc-click="nav-vethelp"]').click();
    await back.click();
    await page.locator('#healthPage').waitFor();
    await page.locator('.bottom-menu [data-pc-click="nav-home"]').click();
    await page.getByRole('button',{name:'Найти функцию',exact:true}).click();
    await page.locator('#extrasFeatureQuery').fill('страховка');
    await page.locator('#extrasFeatureQuery').press('Enter');
    await section.waitFor();
    assert.equal(await section.locator('#vetLinkChoice').inputValue(),urls.at(-1));
    await section.locator('#vetLinkHelp summary').click();
    await section.locator('#vetLinkChoice').selectOption(urls[2]);
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
    await section.locator('#vetCopy').click();
    assert.equal(await section.locator('#vetManualLink').inputValue(),urls[2]);
    assert(await section.locator('#vetManualLink').isVisible());
    await context.setOffline(true);
    await section.locator('.vet-offline').waitFor();
    await links.first().click();
    assert.equal(requests.length,4);
    assert.match(await section.locator('#vetLinkStatus').innerText(),/Нет связи/);
    await context.setOffline(false);
    await section.locator('.vet-offline').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('PASS: Petstory links, no referrer or opener, mobile and desktop navigation, health return, search and offline notice.');
    return;
  }
  if(process.argv.includes('--family')){
    await require('./check-family.cjs')({page,context,profiles,uid,other,base,session,setAvailable:value=>{available=value;}});
    assert.deepEqual(errors,[]);return;
  }
  if(process.argv.includes('--covers')||process.argv.includes('--scenery')){
    page.setDefaultTimeout(7500);
    await page.emulateMedia({reducedMotion:'reduce'});
    const home=page.locator('.studio-welcome'),modal=page.locator('#coverDialog');
    const open=()=>page.locator('#coverOpen').click();
    const places=['fjord','lavender','bamboo','dunes','blossom','balloons','autumn','winter','savanna','city','aurora','space'];
    const depth=['express','wheel','camp','biplane','jelly','castle','canyon','pond','observatory','fairy','harbor','falls','rail','orbit','islands','reef','lights','mill'];
    const nature=['meadow','lagoon','vineyard','redwoods','cascade','marina','lotus','baikal','mesa','cape','galaxy','drizzle','alpine','sunset','grove','lodge'];
    const panels={
      'valley-hours':['morning','day','dusk','night'], 'coast-and-summit':['peaks','sea'],
      'far-horizons':places.slice(0,4), 'seasons-painted':places.slice(4,8), 'worlds-at-dusk':places.slice(8),
      'sunlit-trails':nature.slice(0,4), 'quiet-waters':nature.slice(4,8), afterglow:nature.slice(8,12), 'wild-places':nature.slice(12)
    };
    const images=new Map(Object.entries(panels).flatMap(([atlas,items])=>items.map((name,i)=>[name,{atlas,i}])));
    const group=name=>depth.includes(name)?'depth':nature.includes(name)?'nature':places.includes(name)?'places':'classic';
    const filter=group=>modal.locator('[data-collection="'+group+'"]').click();
    const choose=async name=>{
      const option=modal.locator('[data-cover="'+name+'"]');
      if(await modal.locator('#coverChoices').getAttribute('data-group')!==group(name))await filter(group(name));
      for(let i=0;i<3&&!await option.isVisible();i++)await modal.locator('#coverPager button').last().click();
      await option.click();
    };
    const save=async()=>{await modal.locator('#coverSave').click();await modal.waitFor({state:'hidden'});};
    const original=await home.getAttribute('data-sky'),greeting=await page.locator('#homeGreeting').textContent();
    await open();
    const artwork=['sea','peaks',...places,...depth];
    assert.equal(await modal.locator('[data-cover]').count(),artwork.length+nature.length+6);
    await modal.locator('[data-pet-scene=cover] canvas').waitFor();
    for (const [width,height] of [[320,568],[375,667],[1180,720],[1440,900],[390,844]]) {
      await page.setViewportSize({width,height});
      for (const [collection,count] of [['classic',8],['places',12],['nature',4],['depth',6]]) {
        await filter(collection);
        assert.equal(await modal.locator('[data-cover]:visible').count(),count);
        assert.equal(await modal.locator('#coverPager').isVisible(),['nature','depth'].includes(collection));
        assert(await modal.locator('#coverChoices').evaluate(el=>el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1),'Cover grid '+collection+' at '+width);
        assert(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Cover dialog at '+width);
      }
    }
    const visible=()=>modal.locator('[data-cover]:visible').evaluateAll(nodes=>nodes.map(el=>el.dataset.cover));
    for(const [collection,scenes,count] of [['nature',nature,4],['depth',depth,6]]){
      await filter(collection);
      await modal.locator('#coverPager button').first().click();
      assert.deepEqual(await visible(),scenes.slice(-count),'Previous wraps to the last page');
      await modal.locator('#coverPager button').last().click();
      assert.deepEqual(await visible(),scenes.slice(0,count));
      assert.equal(await modal.locator('.cover-preview').getAttribute('data-sky'),original);
    }
    const crops=new Set();
    // Swiping changes only the page. A quick stationary tap then selects once,
    // even on browsers that suppress a synthetic click after a gesture.
    await filter('nature');
    const gesture=await modal.locator('#coverChoices').evaluate(grid=>{
      function touch(target,type,x,y) {
        const event=new Event(type,{bubbles:true,cancelable:true});
        const point={clientX:x,clientY:y};
        Object.assign(event,{touches:type==='touchstart'?[point]:[],changedTouches:[point]});
        target.dispatchEvent(event);
      }
      const current=grid.querySelector('[data-cover=lagoon]');
      touch(current,'touchstart',215,330);touch(current,'touchend',80,331);
      const art=grid.querySelector('[data-cover=baikal]');
      const rect=art.getBoundingClientRect();
      let clicks=0;
      art.addEventListener('click',()=>clicks++,{once:true});
      for(const type of ['touchstart','touchend'])touch(art,type,rect.x+rect.width/2,rect.y+rect.height/2);
      return [grid.dataset.page,art.getAttribute('aria-pressed'),clicks];
    });
    assert.deepEqual(gesture,['1','true',1]);
    for (const scene of ['morning','day','dusk','night',...artwork,...nature,'day']) {
      await choose(scene);
      assert.equal(await modal.locator('.cover-preview').getAttribute('data-sky'),scene);
      for (const target of ['.cover-preview','[data-cover="'+scene+'"]']) {
        const layer=modal.locator(target+' .cover-art');
        assert.equal(await layer.getAttribute('href'),artwork.includes(scene)?'#landscape-'+scene:null);
        assert.equal(await modal.locator(target+' .cover-park').isHidden(),artwork.includes(scene)||nature.includes(scene));
        assert.equal(await modal.locator(target+' .sky-weather').count(),0);
        if(images.has(scene)){
          const {atlas,i}=images.get(scene),pair=panels[atlas].length===2;
          const crop=await modal.locator(target+' .pet-landscape').evaluate(el=>{
            const s=getComputedStyle(el,'::before');
            return {url:s.backgroundImage,pos:s.backgroundPosition,size:s.backgroundSize,w:parseFloat(s.width),h:parseFloat(s.height),width:el.clientWidth,height:el.clientHeight};
          });
          assert(crop.url.includes(atlas+'.webp'),scene);
          assert.equal(crop.pos,pair?'0% '+(i*100)+'%':(i%2*100)+'% '+(i>1?100:0)+'%',scene);
          assert.equal(crop.size,pair?'100% 200%':'200% 200%',scene);
          assert(crop.w>=crop.width&&crop.h>=crop.height&&Math.abs(crop.w/crop.h-2)<.01,scene);
          crops.add(crop.url+crop.pos);
        }
        if(depth.includes(scene)&&target==='.cover-preview'){
          const planes=modal.locator(target+' .depth-plane');
          assert.equal(await planes.count(),4);
          assert(await planes.evaluateAll(nodes=>nodes.every(el=>el.getBBox().width>0)));
          assert.equal(await planes.evaluateAll(nodes=>new Set(nodes.map(el=>new DOMMatrix(getComputedStyle(el).transform).m43)).size),4);
          assert.equal(await modal.locator('.depth-world').evaluate(el=>getComputedStyle(el).animationName),'none');
        }else if(artwork.includes(scene))assert(await layer.evaluate(el=>el.getBBox().width>0));
      }
      assert.equal(await home.getAttribute('data-sky'),original);
    }
    assert.equal(crops.size,images.size);
    await page.keyboard.press('Escape');
    await home.locator('canvas').waitFor();
    assert.equal(await home.getAttribute('data-sky'),original);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await open();
    const preview=modal.locator('.cover-preview');
    const homeEffect=home.locator('.sky-weather i').first();
    assert.equal(await homeEffect.evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
    for (const [width,height] of [[320,568],[375,667],[1180,720],[390,844]]){
      await page.setViewportSize({width,height});
      for (const scene of ['redwoods','express']){
        await choose(scene);
        assert(await modal.evaluate(el=>{
          const grid=el.querySelector('#coverChoices');
          return grid.scrollHeight<=grid.clientHeight+1 && el.scrollHeight<=el.clientHeight+1;
        }),'Both rows and save button fit with motion controls at '+width+' for '+scene);
      }
    }
    const detail={islands:'.sky-stream',reef:'.sky-swim',lights:'.sky-float',mill:'.sky-rotor',
      express:'.roam-track',wheel:'.roam-wheel',camp:'.roam-fire',biplane:'.roam-plane',jelly:'.roam-jelly',
      castle:'.roam-flag',canyon:'.roam-road',pond:'.roam-dragonfly',observatory:'.roam-scope',fairy:'.roam-butterfly',
      falls:'.sky-foam',harbor:'.sky-beam',rail:'.sky-cable',orbit:'.moon-orbit i'};
    for(const scene of [...images.keys(),...depth]){
      await choose(scene);
      const effect=preview.locator('.sky-weather i').first();
      assert.notEqual(await effect.evaluate(el=>getComputedStyle(el).animationName),'none',scene+' animated');
      assert.equal(await modal.locator('#coverChoices .sky-weather').count(),0);
      assert.equal(await preview.locator('.depth-plane').count(),depth.includes(scene)?4:0);
      if(images.has(scene))assert(await preview.locator('.sky-weather').evaluate(el=>getComputedStyle(el,'::before').backgroundImage!=='none'),scene+' light');
      if(detail[scene]){
        const node=preview.locator('.depth-world '+detail[scene]).first();
        assert.notEqual(await node.evaluate(el=>getComputedStyle(el).animationName),'none',scene+' detail');
      }
    }
    for(const scene of ['auto','sea','night','blossom','lodge','drizzle','wheel','mill']){
      await choose(scene);
      await modal.locator('#coverMotion').uncheck();
      assert.equal(await preview.locator('.sky-weather').count(),0);
      await modal.locator('#coverMotion').check();
      assert.equal(await preview.locator('.sky-weather').count(),1);
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await preview.locator('.sky-weather').waitFor({state:'detached'});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await preview.locator('.sky-rotor').waitFor({state:'attached'});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.cover-preview .sky-rotor')).animationPlayState==='running');
    await preview.hover({position:{x:12,y:14}});
    await page.waitForFunction(()=>document.querySelector('.cover-preview .depth-camera').style.transform.includes('rotateY'));
    await modal.locator('#coverMotion').uncheck();
    assert.equal(await preview.locator('.depth-world').evaluate(el=>getComputedStyle(el).animationName),'none');
    assert(await modal.locator('#coverModel').isChecked());
    await modal.locator('#coverCancel').click();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.studio-welcome .sky-weather i')).animationPlayState==='running');
    assert.equal(await home.getAttribute('data-sky'),original);
    await page.emulateMedia({reducedMotion:'reduce'});
    if(process.argv.includes('--scenery')){
      await open();await choose('reef');await save();
      assert.equal(await home.locator('.depth-plane').count(),4);
      assert.equal(await page.locator('body').getAttribute('data-scenery'),'reef');
      await page.evaluate(()=>resetActiveAccountData());
      assert.equal(await page.locator('body').getAttribute('data-scenery'),null);
      assert.equal(await home.locator('.depth-view').count(),0);
      assert.deepEqual(errors,[]);
      console.log('PASS: all 54 covers, responsive filters, depth, camera, animations, reduced motion and account reset.');
      return;
    }
    await page.locator('#homePage [data-kind=features]').click();
    await page.locator('#extrasFeatureQuery').fill('заставка');
    await page.locator('.extras-result').filter({hasText:'Заставка на главной'}).click();
    await choose('peaks');
    await modal.locator('#coverModel').uncheck();
    await page.evaluate(()=>{
      const save=PetCareSync.save;
      PetCareSync.save=async()=>{PetCareSync.save=save;throw new Error('test_storage_failure')};
    });
    await modal.locator('#coverSave').click();
    await modal.locator('#coverHint.cover-error').waitFor();
    assert.equal(await home.getAttribute('data-sky'),original);
    assert.equal(await page.evaluate(()=>appData.preferences.homeCover),undefined);
    await save();
    assert.equal(profiles.get(uid).data.preferences.homeCover.scene,'peaks');
    assert(profiles.get(uid).data.preferences.onboardingDismissed);
    await page.reload();await home.waitFor();
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await home.getAttribute('data-sky'),'peaks');
    assert.equal(await page.locator('#homeGreeting').textContent(),greeting);
    assert(await home.locator('.hero-pet-scene').isHidden());
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    available=false;await context.setOffline(true);
    await open();await choose('aurora');await save();
    await page.reload();await home.waitFor();
    assert.equal(await home.locator('.cover-art').getAttribute('href'),'#landscape-aurora');
    assert(await home.locator('.cover-art').evaluate(el=>el.getBBox().width>0));
    await page.emulateMedia({reducedMotion:'no-preference'});
    await open();await choose('lodge');await save();
    await page.reload();await home.waitFor();
    assert.equal(await home.getAttribute('data-sky'),'lodge');
    for(const [atlas,items] of Object.entries(panels))assert(await page.evaluate(async ([name,count])=>{
      const image=new Image();image.src='/assets/'+name+'.webp';
      await image.decode();
      return image.naturalWidth>=1200&&image.naturalWidth/image.naturalHeight===count/2;
    },[atlas,items.length]),'Offline cover atlas '+atlas);
    await open();
    assert.equal(await modal.locator('[data-collection=nature]').getAttribute('aria-pressed'),'true');
    assert(await modal.locator('[data-cover=lodge]').isVisible());
    await choose('galaxy');await save();
    await page.reload();await home.waitFor();
    assert.equal(await home.getAttribute('data-sky'),'galaxy');
    await open();assert(await modal.locator('[data-cover=galaxy]').isVisible());
    await choose('islands');await save();
    await page.reload();await home.waitFor();
    assert.equal(await home.getAttribute('data-sky'),'islands');
    await open();assert(await modal.locator('[data-cover=islands]').isVisible());
    await choose('fairy');await modal.locator('#coverMotion').uncheck();await save();
    await page.reload();await home.waitFor();
    assert.equal(await home.getAttribute('data-sky'),'fairy');
    assert.equal(await home.locator('.depth-plane').count(),4);
    assert.equal(await home.locator('.depth-world').evaluate(el=>getComputedStyle(el).animationName),'none');
    await open();
    assert.equal(await modal.locator('[data-collection=depth]').getAttribute('aria-pressed'),'true');
    assert(await modal.locator('[data-cover=fairy]').isVisible());
    assert(!await modal.locator('#coverMotion').isChecked());
    await modal.locator('#coverCancel').click();
    await page.emulateMedia({reducedMotion:'reduce'});
    await open();
    const file=modal.locator('#coverFile');
    await file.setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('bad image')});
    await modal.locator('#coverHint.cover-error').waitFor();
    await file.setInputFiles(path.join(root,'assets','petcare-friends.webp'));
    await modal.locator('#coverFocus').fill('75');
    await choose('day');
    assert(!await modal.locator('#coverModel').isChecked());
    await choose('photo');
    for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:width===320?640:844});
      assert(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    }
    await save();
    await page.reload();await home.waitFor();
    assert(await home.locator('.cover-photo').evaluate(async img=>{await img.decode();return img.src.startsWith('data:image/jpeg;base64,')&&img.style.objectPosition==='75% 75%'}));
    available=true;await context.setOffline(false);
    await page.evaluate(()=>PetCareSync.flush());
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.equal(profiles.get(uid).data.preferences.homeCover.scene,'photo');
    await open();
    await page.evaluate(auth=>supabaseClient.auth.setSession({access_token:auth.access_token,refresh_token:auth.refresh_token}),session(other));
    await page.waitForFunction(id=>activeUserId===id && appData.pet.id==='pet-other',other);
    await modal.waitFor({state:'hidden'});
    assert.equal(await page.locator('.cover-photo[src]').count(),0);
    assert.equal(profiles.get(other).data.preferences.homeCover,undefined);
    assert.deepEqual(errors,[]);
    console.log('PASS: cover choices, cancel, search, 3D visibility, fixed scene, invalid image, offline photo, framing, sync and account isolation (mocked accounts).');
    return;
  }
  if(process.argv.includes('--scroll')){
    const settle = () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
    const reveals = () => page.evaluate(() => document.getAnimations().filter(a => a.id === 'pc-reveal').length);
    const enter = async selector => {
      const match = await page.evaluate(selector => {
        const card = [...document.querySelectorAll(selector)].find(e => e.getBoundingClientRect().top > innerHeight + 10);
        if (!card) return false;
        card.dataset.testArrival = 'yes';
        const bottom = Math.min(innerHeight, document.querySelector('.bottom-menu').getBoundingClientRect().top || innerHeight);
        window.scrollBy({top:card.getBoundingClientRect().top - bottom + 90,behavior:'instant'});
        return true;
      },selector);
      assert(match,'Missing card below the fold: '+selector);
      await page.waitForFunction(() => {
        const card = document.querySelector('[data-test-arrival]');
        const animation = card.getAnimations().find(a => a.id === 'pc-reveal');
        if (!animation) return false;
        animation.pause();
        return true;
      },null,{timeout:3500});
    };
    await page.emulateMedia({reducedMotion:'no-preference'});
    await settle();
    assert.equal(await reveals(),0,'Initial viewport should stay still');
    await enter('.home-reminders');
    const firstPassY = await page.evaluate(()=>window.scrollY);
    const card = page.locator('[data-test-arrival]');
    const motion = await card.evaluate(el => {
      const animation = el.getAnimations().find(a=>a.id==='pc-reveal');
      const frames = animation.effect.getKeyframes();
      el.querySelector('button').focus({preventScroll:true});
      delete el.dataset.testArrival;
      return [frames[0].opacity < frames[1].opacity, frames[0].translate !== frames[1].translate, animation.playState];
    });
    assert.deepEqual(motion,[true,true,'idle'],'Focus immediately cancels the effect');
    await page.evaluate(()=>document.getAnimations().filter(a=>a.id==='pc-reveal').forEach(a=>a.finish()));
    await page.evaluate(()=>scrollTo(0,0)); await settle();
    // Repeat the same distance. A fixed offset can reveal a new card on shorter layouts.
    await page.evaluate(y=>scrollTo(0,y),firstPassY); await settle();
    assert.equal(await reveals(),0,'Already seen cards should stay visible on a second pass');
    await page.setViewportSize({width:1366,height:850});
    await page.evaluate(()=>document.querySelector('[data-pc-click="nav-shops"]').click());
    await page.check('#shopModeProduct');
    await page.fill('#shopSearch','Корм');
    await settle();
    await enter('.shop-search-result');
    await page.emulateMedia({reducedMotion:'reduce'}); await settle();
    assert.equal(await reveals(),0,'Changing the OS motion preference stops running reveals');
    assert.equal(await card.evaluate(el=>getComputedStyle(el).opacity),'1');
    await page.evaluate(()=>scrollBy(0,350)); await settle();
    assert.equal(await reveals(),0,'Reduced motion disables new reveals');
    assert.deepEqual(errors,[]);
    console.log('PASS: scroll entrance, focus, second pass, new store results and reduced motion.');
    return;
  }
  if(process.argv.includes('--motion')){
    await page.emulateMedia({reducedMotion:'no-preference'});
    for (const width of [320,390,768,1024,1440]) {
      await page.setViewportSize({width,height:844});
      const failures=await page.evaluate(async()=>{
        const failures=[];
        for(const view of ['pet','health','reminders','shops','stories','profile','assistant','home']){
          document.querySelector('.bottom-menu a[data-pc-click="nav-'+view+'"]').click();
          await Promise.resolve();
          const visible=[...document.querySelectorAll('.app > .page')].filter(el=>getComputedStyle(el).display!=='none');
          const start=visible[0]?.getAnimations().flatMap(a=>a.effect.getKeyframes()).find(k=>k.transform?.startsWith('translate3d('));
          const dx=parseFloat(start?.transform.split('(')[1]);
          if(visible.length!==1||visible[0].id!==view+'Page'||Math.sign(dx)!==(view==='home'?-1:1)||document.documentElement.scrollWidth>innerWidth) failures.push(view);
        }
        return failures;
      });
      assert.deepEqual(failures,[],'Rapid navigation at '+width);
    }
    if (await page.evaluate(()=>!!document.startViewTransition)) {
      await page.evaluate(()=>{
        window.turnLog=[];
        document.addEventListener('animationstart', event=>{
          if(event.animationName==='pc-incoming') window.turnLog.push(document.documentElement.dataset.turn);
        });
      });
      for (const view of ['health','home']) {
        await page.locator('.bottom-menu [data-pc-click="nav-'+view+'"]').click();
        await page.locator('#'+view+'Page').waitFor();
        await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-turn'));
        assert.equal(await page.locator('.app > .page:visible').count(),1);
      }
      assert.deepEqual(await page.evaluate(()=>window.turnLog),['forward','back']);
    }
    // Mobile gestures must render synchronously, with at most one live page slide.
    await page.setViewportSize({width:390,height:844});
    for (const view of ['health','reminders','pet','home']) {
      await page.locator('.bottom-menu [data-pc-click="nav-'+view+'"]').click();
      const state=await page.evaluate(()=>[
        document.querySelector('.app > .page[style*="display: block"]')?.id,
        document.documentElement.hasAttribute('data-turn'),
        document.getAnimations().filter(a=>a.id==='pc-slide').length
      ]);
      assert.equal(state[0],view+'Page');
      assert.equal(state[1],false);
      assert.ok(state[2]<=1);
    }
    assert.equal(await page.locator('#homePetSwitcher').isVisible(),false);
    await page.evaluate(()=>{appData.pets.push({id:'kitty',name:'Марсель',animal:'🐱'});renderPetSwitcher();});
    await page.locator('#homePetSwitcher').selectOption('kitty');
    assert.equal(await page.locator('#homePetName').textContent(),'Марсель');
    await page.locator('#homePetSwitcher').selectOption('pet-one');
    const quickAdd=async target=>{
      await page.locator('.care-nav-more').click();
      await page.locator('#careQuickAdd [data-target="new-'+target+'"]').click();
    };
    await quickAdd('task');
    await page.locator('[data-count-step="1"]').click();
    await page.locator('#routineTime2').fill('17:30');
    await page.locator('[data-count-step="-1"]').click();
    await page.locator('[data-count-step="1"]').click();
    assert.equal(await page.locator('#routineTime2').inputValue(),'17:30');
    await page.locator('#routineDialog .routine-cancel').click();
    await page.setViewportSize({width:320,height:568});
    for (const name of ['health','reminder']) {
      await quickAdd(name);
      const form=page.locator('#'+name+'Form');
      assert.equal(await page.locator('.bottom-menu').isVisible(),false);
      await form.locator('.form-commit button').evaluate(async button=>{
        await Promise.all(button.closest('.page').getAnimations().map(a=>a.finished));
      });
      const rect=await form.locator('.form-commit button').boundingBox();
      assert.ok(rect && rect.y>=0 && rect.y+rect.height<=568);
      await form.locator('.page-header button').click();
      assert.equal(await page.locator('.bottom-menu').isVisible(),true);
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('.bottom-menu [data-pc-click="nav-pet"]').click();
    assert.equal(await page.locator('#petPage').evaluate(p=>p.getAnimations({subtree:true}).length),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: navigation direction, rapid changes, overflow and reduced motion at five viewport widths.');
    return;
  }
  if(process.argv.includes('--storage')){await require('./check-storage.cjs')({page,context,profiles,uid,other});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--photo-library')){await require('./check-photo-library.cjs')({page,context,profiles,uid,other,objects,setAvailable:value=>{available=value;}});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--clinic-connections')){await require('./check-clinic-connections.cjs')({page,context,profiles,uid,setAvailable:value=>{available=value;}});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--indefinite-courses')){await require('./check-indefinite-courses.cjs')({page,profiles,uid,setAvailable:value=>{available=value;}});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--document-ocr')){await require('./check-document-ocr.cjs')({page,context,profiles,uid,documents});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--extras')){await require('./check-extras.cjs')({page,context,profiles,uid,other,documents,collars,base,session,setAvailable:value=>{available=value;}});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--routine-times')){await require('./check-routine-times.cjs')({page,context,profiles,uid,other,base,session,setAvailable:value=>{available=value;}});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--routine-push')){await require('./check-routine-push.cjs')({page,context,profiles,uid,other,base,session,setAvailable:value=>{available=value;}});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--assistant-records')){await require('./check-assistant-records-browser.cjs')({page,uid});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--memories')){await require('./check-memories.cjs')({page,context,profiles,uid,other,objects,base});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--map-country')){await require('./check-map-country.cjs')({page,context,profiles,uid});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--shops')){await require('./check-shops.cjs')({page,context,profiles,uid,other,session,setAvailable:value=>{available=value;}});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--map-location')){await require('./check-map-location.cjs')({page,context});assert.deepEqual(errors,[]);return;}
  if(process.argv.includes('--map-mobile')){await require('./check-map-mobile.cjs')({page,context});assert.deepEqual(errors,[]);return;}
  // IndexedDB read/compare/write must be atomic across two actual browser tabs.
  const second=await context.newPage();await second.goto(base);await second.waitForFunction(()=>window.PetCareSync&&activeUserId&&PetCareSync.state.phase==='saved');
  const increment=tab=>tab.evaluate(async()=>{for(let n=0;n<20;n++)await PetCareSync.mutate('preferences','atomic-test',row=>({key:'atomic-test',userId:activeUserId,count:(row?.count||0)+1}));});
  await Promise.all([increment(page),increment(second)]);
  assert.equal(await page.evaluate(async()=>(await PetCareSync.get('preferences','atomic-test')).count),40,'Cross-tab updates must not overwrite each other');
  await page.evaluate(()=>PetCareSync.remove('preferences','atomic-test'));
  holdSync=true;
  await page.evaluate(()=>{appData.healthRecords.push({id:'cross-tab-first',petId:'pet-one',name:'First tab'});window.crossTabSave=saveData();});
  for(let n=0;n<100&&!releaseSync;n++)await new Promise(resolve=>setTimeout(resolve,10));assert(releaseSync);
  await second.evaluate(()=>{appData.healthRecords.push({id:'cross-tab-newer',petId:'pet-one',name:'Second tab'});window.crossTabSave=saveData();});
  await second.waitForFunction(async()=>(await PetCareSync.get('profiles',activeUserId)).data.healthRecords.some(r=>r.id==='cross-tab-newer'));
  releaseSync();releaseSync=null;await Promise.all([page.evaluate(()=>window.crossTabSave),second.evaluate(()=>window.crossTabSave)]);
  assert(profiles.get(uid).data.healthRecords.some(r=>r.id==='cross-tab-first'));assert(profiles.get(uid).data.healthRecords.some(r=>r.id==='cross-tab-newer'),'In-flight profile acknowledgement keeps edits from another tab');
  await second.close();
  const beforeRevocation=await page.evaluate(async()=>(await PetCareSync.get('profiles',activeUserId)).data);
  revoked=true;await page.evaluate(()=>PetCareSync.flush());assert.equal(await page.evaluate(()=>PetCareSync.state.phase),'auth');
  assert.deepEqual(await page.evaluate(async()=>(await PetCareSync.get('profiles',activeUserId)).data),beforeRevocation,'Revocation cannot erase local data');
  revoked=false;await page.evaluate(()=>PetCareSync.flush());
  // The visible daily checklist is editable without changing actual push reminders.
  await page.locator('[data-routine="edit"][data-task-id="feeding"]').click();
  await page.locator('#routineName').fill('Завтрак после прогулки');await page.locator('#routineTime').fill('09:30');
  await page.locator('#routineSave').click();await page.waitForFunction(()=>!document.getElementById('routineDialog').open);
  await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
  assert.equal(profiles.get(uid).data.pet.dailyRoutine.find(r=>r.id==='feeding').time,'09:30');
  assert.equal(profiles.get(uid).data.reminders.length,0,'Checklist edits must not silently create push reminders');
  await page.locator('[data-routine="toggle"][data-task-id="feeding"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-task="feeding"] .task-complete').getAttribute('aria-pressed')==='true'&&PetCareSync.state.phase==='saved');
  await page.locator('[data-routine="edit"][data-task-id="feeding"]').click();await page.locator('#routineName').fill('Не сохранять');await page.keyboard.press('Escape');
  assert.match(await page.locator('[data-task="feeding"] .task-info').innerText(),/Завтрак после прогулки/);
  await page.locator('[data-routine="edit"][data-task-id="feeding"]').click();await page.locator('#routineTime').fill('10:00');await page.locator('#routineSave').click();await page.waitForFunction(()=>!document.getElementById('routineDialog').open);
  assert.equal(await page.locator('[data-task="feeding"] .task-complete').getAttribute('aria-pressed'),'true','Editing retains completion');
  // Offline edits survive reload; a task with the same ID on another date/pet must survive merging.
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));available=false;await context.setOffline(true);
  await page.locator('[data-routine="add"]').click();await page.locator('#routineName').fill('Игра <img src=x onerror=alert(1)>');await page.locator('#routineTime').fill('19:15');
  await page.getByRole('radio',{name:'Игры',exact:true}).check();
  assert.equal(await page.locator('#routineIconName').textContent(),'Игры');
  await page.locator('#routineSave').click();await page.waitForFunction(()=>!document.getElementById('routineDialog').open);
  assert.equal(await page.locator('#dailyTaskList img').count(),0,'Task names must render as text');
  await page.reload();await page.waitForFunction(()=>window.PetCareRoutine&&activeUserId&&document.querySelectorAll('#dailyTaskList .task').length===4);
  assert.equal(await page.locator('#dailyTaskList .task-icon[data-kind="play"]').count(),1);
  await page.evaluate(async()=>{const image=new Image();image.src='assets/routine-icons.svg?v=1';await image.decode();});
  assert.match(await page.locator('#dailyTaskList').innerText(),/Игра <img/);
  await page.evaluate(async()=>{appData.completedTasks.push({id:'feeding',date:'2020-01-01',petId:getActivePetKey()});appData.pets.push({id:'pet-two',name:'Кошка',animal:'🐱'});await saveData()});
  profiles.get(uid).data.completedTasks.push({id:'feeding',date:'2020-01-02',petId:'pet-one'},{id:'feeding',date:'2020-01-02',petId:'pet-two'});profiles.get(uid).revision++;
  available=true;await context.setOffline(false);await page.evaluate(()=>PetCareSync.flush());await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
  assert.equal(profiles.get(uid).data.completedTasks.filter(r=>r.id==='feeding').length,4,'Merge retains repeated task IDs across dates and pets');
  await page.evaluate(()=>switchPet('pet-two'));assert.equal(await page.locator('#dailyTaskList .task').count(),3);assert.match(await page.locator('[data-task="feeding"] .task-info').innerText(),/08:00/);
  await page.locator('[data-routine="toggle"][data-task-id="feeding"]').click();await page.waitForFunction(()=>PetCareSync.state.phase==='saved'&&!document.querySelector('[data-routine="toggle"][data-task-id="feeding"]').disabled);
  assert.equal(profiles.get(uid).data.activityHistory.filter(e=>e.kind==='task').length,2,'Both pets keep independent completion histories');
  await page.evaluate(()=>switchPet('pet-one'));assert.equal(await page.locator('#dailyTaskList .task').count(),4);
  await page.locator('#dailyTaskList .task').filter({hasText:'Игра <img'}).locator('[data-routine="edit"]').click();await page.locator('#routineDelete').click();await page.waitForFunction(()=>!document.getElementById('routineDialog').open);assert.equal(await page.locator('#dailyTaskList .task').count(),3);
  await page.locator('[data-routine="edit"][data-task-id="walk"]').click();
  profiles.get(uid).data.pets[0].dailyRoutine.find(r=>r.id==='walk').time='18:45';profiles.get(uid).data.pet=profiles.get(uid).data.pets[0];profiles.get(uid).revision++;
  await page.evaluate(()=>PetCareSync.flush());await page.locator('#routineName').fill('Устаревшая правка');await page.locator('#routineSave').click();assert.match(await page.locator('#routineFormStatus').innerText(),/другом устройстве/);await page.keyboard.press('Escape');
  assert.equal(profiles.get(uid).data.pet.dailyRoutine.find(r=>r.id==='walk').time,'18:45');
  await page.locator('[data-routine="edit"][data-task-id="walk"]').click();await page.locator('#routineName').fill('Не должно сохраниться');
  await page.evaluate(()=>{window.savedSync=PetCareSync.save;PetCareSync.save=async()=>{throw new Error('test disk full')}});await page.locator('#routineSave').click();await page.waitForFunction(()=>document.getElementById('routineFormStatus').textContent.includes('Не удалось сохранить'));assert.equal(await page.evaluate(()=>PetCareRoutine.items().find(r=>r.id==='walk').name),'Прогулка');await page.evaluate(()=>{PetCareSync.save=window.savedSync});await page.keyboard.press('Escape');
  // Multiple marks preserve the legacy first mark and save independently.
  const setChecks=async count=>{await page.locator('[data-routine="edit"][data-task-id="feeding"]').click();await page.locator('#routineChecks').fill(String(count));const fields=page.locator('#routineTimesGrid input');for(let i=0;i<await fields.count();i++)if(!await fields.nth(i).inputValue())await fields.nth(i).fill('09:30');await page.locator('#routineSave').click();await page.waitForFunction(()=>!document.getElementById('routineDialog').open);};
  const marks=()=>page.locator('[data-task="feeding"] [data-routine="toggle"]');
  const markStates=()=>marks().evaluateAll(buttons=>buttons.map(button=>button.getAttribute('aria-pressed')==='true'));
  await setChecks(3);assert.deepEqual(await markStates(),[true,false,false]);assert.equal(await page.evaluate(()=>isHomeTaskCompleted('feeding')),false);
  assert.equal(await page.locator('#routineProgress').evaluate(e=>e.max),5);
  await marks().nth(2).click();await page.waitForFunction(()=>PetCareSync.state.phase==='saved'&&!document.querySelector('[data-task="feeding"] [data-step="3"]').disabled);
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.step),'3','Mark retains keyboard focus after saving');
  assert.deepEqual(await markStates(),[true,false,true]);assert.equal(await page.locator('#routineProgress').evaluate(e=>e.value),2);
  await marks().nth(2).click();await page.waitForFunction(()=>!document.querySelector('[data-task="feeding"] [data-step="3"]').disabled);assert.deepEqual(await markStates(),[true,false,false]);
  await page.evaluate(()=>{document.querySelector('[data-task="feeding"] [data-step="2"]').click();document.querySelector('[data-task="feeding"] [data-step="3"]').click();});
  await page.waitForFunction(()=>PetCareSync.state.phase==='saved'&&[...document.querySelectorAll('[data-task="feeding"] .task-complete')].every(button=>!button.disabled&&button.getAttribute('aria-pressed')==='true'));
  assert.equal(await page.evaluate(()=>isHomeTaskCompleted('feeding')),true);
  assert.equal(profiles.get(uid).data.completedTasks.filter(row=>row.petId==='pet-one'&&row.date===new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Moscow'})&&row.id.startsWith('feeding')).length,3);
  await setChecks(1);assert.deepEqual(await markStates(),[true]);await setChecks(3);assert.deepEqual(await markStates(),[true,true,true],'Reducing and restoring the count keeps prior marks');
  await page.locator('[data-routine="edit"][data-task-id="feeding"]').click();
  for(const invalid of ['0','13','1.5']){await page.locator('#routineChecks').fill(invalid);assert.equal(await page.locator('#routineChecks').evaluate(e=>e.checkValidity()),false);await page.locator('#routineSave').click();assert(await page.locator('#routineDialog').evaluate(e=>e.open));}
  await page.keyboard.press('Escape');
  available=false;await context.setOffline(true);await marks().nth(1).click();await page.waitForFunction(()=>!document.querySelector('[data-task="feeding"] [data-step="2"]').disabled);
  await page.reload();await page.waitForFunction(()=>window.PetCareRoutine&&activeUserId&&document.querySelectorAll('[data-task="feeding"] .task-complete').length===3);
  assert.deepEqual(await markStates(),[true,false,true],'Offline reload retains independent marks');
  available=true;await context.setOffline(false);await page.evaluate(()=>PetCareSync.flush());await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
  await page.evaluate(()=>switchPet('pet-two'));assert.equal(await marks().count(),1,'Count is per pet');await page.evaluate(()=>switchPet('pet-one'));assert.deepEqual(await markStates(),[true,false,true]);
  await page.evaluate(()=>{window.savedSync=PetCareSync.save;PetCareSync.save=async()=>{throw new Error('test disk full')}});await marks().nth(1).click();await page.waitForFunction(()=>document.getElementById('routineStatus').textContent.includes('Отметка не сохранена'));assert.deepEqual(await markStates(),[true,false,true],'Failed mark rolls back only its own slot');await page.evaluate(()=>{PetCareSync.save=window.savedSync});
  await setChecks(12);
  for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:960});await page.evaluate(()=>showHome());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Home fits '+width);
   assert(await page.locator('[data-routine="edit"]').first().evaluate(e=>e.scrollWidth<=e.clientWidth&&parseFloat(getComputedStyle(e).fontSize)<=16),'Edit label fits its button');
   if (width < 760) {
    assert(await marks().evaluateAll(buttons=>{
     const bounds=buttons[0].closest('.routine-checks').getBoundingClientRect();
     const rects=buttons.map(button=>button.getBoundingClientRect());
     return rects.length===12&&rects.every((r,i)=>r.width>=44&&r.left>=bounds.left&&r.right<=bounds.right&&
       r.top>=bounds.top&&r.bottom<=bounds.bottom&&rects.slice(0,i).every(p=>p.right<=r.left||p.bottom<=r.top));
    }),'All 12 daily marks fit without horizontal scrolling or overlap at '+width);
   } else {
    assert(await marks().evaluateAll(buttons=>buttons.every(button=>Math.abs(button.getBoundingClientRect().top-buttons[0].getBoundingClientRect().top)<1)),'Marks stay on one row at '+width);
   }
   await page.locator('[data-task="feeding"]').screenshot({path:path.join(root,`.tools/routine-checks-${width}.png`)});
   await page.screenshot({path:path.join(root,`.tools/polish-home-${width}.png`),fullPage:true});
   await page.locator('[data-routine="edit"]').first().click();assert(await page.locator('#routineDialog').evaluate(e=>e.scrollWidth<=e.clientWidth),'Editor fits '+width);
   const icons=page.locator('#routineIcons input');
   assert(await icons.evaluateAll(list=>list.length===7&&list.every(el=>el.clientWidth>=44&&el.clientHeight>=44)),'All icon choices have touch targets at '+width);
   assert.equal(await page.locator('#routineIconName').textContent(),'Кормление');
   await icons.first().focus();await page.keyboard.press('ArrowRight');
   assert.equal(await page.locator('#routineIconName').textContent(),'Прогулка');
   await page.screenshot({path:path.join(root,`.tools/polish-editor-${width}.png`)});await page.keyboard.press('Escape');
  }
  await setChecks(3);
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-care="navigation-more"]').click();await page.locator('[data-care="navigation-open"][data-target="nav-profile"]').click();assert.equal(await page.locator('#profilePage').isVisible(),true);assert.equal(await page.locator('#careDialog').isVisible(),false);
  await page.screenshot({path:path.join(root,'.tools/care-profile-mobile.png'),fullPage:true});
  await page.evaluate(()=>PetCareCare.openMedications());await page.locator('[data-care="course-add"]').click();
  const date=await page.evaluate(()=>getLocalDateInputValue());
  await page.locator('#courseName').fill('Назначенный препарат');await page.locator('#courseDose').fill('Дозировка из назначения');await page.locator('#courseTimes').fill('08:00, 20:00');await page.locator('#courseStock').fill('10');await page.locator('#courseUnits').fill('2');await page.locator('#courseUnitName').fill('таблеток');
  assert.deepEqual(await page.locator('#courseForm').evaluate(form=>[...form.querySelectorAll('input,select,textarea')].filter(e=>e.type!=='hidden'&&!e.labels?.length&&!e.getAttribute('aria-label')).map(e=>e.id)),[],'Course fields need accessible labels');
  await page.locator('#courseForm button[type="submit"]').click();await page.waitForFunction(()=>!document.getElementById('careDialog').open);
  await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
  assert.equal(profiles.get(uid).data.medicationCourses.length,1);assert.equal(profiles.get(uid).data.reminders.filter(r=>r.courseId).length,2);
  await page.locator('[data-care="dose"][data-status="taken"]').first().click();await page.waitForFunction(()=>document.querySelectorAll('.care-dose')[0]?.querySelector('span')?.textContent==='Принято');assert.equal(await page.evaluate(()=>PetCareCare.stock(appData.medicationCourses[0],appData)),8);
  await page.locator('[data-care="dose"][data-status="skipped"]').nth(1).click();await page.waitForFunction(()=>document.querySelectorAll('.care-dose')[1]?.querySelector('span')?.textContent==='Пропущено');assert.equal(await page.evaluate(()=>PetCareCare.stock(appData.medicationCourses[0],appData)),8);
  await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
  assert.equal(profiles.get(uid).data.reminders[0].completedDates[0],date);
  await page.screenshot({path:path.join(root,'.tools/care-medications-mobile.png'),fullPage:true});
  await page.keyboard.press('Tab');assert(await page.evaluate(()=>{const e=document.activeElement;return e!==document.body&&getComputedStyle(e).outlineStyle!=='none'}),'Keyboard focus must be visible');
  assert.equal(events.length,0,'Analytics must be opt-in');
  // Edit while an earlier save is in flight; retain another device's field.
  profiles.get(uid).data.pets[0].breed='Breed from another device';profiles.get(uid).data.pet.breed='Breed from another device';profiles.get(uid).revision++;
  holdSync=true;const firstSend=page.waitForRequest('**/rest/v1/rpc/petcare_sync_delta');
  await page.evaluate(()=>{appData.healthRecords.push({id:'during-send-1',petId:'pet-one',name:'First queued edit',date:getLocalDateInputValue()});window.firstSave=saveData()});await firstSend;
  for(let n=0;!releaseSync&&n<100;n++)await new Promise(r=>setTimeout(r,5));assert(releaseSync);
  await page.evaluate(()=>{appData.healthRecords.push({id:'during-send-2',petId:'pet-one',name:'Second queued edit',date:getLocalDateInputValue()});window.secondSave=saveData()});releaseSync();releaseSync=null;
  await page.evaluate(()=>Promise.all([window.firstSave,window.secondSave]));await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
  assert.equal(profiles.get(uid).data.pets[0].breed,'Breed from another device');assert(profiles.get(uid).data.healthRecords.some(r=>r.id==='during-send-2'));
  // A's in-flight request must remain authenticated as A across an account switch.
  holdSync=true;const oldRequest=page.waitForRequest('**/rest/v1/rpc/petcare_sync_delta');
  await page.evaluate(()=>{appData.healthRecords.push({id:'account-a-only',petId:'pet-one',name:'Only account A',date:getLocalDateInputValue()});window.oldAccountSave=saveData()});await oldRequest;
  for(let n=0;!releaseSync&&n<100;n++)await new Promise(r=>setTimeout(r,5));assert(releaseSync);
  await page.evaluate(auth=>supabaseClient.auth.setSession({access_token:auth.access_token,refresh_token:auth.refresh_token}),session(other));await page.waitForFunction(expected=>activeUserId===expected,other);releaseSync();releaseSync=null;await page.evaluate(()=>window.oldAccountSave);
  assert(!JSON.stringify(profiles.get(other).data).includes('account-a-only'));
  await page.evaluate(auth=>supabaseClient.auth.setSession({access_token:auth.access_token,refresh_token:auth.refresh_token}),session(uid));await page.waitForFunction(expected=>activeUserId===expected,uid);await page.waitForFunction(()=>document.getElementById('homePage').style.display==='block');
  await page.evaluate(()=>showAssistant());await page.locator('#assistantQuestion').fill('Тест вопроса о питомце');await page.locator('#assistantForm').evaluate(form=>form.requestSubmit());await page.waitForFunction(()=>document.getElementById('assistantMessages').textContent.includes('Тестовый ответ'));
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  // Make real requests unavailable, then edit and upload an original offline.
  available=false;await context.setOffline(true);
  await page.evaluate(async()=>{appData.healthRecords.push({id:'offline-visit',petId:'pet-one',name:'Офлайн запись',date:getLocalDateInputValue(),type:'Ветеринар',note:'Введено без связи'});await saveData();await PetCareDocuments.open();});
  await page.evaluate(()=>{document.getElementById('documentEditor').open=true});
  await page.locator('#documentFile').setInputFiles({name:'Результат.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3FoAAAAASUVORK5CYII=','base64')});
  await page.locator('#documentTitle').fill('Офлайн результат обследования');await page.locator('#documentSave').click();
  await page.waitForFunction(()=>document.querySelectorAll('.document-card').length===1&&!document.getElementById('documentSave').disabled);
  assert.equal(documents.length,0,'Offline file must not pretend to be uploaded');assert(await page.evaluate(()=>PetCareFiles.pending())>0);
  await page.reload();await page.waitForFunction(()=>window.PetCareCare&&activeUserId);
  assert.equal(await page.evaluate(()=>appData.healthRecords.some(r=>r.id==='offline-visit')),true,'Offline reload must retain edits');
  await page.evaluate(()=>PetCareDocuments.open());await page.waitForFunction(()=>document.querySelectorAll('.document-card').length===1);
  const pendingPopup=page.waitForEvent('popup');await page.locator('[data-document-action="print"]').click();const print=await pendingPopup;
  await print.waitForFunction(()=>document.body?.classList.contains('print-ready'));assert.equal(await print.locator('.print-sheet').count(),1);await print.close();
  // A different device adds a record. Reconnect must merge both additions.
  profiles.get(uid).data.healthRecords.push({id:'remote-visit',petId:'pet-one',name:'С другого устройства',date,type:'Ветеринар'});profiles.get(uid).revision++;
  available=true;await context.setOffline(false);await page.evaluate(async()=>{await PetCareSync.flush();await PetCareFiles.flush()});
  await page.waitForFunction(()=>PetCareSync.state.phase==='saved');await page.waitForFunction(async()=>await PetCareFiles.pending()===0);
  assert(profiles.get(uid).data.healthRecords.some(r=>r.id==='offline-visit'));assert(profiles.get(uid).data.healthRecords.some(r=>r.id==='remote-visit'));assert.equal(documents.length,1);assert.equal(objects.size,1);
  // An acknowledgement of an older upload must not delete a newer local edit.
  holdDocument=true;
  await page.evaluate(async()=>{const row=(await PetCareFiles.documentRows())[0];await PetCareFiles.editDocument(row,{title:'First pending title'});});
  for(let n=0;n<100&&!releaseDocument;n++)await new Promise(resolve=>setTimeout(resolve,10));assert(releaseDocument);
  await page.evaluate(async()=>{const row=(await PetCareFiles.documentRows(activeUserId,false))[0];await PetCareFiles.editDocument(row,{title:'Newer pending title'});});
  const releaseFirstEdit=releaseDocument;releaseDocument=null;holdDocument=true;releaseFirstEdit();
  for(let n=0;n<100&&!releaseDocument;n++)await new Promise(resolve=>setTimeout(resolve,10));assert(releaseDocument,'A new edit during an upload is sent without a second click');
  assert.equal(await page.evaluate(async()=>(await PetCareSync.all('outbox',activeUserId)).find(j=>j.type==='document-edit')?.fields.title),'Newer pending title');
  releaseDocument();await page.evaluate(()=>PetCareFiles.flush());assert.equal(documents[0].title,'Newer pending title');
  assert.equal(await page.evaluate(async()=>{try{const row=(await PetCareFiles.documentRows())[0];await PetCareFiles.editDocument({...row,user_id:'other-account'},{title:'Invalid edit'});return false;}catch{return true;}}),true,'Foreign metadata cannot enter this account queue');
  // Metadata conflicts require an explicit choice; the original stays intact.
  available=false;await context.setOffline(true);
  await page.evaluate(async()=>{const row=(await PetCareFiles.documentRows())[0];await PetCareFiles.editDocument(row,{title:'Название на устройстве',category:row.category,document_date:row.document_date,record_id:row.record_id??null});});
  documents[0].title='Название с другого устройства';documents[0].revision++;
  available=true;await context.setOffline(false);await page.evaluate(()=>PetCareFiles.flush());
  await page.waitForFunction(async()=>(await PetCareSync.all('outbox',activeUserId)).some(j=>j.type==='document-edit'&&j.conflict));
  await page.evaluate(()=>PetCareDocuments.open());await page.waitForFunction(()=>document.querySelector('[data-document-action="resolve-sync"]'));
  await page.locator('[data-document-action="resolve-sync"]').click();assert(await page.locator('#documentConflictDetails').innerText().then(s=>s.includes('Название на устройстве')&&s.includes('Название с другого устройства')));
  await page.locator('#documentConflictRemote').click();await page.waitForFunction(()=>!document.getElementById('careDialog').open);assert.equal(documents[0].title,'Название с другого устройства');assert.equal(objects.size,1);
  // Invalid files are rejected before entering the durable queue.
  await page.evaluate(()=>{document.getElementById('documentEditor').open=true});
  await page.locator('#documentFile').setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('<html>bad PDF</html>')});await page.locator('#documentSave').click();await page.waitForFunction(()=>!document.getElementById('documentSave').disabled);assert.match(await page.locator('#documentStatus').innerText(),/не распознан/);
  await page.locator('#documentFile').setInputFiles({name:'huge.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(10*1024*1024+1)});await page.locator('#documentSave').click();await page.waitForFunction(()=>!document.getElementById('documentSave').disabled);assert.match(await page.locator('#documentStatus').innerText(),/до 10 МБ/);assert.equal(documents.length,1);
  await page.evaluate(()=>{document.getElementById('documentEditor').open=false});
  await page.locator('[data-document-action="delete"]').click();await page.waitForFunction(()=>document.querySelectorAll('.document-card').length===0);await page.evaluate(()=>PetCareFiles.flush());assert(documents[0].deleted_at);assert.equal(objects.size,1,'Recoverable deletion keeps the original');
  await page.evaluate(id=>PetCareFiles.platform('restore-document',{id}),documents[0].id);await page.evaluate(()=>PetCareDocuments.open());assert.equal(await page.locator('.document-card').count(),1);
  // Same-field edits conflict rather than silently choosing a device.
  available=false;await context.setOffline(true);await page.evaluate(async()=>{appData.pets[0].name='Имя на устройстве';appData.pet=appData.pets[0];await saveData()});
  profiles.get(uid).data.pets[0].name='Имя на сервере';profiles.get(uid).data.pet=profiles.get(uid).data.pets[0];profiles.get(uid).revision++;
  available=true;await context.setOffline(false);await page.evaluate(()=>PetCareSync.flush());await page.waitForFunction(()=>PetCareSync.state.phase==='conflict');assert.equal(profiles.get(uid).data.pets[0].name,'Имя на сервере');
  await page.locator('#syncStatusBar [data-care="sync-retry"]').click();await page.locator('[data-care="conflict-remote"]').click();await page.waitForFunction(()=>!document.getElementById('careDialog').open);assert.equal(await page.evaluate(()=>appData.pet.name),'Имя на сервере');
  await page.evaluate(()=>PetCareCare.openMembers());await page.locator('[data-care="shared-open"]').click();await page.waitForFunction(()=>document.getElementById('sharedCarePageContent').textContent.includes('Shared visit'));assert(!await page.locator('#sharedCarePageContent').innerText().then(s=>s.includes('Never shared visit')));
  await page.locator('[data-care="shared-pet-edit"]').click();await page.locator('#sharedName').fill('Edited by helper');await page.locator('#sharedEditForm button[type="submit"]').click();await page.waitForFunction(()=>!document.getElementById('careDialog').open);assert.equal(profiles.get(other).data.pet.name,'Edited by helper');assert.equal(profiles.get(other).data.pets.find(p=>p.id==='pet-b-private').name,'Never shared');
  await page.evaluate(()=>PetCareCare.openPrivacy());const download=page.waitForEvent('download');await page.locator('[data-care="export-all"]').click();const archive=await download;const zipBuffer=fs.readFileSync(await archive.path());const entries=zipEntries(zipBuffer);assert(entries.some(e=>e.name==='account.json'));assert(entries.some(e=>e.name.endsWith('original.png')));assert(JSON.parse(entries.find(e=>e.name==='account.json').bytes).profile.data.healthRecords.some(r=>r.id==='offline-visit'));
  await page.locator('[data-care="support"]').first().evaluate(e=>e.click());await page.locator('#careSupportMessage').fill('Тестовое описание проблемы');await page.locator('#careSupportForm button[type="submit"]').click();await page.waitForFunction(()=>document.getElementById('supportPageStatus').textContent.includes('Отправлено'));assert.equal(reports.length,1);assert.deepEqual(Object.keys(reports[0].diagnostics).sort(),['browser','errorCodes','online','pending','version']);assert(!JSON.stringify(reports[0]).includes('Офлайн запись'));
  for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:900});
   for(const screen of ['Pet','Health','Reminders','Stories','Profile','Assistant']){
    await page.evaluate(screen=>window['show'+screen](),screen);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),screen+' fits '+width);
    if(width!==320)await page.screenshot({path:path.join(root,`.tools/polish-${screen.toLowerCase()}-${width}.png`),fullPage:true});
   }
  }
  await page.evaluate(()=>PetCareCare.openPrivacy());await page.screenshot({path:path.join(root,'.tools/care-privacy-desktop.png'),fullPage:true});
  await page.evaluate(()=>PetCareCare.openPrivacy());await page.locator('[data-care="account-delete"]').click();await page.locator('#deleteAccountPassword').fill('test-password');await page.locator('#deleteAccountPhrase').fill('УДАЛИТЬ');await page.locator('#deleteAccountForm button[type="submit"]').click();await page.waitForFunction(()=>activeUserId===null&&document.getElementById('authMessage').textContent.includes('удалены'));
  assert(deleted);assert.equal(await page.evaluate(uid=>PetCareSync.get('profiles',uid),uid),undefined);assert.equal(profiles.get(other).data.pet.name,'Edited by helper');
  await page.locator('#loginEmail').fill('new@example.test');await page.locator('[data-care="password-recovery"]').click();await page.waitForFunction(()=>document.getElementById('authMessage').textContent.includes('Если аккаунт'));assert.equal(recoveryRequests,1);
  await page.locator('#registerTab').click();await page.locator('#registerEmail').fill('new@example.test');await page.locator('#registerPassword').fill('test-password');await page.locator('#registerPassword2').fill('test-password');await page.locator('#registerButton').click();await page.waitForFunction(()=>activeUserId==='c3000000-0000-4000-8000-000000000003'&&document.getElementById('homePage').style.display==='block');assert.equal(await page.evaluate(()=>appData.pet.isPlaceholder),true,'New accounts must not invent a pet');
  assert.deepEqual(errors,[]);console.log('PASS: editable per-pet daily routines, offline edit/reload, completion date/pet merge, stale-editor and storage-failure handling, seven responsive screens, mobile navigation, labeled forms and focus, medication course/daily doses/stock, concurrent saves and account switching, offline upload/reload/printing, profile/document conflicts, recoverable deletion, full shared-care editing isolation, originals ZIP, private diagnostics, opt-out, account deletion, registration and password recovery (mocked services).');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
