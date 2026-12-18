const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const bridge=require('./vetmanager-bridge.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vetmanager-fixture-'));
 const file='test.json',secret='z'.repeat(43),calls=[];
 const endpoint='https://qexiyikdmdbdxgusqnee.supabase.co/functions/v1/petcare-clinic-sync';
 const authorization='Bearer pc_clinic_'+'t'.repeat(43);
 try {
   fs.writeFileSync(path.join(dir,file),JSON.stringify({format:'petcare-clinic-v1',endpoint,authorization}));
   const handle=bridge({secret,patients:[{clinic:1,patient:42,file}]},dir,async(url,options)=>{
     assert.equal(url,endpoint);assert.equal(options.headers.Authorization,authorization);calls.push(JSON.parse(options.body));
     return Response.json({accepted:true});
   });
   const row={name:'medicalCardsAdd','data[clinic_id]':'1','data[patient_id]':'42','data[id]':'100','data[date_create]':'2026-12-01 09:00:00',
    'data[diagnos_text]':'Test','data[recomendation]':'Note','data[client]':'PRIVATE','params[dop_param1]':secret};
   const post=(extra={})=>handle(new URLSearchParams({...row,...extra}).toString());
   assert.equal(await post({'params[dop_param1]':'bad'}),403);
   assert.equal(await post({'data[patient_id]':'43'}),204);
   assert.equal(await post({'data[clinic_id]':'3'}),204);
   assert.equal(await post({name:'clientEdit'}),204);
   assert.equal(calls.length,0);
   assert.equal(await post(),200);assert.equal(await post({name:'medicalCardsEdit'}),200);
   assert.equal(calls[0].eventId,calls[1].eventId);
   assert.equal(await post({name:'medicalCardsEdit','data[description]':'Update'}),200);
   assert.notEqual(calls[1].eventId,calls[2].eventId);
   assert.equal(calls[0].record.prescription,'Note');assert(!JSON.stringify(calls).includes('PRIVATE'));
   console.log('PASS: Vetmanager mapping, patient and clinic isolation, shared secret, minimal fields and idempotent retries.');
 } finally { fs.unlinkSync(path.join(dir,file)); fs.rmdirSync(dir); }
})().catch(err=>{console.error(err);process.exitCode=1;});
