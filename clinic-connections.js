// The per-pet key is displayed once. It never enters the profile or offline queue.
(() => {
    const $ = id => document.getElementById(id);
    const dialog = document.createElement('dialog');
    dialog.id = 'clinicConnectionDialog';
    dialog.className = 'care-dialog';
    dialog.setAttribute('aria-labelledby', 'clinicConnectionTitle');
    dialog.innerHTML = `
        <form method="dialog"><button class="care-close" aria-label="Закрыть">×</button></form>
        <h2 id="clinicConnectionTitle">Данные из клиник</h2>
        <p id="clinicConnectionPet"></p>
        <form id="clinicConnectionForm">
            <label for="clinicConnectionName">Название клиники</label>
            <input id="clinicConnectionName" maxlength="120" required autocomplete="off" placeholder="Например, Ветцентр">
            <fieldset>
                <legend>Как получать записи?</legend>
                <label><input type="radio" name="mode" value="once" checked>
                    <span><strong>Один раз</strong><small>Врач заполнит выписку в браузере по QR-коду или ссылке.</small></span></label>
                <label><input type="radio" name="mode" value="auto">
                    <span><strong>Автоматически</strong><small>Клиника подключит свою систему. Новые записи будут приходить в течение года.</small></span></label>
            </fieldset>
            <label class="clinic-consent"><input id="clinicConnectionConsent" type="checkbox" required>
                <span>Разрешаю клинике увидеть кличку питомца и добавлять записи в выбранном режиме.</span></label>
            <small>Записи попадут в историю здоровья. Они доступны участникам семейного ухода и могут использоваться ассистентом при ответе.</small>
            <button type="submit" class="primary-button" id="clinicConnectionCreate">Создать QR-код и ссылку</button>
        </form>
        <p id="clinicConnectionStatus" role="status" aria-live="polite"></p>
        <section id="clinicConnectionSecret" hidden>
            <h3 id="clinicGrantLabel"></h3>
            <p>Покажите QR-код сотруднику клиники или отправьте ему ссылку. PIN сообщите отдельно, например по телефону.</p>
            <canvas id="clinicQr" aria-label="Одноразовая ссылка для клиники" hidden></canvas>
            <div class="clinic-pin">PIN <strong id="clinicPin"></strong></div>
            <small id="clinicDeadline"></small>
            <div class="care-actions">
                <button id="clinicConnectionCopy" type="button" class="primary-button">Скопировать ссылку</button>
                <button id="clinicConnectionShare" type="button" class="secondary-button">Поделиться</button>
            </div>
            <small>После закрытия окна код исчезнет. Если потеряете его, отзовите разрешение и создайте новое.</small>
        </section>
        <div class="clinic-connection-heading"><h3>Мои клиники</h3>
            <button type="button" class="secondary-button" id="clinicConnectionRefresh">Обновить</button>
        </div>
        <div id="clinicConnectionList"></div>
        <button type="button" id="clinicConnectionDocuments" class="secondary-button">Загрузить документ вручную</button>`;
    document.body.append(dialog);

    const form = $('clinicConnectionForm'), list = $('clinicConnectionList');
    const status = text => { $('clinicConnectionStatus').textContent = text; };
    let session, secret, sequence = 0, refreshTimer, expiration, pairCheck;
    const valid = view => view && session === view && dialog.open &&
        view.uid === activeUserId && view.petId === getActivePetKey();
    let qrReady;
    async function showQR(value) {
        const canvas = $('clinicQr');
        try {
            if (!window.qrcode) {
                qrReady ||= new Promise((resolve,reject) => {
                    const script = document.createElement('script');
                    script.src = 'assets/vendor/qrcode/qrcode-2.0.4.min.js';
                    script.onload = resolve;
                    script.onerror = reject;
                    document.head.append(script);
                });
                await qrReady;
            }
            if (value !== secret?.link) return;
            const qr = window.qrcode(0,'M');
            qr.addData(value);
            qr.make();
            const count = qr.getModuleCount(), size = 8;
            canvas.width = canvas.height = (count + 8) * size;
            const context = canvas.getContext('2d');
            context.fillStyle = '#fff';
            context.fillRect(0,0,canvas.width,canvas.height);
            context.fillStyle = '#123d32';
            for (let y=0;y<count;y++) for (let x=0;x<count;x++) {
                if (qr.isDark(y,x)) context.fillRect((x+4)*size,(y+4)*size,size,size);
            }
            canvas.hidden = false;
        } catch {
            qrReady = null;
            if (secret?.link === value) status('QR-код недоступен. Скопируйте ссылку для клиники.');
        }
    }
    function clearGrant() {
        clearTimeout(expiration);
        clearInterval(pairCheck);
        secret = null;
        $('clinicQr').hidden = true;
        $('clinicQr').width = 1;
        $('clinicPin').textContent = '';
        $('clinicConnectionSecret').hidden = true;
        form.hidden = false;
        form.reset();
    }
    function reset() {
        session = secret = null;
        sequence++;
        clearTimeout(refreshTimer);
        clearGrant();
        $('clinicConnectionCreate').disabled = false;
        $('clinicConnectionPet').textContent = '';
        list.replaceChildren();
        status('');
    }
    function close() {
        if (dialog.open) dialog.close();
        reset();
    }
    function failure(error) {
        const reasons = {
            authentication_required: 'Для управления подключениями войдите в аккаунт снова.',
            sync_http_404: 'Сначала сохраните питомца и дождитесь синхронизации.',
            sync_http_429: 'Достигнут лимит. Отзовите ненужные разрешения или повторите попытку позже.'
        };
        return reasons[error.message] || 'Не удалось связаться с сервером. Проверьте интернет и повторите попытку.';
    }
    function make(tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        return element;
    }
    function showConnection(row, view) {
        const card = document.createElement('article');
        const date = value => new Date(value).toLocaleString('ru-RU', {dateStyle:'short',timeStyle:'short'});
        const expired = Date.parse(row.expires_at) <= Date.now();
        const complete = row.mode === 'once' && row.received_count > 0;
        const active = !row.revoked_at && !expired && !complete;
        const description = row.revoked_at ? 'Разрешение отозвано' : complete ? 'Запись получена · ' + date(row.last_received_at) :
            expired ? 'Срок разрешения истёк' : row.pending ? 'Ожидает подтверждения в клинике' :
            row.received_count ? `Получено записей: ${row.received_count} · ${date(row.last_received_at)}` :
            row.mode==='once' ? 'Врач может отправить одну запись' : 'Ожидает первой передачи от клиники';
        if (secret?.id===row.id && (!active || !row.pending)) {
            clearGrant();
            status(description);
        }
        card.append(make('strong',row.clinic_name), make('p',description));
        if (active) {
            const revoke = make('button','Отозвать разрешение');
            revoke.className = 'secondary-button';
            revoke.type = 'button';
            revoke.onclick = async () => {
                if (!valid(view) || !confirm('Остановить передачу из этой клиники? Полученные записи сохранятся.')) return;
                revoke.disabled = true;
                try {
                    await PetCareFiles.platform('clinic-revoke',{id:row.id},view.uid);
                    if (!valid(view)) return;
                    if (secret?.id === row.id) { await open(); }
                    else await load();
                    if (session?.uid === view.uid && session?.petId === view.petId) status('Разрешение отозвано.');
                } catch (error) {
                    if (valid(view)) { status(failure(error)); revoke.disabled = false; }
                }
            };
            card.append(make('small','Действует до ' + date(row.expires_at)),revoke);
        }
        list.append(card);
    }
    async function load() {
        const view = session, id = ++sequence;
        if (!valid(view)) return;
        if (!navigator.onLine) { status('Для подключения клиники нужен интернет. Сохранённые записи доступны офлайн.'); return; }
        try {
            const rows = await PetCareFiles.platform('clinic-list',{petId:view.petId},view.uid);
            if (!valid(view) || sequence !== id) return;
            list.replaceChildren();
            if (!rows.length) list.append(make('p','Подключений пока нет.'));
            for (const row of rows) showConnection(row,view);
        } catch (error) {
            if (valid(view) && sequence === id) status(failure(error));
        }
    }
    async function open() {
        if (!activeUserId || appData.pet?.isPlaceholder) { alert('Сначала добавьте и сохраните питомца.'); return; }
        reset();
        session = {uid:activeUserId,petId:getActivePetKey(),name:appData.pet.name};
        $('clinicConnectionPet').textContent = session.name;
        if (!dialog.open) dialog.showModal();
        dialog.scrollTop = 0;
        await load();
    }
    form.onsubmit = async event => {
        event.preventDefault();
        const view = session, submit = $('clinicConnectionCreate');
        const name = $('clinicConnectionName').value.trim();
        if (!valid(view) || submit.disabled || secret || !$('clinicConnectionConsent').checked) return;
        if (!name) { status('Укажите название клиники.'); return; }
        if (!navigator.onLine) { status('Для создания разрешения нужен интернет.'); return; }
        const mode = form.elements.namedItem('mode').value;
        submit.disabled = true;
        try {
            const saved = await PetCareSync.flush(view.uid);
            if (!valid(view)) return;
            if (!saved) { status('Дождитесь сохранения карточки питомца и повторите попытку.'); return; }
            const data = await PetCareFiles.platform('clinic-create',{petId:view.petId,clinicName:name,mode,consent:true},view.uid);
            if (!valid(view)) return;
            const link = 'https://stormman745.github.io/clinic.html#' + data.invite;
            secret = {id:data.id,link};
            $('clinicPin').textContent = data.pin;
            $('clinicGrantLabel').textContent = name + (mode==='once' ? ' · Одна запись' : ' · Автоматически');
            $('clinicDeadline').textContent = 'Ссылка действует 15 минут, до ' + new Date(data.expiresAt).toLocaleTimeString('ru-RU');
            $('clinicConnectionSecret').hidden = false;
            $('clinicConnectionShare').hidden = typeof navigator.share !== 'function';
            form.hidden = true;
            status('');
            showQR(link);
            dialog.scrollTop = 0;
            $('clinicConnectionCopy').focus({preventScroll:true});
            expiration = setTimeout(() => {
                if (valid(view)) { clearGrant(); status('Срок ссылки истёк. Создайте новую ссылку.'); load(); }
            }, 900000);
            pairCheck = setInterval(() => {
                if (valid(view) && navigator.onLine && !document.hidden) load();
            }, 15000);
            await load();
        } catch (error) {
            if (valid(view)) status(failure(error));
        } finally { if (valid(view)) submit.disabled = false; }
    };
    $('clinicConnectionCopy').onclick = async () => {
        const view = session, grant = secret;
        if (!valid(view) || !grant) return;
        try {
            await navigator.clipboard.writeText(grant.link);
            if (valid(view) && secret === grant) status('Ссылка скопирована без PIN. Сообщите его отдельно.');
        } catch {
            if (valid(view) && secret === grant) prompt('Скопируйте ссылку для клиники',grant.link);
        }
    };
    $('clinicConnectionShare').onclick = async () => {
        const view = session;
        if (!valid(view) || !secret) return;
        try { await navigator.share({title:'Передача в PetCare',url:secret.link}); }
        catch (error) { if (valid(view) && error.name!=='AbortError') status('Используйте кнопку «Скопировать ссылку».'); }
    };
    $('clinicConnectionsButton').onclick = open;
    $('clinicConnectionRefresh').onclick = () => { status(''); load(); };
    $('clinicConnectionDocuments').onclick = () => { close(); PetCareDocuments.open(); };
    dialog.addEventListener('close', () => { if (!dialog.open) reset(); });
    window.addEventListener('petcare:account-reset', close);
    window.addEventListener('online', () => { if (dialog.open) { status(''); load(); } });
    window.addEventListener('petcare:data-changed', () => {
        if (!dialog.open) return;
        if (!valid(session) || appData.pet.name !== session.name) { close(); return; }
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(load,450);
    });
    window.PetCareClinicConnections = {open};
})();
