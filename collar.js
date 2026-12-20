/* Public view reads only the owner-confirmed card; no local account/session access. */
(() => {
    if (self !== top) return;
    const content=document.getElementById('collarContent'),status=document.getElementById('collarStatus'),retry=document.getElementById('collarRetry');
    const token=location.hash.slice(1);let timer,pending,notBefore=0,deadline;
    const E=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
    function clear(){content.replaceChildren();clearTimeout(deadline);}
    async function load(){
        if(pending||document.hidden)return;
        clearTimeout(timer);
        if(Date.now()<notBefore){
            retry.hidden=false;retry.disabled=true;
            timer=setTimeout(load,notBefore-Date.now());
            return;
        }
        retry.hidden=true;retry.disabled=false;
        const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
        pending=controller;
        try{
            if(!/^[A-Za-z0-9_-]{43}$/.test(token))throw new Error('Карточка недоступна. Проверьте QR-код.');
            const response=await fetch('https://qexiyikdmdbdxgusqnee.supabase.co/functions/v1/petcare-platform',{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'collar-view',token}),cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
            if(pending!==controller)return;
            if(response.status===429){notBefore=Date.now()+Math.max(1,Math.min(86400,Number(response.headers.get('Retry-After'))||60))*1000;throw new Error('Карточку открывали слишком часто. Попробуйте позже.');}
            if(!response.ok)throw new Error(response.status===404?'Владелец отключил карточку или ссылка недействительна.':'Не удалось открыть карточку. Повторите попытку.');
            const {card}=await response.json();
            if(pending!==controller||document.hidden)return;
            clear();if(!card?.name)throw new Error('Карточка недоступна.');
            if(typeof card.photo==='string'&&/^data:image\/jpeg;base64,/.test(card.photo)&&card.photo.length<=28000){const img=E('img');img.src=card.photo;img.className='photo';img.alt='Фото питомца';content.append(img);}
            content.append(E('h1',card.name),E('p','Спасибо, что помогаете мне вернуться домой!'));
            let href='',label='';const contact=String(card.contact||'');
            if(card.kind==='phone'&&/^\+?[0-9() -]{7,25}$/.test(contact)){href='tel:'+contact.replace(/[^+0-9]/g,'');label='Позвонить владельцу';}
            if(card.kind==='email'&&/^[^\s<>"\r\n]+@[^\s<>"\r\n]+\.[^\s<>"\r\n]+$/.test(contact)){href='mailto:'+encodeURIComponent(contact);label='Написать владельцу';}
            if(card.kind==='telegram'&&/^@?[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(contact)){href='https://t.me/'+contact.replace(/^@/,'');label='Открыть Telegram';}
            if(href){const a=E('a',label);a.href=href;a.className='contact';a.rel='noopener noreferrer';content.append(a);const p=E('p',contact);p.className='contact-label';content.append(p);}status.textContent='';
            deadline=setTimeout(()=>{clear();status.textContent='Обновляю доступ к карточке…';},60000);
            timer=setTimeout(load,45000);
        }catch(error){
            if(pending!==controller)return;
            clear();
            status.textContent=error.name==='AbortError'||error instanceof TypeError?'Для просмотра нужен интернет. Подключитесь и повторите.':error.message;
            retry.hidden=false;retry.disabled=Date.now()<notBefore;
            if(retry.disabled)timer=setTimeout(()=>{retry.disabled=false;load()},notBefore-Date.now());
        } finally {
            if(pending===controller)pending=null;
            clearTimeout(timeout);
        }
    }
    function suspend(){
        pending?.abort();
        pending=null;
        clear();
    }
    retry.onclick=load;
    document.addEventListener('visibilitychange',()=>document.hidden?suspend():load());
    window.addEventListener('pagehide',suspend);
    window.addEventListener('pageshow',event=>{if(event.persisted)load();});
    window.addEventListener('online',load);
    load();
})();
