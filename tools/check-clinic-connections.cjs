const assert=require('node:assert/strict');
module.exports=async({page,context,profiles,uid,objects,setAvailable})=>{
 page.setDefaultTimeout(7500);
 await page.evaluate(()=>showHealth());
 await page.evaluate(()=>{
    const channel=supabaseClient.channel.bind(supabaseClient);
    supabaseClient.channel=(name,...args)=> {
      const current=channel(name,...args);
      if(name.startsWith('petcare-profile-sync-')){
        const on=current.on.bind(current);
        current.on=(event,filter,cb)=>{
          if(event==='postgres_changes') window.clinicTest={filter,cb};
          return on(event,filter,cb);
        };
      }
      return current;
    };
    window.dispatchEvent(new Event('petcare:account-ready'));
 });
 assert.equal(await page.evaluate(()=>clinicTest.filter.filter),'user_id=eq.'+uid);
 await page.locator('#clinicConnectionsButton').click();
 const dialog=page.locator('#clinicConnectionDialog');await page.waitForFunction(()=>document.getElementById('clinicConnectionList').textContent.includes('Подключений пока нет'));
 await page.locator('#clinicConnectionName').fill('Тестовая клиника');
 await page.locator('#clinicConnectionCreate').click();assert.equal(objects.get('test-clinics'),undefined,'Consent is mandatory');
 await page.locator('#clinicConnectionConsent').check();await page.locator('#clinicConnectionCreate').click();
 await page.waitForFunction(()=>!document.getElementById('clinicConnectionSecret').hidden);
 assert.equal((objects.get('test-clinics')||[])[0].user_id,uid);assert.equal((objects.get('test-clinics')||[])[0].pet_id,'pet-one');
 await page.waitForFunction(()=>document.getElementById('clinicConnectionList').textContent.includes('Ожидает подтверждения'));
 await page.locator('#clinicQr').waitFor();
 assert.equal(await page.locator('#clinicPin').textContent(),'123456');
 assert.equal(objects.get('test-clinics')[0].mode,'once');
 const image = await page.evaluate(()=>{
   const c=document.getElementById('clinicQr'), img=c.getContext('2d').getImageData(0,0,c.width,c.height);
   return {w:c.width,pixels:Array.from(img.data)};
 });
 const token='pc_link_'+'a'.repeat(43), link='https://stormman745.github.io/clinic.html#'+token;
 const decoded=require('../.tools/preview/node_modules/jsqr')(Uint8ClampedArray.from(image.pixels),image.w,image.w);
 assert.equal(decoded.data,link,'QR must contain only the clinic link');
 assert.equal(await page.evaluate(token=>JSON.stringify(appData).includes(token)||JSON.stringify(localStorage).includes(token),token),false);
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedUrl=text;}}});});
 await page.click('#clinicConnectionCopy');
 assert.equal(await page.evaluate(()=>window.copiedUrl),link);
 const clinic=await context.newPage();
 clinic.setDefaultTimeout(7500);
 let mode='once',submission=null;
 const writeToken='pc_clinic_'+'z'.repeat(43);
 await clinic.route('**/functions/v1/petcare-clinic-sync',async route=>{
   const request=route.request();
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type, authorization','access-control-allow-methods':'POST, OPTIONS'};
   if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
   const data=request.postDataJSON();
   if(data.action==='pair'){
     assert.equal(request.headers().authorization,'Bearer '+token);
     assert.equal(data.pin,'123456');
     return route.fulfill({headers,json:{token:writeToken,clinicName:'Клиника',petName:'Барни',mode}});
   }
   assert.equal(request.headers().authorization,'Bearer '+writeToken);
   submission=data.record;
   return route.fulfill({headers,json:{accepted:true}});
 });
 const pair=async()=>{
   await clinic.goto(new URL('/clinic.html#'+token,page.url()).href);
   await clinic.fill('#pin','123456');
   assert(!clinic.url().includes(token));
   await clinic.click('#pair button');
   await clinic.locator('#recipient').waitFor();
 };
 await pair();
 await clinic.selectOption('#kind','examination');
 await clinic.fill('#name','Проверка доставки');
 await clinic.fill('#text','Показатели лаборатории');
 await clinic.check('#visit input[type=checkbox]');
 await clinic.click('#visit button');
 await clinic.getByText('Запись передана',{exact:true}).waitFor();
 assert.equal(submission.results,'Показатели лаборатории');
 objects.get('test-clinics')[0].pending=false;
 objects.get('test-clinics')[0].received_count=1;objects.get('test-clinics')[0].last_received_at=new Date().toISOString();
 const profile=profiles.get(uid);
 profile.data.healthRecords.push({id:'lab-transfer',petId:'pet-one',date:submission.date,type:'Анализы',name:submission.name,labResult:submission.results,source:{kind:'clinic-connection'}});
 profile.revision++;
 await page.evaluate(()=>clinicTest.cb({}));
 await page.waitForFunction(()=>appData.healthRecords.some(r=>r.id==='lab-transfer'));
 await page.waitForFunction(()=>document.getElementById('clinicConnectionList').textContent.includes('Запись получена'));
 assert.equal(await page.locator('#clinicPin').textContent(),'');
 await page.fill('#clinicConnectionName','Другая клиника');
 await page.check('[name=mode][value=auto]');
 await page.check('#clinicConnectionConsent');
 await page.click('#clinicConnectionCreate');
 await page.locator('#clinicQr').waitFor();
 assert.equal(objects.get('test-clinics')[1].mode,'auto');
 mode='auto';
 await clinic.goto('about:blank');
 await pair();
 const downloaded=clinic.waitForEvent('download');
 await clinic.click('#download');
 const setup=JSON.parse(require('node:fs').readFileSync(await (await downloaded).path(),'utf8'));
 assert.equal(setup.authorization,'Bearer '+writeToken);
 assert.equal(await clinic.evaluate(token=>JSON.stringify(localStorage).includes(token),writeToken),false);
 await clinic.close();
 for(const width of [320,390,1440]){await page.setViewportSize({width,height:950});assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth),'Dialog fits '+width);}
 await page.locator('#clinicConnectionList button').click();await page.waitForFunction(()=>document.getElementById('clinicConnectionList').textContent.includes('Разрешение отозвано'));
 assert.equal(await page.locator('#clinicPin').textContent(),'');
 await page.evaluate(()=>{appData.pets.push({id:'pet-two',name:appData.pet.name});switchPet('pet-two')});await page.waitForFunction(()=>!document.getElementById('clinicConnectionDialog').open);
 await page.evaluate(()=>PetCareClinicConnections.open());await page.waitForFunction(()=>document.getElementById('clinicConnectionList').textContent.includes('Подключений пока нет'));
 assert.equal(await page.locator('#clinicPin').textContent(),'');await page.keyboard.press('Escape');
 setAvailable(false);await context.setOffline(true);await page.evaluate(()=>PetCareClinicConnections.open());assert.match(await page.locator('#clinicConnectionStatus').innerText(),/нужен интернет/);await page.keyboard.press('Escape');
 setAvailable(true);await context.setOffline(false);await page.evaluate(()=>switchPet('pet-one'));await page.evaluate(()=>PetCareClinicConnections.open());
 await page.locator('#clinicConnectionDocuments').click();await page.waitForFunction(()=>document.getElementById('documentsPage').style.display==='block');
 assert.equal(await dialog.evaluate(d=>d.open),false);
 await page.evaluate(()=>showHealth());
 await page.locator('#healthPage .history-access-card [data-history-type="health"]').click();
 await page.getByText('Ранее полученный приём',{exact:true}).waitFor();
 await page.getByText('Проверка доставки',{exact:true}).waitFor();
 assert(await page.locator('#eventHistory').innerText().then(s=>s.includes('Показатели лаборатории')));
 console.log('PASS: consent, scoped write key, realtime import, history, revocation, same-name pet isolation and offline access.');
};
