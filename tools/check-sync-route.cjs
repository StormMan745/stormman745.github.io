// Run the actual function against an isolated Auth and REST stub, never a live account.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {transformSync}=require('esbuild');
const code=transformSync(fs.readFileSync(path.resolve(__dirname,'../supabase/functions/petcare-sync/index.ts'),'utf8'),{loader:'ts',target:'es2022'}).code;
const host='https://project.invalid', origin='https://my-petcare.ru', calls=[];
const token='Bearer test.user.token', apikey='sb_publishable_fake_public_value';
let serve, valid=true, upstream=200;
const runtime={serve:fn=>{serve=fn},env:{get:key=>{assert.equal(key,'SUPABASE_URL');return host;}}};
const mock=async (url,options)=>{
  assert.equal(new URL(url).origin,host);
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.get('apikey'),apikey);
  calls.push({url,method:options.method,body:options.body});
  if(url===host+'/auth/v1/token?grant_type=refresh_token'){
    assert.equal(options.headers.has('authorization'),false);
    return Response.json({renewed:true});
  }
  assert.equal(options.headers.get('authorization'),token);
  if(url===host+'/auth/v1/user')return Response.json({id:'mine'},{status:valid?200:401});
  if(url.includes('/storage/v1/object/')){
    assert.equal(options.headers.get('x-upsert'),'false');
    assert.equal(options.headers.get('content-type'),'image/jpeg');
    assert.equal(await new Response(options.body).text(),'mock-jpeg');
    return Response.json({Key:'stored'});
  }
  return upstream===204?new Response(null,{status:204}):Response.json({revision:2},{status:upstream});
};
new Function('Deno','fetch',code)(runtime,mock);
const req=(data,headers={},method='POST')=>serve(new Request('https://project.invalid/petcare-sync',{
  method,headers:{origin,authorization:token,apikey,'content-type':'application/json',...headers},
  body:method==='POST'?JSON.stringify(data):undefined}));
(async()=>{
  const delta={method:'POST',path:'rest/v1/rpc/petcare_sync_delta',body:{p_revision:1,p_changes:{name:'Кот'},p_removed:[]}};
  assert.equal((await req(delta,{origin:'https://unrelated.invalid'})).status,403);
  assert.equal((await req(delta,{authorization:''})).status,401);
  assert.equal((await req(delta,{apikey:'other'})).status,401);
  assert.equal(calls.length,0);
  for(const entry of [origin,'https://stormman745.github.io','https://localhost','capacitor://localhost']){
    const preflight=await req(null,{origin:entry},'OPTIONS');
    assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),entry);
  }
  valid=false;
  assert.equal((await req(delta)).status,401);
  assert.equal(calls.length,1);valid=true;
  const get=path=>({method:'GET',path:'rest/v1/'+path});
  const docs='petcare_documents?user_id=eq.mine';
  for(const body of [get('petcare_data?user_id=eq.other&limit=1&select=revision'),get(docs+'&user_id=eq.other'),
    {...delta,path:'rest/v1/petcare_documents',body:{user_id:'other'}},
    {...delta,path:'rest/v1/rpc/other_function'}, {...delta,path:'auth/v1/token?grant_type=password'},
    {...delta,path:'https://other.invalid'},get(docs+'&select=unknown'),{...get(docs),method:'PATCH',body:{}}]){
    assert.equal((await req(body)).status,403);
    assert.equal(calls.at(-1).url,host+'/auth/v1/user');
  }
  const ack=await req(delta);
  assert.equal(ack.headers.get('cache-control'),'no-store');
  assert.equal(ack.headers.get('x-petcare-source'),'api');
  assert.equal((await ack.json()).revision,2);assert.deepEqual(JSON.parse(calls.at(-1).body),delta.body);
  for (const body of [get('petcare_data?select=data,revision&user_id=eq.mine&limit=1'),get(docs+'&select=*&order=document_date.desc'),
    {...delta,path:'rest/v1/rpc/petcare_upload_receipt'},{...delta,path:'rest/v1/petcare_documents',body:{user_id:'mine'}}]){
    assert.equal((await req(body)).status,200);
  }
  const upload=(object,mime='image/jpeg')=>serve(new Request('https://project.invalid/petcare-sync',{
    method:'POST',headers:{origin,authorization:token,apikey,'content-type':mime,'content-length':'9','x-petcare-object':object},body:'mock-jpeg'}));
  for (const denied of ['petcare-stories/other/photo.jpg','other/mine/photo.jpg','petcare-documents/mine/../photo.jpg']){
    assert.equal((await upload(denied)).status,403);
    assert.equal(calls.at(-1).url,host+'/auth/v1/user');
  }
  assert.equal((await upload('petcare-stories/mine/photo.jpg','text/html')).status,415);
  const object=await upload('petcare-stories/mine/photo.jpg');
  assert.equal(object.status,200);
  assert.equal(object.headers.get('x-petcare-source'),'storage');
  assert.equal(calls.at(-1).url,host+'/storage/v1/object/petcare-stories/mine/photo.jpg');
  upstream=204;
  assert.equal((await req({...get(docs+'&pet_id=eq.pet-one&id=eq.doc-one'),method:'PATCH',body:{deleted_at:'2026-01-03'}})).status,204);
  upstream=409;
  assert.equal((await req(delta)).status,409);
  const refresh={method:'POST',path:'auth/v1/token?grant_type=refresh_token',body:{refresh_token:'mock'}};
  assert.equal((await req({...refresh,body:{password:'invalid'}})).status,400);
  assert.equal((await req(refresh,{authorization:''})).status,200);
  assert.deepEqual(JSON.parse(calls.at(-1).body),refresh.body);
  console.log('PASS: sync fallback origins, user session, account scope, fixed endpoints, revision payload, refresh only, no redirect, unchanged status.');
})().catch(error=>{console.error(error);process.exitCode=1;});
