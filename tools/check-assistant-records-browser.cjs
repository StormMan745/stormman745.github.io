const assert=require('node:assert/strict');
module.exports=async({page,uid})=>{
  let statusCalls=0,holdStatus=false,pending=[],chats=[];
  const answer='### Тестовый ответ 🐾\n\n**Запас:** 3000 г / 200 г = 15 дней.\n* _Проверка_ в 09:30.';
  const plain='Тестовый ответ\n\nЗапас: 15 дней.\nПроверка в 09:30.';
  await page.route('https://qexiyikdmdbdxgusqnee.supabase.co/functions/v1/petcare-assistant',async route=>{
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'POST, OPTIONS'}});
    const body=route.request().postDataJSON();
    if(body.action==='profile-status'){statusCalls++;if(holdStatus)await new Promise(resolve=>pending.push(resolve));}
    else chats.push(body);
    await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},contentType:'application/json',body:JSON.stringify({profileContext:{source:'account',petId:'pet-one',petName:'Барни',signature:'test-signature-'+statusCalls,availableEntries:14,includedEntries:14,partial:false},...(body.action==='profile-status'?{}:{answer})})}).catch(()=>{});
  });
  await page.evaluate(()=>{showAssistant();return refreshAssistantProfile();});await page.waitForFunction(()=>assistantLive.snapshot?.availableEntries===14);
  const prompt = page.locator('.assistant-welcome button').first();
  const input = page.locator('#assistantQuestion');
  const text = await prompt.innerText();
  await prompt.click();
  assert.equal(await input.inputValue(), text);
  assert(await input.evaluate(el=>document.activeElement===el));
  assert(await prompt.isHidden());
  assert.equal(chats.length,0,'A suggested question must only fill the draft');
  await input.fill('');
  assert(await prompt.isVisible());
  const keys=await page.evaluate(()=>{
    const base=JSON.parse(JSON.stringify(appData)),petId=getActivePetKey(),original=getAssistantLocalProfileKey(base,petId),result={};
    for(const collection of ['wellbeingEntries','expenses','foodStocks']){
      const changed=JSON.parse(JSON.stringify(base));changed[collection]=[{id:'new-'+collection,petId,date:'2026-11-11',note:'New',title:'Food',name:'Food',appetite:0,activity:1,mood:2,amountKopecks:100,grams:500,dailyGrams:50}];
      result[collection]=getAssistantLocalProfileKey(changed,petId)!==original;
      changed[collection][0].petId='another-pet';result[collection+'Isolation']=getAssistantLocalProfileKey(changed,petId)===original;
    }
    const changed=JSON.parse(JSON.stringify(base));changed.pet.dailyRoutine=[{id:'walk',name:'Прогулка',time:'08:00',times:['08:00','18:00'],checks:2}];
    result.routine=getAssistantLocalProfileKey(changed,petId)!==original;
    const first=getAssistantLocalProfileKey(changed,petId);changed.pet.dailyRoutine[0].times[1]='19:00';result.routineTime=getAssistantLocalProfileKey(changed,petId)!==first;
    const chat=JSON.parse(JSON.stringify(base));chat.assistantConversation=[{role:'user',content:'Only chat changed'}];result.chatUnchanged=getAssistantLocalProfileKey(chat,petId)===original;
    return result;
  });
  assert(Object.values(keys).every(Boolean),JSON.stringify(keys));
  await page.evaluate(async uid=>{
    await PetCareSync.put('preferences',`documents:${uid}`,{key:`documents:${uid}`,userId:uid,rows:[{id:'doc-a',user_id:uid,pet_id:'pet-one',title:'Новый анализ',category:'analysis',document_date:'2026-11-11',revision:1}]});
    window.dispatchEvent(new Event('petcare:files-changed'));
  },uid);
  const before=statusCalls;await page.waitForFunction(()=>assistantLive.documentKey?.includes('Новый анализ'));await page.waitForTimeout(350);assert(statusCalls>before,'New document invalidates metadata');
  const after=statusCalls;await page.evaluate(()=>window.dispatchEvent(new Event('petcare:files-changed')));await page.waitForTimeout(350);assert.equal(statusCalls,after,'Unchanged file events do not reload the profile');
  holdStatus=true;
  await page.evaluate(async()=>{appData.wellbeingEntries=[{id:'well-new',petId:getActivePetKey(),date:getLocalDateInputValue(),appetite:0,activity:1,mood:2,note:'Новая запись'}];await saveData();});
  await page.waitForFunction(()=>assistantLiveRefresh!==null);
  const ask=async text=>{await page.locator('#assistantQuestion').fill(text);await page.locator('#assistantForm').evaluate(form=>form.requestSubmit());await page.waitForFunction(()=>activeAssistantRequest===null);};
  const question='**Запас** 3000 / 200 = ?';
  await ask(question);
  assert.equal(await page.locator('.assistant-welcome').count(),0);
  assert.equal(chats.length,1,'Background profile refresh must not delay an answer');
  assert.equal(chats[0].petId,'pet-one');assert(!('pet' in chats[0])&&!('userId' in chats[0]),'The client cannot choose another account profile');
  assert.equal(await page.locator('#assistantMessages .user-message').last().textContent(),question);
  assert.equal(chats[0].messages.at(-1).content,question);
  assert.equal(await page.locator('#assistantMessages .assistant-message-content').last().textContent(),plain);
  assert.equal(await page.evaluate(()=>appData.assistantConversation.at(-1).content),plain);
  const unchanged='1/2, 0,5 мг/кг, 08:30, 2–3 дня, 38,5 °C, < 5%, −1. Дата 20.12.2026.';
  const cases=[
    [unchanged,unchanged],
    [answer,plain],
    ['Расчёт:\n\\[ \\frac{3000 \\text{ г}}{200 \\text{ г}} = 15 \\text{ дней} \\]','15 дней'],
    ['\\(100\\times2=200\\text{ г}\\)','200 г'],
    ['**Запас:** 250 × 2 ≈ 500 г','Запас: около 500 г'],
    ['200 г × 2 раза в день = 400 г в день','400 г в день'],
    ['2*3','2 × 3'],['2**3=8','8'],
    ['**Важно:** не меняйте назначение.','Важно: не меняйте назначение.']
  ];
  const formatted=await page.evaluate(rows=>rows.map(([text])=>formatAssistantMessage(formatAssistantMessage(text))),cases);
  assert.deepEqual(formatted,cases.map(([,expected])=>expected));
  holdStatus=false;pending.splice(0).forEach(resolve=>resolve());
  await page.evaluate(()=>{
    window.originalAssistantAll=PetCareSync.all;window.originalAssistantFlush=PetCareFiles.flush;window.pendingDocJobs=[];window.docFlushes=0;
    PetCareSync.all=(store,user)=>store==='outbox'?Promise.resolve(pendingDocJobs):originalAssistantAll(store,user);
    PetCareFiles.flush=async()=>{window.docFlushes++;pendingDocJobs=[];};
    pendingDocJobs=[{type:'document-edit',petId:getActivePetKey(),id:'doc-a'}];
  });
  await ask('Какие документы сохранены?');assert.equal(chats.length,2);assert.equal(await page.evaluate(()=>docFlushes),1,'Only pending document changes require a flush');
  await ask('Расскажи о запасе корма');assert.equal(await page.evaluate(()=>docFlushes),1,'No extra flush for unchanged records');
  await page.evaluate(()=>{pendingDocJobs=[{type:'document-delete',petId:getActivePetKey(),id:'doc-a'}];PetCareFiles.flush=async()=>{};});
  const sent=chats.length;await ask('Что изменилось в документах?');assert.equal(chats.length,sent,'Unsent document edits cannot produce a misleading fresh answer');
  assert.match(await page.locator('#assistantMessages').innerText(),/документов пока не отправлены/);
  await page.evaluate(()=>{PetCareSync.all=originalAssistantAll;PetCareFiles.flush=originalAssistantFlush;});
  console.log('PASS: invalidation for every added category, per-pet keys, no chat-only reloads, new document refresh, no background-refresh wait, and pending document sync/conflict handling. Services mocked.');
};
