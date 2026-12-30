/* PetCare daily care, privacy controls and guided setup. Text is rendered via textContent. */
(() => {
    const sync=window.PetCareSync, files=window.PetCareFiles;
    const $=id=>document.getElementById(id), today=()=>getLocalDateInputValue();
    const E=(tag,text,className)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(className)node.className=className;return node};
    const button=(text,action,data={})=>{const b=E('button',text,'care-button');b.type='button';b.dataset.care=action;Object.assign(b.dataset,data);return b};
    const rpc=(action,body={})=>files.platform(action,body);
    let shared=null,medShared=false,editingCourse=null,reportErrors=[],analyticsEnabled=false,inviteToken=null,fileError=false;
    let consentVersion=0;
    const root=document.querySelector('.app');
    root.insertAdjacentHTML('afterbegin',`<div class="sync-status-bar" id="syncStatusBar" hidden><span role="status" aria-live="polite">Проверяю сохранение…</span><button type="button" data-care="sync-retry">Повторить</button><small id="fileQueueStatus"></small></div>`);
    const panels=[['medicationPage','Курсы лекарств'],['vetSharePage','Карточка для ветеринара'],['careMembersPage','Семейный уход'],['sharedCarePage','Записи питомца'],['privacyPage','Мои данные'],['supportPage','Поддержка']];
    for(const [id,title] of panels){const section=E('section',null,'page care-page');section.id=id;section.style.display='none';section.innerHTML=`<div class="page-header"><button type="button" data-care="home" aria-label="Вернуться на главную">←</button><h2>${title}</h2></div><p class="care-status" id="${id}Status" role="status" aria-live="polite"></p><div class="care-content" id="${id}Content"></div>`;root.append(section);}
    root.insertAdjacentHTML('beforeend',`<dialog class="care-dialog" id="careDialog"><form method="dialog"><button class="care-close" aria-label="Закрыть">×</button></form><div id="careDialogContent"></div></dialog>`);
    const supportBack = $('supportPage').querySelector('.page-header button');
    supportBack.dataset.care='support-back';
    supportBack.setAttribute('aria-label','Вернуться в профиль');
    $('healthPage').querySelector('.health-passport').append(button('Курсы лекарств и приёмы →','medications'));
    $('remindersPage')?.querySelector('.push-settings-card')?.before(button('Курсы лекарств →','medications'));
    if (!window.PetCareNative) $('pushSettingsCard')?.append(button('Статистика отправки','push-health'));
    const onboard=E('section',null,'care-onboarding');onboard.id='careOnboarding';$('homePage').querySelector('.top-header').after(onboard);
    function page(id){hideAllPages();$(id).style.display='block';markActiveNavigation('nav-profile');window.scrollTo(0,0);}
    function message(id,text,error=false){const node=$(id+'Status');node.textContent=text;node.dataset.error=String(error);}
    function dialog(markup){
        const modal=$('careDialog'),content=$('careDialogContent');
        content.innerHTML=markup;
        const heading=content.querySelector('h2');
        if(heading){
            if(!heading.id)heading.id='careDialogHeading';
            modal.setAttribute('aria-labelledby',heading.id);
        }else modal.removeAttribute('aria-labelledby');
        if(!modal.open)modal.showModal();
    }
    const closeDialog=()=>$('careDialog').close();
    const navigation=document.querySelector('.bottom-menu');
    const defaultTabs=['nav-pet','nav-health','nav-reminders','nav-shops'];
    const compactLabels={'nav-reminders':'Задачи','nav-vethelp':'Врач','nav-stories':'Фото','nav-assistant':'Чат'};
    const tabs=[];
    for (const link of navigation.querySelectorAll('a[data-pc-click]')) {
        const target=link.dataset.pcClick, title=link.textContent.trim();
        const mark=link.querySelector('[data-icon]');
        link.setAttribute('aria-label',title);
        const label=E('b',title,'care-nav-label');
        label.dataset.short=compactLabels[target] || title;
        link.replaceChildren(mark,label);
        if (target!=='nav-home') tabs.push({target,title,icon:mark.dataset.icon,link});
    }
    const more=button('','navigation-more');
    more.className='care-nav-more';
    more.setAttribute('aria-haspopup','dialog');
    more.setAttribute('aria-controls','careDialog');
    more.setAttribute('aria-label','Ещё разделы и быстрые действия');
    more.append(window.PetCareExperience.icon('menu'),E('b','Ещё'));
    navigation.append(more);

    // Keep one set of real navigation links. The desktop rail always shows them all.
    function phoneTabs() {
        const saved=appData.preferences?.mobileTabs;
        return Array.isArray(saved) && saved.length<=defaultTabs.length &&
            saved.every(id=>tabs.some(tab=>tab.target===id)) ? saved : defaultTabs;
    }
    function applyPhoneTabs(ids=phoneTabs()) {
        for (const {link,target} of tabs) link.toggleAttribute('data-in-more',!ids.includes(target));
    }
    applyPhoneTabs(defaultTabs);
    for (const event of ['petcare:account-ready','petcare:data-changed']) {
        window.addEventListener(event,()=>applyPhoneTabs());
    }
    window.addEventListener('petcare:account-reset',()=>applyPhoneTabs(defaultTabs));

    function editPhoneTabs() {
        const uid=activeUserId;
        dialog(`<h2>Нижнее меню</h2>
            <p class="tab-guide">Выберите до четырёх разделов. «Главная» и «Ещё» всегда под рукой.</p>
            <div id="tabOptions" role="group" aria-label="Разделы в нижнем меню"></div>
            <p id="tabHint" role="status"></p>
            <div class="tab-actions"><button type="button" id="resetTabs">По умолчанию</button>
                <button type="button" id="saveTabs">Сохранить</button></div>`);
        const options=$('tabOptions'),save=$('saveTabs'),hint=$('tabHint');
        let selected=new Set(phoneTabs());
        function refresh(){
            for(const tile of options.children) tile.setAttribute('aria-pressed',String(selected.has(tile.dataset.target)));
            hint.textContent=selected.size===defaultTabs.length ? 'Снимите отметку, чтобы выбрать другой раздел.' :
                'Выбрано '+selected.size+' из '+defaultTabs.length+'. Остальные будут в «Ещё».';
        }
        for(const {title,icon,target} of tabs){
            const tile=E('button');
            tile.type='button';
            tile.dataset.target=target;
            tile.append(window.PetCareExperience.icon(icon),E('span',title),window.PetCareExperience.icon('check'));
            tile.addEventListener('click',()=>{
                if (selected.has(target)) selected.delete(target);
                else if (selected.size<defaultTabs.length) selected.add(target);
                else {hint.textContent='Уже выбрано четыре. Сначала снимите одну отметку.';return;}
                refresh();
            });
            options.append(tile);
        }
        refresh();
        $('resetTabs').onclick=()=>{selected=new Set(defaultTabs);refresh();};
        save.onclick=async()=>{
            if (!uid || uid!==activeUserId || save.disabled) return;
            save.disabled=true;
            const previous=appData.preferences?.mobileTabs;
            const next=tabs.map(t=>t.target).filter(id=>selected.has(id));
            appData.preferences={...appData.preferences,mobileTabs:next};
            applyPhoneTabs(next);
            closeDialog();
            try { await saveData(); }
            catch {
                if (activeUserId!==uid || appData.preferences?.mobileTabs!==next) return;
                if (previous===undefined) delete appData.preferences.mobileTabs;
                else appData.preferences.mobileTabs=previous;
                applyPhoneTabs();
                sync.status('storage',1);
            }
        };
        $('careDialog').scrollTop=0;
        options.firstElementChild.focus({preventScroll:true});
    }
    function ensurePet(){if(!activeUserId||!appData.pet||appData.pet.isPlaceholder){alert('Сначала добавьте питомца.');return false;}return true;}
    const contextData=()=>medShared&&shared?shared.data:appData;
    const contextPet=()=>medShared&&shared?shared.data.pet:appData.pet;
    const contextKey=()=>getPetKey(contextPet());
    function initialiseCourses(data){data.medicationCourses=Array.isArray(data.medicationCourses)?data.medicationCourses:[];data.medicationIntakes=Array.isArray(data.medicationIntakes)?data.medicationIntakes:[];data.reminders=Array.isArray(data.reminders)?data.reminders:[];}
    function stock(course,data){if(course.initialStock==null)return null;return Number(course.initialStock)+(course.restock||[]).reduce((n,x)=>n+Number(x.amount),0)-data.medicationIntakes.filter(x=>x.courseId===course.id&&x.status==='taken').reduce((n,x)=>n+Number(x.units||0),0);}
    function courseReminders(data,course) {
        const previous=new Map(data.reminders.filter(r=>r.courseId===course.id).map(r=>[r.time,r]));
        data.reminders=data.reminders.filter(r=>r.courseId!==course.id);
        if(course.stopped)return;
        for(const time of course.times){const old=previous.get(time)||{};data.reminders.push({...old,id:`course-${course.id}-${time.replace(':','')}`,petId:course.petId,courseId:course.id,type:'Лекарство',name:`${course.name}: ${course.dosage}`,date:course.startDate,endDate:course.endDate,time,repeat:'daily',completed:false,completedDates:data.medicationIntakes.filter(x=>x.courseId===course.id&&x.time===time&&['taken','skipped'].includes(x.status)).map(x=>x.date),photos:[]});}
    }
    async function saveContext(){if(medShared&&shared)return saveShared();return saveOnDevice();}
    function openMedications(fromShared=false){if(!fromShared&&!ensurePet())return;medShared=fromShared;initialiseCourses(contextData());page('medicationPage');renderCourses();}
    function renderCourses(){
        const data=contextData(),pet=contextPet();initialiseCourses(data);const content=$('medicationPageContent');content.replaceChildren();
        const intro=E('div',null,'care-section-intro');intro.append(E('span',pet.name||'Питомец','care-pet-tag'),E('p','Следите за приёмами и остатком препарата. Дозировку и схему вводите по назначению ветеринара.','care-intro'),button('＋ Добавить курс','course-add'));content.append(intro);
        const dateLabel=E('label','Показать приёмы за дату');dateLabel.htmlFor='courseDate';const date=E('input');date.type='date';date.id='courseDate';date.value=window.PetCareCare?.courseDate||today();date.addEventListener('change',()=>{window.PetCareCare.courseDate=date.value;renderCourses()});content.append(dateLabel,date);
        const courses=data.medicationCourses.filter(c=>c.petId===contextKey());
        const planned=courses.filter(c=>!c.stopped&&date.value>=c.startDate&&(!c.endDate||date.value<=c.endDate)).flatMap(c=>c.times.map(time=>data.medicationIntakes.find(i=>i.courseId===c.id&&i.date===date.value&&i.time===time)?.status||'pending'));
        const summary=E('section',null,'care-day-summary');summary.setAttribute('aria-label','Приёмы за выбранную дату');
        for(const [label,status] of [['Принято','taken'],['Пропущено','skipped'],['Без отметки','pending']]){const item=E('div',null,'care-summary-item');item.dataset.status=status;item.append(E('strong',String(planned.filter(s=>s===status).length)),E('span',label));summary.append(item);}
        if(planned.length){const progress=E('progress');progress.max=planned.length;progress.value=planned.filter(s=>s!=='pending').length;progress.setAttribute('aria-label','Отмечено приёмов');summary.append(progress);}content.append(summary);
        if(!courses.length)content.append(E('p','Курсов пока нет. Добавьте название, назначенную дозировку, даты и время приёмов.','empty-state'));
        for(const course of courses){const card=E('article',null,'care-card care-course-card');const header=E('div',null,'care-card-heading');header.append(E('h3',course.name),E('span',course.stopped?'Остановлен':course.endDate&&course.endDate<today()?'Завершён':course.startDate>today()?'Запланирован':'Идёт курс','care-pet-tag'));card.append(header,E('p',course.dosage,'care-prescription'),E('p',`${course.startDate} — ${course.endDate||'Бессрочно'} · ${course.times.join(', ')}`,'care-muted'));
            if(course.instructions)card.append(E('p',course.instructions));if(course.prescriber)card.append(E('p','Назначил: '+course.prescriber,'care-muted'));
            const remaining=stock(course,data);if(remaining!==null)card.append(E('p',`Остаток: ${Math.round(remaining*1000)/1000} ${course.stockUnit||'ед.'}${remaining<0?' · проверьте остаток и отметки приёмов':''}`,'care-stock'));
            const actions=E('div',null,'care-actions');actions.append(button('Изменить','course-edit',{id:course.id}),button('Пополнить остаток','course-restock',{id:course.id}),button(course.stopped?'Возобновить':'Остановить курс','course-stop',{id:course.id}));card.append(actions);
            if(date.value>=course.startDate&&(!course.endDate||date.value<=course.endDate))for(const time of course.times){const intake=data.medicationIntakes.find(x=>x.courseId===course.id&&x.date===date.value&&x.time===time);const row=E('div',null,'care-dose');row.dataset.status=intake?.status||'pending';row.append(E('strong',time),E('span',intake?.status==='taken'?'Принято':intake?.status==='skipped'?'Пропущено':'Без отметки','care-dose-status'));
                if (intake?.markedByName) {
                    const status = row.querySelector('.care-dose-status'), group = E('div');
                    status.replaceWith(group);
                    group.append(status, E('small', intake.markedByName, 'care-byline'));
                }
                const controls=E('div',null,'care-actions');for(const [label,status] of [['Принято','taken'],['Пропущено','skipped'],['Снять отметку','clear']]){const b=button(label,'dose',{id:course.id,date:date.value,time,status});b.disabled=date.value>today()||(course.stopped&&!intake)||status===intake?.status;b.setAttribute('aria-label',`${label}: ${course.name}, ${time}, ${date.value}`);if(status!=='clear')b.setAttribute('aria-pressed',String(intake?.status===status));else b.hidden=!intake;controls.append(b);}row.append(controls);card.append(row);}
            content.append(card);
        }
    }
    function editCourse(id){
        const data=contextData();editingCourse=id||null;const c=data.medicationCourses.find(x=>x.id===id);
        dialog(`<h2>${c?'Изменить курс':'Новый курс лекарств'}</h2>
            <p>Перепишите назначение врача. Количество для учёта остатка — это расход препарата за один приём, а не рекомендация дозировки.</p>
            <form id="courseForm">
                <label for="courseName">Название препарата</label><input id="courseName" required maxlength="100">
                <label for="courseDose">Дозировка по назначению врача</label><input id="courseDose" required maxlength="180" placeholder="Дословно из назначения">
                <label for="courseDoctor">Ветеринар / клиника</label><input id="courseDoctor" maxlength="160">
                <div class="care-grid"><div><label for="courseStart">Начало курса</label><input id="courseStart" type="date" required></div>
                    <div><label for="courseDuration">Срок окончания</label><select id="courseDuration"><option value="dated">Указать дату</option><option value="indefinite">Бессрочно</option></select></div></div>
                <div id="courseEndField"><label for="courseEnd">Конец курса включительно</label><input id="courseEnd" type="date" required></div>
                <label for="courseTimes">Время приёмов, через запятую</label><input id="courseTimes" required placeholder="08:00, 14:00, 20:00" aria-describedby="courseTimesHint"><small id="courseTimesHint">От 1 до 12 приёмов в день. Часовой пояс устройства.</small>
                <label for="courseInstructions">Указания врача</label><textarea id="courseInstructions" maxlength="2000"></textarea>
                <div class="care-grid"><div><label for="courseStock">Остаток в начале курса (необязательно)</label><input id="courseStock" type="number" min="0" max="1000000" step="any"></div><div><label for="courseUnits">Расход за один приём</label><input id="courseUnits" type="number" min="0.0001" max="1000000" step="any" value="1"></div></div>
                <label for="courseUnitName">Единица учёта остатка</label><input id="courseUnitName" maxlength="25" placeholder="таблеток, мл, капель">
                <p id="courseError" role="alert" class="care-error"></p><button class="primary-button" type="submit">Сохранить курс</button>
            </form>`);
        for(const [field,value] of Object.entries({courseName:c?.name||'',courseDose:c?.dosage||'',courseDoctor:c?.prescriber||'',courseStart:c?.startDate||today(),courseEnd:c?.endDate||today(),courseTimes:c?.times.join(', ')||'08:00',courseInstructions:c?.instructions||'',courseStock:c?.initialStock??'',courseUnits:c?.unitsPerDose??1,courseUnitName:c?.stockUnit||''}))$(field).value=value;
        $('courseDuration').value=c&&!c.endDate?'indefinite':'dated';
        const updateDuration=()=>{const indefinite=$('courseDuration').value==='indefinite';$('courseEndField').hidden=indefinite;$('courseEnd').disabled=indefinite;$('courseEnd').required=!indefinite;};
        $('courseDuration').addEventListener('change',updateDuration);updateDuration();
        const user=activeUserId,petId=contextKey();
        $('courseForm').addEventListener('submit',async event=>{event.preventDefault();if(user!==activeUserId||petId!==contextKey())return;
            const times=[...new Set($('courseTimes').value.split(',').map(t=>t.trim()))].sort();
            const start=$('courseStart').value,end=$('courseDuration').value==='indefinite'?null:$('courseEnd').value;
            if(!times.length||times.length>12||times.some(t=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))||!start||(end!==null&&(!end||end<start||Date.parse(end)-Date.parse(start)>365*86400000))){$('courseError').textContent='Проверьте время в формате ЧЧ:ММ, начало курса и дату окончания (до одного года) либо выберите «Бессрочно».';return;}
            const course={...(c||{}),id:c?.id||createEntryId('medicine'),petId,name:$('courseName').value.trim(),dosage:$('courseDose').value.trim(),prescriber:$('courseDoctor').value.trim(),startDate:start,endDate:end,times,instructions:$('courseInstructions').value.trim(),initialStock:$('courseStock').value===''?null:Number($('courseStock').value),unitsPerDose:Number($('courseUnits').value),stockUnit:$('courseUnitName').value.trim(),restock:c?.restock||[],stopped:c?.stopped||false};
            if(!course.name||!course.dosage||!Number.isFinite(course.unitsPerDose)||course.unitsPerDose<=0){$('courseError').textContent='Укажите название, назначенную дозировку и расход препарата.';return;}
            const current=contextData();current.medicationCourses=current.medicationCourses.filter(x=>x.id!==course.id);current.medicationCourses.push(course);courseReminders(current,course);
            try{await saveContext();closeDialog();renderCourses()}catch{$('courseError').textContent='Не удалось сохранить. Проверьте свободное место на устройстве.'}
        });
    }
    async function markDose(control){const data=contextData(),course=data.medicationCourses.find(c=>c.id===control.dataset.id);if(!course||control.dataset.date>today())return;
        const id=`${course.id}:${control.dataset.date}:${control.dataset.time}`;data.medicationIntakes=data.medicationIntakes.filter(r=>r.id!==id);
        if(control.dataset.status!=='clear')data.medicationIntakes.push({id,petId:course.petId,courseId:course.id,date:control.dataset.date,time:control.dataset.time,status:control.dataset.status,units:course.unitsPerDose,markedAt:new Date().toISOString(),...careSignature(data)});
        courseReminders(data,course);await saveContext();renderCourses();
    }
    function renderOnboarding(){
        const box=$('careOnboarding');box.hidden=!activeUserId||appData.preferences?.onboardingDismissed===true;
        if(box.hidden)return;box.replaceChildren(E('span','ТРИ ШАГА ДО ПЕРВОГО ДНЯ ЗАБОТЫ','care-eyebrow'),E('h3','Освойтесь в PetCare'));
        const steps=[['Добавить питомца','setup-pet',appData.pets.some(p=>!p.isPlaceholder)],['Создать напоминание','setup-reminder',appData.reminders.length>0],['Загрузить документ','setup-document',appData.preferences?.documentAdded===true]];
        for(const [title,action,done] of steps){const b=button((done?'✓ ':'○ ')+title,action);b.classList.add('care-setup-step');box.append(b);}
        box.append(E('p','Без связи записи и подготовленные файлы сохраняются на этом устройстве. Отправка возобновится при появлении интернета. ИИ, карты, приглашения и push требуют связи.'),button('Пропустить знакомство','setup-dismiss'));
    }
    // The old installed app keeps its own IndexedDB until the user moves.
    // Wait for both the profile acknowledgement and an empty file queue.
    let updateMoveNotice;
    if(location.origin==='https://my-petcare.ru'){
        const card=E('aside',null,'care-card'), message=E('p');
        card.id='transferNotice';
        const actions=E('div',null,'care-actions');
        const link=E('a','Открыть PetCare на GitHub ↗','care-button');
        link.href=new URL('?start=github',PETCARE_SITE).href;
        link.target='_blank';
        link.rel='noopener noreferrer';
        const retry=button('Повторить отправку','sync-retry');
        const backup=button('Скачать копию с устройства','export-local-archive');
        card.append(E('h3','Переезд PetCare на GitHub'),message,actions);
        onboard.before(card);
        let saved=false, published=false, checking=false, checked=0;
        const render=()=>{
            const ready=saved && navigator.onLine && sync.state.phase==='saved' && !sync.state.pending;
            message.textContent=!ready
                ? 'Дождитесь статуса «Сохранено». Пока записи или файлы в очереди, не удаляйте приложение и не очищайте данные. Личная копия ZIP содержит ваши документы.'
                : published
                    ? 'Войдите в тот же аккаунт на stormman745.github.io и проверьте записи. Для уведомлений включите push заново.'
                    : 'Данные отправлены в облако. Когда адрес переключится, здесь появится ссылка для входа в тот же аккаунт.';
            const first=ready?(published?link:backup):retry;
            if(actions.firstChild!==first)actions.replaceChildren(...(ready?[first]:[retry,backup]));
        };
        async function checkAddress(){
            if(!saved || published || checking || !navigator.onLine || Date.now()-checked<30000)return;
            checked=Date.now();
            checking=true;
            try {
                // Refuse the previous permanent redirect back to this site.
                const url=new URL('manifest.webmanifest?start=github',PETCARE_SITE);
                const res=await sync.withDeadline(signal=>fetch(url,{method:'HEAD',redirect:'error',credentials:'omit',cache:'no-store',signal}),7000);
                published=res.ok;
            } catch { /* The old site stays usable until the next check. */ }
            finally { checking=false;render(); }
        }
        updateMoveNotice=ready=>{saved=ready;render();if(ready)checkAddress();};
        updateMoveNotice(false);
        window.addEventListener('petcare:account-reset',()=>updateMoveNotice(false));
        window.addEventListener('focus',checkAddress);
        setInterval(()=>{if(!document.hidden)checkAddress();},60000);
    }
    let queueCheck=0;
    window.addEventListener('petcare:upload-progress',({detail:{offset,size}})=>{
        if(!activeUserId || !size || !offset)return;
        $('fileQueueStatus').textContent=offset<size
            ? `Загрузка файла · ${Math.floor(100*offset/size)} %`
            : 'Проверяем загрузку файла…';
    });
    async function refreshQueue(){
        const uid=activeUserId;
        if(!uid)return;
        if(sync.state.phase!=='saved')updateMoveNotice?.(false);
        const check=++queueCheck, count=await files.pending(uid);
        if(activeUserId!==uid || check!==queueCheck)return;
        updateMoveNotice?.(!count);
        if(!count)fileError=false;
        const bar=$('syncStatusBar');
        $('fileQueueStatus').textContent=count?`Файлов и действий в очереди · ${count}`:'';
        if(sync.state.phase!=='saved')return;
        bar.dataset.phase=count?(fileError?'error':'pending'):'saved';
        bar.querySelector('[role="status"]').textContent=!count?'Сохранено':
            fileError?'Часть данных осталась на устройстве. Проверьте очередь в «Моих данных».':'Записи сохранены. Отправляем файлы и действия…';
        bar.querySelector('button').hidden=count===0;
    }
    async function conflictDialog(){
        const uid=activeUserId;
        const state=await sync.get('profiles',uid);
        if(!uid || uid!==activeUserId)return;
        if(!state?.conflict){
            if(!await sync.checkLink(true) || activeUserId!==uid)return;
            await Promise.all([sync.flush(uid),files.resumeFiles()]);
            await refreshQueue();
            return;
        }
        dialog('<h2>Изменения с двух устройств</h2><p>Одни и те же поля изменены по-разному. Скачайте обе версии перед выбором. Автоматически заменять одну другой PetCare не будет.</p><div class="care-actions"><button type="button" data-care="conflict-export">Скачать обе версии</button><button type="button" data-care="conflict-local">Оставить версию устройства</button><button type="button" data-care="conflict-remote">Использовать облачную версию</button></div>');
    }
    const saveBlob=async(blob,name)=>{if(window.PetCareNative?.shareFile)return PetCareNative.shareFile(blob,name);const link=E('a');const url=URL.createObjectURL(blob);link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)};
    const saveJSON=(value,name)=>saveBlob(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),name);
    // Both entry points use the same editors and pet checks.
    const createActions = {
        'new-task': {title:'Ежедневное дело', short:'Дело', icon:'check', modal:true, open:()=>PetCareRoutine.open()},
        'new-health': {title:'Запись о здоровье', short:'Запись', icon:'health', open:openHealthForm},
        'new-reminder': {title:'Напоминание', short:'Напоминание', icon:'reminders', open:openReminderForm},
        'new-visit': {title:'Приём у врача', icon:'stethoscope', open:openAppointmentForm},
        'new-document': {title:'Документ', icon:'folder', open:()=>PetCareDocuments.open('', {create:true})},
        'new-expense': {title:'Расход', icon:'shops', modal:true, open:()=>PetCareExtras.newExpense()}
    };
    function renderShortcuts(expanded) {
        const group=$('careQuickAdd');
        if(!appData.pet || appData.pet.isPlaceholder){
            const control=button('','navigation-open',{target:'new-pet'});
            control.append(PetCareExperience.icon('pet'), E('span','Добавить питомца'));
            group.append(control);
            return;
        }
        group.dataset.petId=getActivePetKey();
        for(const [target,{short,icon,title}] of Object.entries(createActions)){
            if(!expanded && !short)continue;
            const control=button('','navigation-open',{target});
            control.append(PetCareExperience.icon(icon),E('span',expanded?title:short));
            control.setAttribute('aria-label','Добавить '+(target==='new-task' && !expanded?'дело':title.toLowerCase()));
            if(target==='new-task' && PetCareRoutine.items().length>=20){
                control.disabled=true;
                control.lastElementChild.textContent='Уже 20 дел';
            }
            group.append(control);
        }
    }
    function quickCreate(){
        if(!activeUserId)return;
        if(!appData.pet || appData.pet.isPlaceholder)return openPetForm(true);
        dialog(`<h2>Что добавить?</h2>
            <p class="quick-pet"></p>
            <div id="careQuickAdd" class="quick-create-grid" role="group" aria-label="Быстрые действия"></div>`);
        $('careDialogContent').querySelector('.quick-pet').append(PetCareExperience.icon('pet'),document.createTextNode(appData.pet.name));
        renderShortcuts(true);
        $('careDialog').scrollTop=0;
        $('careQuickAdd').querySelector('button:enabled')?.focus({preventScroll:true});
    }
    const actions={home:()=>showHome(),medications:()=>openMedications(), 'course-add':()=>editCourse(), 'course-edit':c=>editCourse(c.dataset.id),dose:markDose,
        'quick-create':quickCreate,
        'navigation-edit':editPhoneTabs,
        'navigation-more':()=>{
            dialog(`<h2>Добавить</h2>
                <div id="careQuickAdd" role="group" aria-label="Быстрые действия"></div>
                <div class="more-heading"><h3>Разделы</h3>
                    <button type="button" data-care="navigation-edit">Настроить меню</button>
                </div>
                <div class="care-more-menu" id="careMoreMenu"></div>`);
            $('careDialog').scrollTop=0;
            $('careDialogContent').querySelector('[data-care="navigation-edit"]').prepend(window.PetCareExperience.icon('pencil'));
            renderShortcuts(false);
            for(const {title,target,icon} of [
                ...tabs.filter(t=>t.link.hasAttribute('data-in-more')),
                {title:'Карта мест',target:'places',icon:'pin'},
                {title:'Документы',target:'documents',icon:'folder'},
                {title:'Поддержка',target:'support',icon:'mail'}
            ]){
                const control=button('','navigation-open',{target});
                control.append(window.PetCareExperience.icon(icon),E('strong',target==='nav-stories'?'Фото и видео':title));
                $('careMoreMenu').append(control);
            }
        },
        'navigation-open':(control,event)=>{
            const target=control.dataset.target;
            const open={'nav-vethelp':showVetHelp,'nav-stories':showStories,'nav-profile':showProfile,'nav-assistant':showAssistant,
                'nav-pet':showPet,'nav-health':showHealth,'nav-reminders':showReminders,'nav-shops':showShops,
                support:openSupport,places:()=>showClinics(),documents:()=>window.PetCareDocuments?.open('')}[target];
            const shortcut = createActions[target];
            const selected = $('careQuickAdd')?.dataset.petId;
            closeDialog();
            if(!activeUserId)return;
            if(target.startsWith('new-') && (target==='new-pet'||appData.pet?.isPlaceholder))return openPetForm(true);
            if(shortcut){
                if(selected!==getActivePetKey())return quickCreate();
                if(shortcut.modal)return shortcut.open();
                return PetCareExperience.navigate(event,shortcut.open);
            }
            if(open) return window.PetCareExperience.navigate(event,open);
        },
        'course-stop':async c=>{const data=contextData(),course=data.medicationCourses.find(x=>x.id===c.dataset.id);if(!course)return;course.stopped=!course.stopped;courseReminders(data,course);await saveContext();renderCourses()},
        'course-restock':async c=>{const course=contextData().medicationCourses.find(x=>x.id===c.dataset.id);if(!course)return;const text=prompt('Сколько единиц препарата добавлено к остатку?');if(text===null)return;const amount=Number(text.replace(',','.'));if(!Number.isFinite(amount)||amount<=0||amount>1000000){alert('Введите положительное число.');return;}if(course.initialStock==null)course.initialStock=0;(course.restock ||= []).push({id:createEntryId('stock'),amount,date:today()});await saveContext();renderCourses()},
        'sync-retry':conflictDialog,'conflict-export':async()=>saveJSON(await sync.get('profiles',activeUserId),'PetCare-conflict.json'),
        'conflict-local':async()=>{await sync.resolveConflict('local');closeDialog()},'conflict-remote':async()=>{await sync.resolveConflict('remote');closeDialog()},
        onboarding:()=>{appData.preferences={...appData.preferences,onboardingDismissed:false};saveData();showHome();renderOnboarding()},
        'setup-dismiss':async()=>{appData.preferences={...appData.preferences,onboardingDismissed:true};await saveData();renderOnboarding()},
        'setup-pet':()=>openPetForm(), 'setup-reminder':()=>{if(ensurePet())openReminderForm()}, 'setup-document':()=>{if(ensurePet())PetCareDocuments.open()}
    };
    const familyBack = $('sharedCarePage').querySelector('.page-header button');
    familyBack.dataset.care = 'members';
    familyBack.setAttribute('aria-label','Вернуться к семейному уходу');
    const careScreens=new Set(['home','support-back','medications','vet-share','members','privacy','support','shared-open','setup-pet','setup-reminder','setup-document']);
    document.addEventListener('click',async event=>{
        const control=event.target.closest?.('[data-care]');
        if(!control||!actions[control.dataset.care])return;
        const perform=()=>actions[control.dataset.care](control,event);
        try {
            if(careScreens.has(control.dataset.care)) await window.PetCareExperience.navigate(event,perform);
            else await perform();
        } catch {
            const current=panels.find(([id])=>$(id).style.display!=='none');
            if(current)message(current[0],'Не удалось выполнить действие. Проверьте связь и повторите попытку.',true);
            else sync.status(navigator.onLine?'error':'offline',1);
        }
    });
    window.addEventListener('petcare:data-changed',()=>{initialiseCourses(appData);renderOnboarding();if($('medicationPage').style.display!=='none'&&!medShared)renderCourses()});
    for(const name of ['petcare:sync-status','petcare:files-changed','petcare:queue-check'])window.addEventListener(name,refreshQueue);
    window.addEventListener('petcare:files-error',event=>{
        reportErrors.push(event.detail?.code||'file_sync_failed');
        // A failed read does not mean there are unsent uploads.
        if(event.detail?.code==='file_list_unavailable')return;
        fileError=true;
        refreshQueue();
    });
    window.addEventListener('error',()=>{reportErrors.push('script_error')});window.addEventListener('unhandledrejection',()=>{reportErrors.push('unhandled_promise')});
    window.addEventListener('petcare:account-reset',()=>{consentVersion++;shared=null;medShared=false;analyticsEnabled=false;reportErrors=[];fileError=false;closeDialog();for(const [id] of panels)$(id+'Content').replaceChildren();$('careOnboarding').hidden=true});
    window.addEventListener('petcare:account-ready',()=>{initialiseCourses(appData);renderOnboarding();refreshQueue();if(navigator.onLine)recordEvent('active');queueMicrotask(checkInvitation);});
    function recordEvent(event){if(analyticsEnabled&&activeUserId&&['pet_added','reminder_created','active'].includes(event))files.queue({key:`${activeUserId}:analytics:${event}:${today()}`,userId:activeUserId,type:'analytics',event,day:today()}).catch(()=>{});}
    files.register('analytics',async job=>{await files.platform('analytics-event',{event:job.event,day:job.day},job.userId);});
    const reportedErrors=new Set();
    function recordError(code){if(!analyticsEnabled||!activeUserId)return;const key=`${activeUserId}:error:${code}:${today()}`;if(reportedErrors.has(key))return;reportedErrors.add(key);files.queue({key,userId:activeUserId,type:'client-error',code,version:sync.version}).catch(()=>{});}
    files.register('client-error',job=>files.platform('client-error',{code:job.code,version:job.version},job.userId));
    window.addEventListener('error',()=>recordError('script_error'));window.addEventListener('unhandledrejection',()=>recordError('unhandled_promise'));
    window.addEventListener('petcare:files-error',event=>recordError(event.detail?.code||'file_sync_failed'));
    window.addEventListener('petcare:sync-status',event=>{if(event.detail.phase==='error')recordError('profile_sync_failed');if(event.detail.phase==='storage')recordError('local_write_failed')});
    function checkInvitation() {
        const match = location.hash.match(/^#care=([A-Za-z0-9_-]{43})$/);
        if (match) {
            inviteToken = match[1];
            history.replaceState({}, '', location.pathname + location.search);
        }
        if (inviteToken && activeUserId) openMembers();
    }
    window.addEventListener('hashchange', () => { if (location.hash.startsWith('#care=')) checkInvitation(); });
    checkInvitation();
    // Additional privacy and sharing actions are registered below.
    window.PetCareCare={courseDate:today(),stock,courseReminders,initialiseCourses,recordEvent};
    async function tokenPair(){const bytes=crypto.getRandomValues(new Uint8Array(32));const token=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))].map(x=>x.toString(16).padStart(2,'0')).join('');return {token,hash};}
    function outputLink(container,href){const box=E('div',null,'care-link-output');const label=E('label','Ссылка для передачи');const input=E('input');input.readOnly=true;input.value=href;input.setAttribute('aria-label','Ссылка для передачи');const copy=button('Скопировать ссылку','copy-link');copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(href);copy.textContent='Скопировано'}catch{input.select();document.execCommand('copy');copy.textContent='Ссылка выделена для копирования'}});box.append(label,input,copy);container.prepend(box);}
    async function openVetShare(){if(!ensurePet())return;page('vetSharePage');const content=$('vetSharePageContent');content.replaceChildren(E('p','Выберите сведения и файлы, которые получит ветеринар. Ссылка открывается без входа до указанного срока; её можно отозвать. Уже скачанные получателем копии удалить дистанционно нельзя.','care-intro'));
        const form=E('form');form.innerHTML='<label class="care-check"><input type="checkbox" id="vetIncludePet" checked><span>Сведения о питомце: порода, возраст, вес, аллергии, лекарства и клиника</span></label><h3>Медицинские записи</h3><div id="vetRecordChoices" class="care-list"></div><h3>Документы и результаты обследований</h3><div id="vetDocumentChoices" class="care-list"></div><label for="vetShareHours">Срок доступа</label><select id="vetShareHours"><option value="1">1 час</option><option value="24" selected>24 часа</option><option value="72">3 дня</option><option value="168">7 дней</option></select><button type="submit" class="primary-button">Создать временную ссылку</button>';
        content.append(form);const uid=activeUserId,petId=getActivePetKey();
        const choice=(row,name,label)=>{const wrap=E('label',null,'care-check'),input=E('input');input.type='checkbox';input.name=name;input.value=String(row.id);wrap.append(input,E('span',label));return wrap};
        for(const record of appData.healthRecords.filter(r=>r.petId===petId))$('vetRecordChoices').append(choice(record,'vetRecord',`${record.date} · ${record.name}`));
        try{const rows=await files.documentRows(uid);if(activeUserId!==uid||petId!==getActivePetKey())return;for(const row of rows.filter(r=>r.pet_id===petId&&!r.pending))$('vetDocumentChoices').append(choice(row,'vetDocument',`${row.document_date} · ${row.title}`))}catch{if(activeUserId===uid)message('vetSharePage','Для списка документов восстановите связь.',true)}
        if(!$('vetRecordChoices').children.length)$('vetRecordChoices').append(E('p','Записей о здоровье пока нет.'));
        if(!$('vetDocumentChoices').children.length)$('vetDocumentChoices').append(E('p','Синхронизированных документов пока нет. Сначала загрузите оригинал.'));
        form.addEventListener('submit',async event=>{event.preventDefault();if(uid!==activeUserId||petId!==getActivePetKey())return;if(!navigator.onLine){message('vetSharePage','Для создания и отзыва ссылки нужен интернет.',true);return;}
            if(!await sync.flush(uid)){message('vetSharePage','Дождитесь сохранения и разрешите конфликт версий перед передачей данных.',true);return;}
            const pair=await tokenPair();const selected=name=>[...form.querySelectorAll(`input[name="${name}"]:checked`)].map(i=>i.value);
            try{const result=await rpc('share-create',{petId,recordIds:selected('vetRecord'),documentIds:selected('vetDocument'),includePet:$('vetIncludePet').checked,hours:Number($('vetShareHours').value),tokenHash:pair.hash});if(activeUserId!==uid)return;
                outputLink(content,new URL('vet.html',PETCARE_SITE).href+'#'+pair.token);message('vetSharePage','Ссылка действует до '+new Date(result.expires_at).toLocaleString('ru-RU')+'.');await renderShares(content);
            }catch{message('vetSharePage','Ссылка не создана. Проверьте связь и выбранные записи.',true)}
        });
        await renderShares(content);
    }
    async function renderShares(container){container.querySelector('.care-existing-shares')?.remove();const box=E('section',null,'care-existing-shares');box.append(E('h3','Созданные ссылки'));container.append(box);
        if(!navigator.onLine){box.append(E('p','Управление ссылками доступно при подключении к интернету.'));return;}
        const uid=activeUserId;
        try{const shares=await rpc('share-list');if(activeUserId!==uid)return;for(const share of shares){const card=E('article',null,'care-card');const active=!share.revoked_at&&Date.parse(share.expires_at)>Date.now();card.append(E('p',`${active?'Активна':share.revoked_at?'Отозвана':'Истекла'} · до ${new Date(share.expires_at).toLocaleString('ru-RU')}`));if(active){const revoke=button('Отозвать доступ','share-revoke');revoke.addEventListener('click',async()=>{try{await rpc('share-revoke',{id:share.id});await renderShares(container)}catch{message('vetSharePage','Не удалось отозвать ссылку. Повторите при восстановлении связи.',true)}});card.append(revoke);}box.append(card);}if(!shares.length)box.append(E('p','Ссылок пока нет.'));}catch{box.append(E('p','Не удалось проверить ссылки. Нажмите раздел ещё раз после восстановления связи.'));}
    }
    const ownerFields = {name: 60, phone: 30, city: 80, about: 300};
    function ownerInfo(profile) {
        const info = {};
        for (const [field, length] of Object.entries(ownerFields)) {
            const value = profile?.[field];
            info[field] = typeof value === 'string' ? value.trim().slice(0, length) : '';
        }
        const photo = profile?.photoData;
        info.photoData = typeof photo === 'string' && photo.startsWith('data:image/jpeg;base64,') && photo.length < 800000 ? photo : '';
        return info;
    }
    function ownerPicture(target, photo) {
        if (photo) {
            const image = E('img');
            image.alt = 'Фото владельца';
            image.src = photo;
            target.replaceChildren(image);
        } else target.replaceChildren(window.PetCareExperience.icon('profile'));
    }
    function renderOwner() {
        const info = ownerInfo(activeUserId ? appData.ownerProfile : null);
        const avatar = $('ownerAvatar');
        if (!avatar.childElementCount || (avatar.querySelector('img')?.src || '') !== info.photoData) ownerPicture(avatar, info.photoData);
        $('ownerName').textContent = info.name || 'Владелец питомца';
        $('ownerEdit').textContent = info.name ? 'Изменить профиль' : 'Заполнить профиль';
        const details = $('ownerDetails');
        details.replaceChildren();
        const contact = [info.city, info.phone].filter(Boolean).join(' · ');
        if (contact) details.append(E('p', contact));
        if (info.about) details.append(E('p', info.about));
        details.hidden = !details.childElementCount;
    }
    function editOwner() {
        const uid = activeUserId;
        if (!uid) return;
        const draft = ownerInfo(appData.ownerProfile);
        dialog(`<h2>Профиль владельца</h2>
            <form id="ownerForm">
                <div class="owner-photo-controls">
                    <div id="ownerPreview"></div>
                    <div><button type="button" class="care-button" id="ownerChoose"></button>
                    <button type="button" class="care-button" id="ownerRemove">Удалить фото</button></div>
                    <input type="file" id="ownerFile" accept="image/*" hidden>
                </div>
                <label for="ownerInput">Ваше имя</label>
                <input id="ownerInput" name="name" autocomplete="name" required placeholder="Как вас называть?">
                <p class="care-muted">Семья увидит это имя в списке участников и под новыми отметками. Фото и остальные поля видны только вам.</p>
                <div class="owner-contacts">
                    <div><label for="ownerCity">Город</label><input id="ownerCity" name="city" autocomplete="address-level2"></div>
                    <div><label for="ownerPhone">Телефон</label><input id="ownerPhone" name="phone" type="tel" autocomplete="tel"></div>
                </div>
                <label for="ownerAbout">О себе</label><textarea id="ownerAbout" name="about" rows="2"></textarea>
                <p role="alert" id="ownerError"></p>
                <button type="submit" class="primary-button">Сохранить профиль</button>
            </form>`);
        const form = $('ownerForm'), file = $('ownerFile'), error = $('ownerError');
        const submit = form.querySelector('[type=submit]'), choose = $('ownerChoose'), remove = $('ownerRemove');
        const current = () => uid === activeUserId && form.isConnected && $('careDialog').open;
        const busy = value => { submit.disabled = choose.disabled = remove.disabled = value; };
        function preview(photo) {
            draft.photoData = photo;
            ownerPicture($('ownerPreview'), photo);
            choose.textContent = photo ? 'Заменить фото' : 'Добавить фото';
            remove.hidden = !photo;
        }
        for (const [field, length] of Object.entries(ownerFields)) {
            const input = form.elements.namedItem(field);
            input.maxLength = length;
            input.value = draft[field];
        }
        preview(draft.photoData);
        choose.onclick = () => file.click();
        remove.onclick = () => { error.textContent = ''; preview(''); };
        file.onchange = async () => {
            const image = file.files[0];
            file.value = '';
            if (!image || !current()) return;
            if (image.size > 10 * 1024 * 1024 || !/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/i.test(image.type)) {
                error.textContent = 'Выберите фото до 10 МБ, например JPEG или PNG.';
                return;
            }
            busy(true);
            error.textContent = 'Обрабатываем фото…';
            try {
                const photo = await compressPetPhoto(image, 512, .82);
                if (current()) { preview(photo); error.textContent = ''; }
            } catch { error.textContent = 'Не удалось прочитать фото. Попробуйте JPEG или PNG.'; }
            finally { busy(false); }
        };
        form.onsubmit = async event => {
            event.preventDefault();
            if (!current() || submit.disabled) return;
            const next = ownerInfo({...Object.fromEntries(new FormData(form)), photoData:draft.photoData});
            if (!next.name) {
                error.textContent = 'Укажите имя для подписи отметок.';
                $('ownerInput').focus();
                return;
            }
            const previous = appData.ownerProfile;
            appData.ownerProfile = next;
            busy(true);
            error.textContent = '';
            try {
                if (!await saveOnDevice()) return;
                if (!current()) return;
                closeDialog();
                renderOwner();
                if ($('careMembersPage').style.display !== 'none') openMembers();
            } catch {
                if (activeUserId === uid && appData.ownerProfile === next) appData.ownerProfile = previous;
                error.textContent = 'Не удалось сохранить профиль. Проверьте свободное место и повторите.';
            } finally { busy(false); }
        };
    }
    actions['owner-edit'] = editOwner;
    window.addEventListener('petcare:account-ready', renderOwner);
    window.addEventListener('petcare:data-changed', () => {
        if ($('profilePage').style.display !== 'none') renderOwner();
    });
    window.addEventListener('petcare:account-reset', () => {
        familyRequest++;
        $('userEmail').textContent = '';
        $('careDialogContent').replaceChildren();
        $('ownerAvatar').replaceChildren();
        $('ownerName').textContent = 'Владелец питомца';
        $('ownerDetails').replaceChildren();
        $('ownerDetails').hidden = true;
        $('ownerEdit').textContent = 'Заполнить профиль';
    });

    async function openMembers() {
        page('careMembersPage');
        const content = $('careMembersPageContent');
        content.replaceChildren(E('p','Близкие смогут отмечать дела и редактировать карточку, записи, напоминания и курсы лекарств выбранного питомца. Участники увидят имена друг друга. Передавайте ссылку только тем, кому доверяете.','care-intro'));
        if (!ownerInfo(appData.ownerProfile).name) content.append(button('Указать имя для отметок','owner-edit'));
        const uid = activeUserId;
        if (inviteToken) {
            const accept = button('Принять приглашение к уходу','invite-accept');
            accept.addEventListener('click', async () => {
                const token = inviteToken;
                accept.disabled = true;
                try {
                    await rpc('care-accept', {token});
                    if (uid !== activeUserId || token !== inviteToken) return;
                    inviteToken = null;
                    await openMembers();
                } catch {
                    accept.disabled = false;
                    if (accept.isConnected) message('careMembersPage','Приглашение недоступно, отозвано или уже использовано.',true);
                }
            });
            content.append(accept);
        }
        if (appData.pet && !appData.pet.isPlaceholder) {
            const petId = getActivePetKey();
            const invite = button('Пригласить к уходу за ' + appData.pet.name,'invite-create');
            invite.addEventListener('click', async () => {
                invite.disabled = true;
                try {
                    if (!await sync.flush(uid)) {
                        if (invite.isConnected) message('careMembersPage','Сначала синхронизируйте карточку питомца.',true);
                        return;
                    }
                    const pair = await tokenPair();
                    if (uid !== activeUserId || !invite.isConnected) return;
                    await rpc('care-invite',{petId,tokenHash:pair.hash});
                    if (uid !== activeUserId || !invite.isConnected) return;
                    outputLink(content, PETCARE_SITE + 'index.html#care=' + pair.token);
                    await renderMembers(content);
                } catch {
                    if (invite.isConnected) message('careMembersPage','Приглашение не создано. Проверьте связь.',true);
                } finally { invite.disabled = false; }
            });
            content.append(invite);
        }
        await renderMembers(content);
    }
    function renderFamily(container, list, family, uid) {
        const own = family.owner_id === uid;
        const card = E('article', null, 'care-card family-card');
        const pet = own && appData.pets.find(p => getPetKey(p) === family.pet_id);
        card.append(E('h3', pet?.name || family.pet_name || 'Общий питомец'));
        function person(name, role, self) {
            const row = E('div', null, 'family-person');
            const badge = E('span', name.slice(0, 1).toUpperCase(), 'family-initial');
            badge.setAttribute('aria-hidden', 'true');
            const info = E('div');
            info.append(E('strong', name), E('small', role + (self ? ' · Вы' : '')));
            row.append(badge, info);
            card.append(row);
            return row;
        }
        const myName = ownerInfo(appData.ownerProfile).name;
        person((own && myName) || family.owner_name || 'Владелец', 'Владелец питомца', own);
        family.members.forEach((member, index) => {
            const self = member.self || member.member_id === uid;
            const name = (self && myName) || member.name || 'Участник ' + (index + 1);
            const row = person(name, 'Семейный уход', self);
            if (!own || !member.member_id) return;
            const revoke = button('Отозвать доступ', 'member-revoke');
            revoke.addEventListener('click', async () => {
                if (activeUserId !== uid || !confirm('Закрыть доступ к питомцу для «' + name + '»?')) return;
                try {
                    await rpc('care-revoke', {memberId:member.member_id, petId:family.pet_id});
                    if (uid === activeUserId) await renderMembers(container);
                } catch { message('careMembersPage','Не удалось отозвать доступ. Проверьте связь.',true); }
            });
            row.append(revoke);
        });
        if (!own) {
            const open = button('Открыть дела и записи', 'shared-open');
            open.addEventListener('click', () => openShared(family.owner_id, family.pet_id));
            card.append(open);
        }
        list.append(card);
    }
    async function renderMembers(container) {
        container.querySelector('.care-members-list')?.remove();
        const list = E('section', null, 'care-members-list');
        container.append(list);
        const uid = activeUserId, key = 'members:' + uid;
        let data = (await sync.get('preferences',key))?.data;
        if (navigator.onLine && uid === activeUserId) {
            try {
                const [access, roster] = await Promise.all([
                    rpc('care-list'),
                    sync.request(uid,'rest/v1/rpc/petcare_family_roster',{}).catch(() => [])
                ]);
                if (uid !== activeUserId || !list.isConnected) return;
                data = {...access, roster};
                await sync.put('preferences',key,{key,userId:uid,data});
            } catch { message('careMembersPage','Не удалось обновить список участников.',true); }
        }
        if (uid !== activeUserId || !list.isConnected) return;
        if (!data) { list.append(E('p','При первом открытии семейного ухода нужен интернет.')); return; }
        list.append(E('h3','Кто ухаживает за питомцами'));
        const groups = new Map();
        for (const member of data.memberships) {
            const key = member.owner_id + ':' + member.pet_id;
            if (!groups.has(key)) groups.set(key, {owner_id:member.owner_id,pet_id:member.pet_id,members:[]});
            groups.get(key).members.push(member);
        }
        for (const group of groups.values()) {
            const family = data.roster?.find(r => r.owner_id === group.owner_id && r.pet_id === group.pet_id);
            renderFamily(container, list, family || group, uid);
        }
        for(const invite of data.invites.filter(i=>!i.revoked_at&&!i.used_by&&Date.parse(i.expires_at)>Date.now())){const card=E('article',null,'care-card');card.append(E('p','Неиспользованное приглашение до '+new Date(invite.expires_at).toLocaleString('ru-RU')));const revoke=button('Отозвать приглашение','invite-revoke');revoke.addEventListener('click',async()=>{await rpc('care-revoke',{inviteId:invite.id});await renderMembers(container)});card.append(revoke);list.append(card);}
        if(!data.memberships.length)list.append(E('p','Участников пока нет. Создайте приглашение или откройте ссылку от владельца питомца.'));
    }
    async function sharedRequest(owner,pet,revision=null,data=null){return sync.request(activeUserId,'rest/v1/rpc/petcare_care_profile',{p_owner:owner,p_pet:pet,p_revision:revision,p_data:data});}
    let familyRequest = 0;
    async function openShared(owner,petId) {
        const version = ++familyRequest;
        shared = null;
        page('sharedCarePage');
        $('sharedCarePageContent').replaceChildren();
        message('sharedCarePage','Загружаю записи…');
        const uid = activeUserId, key = `shared:${uid}:${owner}:${petId}`;
        const current = () => version === familyRequest && uid === activeUserId;
        let cached = await sync.get('preferences',key);
        if (!current()) return;
        if (navigator.onLine) try {
            const cloud = await sharedRequest(owner,petId);
            if (!current()) return;
            const pending = (await sync.all('outbox',uid)).find(j => j.type==='shared-profile' && j.owner===owner && j.petId===petId);
            if (!current()) return;
            const conflicts = [];
            const data = pending ? sync.merge(pending.base,pending.data,cloud.data,'care',conflicts) : JSON.parse(JSON.stringify(cloud.data));
            cached = {key,userId:uid,owner,petId,data,base:cloud.data,revision:cloud.revision,pending:!!pending,conflicts};
            await sync.put('preferences',key,cached);
        } catch (error) {
            if (!current()) return;
            if (error.message === 'authentication_required' || error.message === 'sync_http_400') {
                message('sharedCarePage','Нет доступа к питомцу. Проверьте вход или запросите новое приглашение.',true);
                return;
            }
        }
        if (!current()) return;
        if (!cached) { message('sharedCarePage','При первом открытии записей нужен интернет.',true); return; }
        shared = cached;
        initialiseCourses(shared.data);
        renderShared();
    }
    function familyTasks(content) {
        const {data, petId} = shared;
        const routine = window.PetCareRoutine;
        if (!routine || !Array.isArray(data.completedTasks) || !Array.isArray(data.activityHistory)) return;
        const date = today();
        const marks = routine.completedIds(date, petId, data);
        const box = E('section', null, 'care-card family-routine');
        box.append(E('h3', 'Сегодня'));
        for (const task of routine.items(data.pet).sort((a,b) => a.time.localeCompare(b.time))) {
            const row = E('div', null, 'family-task');
            row.append(E('strong', task.name));
            const slots = E('div', null, 'family-slots');
            task.times.slice(0,task.checks).forEach((time, index) => {
                const step = index + 1, id = routine.markId(task.id,step);
                const done = marks.has(id), author = marks.get(id);
                const toggle = button('', 'shared-task', {id:task.id,step,date});
                toggle.setAttribute('aria-pressed',String(done));
                toggle.setAttribute('aria-label', [done ? 'Снять отметку' : 'Выполнить',task.name,time,author].filter(Boolean).join(', '));
                toggle.append(E('span',(done ? '✓ ' : '○ ') + time));
                if (author) toggle.append(E('small',author,'care-byline'));
                slots.append(toggle);
            });
            row.append(slots);
            box.append(row);
        }
        if (box.childElementCount > 1) content.append(box);
        const events = data.activityHistory.filter(row => row.markedByName)
            .reverse().sort((a,b) => String(b.date).localeCompare(String(a.date)));
        if (!events.length) return;
        const history = E('details',null,'family-history');
        history.append(E('summary','История ухода'));
        history.addEventListener('toggle', () => {
            if (!history.open || history.childElementCount > 1) return;
            for (const row of events) {
                const line = E('div');
                line.append(E('strong', row.title), E('p',[row.date,row.note,row.markedByName].filter(Boolean).join(' · ')));
                history.append(line);
            }
        });
        content.append(history);
    }
    async function markShared(control) {
        const view = shared;
        if (!view || view.userId !== activeUserId || !control.isConnected) return;
        const {data,petId} = view;
        const {id,step,date} = control.dataset;
        const previous = JSON.parse(JSON.stringify(data));
        if (control.dataset.care === 'shared-task') {
            if (date !== today()) { renderShared(); return; }
            const task = PetCareRoutine.items(data.pet).find(t => t.id === id);
            if (!task || !task.times[Number(step)-1]) return;
            PetCareRoutine.setMark(data,petId,date,task,Number(step),control.getAttribute('aria-pressed') !== 'true');
        } else {
            const reminder = data.reminders.find(r => String(r.id) === id && !r.courseId);
            if (!reminder) return;
            data.activityHistory ||= [];
            changeReminderMark(data,reminder,petId);
        }
        const panel = $('sharedCarePageContent');
        panel.inert = true;
        try {
            await saveShared();
            if (shared !== view) return;
            renderShared();
            const next = [...panel.querySelectorAll('[data-care]')].find(el => el.dataset.care === control.dataset.care &&
                el.dataset.id === id && el.dataset.step === step);
            panel.inert = false;
            next?.focus({preventScroll:true});
        } catch {
            if (shared !== view) return;
            view.data = previous;
            renderShared();
            message('sharedCarePage','Не удалось сохранить отметку. Обновите записи и попробуйте ещё раз.',true);
        } finally { panel.inert = false; }
    }
    function renderShared() {
        if (!shared) return;
        const content = $('sharedCarePageContent');
        content.replaceChildren();
        message('sharedCarePage', shared.pending ? 'Есть изменения, ожидающие отправки.' :
            navigator.onLine ? 'Записи доступны для редактирования.' : 'Нет связи. Доступна сохранённая копия.');
        const pet = shared.data.pet;
        const head = E('div', null, 'care-card-heading');
        const info = E('div');
        info.append(E('h3',pet.name || 'Питомец'), E('p',[pet.breed,pet.weight ? pet.weight + ' кг' : ''].filter(Boolean).join(' · ')));
        head.append(info, button('Обновить','shared-refresh'));
        content.append(head);
        if (shared.conflicts?.length) {
            const warning = E('div',null,'care-card');
            warning.append(E('p','Эти поля изменены другим участником. Перед выбором сохраните копию.'),button('Скачать обе версии','shared-conflict-export'),button('Оставить мои изменения','shared-conflict-local'),button('Загрузить изменения владельца','shared-conflict-remote'));
            content.append(warning);
        }
        familyTasks(content);
        const controls = E('div', null, 'care-actions');
        controls.append(button('Изменить карточку питомца','shared-pet-edit'),button('＋ Медицинская запись','shared-health-add'),
            button('＋ Напоминание','shared-reminder-add'),button('Курсы лекарств','shared-medications'));
        content.append(controls);
        for (const [key,title] of [['reminders','Напоминания'],['healthRecords','Медицинские записи']]) {
            const records = shared.data[key].filter(r => !r.courseId);
            if (!records.length) continue;
            content.append(E('h3',title));
            for (const record of records) {
                const card = E('article',null,'care-card');
                card.append(E('strong',record.name),E('p',[record.date,record.time,record.note,record.diagnosis,record.prescription].filter(Boolean).join(' · ')));
                if (key === 'reminders') {
                    const done = isReminderCompleted(record);
                    if (done && record.markedByName) card.append(E('p','✓ ' + record.markedByName,'care-byline'));
                    const mark = button(done ? 'Снять отметку' : 'Выполнено','shared-record-complete',{id:record.id});
                    mark.setAttribute('aria-pressed',String(done));
                    card.append(mark);
                }
                card.append(button('Изменить','shared-record-edit',{id:record.id,kind:key}),button('Удалить','shared-record-delete',{id:record.id,kind:key}));
                content.append(card);
            }
        }
    }
    async function saveShared(){if(!shared||shared.userId!==activeUserId)throw new Error('account_changed');const captured=shared,version=crypto.randomUUID(),key=`${activeUserId}:shared:${shared.owner}:${shared.petId}`;shared.pending=true;shared.version=version;await sync.put('preferences',shared.key,shared);await sync.put('outbox',key,{key,userId:activeUserId,type:'shared-profile',owner:shared.owner,petId:shared.petId,data:JSON.parse(JSON.stringify(shared.data)),base:JSON.parse(JSON.stringify(shared.base)),revision:shared.revision,version,createdAt:Date.now()});await files.flush();if(shared===captured&&shared.version===version){const latest=await sync.get('preferences',shared.key);if(latest?.version===version){shared.data=latest.data;shared.base=latest.base;shared.revision=latest.revision;shared.pending=latest.pending;}message('sharedCarePage',shared.pending?'Изменения сохранены на устройстве. Синхронизация — при доступной связи.':'Сохранено.');}return !shared?.pending;}
    function editShared(kind,id){if(!shared)return;const row=id?shared.data[kind].find(r=>r.id===id):null;
        const petMode=kind==='pet';dialog(`<h2>${petMode?'Карточка питомца':kind==='healthRecords'?'Медицинская запись':'Напоминание'}</h2><form id="sharedEditForm"><label for="sharedName">Название / имя</label><input id="sharedName" required maxlength="180">${petMode?'<label for="sharedBreed">Порода</label><input id="sharedBreed" maxlength="160"><label for="sharedAllergies">Аллергии</label><textarea id="sharedAllergies" maxlength="2000"></textarea><label for="sharedMedications">Постоянные лекарства</label><textarea id="sharedMedications" maxlength="2000"></textarea>':'<label for="sharedDate">Дата</label><input type="date" id="sharedDate" required><label for="sharedNote">Заметка</label><textarea id="sharedNote" maxlength="3000"></textarea>'}${kind==='healthRecords'?'<label for="sharedDiagnosis">Диагноз / результат обследования</label><textarea id="sharedDiagnosis" maxlength="3000"></textarea><label for="sharedPrescription">Назначения врача</label><textarea id="sharedPrescription" maxlength="3000"></textarea>':''}${kind==='reminders'?'<label for="sharedTime">Время</label><input type="time" id="sharedTime" required><label for="sharedRepeat">Повтор</label><select id="sharedRepeat"><option value="once">Один раз</option><option value="daily">Каждый день</option><option value="weekly">Каждую неделю</option></select>':''}<p id="sharedEditError" role="alert"></p><button type="submit" class="primary-button">Сохранить</button></form>`);
        const value=petMode?shared.data.pet:row||{};for(const [input,field] of [['sharedName','name'],['sharedBreed','breed'],['sharedAllergies','allergies'],['sharedMedications','medications'],['sharedDate','date'],['sharedNote','note'],['sharedDiagnosis','diagnosis'],['sharedPrescription','prescription'],['sharedTime','time'],['sharedRepeat','repeat']])if($(input))$(input).value=value[field]||(field==='date'?today():field==='repeat'?'once':'');
        const captured=shared; $('sharedEditForm').addEventListener('submit',async event=>{event.preventDefault();if(captured!==shared||shared.userId!==activeUserId)return;try{
            if(petMode)Object.assign(shared.data.pet,{name:$('sharedName').value.trim(),breed:$('sharedBreed').value.trim(),allergies:$('sharedAllergies').value.trim(),medications:$('sharedMedications').value.trim()});
            else{const record={...(row||{}),id:row?.id||createEntryId('shared'),petId:shared.petId,name:$('sharedName').value.trim(),date:$('sharedDate').value,note:$('sharedNote').value.trim(),type:row?.type||(kind==='healthRecords'?'Ветеринар':'Уход'),photos:row?.photos||[]};if(kind==='healthRecords')Object.assign(record,{diagnosis:$('sharedDiagnosis').value.trim(),prescription:$('sharedPrescription').value.trim()});else Object.assign(record,{time:$('sharedTime').value,repeat:$('sharedRepeat').value,completed:row?.completed||false});shared.data[kind]=shared.data[kind].filter(r=>r.id!==record.id);shared.data[kind].push(record);}
            await saveShared();closeDialog();renderShared();
        }catch{$('sharedEditError').textContent='Не удалось сохранить изменения на устройстве.'}});
    }
    Object.assign(actions,{'vet-share':openVetShare,members:openMembers,'shared-medications':()=>openMedications(true),'shared-pet-edit':()=>editShared('pet'),
        'shared-health-add':()=>editShared('healthRecords'),'shared-reminder-add':()=>editShared('reminders'),'shared-record-edit':c=>editShared(c.dataset.kind,c.dataset.id),
        'shared-record-delete':async c=>{if(confirm('Удалить эту запись у питомца?')){shared.data[c.dataset.kind]=shared.data[c.dataset.kind].filter(r=>r.id!==c.dataset.id);await saveShared();renderShared()}},
        'shared-record-complete':markShared, 'shared-task':markShared,
        'shared-refresh':async()=>{await files.flush();await openShared(shared.owner,shared.petId)},'shared-conflict-export':()=>saveJSON(shared,'PetCare-shared-conflict.json'),
        'shared-conflict-local':async()=>{shared.base=(await sharedRequest(shared.owner,shared.petId)).data;shared.conflicts=[];await saveShared();renderShared()},
        'shared-conflict-remote':async()=>{await sync.remove('outbox',`${activeUserId}:shared:${shared.owner}:${shared.petId}`);await openShared(shared.owner,shared.petId)} });
    files.register?.('shared-profile',async(job,client)=>{
        for(let attempt=0;attempt<4;attempt++){
            const result=await client.rpc('petcare_care_profile',{p_owner:job.owner,p_pet:job.petId});if(result.error)throw new Error(result.error.code==='42501'?'care_access_denied':'care_request_failed');
            const conflicts=[];const data=sync.merge(job.base,job.data,result.data.data,'care',conflicts);if(conflicts.length)throw new Error('care_conflict');
            const saved=await client.rpc('petcare_care_profile',{p_owner:job.owner,p_pet:job.petId,p_revision:result.data.revision,p_data:data});if(saved.error)throw saved.error;if(saved.data.conflict)continue;
            if(activeUserId!==job.userId)return;
            const key=`shared:${job.userId}:${job.owner}:${job.petId}`,latest=await sync.get('outbox',job.key),copy=value=>JSON.parse(JSON.stringify(value));
            if(latest&&latest.version!==job.version){const overlaps=[];const rebased=sync.merge(job.data,latest.data,saved.data.data,'care',overlaps);await sync.put('outbox',job.key,{...latest,data:rebased,base:copy(saved.data.data),revision:saved.data.revision,errorCode:overlaps.length?'care_conflict':null});await sync.put('preferences',key,{key,userId:job.userId,owner:job.owner,petId:job.petId,data:rebased,base:copy(saved.data.data),revision:saved.data.revision,pending:true,version:latest.version,conflicts:overlaps});}
            else await sync.put('preferences',key,{key,userId:job.userId,owner:job.owner,petId:job.petId,data:copy(saved.data.data),base:copy(saved.data.data),revision:saved.data.revision,pending:false,version:job.version});return;
        }throw new Error('care_conflict');
    });
    // ZIP STORE with UTF-8 names. Blob parts keep originals out of JS heap while
    // a streaming CRC verifies each file; failed downloads abort the whole export.
    const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let n=0;n<8;n++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
    const uint=(size,fill)=>{const b=new Uint8Array(size);fill(new DataView(b.buffer));return b};
    async function fileCrc(blob){
        let crc=0xffffffff;
        const reader=blob.stream().getReader();
        for(;;){
            const {done,value}=await reader.read();
            if(done)break;
            for(const byte of value)crc=crcTable[(crc^byte)&255]^(crc>>>8);
        }
        return (crc^0xffffffff)>>>0;
    }
    // Read only ZIP STORE archives written by exportLocalArchive. Never unpack
    // paths to disk, import credentials or replay arbitrary outbox commands.
    async function readDeviceCopy(archive,uid){
        const guard=sync.accountGuard(uid);
        const view=async(start,size)=>new DataView(await archive.slice(start,start+size).arrayBuffer());
        const tail=await view(archive.size-22,22);
        const entries=tail.getUint16(10,true),end=tail.getUint32(16,true);
        const invalid=()=>{throw new Error('invalid_device_copy')};
        if(tail.getUint32(0,true)!==0x06054b50 || end+tail.getUint32(12,true)!==archive.size-22 || !entries || entries>20000)invalid();
        const blobs=new Map(),decode=new TextDecoder('utf-8',{fatal:true});
        let offset=0;
        for(let i=0;i<entries;i++){
            guard();
            const header=await view(offset,30);
            const bytes=header.getUint32(18,true),length=header.getUint16(26,true);
            if(header.getUint32(0,true)!==0x04034b50 || header.getUint16(6,true)!==0x800 ||
                header.getUint16(8,true)!==0 || header.getUint16(28,true) || length>2048 ||
                bytes!==header.getUint32(22,true) || offset+30+length+bytes>end)invalid();
            offset+=30;
            const name=decode.decode(await archive.slice(offset,offset+length).arrayBuffer());
            if(blobs.has(name) || name.includes('\\') || name.split('/').some(s=>!s || s==='.' || s==='..'))invalid();
            offset+=length;
            blobs.set(name,{file:archive.slice(offset,offset+bytes),crc:header.getUint32(14,true)});
            offset+=bytes;
        }
        if(offset!==end)invalid();
        const part=async(name,limit)=>{
            const item=blobs.get(name);
            if(!item?.file.size || item.file.size>limit || await fileCrc(item.file)!==item.crc)invalid();
            return item.file;
        };
        const data=JSON.parse(await (await part('device.json',96*1024*1024)).text());
        guard();
        if(data.format!=='petcare-device-v1'||!Array.isArray(data.pendingOperations))invalid();
        const jobs=data.pendingOperations;
        if(data.snapshot?.userId!==uid || jobs.some(job=>job?.userId!==uid))throw new Error('foreign_copy');
        const deleted=new Set(jobs.filter(j=>j.type==='document-delete').map(j=>j.id));
        const removedPets=new Set(jobs.filter(j=>j.type==='pet-documents-delete').map(j=>j.petId));
        const edits=new Map(jobs.filter(j=>j.type==='document-edit').map(j=>[j.id,j.fields]));
        const removed=new Set(jobs.filter(j=>j.type==='remove' && Array.isArray(j.paths)).flatMap(j=>j.paths));
        const paths=new Set((appData.storyProjects||[]).flatMap(s=>[s.videoPath,s.videoPosterPath,s.collagePath,
            s.previousVideoPath,s.previousVideoPosterPath,...(s.photos||[]).map(photo=>photo.path)]));
        const originals=[],used=new Set();
        let skipped=0;
        for(const job of jobs){
            guard();
            if(job.type!=='document-put' && job.type!=='upload')continue;
            const row=job.type==='document-put'?job.row:null;
            const path=row?row.storage_path:job.path;
            if(typeof path!=='string' || !path.startsWith(uid+'/') || removed.has(path) || used.has(path)){skipped++;continue;}
            used.add(path);
            if(row){
                if(row.user_id!==uid || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(row.id) ||
                    deleted.has(row.id) || removedPets.has(row.pet_id) || !appData.pets.some(p=>getPetKey(p)===row.pet_id)){skipped++;continue;}
                const bucket='petcare-documents';
                const file=await part('cached/'+bucket+'/'+path,10*1024*1024);
                const {mime,extension}=await PetCareDocuments.inspectFile(new File([file],row.file_name));
                if(file.size!==row.file_size || mime!==row.mime_type || path!==uid+'/'+row.id+'/original.'+extension)invalid();
                const doc={user_id:uid,id:row.id,pet_id:row.pet_id,storage_path:path,file_size:file.size,mime_type:mime};
                const edit=edits.get(row.id);
                for(const key of ['title','category','document_date','record_id','extracted_text','file_name']){
                    const value=key!=='file_name' && edit && Object.hasOwn(edit,key)?edit[key]:row[key];
                    if(value!=null && typeof value!=='string')invalid();
                    if(value!==undefined)doc[key]=value;
                }
                originals.push({bucket,path,row:doc,blob:file.slice(0,file.size,mime),label:doc.file_name});
            }else if(job.type==='upload' && job.bucket==='petcare-stories' && paths.has(path)){
                const file=await part('cached/petcare-stories/'+path,25*1024*1024);
                const start=new Uint8Array(await file.slice(0,12).arrayBuffer());
                const mime=path.endsWith('.jpg') && start[0]===255 && start[1]===216 && start[2]===255?'image/jpeg':
                    path.endsWith('.mp4') && String.fromCharCode(...start.slice(4,8))==='ftyp'?'video/mp4':
                    path.endsWith('.webm') && [26,69,223,163].every((x,i)=>start[i]===x)?'video/webm':null;
                if(!mime)invalid();
                originals.push({bucket:'petcare-stories',path,blob:file.slice(0,file.size,mime),label:path.split('/').pop()});
            }else skipped++;
        }
        guard();
        return {originals,skipped};
    }
    function offerDeviceImport(parent){
        const uid=activeUserId,guard=sync.accountGuard(uid);
        const section=E('details'),input=E('input'),status=E('p'),selection=E('div');
        section.append(E('summary','Перенести неотправленные файлы из ZIP'),
            E('p','Выберите свою копию PetCare-device с прежнего устройства. Можно вернуть новые документы и файлы из воспоминаний этого аккаунта. Удаления, настройки и старые версии профиля не переносятся.'));
        input.type='file';input.accept='.zip,application/zip';input.id='deviceCopyPicker';
        input.setAttribute('aria-label','Выберите локальный ZIP PetCare');
        status.setAttribute('role','status');
        section.append(input,status,selection);parent.append(section);
        input.addEventListener('change',async()=>{
            const archive=input.files?.[0];if(!archive)return;
            selection.replaceChildren();status.textContent='Проверяю копию на устройстве…';input.disabled=true;
            try {
                const {originals,skipped}=await readDeviceCopy(archive,uid);
                guard();
                if(!section.isConnected)return;
                status.textContent=(originals.length?'Готовы к переносу · '+originals.length:'Нет новых файлов для переноса.')+
                    (skipped?' Пропущено · '+skipped+'. Проверьте питомцев и записи на прежнем устройстве.':'');
                if(!originals.length)return;
                const items=E('ul');for(const item of originals)items.append(E('li',item.label));
                const confirm=E('button','Добавить в очередь','care-button');confirm.type='button';
                selection.append(items,confirm);
                confirm.addEventListener('click',async()=>{
                    input.disabled=confirm.disabled=true;
                    let added=0;
                    try{
                        for(const item of originals){
                            guard();if(!section.isConnected)return;
                            if(await files.recoverOriginal(item,uid))added++;
                        }
                        guard();
                        status.textContent='Добавлено в очередь · '+added+'. Уже на устройстве · '+(originals.length-added)+'. Дождитесь статуса «Сохранено».';
                        selection.replaceChildren();
                        await showPending();
                    }catch{status.textContent='Добавлено · '+added+'. Не все файлы удалось записать. Сохраните ZIP и проверьте свободное место.';}
                    finally{input.disabled=confirm.disabled=false;}
                });
            }catch(error){
                status.textContent=error.message==='foreign_copy'?'Эта копия принадлежит другому аккаунту.':
                    'Не удалось прочитать копию. Выберите неизменённый файл PetCare-device в формате ZIP.';
            }finally{input.value='';input.disabled=false;}
        });
    }
    async function zip(items){let offset=0;const chunks=[],central=[];for(const item of items){const safeName=item.name.split(/[\\/]/).filter(Boolean).map(part=>part==='.'||part==='..'?'_':part.replace(/[:*?"<>|\u0000-\u001f]/g,'_')).join('/');const name=new TextEncoder().encode(safeName);const crc=await fileCrc(item.blob);
            if(item.blob.size>0xffffffff||offset>0xffffffff||items.length>65535)throw new Error('Архив слишком большой для этого устройства.');
            const header=uint(30,v=>{v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,item.blob.size,true);v.setUint32(22,item.blob.size,true);v.setUint16(26,name.length,true)});
            chunks.push(header,name,item.blob);central.push(uint(46,v=>{v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint32(16,crc,true);v.setUint32(20,item.blob.size,true);v.setUint32(24,item.blob.size,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true)}),name);offset+=30+name.length+item.blob.size;
        }const directory=new Blob(central);chunks.push(directory,uint(22,v=>{v.setUint32(0,0x06054b50,true);v.setUint16(8,items.length,true);v.setUint16(10,items.length,true);v.setUint32(12,directory.size,true);v.setUint32(16,offset,true)}));return new Blob(chunks,{type:'application/zip'});}
    async function exportArchive(){const uid=activeUserId;message('privacyPage','Собираю список данных и оригиналов…');const manifest=await rpc('export-manifest');if(uid!==activeUserId)return;
        const local=await sync.get('profiles',uid);const queued=await sync.all('outbox',uid);const items=[{name:'account.json',blob:new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'})},{name:'local-state.json',blob:new Blob([JSON.stringify({snapshot:local,pendingOperations:queued},null,2)],{type:'application/json'})},{name:'README.txt',blob:new Blob(['PetCare — полная выгрузка аккаунта. account.json: данные сервера; local-state.json: локальные изменения и очередь. originals/: оригиналы файлов; pending/: ещё не загруженные файлы; backups/: сохранённые версии профиля. Даты — ISO 8601. Документы в корзине сохраняются до 30 дней. Передавайте архив только доверенному человеку.'],{type:'text/plain;charset=utf-8'})}];
        for(const backup of manifest.backups||[]){const point=await rpc('backups',{id:backup.id});if(uid!==activeUserId)return;items.push({name:`backups/revision-${backup.revision}.json`,blob:new Blob([JSON.stringify(point,null,2)],{type:'application/json'})});}
        let count=0;
        for(const file of manifest.files){if(uid!==activeUserId)throw new Error('account_changed');message('privacyPage',`Скачиваю оригинал ${++count} из ${manifest.files.length}…`);const auth=await sync.session(uid);const response=await fetch(SUPABASE_URL+'/functions/v1/petcare-platform',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${auth.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({action:'export-file',bucket:file.bucket_id,path:file.name}),cache:'no-store'});if(!response.ok)throw new Error('export_failed');const blob=await response.blob();items.push({name:'originals/'+file.bucket_id+'/'+file.name.split('/').map(x=>x.replace(/[\\:*?"<>|\u0000-\u001f]/g,'_')).join('/'),blob});}
        for(const file of await sync.all('files',uid)){if(!manifest.files.some(f=>f.bucket_id===file.bucket&&f.name===file.path))items.push({name:'pending/'+file.bucket+'/'+file.path,blob:file.blob});}
        if(uid!==activeUserId)return;message('privacyPage','Проверяю файлы и формирую ZIP…');const archive=await zip(items);if(uid!==activeUserId)return;saveBlob(archive,`PetCare-${today()}.zip`);message('privacyPage',`Архив подготовлен: файлов ${items.length}. Если скачивание не началось, разрешите загрузки браузера.`);
    }
    async function openPrivacy(){page('privacyPage');const content=$('privacyPageContent');content.replaceChildren();
        const privacy=E('section',null,'care-card');privacy.append(E('h3','Что хранится и кому передаётся'),E('p','Записи, фотографии и оригиналы документов хранятся в вашем аккаунте Supabase и в локальной копии на этом устройстве. Локальная копия нужна для работы без связи. На общем устройстве выходите из аккаунта и при необходимости удаляйте локальную копию.'),E('p','При отправке сообщения помощнику в GigaChat передаются текст вопроса, выбранная часть истории чата и сведения о выбранном питомце из профиля: данные карточки и относящиеся к вопросу записи. Оригиналы документов и их содержимое помощнику автоматически не передаются. Курсы лекарств содержат только введённое владельцем назначение.'),E('p','Яндекс Карты получают адрес или координаты только при открытии поиска и использовании геопозиции. Точная геопозиция не сохраняется в вашем профиле. Ссылки для ветеринара раскрывают только выбранные вами записи и файлы. Участник совместного ухода получает записи выбранного питомца.'),E('p','Сохраняются до 30 версий профиля в пределах 64 МБ на аккаунт. Удалённые документы и заменённые оригиналы доступны для восстановления 30 дней, затем удаляются при плановой очистке. Удаление аккаунта удаляет рабочие записи, версии профиля, доступы и оригиналы. Локальные копии на других устройствах нужно очистить отдельно. Инфраструктурные журналы и резервные копии Supabase хранятся по правилам сервиса. Уже скачанные другими людьми копии отозвать невозможно.'));privacy.append(E('p','Дневник самочувствия, расходы и запас корма сохраняются в вашем аккаунте. В публичной QR-карточке показываются только отдельно подтверждённые имя, фото и контакт. При вопросе помощнику передаются также дневник самочувствия, ежедневные дела с отдельным временем, расходы и запас корма выбранного питомца. Из медицинских документов передаются только название, тип и дата. Контакт владельца из публичной QR-карточки не входит в справку ИИ. Черновики напоминаний из явной просьбы в чате готовятся на устройстве и требуют подтверждения.'));content.append(privacy);
        const exportCard=E('section',null,'care-card');exportCard.append(E('h3','Выгрузить данные'),E('p','ZIP содержит все записи аккаунта, медицинские документы, оригиналы фотографий и локальные изменения. Для полной выгрузки облачных оригиналов нужен интернет.'),button('Скачать все данные и оригиналы (ZIP)','export-all'),button('Скачать локальную копию записей (JSON)','export-local'),button('Скачать записи и файлы этого устройства (ZIP)','export-local-archive'),button('Сохранить оригиналы документов для офлайн-доступа','cache-documents'));content.append(exportCard);offerDeviceImport(exportCard);
        const backup=E('section',null,'care-card');backup.id='careBackupList';backup.append(E('h3','Резервные копии и корзина'),button('Показать версии и удалённые документы','show-backups'));content.append(backup);
        const pending=E('section',null,'care-card');pending.id='carePendingOperations';pending.append(E('h3','Очередь изменений'),button('Показать ожидающие операции','show-pending'));content.append(pending);
        const analytics=E('section',null,'care-card');analytics.innerHTML='<h3>Помочь улучшить PetCare</h3><label class="care-check"><input id="careAnalyticsConsent" type="checkbox"><span>Помочь улучшить PetCare: передавать события добавления питомца, создания напоминания, дни возврата и технические коды ошибок с версией приложения. Без содержания записей, чата, документов и точной геопозиции. События хранятся до 90 дней. Разрешение можно отозвать с удалением событий.</span></label>';
        $('privacyPageContent').append(analytics);$('careAnalyticsConsent').checked=analyticsEnabled;
        $('careAnalyticsConsent').addEventListener('change',async event=>{
            const control=event.currentTarget,enabled=control.checked,uid=activeUserId,version=++consentVersion;
            const current=()=>uid===activeUserId && consentVersion===version;
            control.disabled=true;
            try {
                await files.platform('analytics-consent',{enabled},uid);
                if(!current())return;
                analyticsEnabled=enabled;
                appData.preferences={...appData.preferences,analyticsEnabled};
                await saveData();
                if(!current())return;
                if(enabled)recordEvent('active');
                message('privacyPage',enabled?'Аналитика включена.':'Аналитика выключена, ранее собранные события аккаунта удалены.');
            }catch{
                if(current())message('privacyPage','Не удалось сохранить настройку. Повторите при наличии связи.',true);
            }finally{
                if(current()){
                    const visible=$('careAnalyticsConsent');
                    if(visible){visible.checked=analyticsEnabled;visible.disabled=false;}
                }
            }
        });
        const remove=E('section',null,'care-card');remove.append(E('h3','Управление аккаунтом'),button('Удалить локальную копию с этого устройства','clear-local'),button('Удалить аккаунт и все данные','account-delete'));remove.lastChild.classList.add('care-danger');content.append(remove);
    }
    async function showBackups(){const uid=activeUserId,box=$('careBackupList');box.replaceChildren(E('h3','Резервные копии профиля и корзина'));const backups=await rpc('backups');const deleted=await rpc('deleted-documents');if(activeUserId!==uid)return;
        for(const backup of backups){const row=E('div',null,'care-card');row.append(E('p',`Версия ${backup.revision} · ${new Date(backup.created_at).toLocaleString('ru-RU')}`));const restore=button('Восстановить эту версию','restore-backup');restore.addEventListener('click',async()=>{
            if(!confirm('Заменить текущие записи выбранной версией? Сначала рекомендуется скачать архив. Изменения других устройств будут проверены при синхронизации.'))return;
            if(!await sync.flush()){message('privacyPage','Сначала отправьте ожидающие изменения или разрешите конфликт.',true);return;}
            const saved=await rpc('backups',{id:backup.id});if(activeUserId!==uid||!saved?.data)return;applyAccountData(saved.data);await saveData();updatePetOnScreen();message('privacyPage','Версия восстановлена. Проверьте статус сохранения.');
        });row.append(restore);box.append(row);}
        box.append(E('h3','Документы в корзине'));
        for(const doc of deleted){const row=E('div',null,'care-card');row.append(E('p',`${doc.title} · удалён ${new Date(doc.deleted_at).toLocaleDateString('ru-RU')}`));const restore=button('Восстановить документ','restore-document');restore.addEventListener('click',async()=>{await rpc('restore-document',{id:doc.id});await showBackups()});row.append(restore);box.append(row);}
        if(!deleted.length)box.append(E('p','Корзина пуста.'));
    }
    async function cacheDocuments(){const uid=activeUserId,rows=await files.documentRows(uid);let count=0;for(const row of rows){if(activeUserId!==uid)return;message('privacyPage',`Сохраняю оригиналы: ${++count} из ${rows.length}…`);await files.download('petcare-documents',row.storage_path,uid);}navigator.storage?.persist?.().catch(()=>{});message('privacyPage','Оригиналы документов сохранены на этом устройстве. Браузер может удалить локальные данные при очистке хранилища.');}
    async function exportLocalArchive(){const uid=activeUserId;const payload={format:'petcare-device-v1',data:appData,snapshot:await sync.get('profiles',uid),pendingOperations:(await sync.all('outbox',uid)).map(({resume,...job})=>job),metadata:await sync.all('preferences',uid)};const items=[{name:'device.json',blob:new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})}];for(const file of await sync.all('files',uid))items.push({name:'cached/'+file.bucket+'/'+file.path,blob:file.blob});const archive=await zip(items);if(activeUserId===uid)await saveBlob(archive,`PetCare-device-${today()}.zip`);}
    const queueProblems={
        file_mismatch:'Размер или владелец файла не совпадает. Оригинал оставлен на устройстве. Скачайте локальную копию.',
        original_missing:'Оригинала нет в памяти этого устройства. Сохраните локальную копию и проверьте исходный файл.',
        session_expired:'Сеанс истёк. Сохраните копию перед повторным входом.',
        access_denied:'Хранилище отказало в доступе. Проверьте аккаунт и доступное место.',
        file_too_large:'Превышен размер файла. Для документов доступно до 10 МБ, для воспоминаний — до 25 МБ.',
        file_type:'Хранилище не принимает этот формат файла.',
        file_rejected:'Хранилище отклонило файл или его описание.',
        rate_limit:'Слишком много запросов. Повторим позже.',
        transfer_interrupted:'Сервер не подтвердил загрузку. Повторим автоматически.',
        document_conflict:'На другом устройстве документ уже изменён.',
        document_deleted:'Документ удалён на другом устройстве.',
        care_conflict:'Есть изменения другого участника.',
        care_access_denied:'Доступ к семейному уходу изменился.'
    };
    async function showPending(){
        const uid=activeUserId,box=$('carePendingOperations'),jobs=await sync.all('outbox',uid);
        if(activeUserId!==uid || !box?.isConnected)return;
        box.replaceChildren(E('h3','Ожидает отправки: '+jobs.length));
        if(!jobs.length){box.append(button('Обновить','show-pending'));return;}
        const retry=button('Повторить отправку','retry-files');
        retry.addEventListener('click',async()=>{
            retry.disabled=true;
            try{
                if(await sync.checkLink(true) && activeUserId===uid)await files.resumeFiles();
                if(activeUserId===uid && box.isConnected)await showPending();
            }
            finally{retry.disabled=false;}
        });
        box.append(retry,button('Скачать локальный ZIP','export-local-archive'));
        const labels={'document-put':'Документ','document-edit':'Изменения документа','document-delete':'Удаление документа',upload:'Загрузка файла','support-report':'Обращение','shared-profile':'Семейный уход',remove:'Удаление файла',analytics:'Статистика','client-error':'Диагностика'};
        for(const job of jobs){
            const row=E('article',null,'care-card');
            const title=job.row?.file_name||job.row?.title;
            row.append(E('strong',[labels[job.type]||'Действие',title].filter(Boolean).join(' · ')));
            if(job.resume?.size && job.resume.offset>0 && job.resume.offset<job.resume.size){
                row.append(E('p',`Загружено ${Math.floor(100*job.resume.offset/job.resume.size)} %. Продолжим с последней подтверждённой части.`));
            }
            if(job.errorCode)row.append(E('p',queueProblems[job.errorCode]||'Операцию пока не удалось выполнить.'));
            if(job.errorCode&&['document-edit','shared-profile'].includes(job.type)){
                row.append(E('p','Скачайте локальный ZIP перед отменой неотправленных изменений. Отмена не меняет облачные записи.'));
                const cancel=button('Отменить эти неотправленные изменения','discard-operation');
                cancel.addEventListener('click',async()=>{if(activeUserId!==uid||!confirm('Отменить эту локальную операцию? Убедитесь, что сохранили нужную копию.'))return;await sync.remove('outbox',job.key);await showPending();await files.flush()});
                row.append(cancel);
            }
            box.append(row);
        }
    }
    function deleteAccountDialog(){dialog('<h2>Удаление аккаунта</h2><p>Будут удалены все питомцы, записи, чат, документы, фотографии, резервные копии и доступы. Действие необратимо. Сначала скачайте архив, если он нужен.</p><form id="deleteAccountForm"><label for="deleteAccountPassword">Текущий пароль для подтверждения</label><input id="deleteAccountPassword" type="password" autocomplete="current-password" required><label for="deleteAccountPhrase">Введите УДАЛИТЬ</label><input id="deleteAccountPhrase" required autocomplete="off"><p id="deleteAccountError" role="alert"></p><button type="submit" class="care-danger">Удалить аккаунт навсегда</button></form>');const uid=activeUserId;
        $('deleteAccountForm').addEventListener('submit',async event=>{event.preventDefault();if(uid!==activeUserId)return;if($('deleteAccountPhrase').value!=='УДАЛИТЬ'){$('deleteAccountError').textContent='Введите слово УДАЛИТЬ.';return;}
            const control=event.submitter;control.disabled=true;
            try{const session=await sync.session(uid);const {error}=await supabaseClient.auth.signInWithPassword({email:session.user.email,password:$('deleteAccountPassword').value});$('deleteAccountPassword').value='';if(error)throw new Error('reauthentication');await rpc('delete-account',{confirm:'УДАЛИТЬ'});resetActiveAccountData();await sync.purge(uid);await supabaseClient.auth.signOut({scope:'local'});hideAllPages();$('authPage').style.display='flex';document.querySelector('.bottom-menu').style.display='none';showLoginForm();$('authMessage').textContent='Аккаунт и данные удалены.';closeDialog();
            }catch{$('deleteAccountPassword').value='';$('deleteAccountError').textContent='Не удалось завершить удаление. Проверьте пароль и интернет. Если связь прервалась, повторите: сервер продолжит очистку.';}finally{control.disabled=false;}
        });
    }
    function diagnostics(){
        const browser=navigator.userAgent.match(/(Firefox|Edg|Chrome|Version)\/(\d+)/);
        const bundle=document.querySelector('script[src*="app.bundle.js"]')?.src;
        const version=bundle&&new URL(bundle).searchParams.get('v');
        return {version:version||sync.version,browser:browser?browser[1]+' '+browser[2]:'unknown',
            online:navigator.onLine,pending:sync.state.pending,errorCodes:[...new Set(reportErrors)].slice(-20)};
    }
    const topics = new Map([['account','Вход и профиль'],['reminders','Напоминания'],['records','Записи и фото'],['other','Другое']]);
    const reportNumber = id => '№ '+(id.length===36?id.slice(0,8).toUpperCase():id);
    const historyKey = uid => 'support-history:'+uid;
    const historyDate = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
    let supportView;
    function describeDevice(info) {
        const lines=['Версия PetCare · '+info.version,'Браузер · '+info.browser,'Сеть · '+(info.online?'онлайн':'офлайн'),
            'Ожидают отправки · '+info.pending];
        if(info.errorCodes?.length) lines.push('Коды ошибок · '+info.errorCodes.join(', '));
        return lines.join('\n');
    }
    function cacheOwnReports(uid,rows) {
        // Only the last personal reports are available offline. The staff inbox stays in memory.
        const guard=sync.accountGuard(uid);
        return sync.mutate('preferences',historyKey(uid),previous=>{
            guard();
            const unique=new Map([...(previous?.items||[]),...rows].map(row=>[row.id,row]));
            return {userId:uid,items:[...unique.values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,20)};
        });
    }
    files.register('support-report',async job=>{
        const guard=sync.accountGuard(job.userId);
        const result=await files.platform('support',{id:job.id,topic:job.topic,message:job.message,diagnostics:job.diagnostics},job.userId);
        guard();
        if(!result?.id)throw Error('support_send_failed');
        const row={id:result.id,message:job.message,topic:job.topic,createdAt:result.created_at||new Date(job.createdAt).toISOString()};
        await cacheOwnReports(job.userId,[row]).catch(()=>{});
        guard();
        supportView?.delivered(row);
    });
    function reportCard(row,inbox) {
        const card=E('details',null,'support-ticket');
        const summary=E('summary');
        const line=E('span',null,'ticket-line');
        const state=row.pending?'В очереди':inbox?'Получено':'Доставлено';
        line.append(E('strong',topics.get(row.topic)||'Обращение'),E('span',state,'ticket-state'));
        const preview=E('span',row.message,'ticket-preview');
        const time=E('time',historyDate.format(new Date(row.createdAt)));
        const meta=E('span',null,'ticket-meta');
        meta.append(time,E('span',reportNumber(row.id)),window.PetCareExperience.icon('down'));
        summary.append(line,preview,meta);
        card.append(summary);
        if(row.pending) {
            card.classList.add('is-pending');
            card.append(E('p',navigator.onLine?'Отправка ещё не подтверждена.':'Отправим автоматически, когда появится связь.'));
            if(navigator.onLine){
                const retry=E('button','Повторить отправку','secondary-button');
                retry.type='button';
                retry.onclick=async()=>{retry.disabled=true;try{await files.flush()}finally{retry.disabled=false}};
                card.append(retry);
            }
        } else {
            const id=E('p',row.id,'ticket-number');
            id.title='Номер обращения';
            card.append(id);
        }
        if(row.diagnostics)card.append(E('p',describeDevice(row.diagnostics),'ticket-info'));
        return card;
    }
    function openSupport(){
        if(!activeUserId)return;
        page('supportPage');
        if(supportView){supportView.resume();return;}
        const uid=activeUserId,content=$('supportPageContent');
        content.innerHTML=`
            <div class="support-tabs" role="group" aria-label="Поддержка">
                <button type="button" data-support="write" aria-pressed="true">Написать</button>
                <button type="button" data-support="mine" aria-pressed="false">Мои обращения</button>
                <button type="button" data-support="inbox" aria-pressed="false" hidden>Входящие</button>
            </div>
            <form id="careSupportForm" class="support-form">
                <label for="supportTopic">Тема</label>
                <select id="supportTopic"><option value="">Выберите тему, если хотите</option></select>
                <div class="support-label"><label for="careSupportMessage">Что случилось?</label><small id="supportLength">0 / 3000</small></div>
                <textarea id="careSupportMessage" maxlength="3000" required rows="5" placeholder="Например, отметила прогулку, но напоминание пришло снова"></textarea>
                <label class="support-consent"><input type="checkbox" id="supportAttach" checked>Приложить технические сведения</label>
                <details class="support-device">
                    <summary>Какие данные получит поддержка?</summary>
                    <p>Личные записи, чат, фото и документы автоматически не прикладываются. Не указывайте пароли и коды в сообщении.</p>
                    <p id="careSupportDiagnostics" class="ticket-info"></p>
                    <button class="secondary-button" type="button" data-care="download-diagnostics">Скачать отчёт без отправки</button>
                </details>
                <button class="primary-button" type="submit">Отправить</button>
                <p id="supportOffline" hidden>Сообщение сохранится на устройстве и отправится при подключении к сети.</p>
            </form>
            <section id="supportHistory" hidden>
                <form id="supportFind" role="search">
                    <input type="search" maxlength="100" aria-label="Поиск по тексту или номеру обращения" placeholder="Текст или номер">
                    <button class="secondary-button" type="submit">Найти</button>
                </form>
                <div class="support-history-heading"><h3 id="supportHeading"></h3><button type="button" id="supportReload">Обновить</button></div>
                <p id="supportHint" role="status"></p>
                <div id="supportList"></div>
                <button id="supportNext" type="button" class="secondary-button" hidden>Показать ещё</button>
            </section>`;
        const controls=content.querySelectorAll('[data-support]'), inbox=controls[2], form=$('careSupportForm');
        const field=$('careSupportMessage'),topic=$('supportTopic'),attach=$('supportAttach'),search=$('supportFind').querySelector('input');
        const list=$('supportList'),hint=$('supportHint'),next=$('supportNext'),submit=form.querySelector('button[type=submit]');
        for(const [key,name] of topics)topic.add(new Option(name,key));
        submit.prepend(window.PetCareExperience.icon('mail'));
        let tab='write',rows=[],queued=[],offset=0,request=0,queueRead=0,query='',info;
        const arrivals=new Map();
        const live=()=>activeUserId===uid && supportView===view && $('supportPage').style.display!=='none';
        const notice=(text,error=false)=>message('supportPage',text,error);
        function updateForm(){
            field.setCustomValidity('');
            $('supportLength').textContent=field.value.length+' / 3000';
            $('supportOffline').hidden=navigator.onLine;
            info=diagnostics();
            $('careSupportDiagnostics').textContent=attach.checked?describeDevice(info):'Будут отправлены только тема и ваше сообщение.';
        }
        function draw() {
            if(!live() || tab==='write')return;
            const key=query.toLowerCase().replace(/^№\s*/,'');
            const matches=item=>item.message.toLowerCase().includes(key)||item.id.toLowerCase().startsWith(key);
            const ids=new Set(rows.map(row=>row.id));
            const waiting=tab==='mine'?queued.filter(row=>!ids.has(row.id)&&matches(row)):[];
            const items=[...waiting,...rows];
            const opened=new Set([...list.querySelectorAll('details[open]')].map(card=>card.dataset.id));
            list.replaceChildren();
            for(const item of items) {
                const card=reportCard(item,tab==='inbox');
                card.dataset.id=item.id;card.open=opened.has(item.id);list.append(card);
            }
            if(!items.length&&!hint.textContent) list.append(E('p',query?'Ничего не найдено. Попробуйте другой запрос.':
                tab==='mine'?'Здесь появятся ваши обращения.':'Входящих обращений пока нет.','support-empty'));
        }
        async function readQueue(){
            const seq=++queueRead;
            const jobs=await sync.all('outbox',uid).catch(()=>[]);
            if(!live()||seq!==queueRead||tab!=='mine')return;
            queued=jobs.filter(job=>job.type==='support-report').map(job=>({...job,pending:true})).sort((a,b)=>b.createdAt-a.createdAt);
            draw();
        }
        async function loadHistory(append=false){
            if(!live()||tab==='write')return;
            const seq=++request,scope=tab,term=search.value.trim();
            if(!append){offset=0;rows=[];query=term;}
            const current=()=>live() && seq===request;
            next.hidden=true;
            hint.textContent='Загружаем обращения…';
            draw();
            if(scope==='mine')readQueue();
            try{
                if(!navigator.onLine)throw Error('offline');
                const result=await files.platform('support-history',{scope,offset,search:query},uid);
                if(!current())return;
                inbox.hidden=!result.canReview;
                if(scope==='inbox'&&!result.canReview)return select('mine');
                offset+=result.items.length;
                // A report may arrive after this list query started but before its response.
                const recent=scope==='mine'&&!query?[...arrivals.values()].reverse():[];
                rows=[...new Map([...recent,...rows,...result.items].map(r=>[r.id,r])).values()];
                for(const row of result.items)arrivals.delete(row.id);
                next.hidden=!result.more;
                hint.textContent='';
                if(scope==='mine'&&!query&&!append)cacheOwnReports(uid,result.items).catch(()=>{});
            }catch(error){
                if(!current())return;
                if(scope==='inbox'){
                    rows=[];
                    if(['sync_http_403','authentication_required'].includes(error.message)){
                        inbox.hidden=true;select('mine');notice('Нет доступа к входящим обращениям.',true);return;
                    }
                    hint.textContent='Для просмотра входящих нужно подключение. Проверьте сеть и нажмите «Обновить».';
                }else{
                    const cached=await sync.get('preferences',historyKey(uid)).catch(()=>null);
                    if(!current())return;
                    const key=query.toLowerCase().replace(/^№\s*/,'');
                    if(!append&&cached?.userId===uid)rows=cached.items.filter(row=>row.message.toLowerCase().includes(key)||row.id.toLowerCase().startsWith(key));
                    hint.textContent='Не удалось обновить список. Показаны обращения, сохранённые на устройстве.';
                }
            }
            if(current())draw();
        }
        async function checkAccess(){
            if(!navigator.onLine)return;
            try{
                const result=await files.platform('support-history',{scope:'access'},uid);
                if(live())inbox.hidden=!result.canReview;
            }catch{/* The local form and the personal outbox remain available. */}
        }
        function select(section){
            if(!live()||section==='inbox'&&inbox.hidden)return;
            request++;queueRead++;
            tab=section;rows=[];queued=[];query='';search.value='';
            notice('');list.replaceChildren();
            controls.forEach(control=>control.setAttribute('aria-pressed',String(control.dataset.support===tab)));
            form.hidden=tab!=='write';
            $('supportHistory').hidden=tab==='write';
            $('supportHeading').textContent=tab==='mine'?'Мои обращения':'Все входящие';
            if(tab!=='write')loadHistory();
            else updateForm();
        }
        const view={
            resume(){updateForm();if(tab==='write')checkAccess();else loadHistory()},
            delivered(row){
                if(!live()||tab!=='mine')return;
                arrivals.set(row.id,row);
                if(!query){
                    rows=[row,...rows.filter(existing=>existing.id!==row.id)];
                    notice('Отправлено · '+reportNumber(row.id));
                    draw();
                }
            },
            refresh(){if(live()&&tab==='mine')readQueue()},
            suspend(){
                request++;queueRead++;rows=[];queued=[];list.replaceChildren();arrivals.clear();notice('');
                search.value='';query='';
                if(tab==='inbox'){tab='write';inbox.hidden=true;form.hidden=false;$('supportHistory').hidden=true;
                    controls.forEach(control=>control.setAttribute('aria-pressed',String(control.dataset.support===tab)));}
            }
        };
        supportView=view;
        controls.forEach(control=>control.onclick=()=>select(control.dataset.support));
        $('supportFind').onsubmit=event=>{event.preventDefault();loadHistory()};
        search.oninput=()=>{if(!search.value&&query)loadHistory()};
        $('supportReload').onclick=()=>loadHistory();
        next.onclick=()=>loadHistory(true);
        field.oninput=()=>{field.setCustomValidity('');$('supportLength').textContent=field.value.length+' / 3000'};
        attach.onchange=updateForm;
        form.onsubmit=async event=>{
            event.preventDefault();
            if(!live()||submit.disabled)return;
            const text=field.value.trim();
            if(!text){field.setCustomValidity('Опишите проблему в сообщении.');field.reportValidity();return;}
            submit.disabled=true;field.readOnly=true;topic.disabled=true;attach.disabled=true;
            try{
                const id=crypto.randomUUID();
                await files.queue({userId:uid,type:'support-report',id,message:text,topic:topic.value,diagnostics:attach.checked?info:null});
                if(supportView!==view)return;
                field.value='';topic.value='';updateForm();
                if(live()&&tab==='write'){
                    select('mine');
                    notice(navigator.onLine?'Отправляем обращение…':'Сохранено на устройстве. Отправим, когда появится связь.');
                }
            }catch{
                if(live())notice('Не удалось сохранить обращение. Текст остался в форме. Проверьте свободное место и повторите.',true);
            }finally{submit.disabled=false;field.readOnly=false;topic.disabled=false;attach.disabled=false}
        };
        view.resume();
    }
    new MutationObserver(()=>{
        if($('supportPage').style.display==='none')supportView?.suspend();
    }).observe($('supportPage'),{attributes:true,attributeFilter:['style']});
    window.addEventListener('petcare:account-reset',()=>{supportView=null;message('supportPage','')});
    window.addEventListener('petcare:files-changed',()=>supportView?.refresh());
    window.addEventListener('petcare:files-error',event=>{
        if(event.detail?.code==='support_send_failed'&&$('supportPage').style.display!=='none'){
            message('supportPage','Отправить не удалось. Обращение осталось в очереди.',true);
            supportView?.refresh();
        }
    });
    for(const event of ['online','offline'])window.addEventListener(event,()=>{
        if($('supportPage').style.display!=='none')supportView?.resume();
    });
    Object.assign(actions,{privacy:openPrivacy,support:openSupport,'support-back':showProfile,'export-all':exportArchive,'export-local':()=>saveJSON({format:'petcare-local-v1',exportedAt:new Date().toISOString(),data:appData},`PetCare-local-${today()}.json`),
        'push-health':async()=>{const result=await rpc('push-health');alert(`Подключено устройств: ${result.devices}. За 7 дней push-служба приняла: ${result.accepted}, ошибок: ${result.failed}. Принятие службой не подтверждает показ на телефоне: проверьте разрешение уведомлений, связь, звук и режим «Не беспокоить».`);},
        'show-backups':showBackups,'cache-documents':cacheDocuments,'account-delete':deleteAccountDialog,
        'export-local-archive':exportLocalArchive,'show-pending':showPending,
        'clear-local':async()=>{
            const uid=activeUserId;
            if(!uid)return;
            const [queued,profile]=await Promise.all([files.pending(uid),sync.get('profiles',uid)]);
            if(uid!==activeUserId)return;
            if(queued || profile?.pending || profile?.conflict || sync.state.pending){
                alert('Сначала отправьте ожидающие изменения или скачайте их копию.');return;
            }
            if(!confirm('Удалить локальные записи и файлы с этого устройства и выйти? Облачные данные сохранятся.'))return;
            await logoutUser();
            if(!activeUserId && !await sync.purge(uid,{onlyIfSynced:true}))
                alert('Во время выхода появились новые изменения. Они сохранены на устройстве до следующего входа.');
        },
        'download-diagnostics':()=>saveJSON(diagnostics(),'PetCare-support.json')});
    Object.assign(window.PetCareCare,{renderOwner,zip,exportArchive,openPrivacy,openMedications,openVetShare,openMembers,diagnostics});
    window.PetCareCare.resolveDocument=async id=>{
        const uid=activeUserId,job=(await sync.all('outbox',uid)).find(j=>j.type==='document-edit'&&j.id===id&&j.conflict);if(!job||activeUserId!==uid)return;
        dialog('<h2>Документ изменён на другом устройстве</h2><p>Выберите, какие сведения о документе оставить. Оригинал файла не изменяется.</p><pre id="documentConflictDetails"></pre><div class="care-actions"><button type="button" id="documentConflictExport">Скачать обе версии</button><button type="button" id="documentConflictLocal">Оставить мои изменения</button><button type="button" id="documentConflictRemote">Использовать серверные сведения</button></div>');
        $('documentConflictDetails').textContent=JSON.stringify({device:job.fields,server:job.conflict.remote},null,2);
        $('documentConflictExport').addEventListener('click',()=>saveJSON(job,'PetCare-document-conflict.json'));
        if(job.conflict.missing){$('documentConflictLocal').disabled=true;$('documentConflictDetails').prepend('Документ уже удалён с сервера. Сохраните копию изменений перед их отменой.\n');}
        else if(job.conflict.deleted)$('documentConflictLocal').textContent='Восстановить документ и мои изменения';
        for(const [button,choice] of [['documentConflictLocal','local'],['documentConflictRemote','remote']])$(button).addEventListener('click',async()=>{if(activeUserId!==uid)return;await files.resolveDocument(id,choice);closeDialog();});
    };
    window.PetCareCare.markReminder=async reminder=>{
        initialiseCourses(appData);const course=appData.medicationCourses.find(c=>c.id===reminder.courseId);if(!course)return;
        const id=`${course.id}:${today()}:${reminder.time}`;const old=appData.medicationIntakes.find(r=>r.id===id);appData.medicationIntakes=appData.medicationIntakes.filter(r=>r.id!==id);
        if(!old)appData.medicationIntakes.push({id,petId:course.petId,courseId:course.id,date:today(),time:reminder.time,status:'taken',units:course.unitsPerDose,markedAt:new Date().toISOString(),...careSignature(appData)});
        courseReminders(appData,course);if(!await saveOnDevice())return;renderReminders();renderHomeReminders();
    };
    const forgot=button('Забыли пароль?','password-recovery');
    $('loginForm').querySelector('.password-label').append(forgot);
    const clearDevice=button('Очистить данные на устройстве','clear-device-data');
    $('authPage').append(clearDevice);
    actions['clear-device-data']=async()=>{if(!confirm('Удалить локальные копии всех аккаунтов, файлы и неотправленные изменения с этого устройства? Облачные записи останутся. Сначала сохраните нужные копии.'))return;const uid=activeUserId;window.dispatchEvent(new CustomEvent('petcare:local-signout',{detail:{userId:uid,all:true}}));resetActiveAccountData();await sync.purgeAll();supabaseClient.auth.stopAutoRefresh();if(navigator.onLine)await supabaseClient.auth.signOut({scope:'local'});localStorage.removeItem('sb-qexiyikdmdbdxgusqnee-auth-token');$('authMessage').textContent='Локальные данные очищены.';};
    actions['password-recovery']=async()=>{
        const email=$('loginEmail').value.trim();if(!email||!$('loginEmail').checkValidity()){$('authMessage').textContent='Введите корректный email для восстановления.';return;}
        if(!navigator.onLine){$('authMessage').textContent='Для восстановления пароля нужен интернет.';return;}
        const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:PETCARE_SITE});
        $('authMessage').textContent=error?'Не удалось отправить письмо. Проверьте связь и попробуйте позже.':'Если аккаунт с этим адресом существует, на него придёт письмо для восстановления.';
    };
    supabaseClient.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY')setTimeout(()=>{
        dialog('<h2>Новый пароль</h2><form id="carePasswordForm"><label for="careNewPassword">Новый пароль (минимум 8 символов)</label><input id="careNewPassword" type="password" autocomplete="new-password" minlength="8" required><label for="careRepeatPassword">Повторите пароль</label><input id="careRepeatPassword" type="password" autocomplete="new-password" minlength="8" required><p id="carePasswordError" role="alert"></p><button type="submit">Изменить пароль</button></form>');
        $('carePasswordForm').addEventListener('submit',async e=>{e.preventDefault();if($('careNewPassword').value!==$('careRepeatPassword').value){$('carePasswordError').textContent='Пароли не совпадают.';return;}const {error}=await supabaseClient.auth.updateUser({password:$('careNewPassword').value});$('careNewPassword').value='';$('careRepeatPassword').value='';if(error)$('carePasswordError').textContent='Пароль не изменён. Повторите при наличии связи.';else{closeDialog();alert('Пароль изменён.')}});
    },0)});
    for(const [id,autocomplete] of [['loginEmail','username'],['loginPassword','current-password'],['registerEmail','username'],['registerPassword','new-password'],['registerPassword2','new-password']])$(id)?.setAttribute('autocomplete',autocomplete);
    $('loginForm').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&event.target.matches('input')){event.preventDefault();loginUser()}});
    $('registerForm').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&event.target.matches('input')){event.preventDefault();registerUser()}});
    const aiStatus=()=>{const send=document.querySelector('[data-pc-click="assistant-send"]');if(send)send.disabled=!navigator.onLine;};window.addEventListener('online',aiStatus);window.addEventListener('offline',aiStatus);aiStatus();
    window.addEventListener('petcare:account-ready',async()=>{
        const uid=activeUserId,version=++consentVersion;
        if(!uid)return;
        try{
            const result=await files.platform('analytics-status',{},uid);
            if(uid!==activeUserId || version!==consentVersion)return;
            analyticsEnabled=result.enabled===true;
            if(analyticsEnabled)recordEvent('active');
        }catch{
            if(uid===activeUserId && version===consentVersion)analyticsEnabled=appData.preferences?.analyticsEnabled===true;
        }
        if(uid===activeUserId && version===consentVersion && $('careAnalyticsConsent'))$('careAnalyticsConsent').checked=analyticsEnabled;
    });
})();
