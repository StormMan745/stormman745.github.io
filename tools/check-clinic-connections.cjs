const assert=require('node:assert/strict');
module.exports=async({page,context,profiles,uid,setAvailable})=>{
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
 assert.equal(await page.locator('#clinicConnectionsButton, #clinicConnectionDialog').count(),0);
 assert.equal(await page.evaluate(()=>typeof window.PetCareClinicConnections),'undefined');
 assert(await page.locator('#healthPage [data-pc-click="nav-vethelp"]').isVisible());
 assert(await page.locator('#healthPage [data-pc-click="health-export"]').isVisible());
 await page.locator('#healthPage [data-pc-click="documents-open"]').click();
 await page.locator('#documentsPage').waitFor();
 await page.evaluate(()=>showHome());
 await page.locator('#homePage [data-kind=features]').click();
 await page.locator('#extrasFeatureQuery').fill('клиник');
 assert.equal(await page.locator('.extras-result').filter({hasText:'Данные из клиник'}).count(),0);
 await page.keyboard.press('Escape');
 await page.evaluate(()=>showHealth());
 // An older device can still sync its own health history.
 const profile=profiles.get(uid);
 profile.data.healthRecords.push({id:'lab-transfer',petId:'pet-one',date:'2026-11-15',type:'Анализы',name:'Проверка доставки',labResult:'Показатели лаборатории',source:{kind:'clinic-connection'}});
 profile.revision++;
 await page.evaluate(()=>clinicTest.cb({}));
 await page.waitForFunction(()=>appData.healthRecords.some(r=>r.id==='lab-transfer'));
 setAvailable(false); await context.setOffline(true);
 await page.evaluate(()=>showHealth());
 await page.locator('#healthPage .history-access-card [data-history-type="health"]').click();
 await page.getByText('Ранее полученный приём',{exact:true}).waitFor();
 await page.getByText('Проверка доставки',{exact:true}).waitFor();
 assert(await page.locator('#eventHistory').innerText().then(s=>s.includes('Показатели лаборатории')));
 console.log('PASS: no clinic import controls, vet help and documents available, previous records and profile sync preserved.');
};
