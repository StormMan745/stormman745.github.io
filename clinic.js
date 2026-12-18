// Separate clinic surface. No account session, analytics, cookies or local storage.
(() => {
    'use strict';
    if (self !== top) return;
    const endpoint = 'https://qexiyikdmdbdxgusqnee.supabase.co/functions/v1/petcare-clinic-sync';
    const $ = id => document.getElementById(id);
    let key = location.hash.slice(1), paired, expiry, busy = false;
    history.replaceState(null, '', location.pathname);
    function message(text, error = false) {
        $('status').toggleAttribute('data-error', error);
        $('status').textContent = text;
    }
    function finish(title, note) {
        clearTimeout(expiry);
        key = paired = null;
        for (const id of ['pair','visit','auto','recipient']) $(id).hidden = true;
        $('pair').reset();
        $('visit').reset();
        $('recipient').textContent = '';
        $('heading').textContent = title;
        message(note);
    }
    window.addEventListener('pagehide', () => finish('Окно закрыто','Если передача не завершена, запросите новую ссылку.'));
    if (!/^pc_link_[A-Za-z0-9_-]{43}$/.test(key)) {
        finish('Нужна ссылка от владельца','Попросите владельца открыть в PetCare раздел «Здоровье» → «Данные из клиник» и показать QR-код.');
        return;
    }
    $('pair').hidden = false;
    async function send(form, body) {
        const button = form.querySelector('button');
        if (busy || !key) return;
        busy = button.disabled = true;
        const controller = new AbortController();
        const timer = setTimeout(()=>controller.abort(), 18000);
        const credential = key;
        message('Отправляем…');
        try {
            const response = await fetch(endpoint, {method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
                headers:{'Content-Type':'application/json',Authorization:'Bearer '+credential},
                body:JSON.stringify(body),signal:controller.signal});
            const data = await response.json();
            if (credential !== key) return;
            if (response.ok) return data;
            const errors = {
                400:'Проверьте поля и дату записи.', 401:'Доступ закрыт. Попросите владельца создать новую ссылку.',
                404:paired ? 'Доступ закрыт. Попросите новую ссылку.' : 'Проверьте PIN и срок ссылки. После пяти ошибок нужна новая ссылка.',
                409:'Другая запись уже отправлена. Для новой попросите отдельную ссылку.',
                413:'Слишком большой объём текста. Сократите запись.',
                422:'Не удалось сохранить запись. Проверьте данные и доступное место в аккаунте владельца.',
                429:'Слишком много запросов. Повторите через минуту.'
            };
            message(errors[response.status] || 'Сервис временно недоступен. Повторите отправку позже.',true);
        } catch { if (credential === key) message('Нет подтверждения от сервера. Проверьте связь и повторите попытку.',true); }
        finally { clearTimeout(timer); busy = button.disabled = false; }
    }
    $('pair').onsubmit = async event => {
        event.preventDefault();
        const data = await send($('pair'),{action:'pair',pin:$('pin').value});
        $('pin').value = '';
        if (!data?.token) return;
        paired = data;
        key = data.token;
        $('pair').hidden = true;
        $('recipient').textContent = data.clinicName + ' · ' + data.petName;
        $('recipient').hidden = false;
        message('');
        const single = data.mode === 'once';
        $('heading').textContent = single ? 'Передать запись' : 'Автоматическая передача';
        $(single ? 'visit' : 'auto').hidden = false;
        const now = new Date();
        $('date').value = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
        expiry = setTimeout(()=>finish('Время истекло','Запросите новую ссылку у владельца.'),single ? 1800000 : 900000);
    };
    $('kind').onchange = () => {
        $('textLabel').textContent = $('kind').value === 'examination' ? 'Результаты обследования' : 'Заключение';
    };
    $('visit').onsubmit = async event => {
        event.preventDefault();
        const record = Object.fromEntries(new FormData($('visit')));
        record[record.kind === 'examination' ? 'results' : 'note'] = $('text').value.trim();
        if (!record.name.trim() || !$('text').value.trim()) return message('Заполните название и текст записи.',true);
        const data = await send($('visit'),{eventId:'single',record});
        if (data?.accepted) finish('Запись передана','Она сохранена в истории здоровья питомца. Можно закрыть страницу.');
    };
    $('download').onclick = () => {
        if (paired?.mode !== 'auto') return;
        const setup = {format:'petcare-clinic-v1',endpoint,method:'POST',contentType:'application/json',
            petName:paired.petName,clinicName:paired.clinicName,expiresAt:paired.expiresAt,authorization:'Bearer '+key,
            documentation:'https://github.com/StormMan745/stormman745.github.io/blob/main/CLINIC_INTEGRATIONS.md'};
        const link = document.createElement('a');
        const url = URL.createObjectURL(new Blob([JSON.stringify(setup,null,2)],{type:'application/json'}));
        link.download = 'PetCare-clinic-setup.json';
        link.href = url;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),2000);
        message('После сохранения перенесите файл на сервер клиники и закройте страницу.');
    };
})();
