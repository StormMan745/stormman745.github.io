/* Daily checklist settings belong to the active pet inside its account snapshot. */
(() => {
    const defaults = [
        { id: 'feeding', name: 'Кормление', time: '08:00', icon: '🍖' },
        { id: 'walk', name: 'Прогулка', time: '18:00', icon: '🚶' },
        { id: 'vitamins', name: 'Витамины', time: '20:00', icon: '💊' }
    ];
    // Keep the stored values compatible with older clients.
    const icons = new Map([
        ['🍖', { kind: 'bowl', name: 'Кормление' }],
        ['🚶', { kind: 'walk', name: 'Прогулка' }],
        ['💊', { kind: 'pill', name: 'Лекарства' }],
        ['💧', { kind: 'water', name: 'Вода' }],
        ['🪮', { kind: 'comb', name: 'Уход' }],
        ['🎾', { kind: 'play', name: 'Игры' }],
        ['🐾', { kind: 'pet', name: 'Другое' }]
    ]);
    const $ = id => document.getElementById(id);
    const dialog = $('routineDialog');
    let editing = null, busy = false, midnightTimer, nextSlotTimer, renderedKey = '', renderedChecks = '', markedFocus = null;
    let pushSave = null;
    const pushPreferences = (pet = appData.pet) => ({ enabled: pet?.dailyRoutinePush?.enabled === true,
        minutes: [5, 10, 15, 30].includes(Number(pet?.dailyRoutinePush?.minutes)) ? Number(pet.dailyRoutinePush.minutes) : 10 });
    const pendingTasks = new Map();
    const copy = value => JSON.parse(JSON.stringify(value));
    const validTime = value => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
    const checkCount = value => Number.isInteger(Number(value)) ? Math.max(1, Math.min(12, Number(value))) : 1;
    // Keep the first mark's legacy ID. Extra marks also survive older profile
    // normalizers, which preserve id/date/petId but discard unknown properties.
    const markId = (id, step) => step === 1 ? id : `${id}::check:${step}`;
    const pendingKey = (uid, petId, date, id) => JSON.stringify([uid, petId, date, id]);
    const completedIds = (date = getLocalDateInputValue(), petId = getActivePetKey(), data = appData) =>
        new Map(data.completedTasks.filter(row => row.date === date && row.petId === petId).map(row => [row.id, row.markedByName]));
    const marks = (task, completed) => Array.from({ length: task.checks }, (_, index) => completed.has(markId(task.id, index + 1)));
    function isCompleted(id, date = getLocalDateInputValue()) {
        const task = items().find(row => row.id === id);
        return task ? marks(task, completedIds(date)).every(Boolean) : completedIds(date).has(id);
    }
    function items(pet = appData.pet) {
        if (!pet || pet.isPlaceholder) return [];
        const source = Array.isArray(pet.dailyRoutine) ? pet.dailyRoutine : defaults;
        const seen = new Set();
        return source.filter(row => row && typeof row.id === 'string' && row.id && !seen.has(row.id) && seen.add(row.id))
            .slice(0, 20).map(row => {
                const checks = checkCount(row.checks), fallback = validTime(row.time) ? row.time : '09:00';
                const savedTimes = Array.isArray(row.times) ? row.times.slice(0, 12) : [];
                const times = Array.from({ length: Math.max(checks, savedTimes.length) }, (_, index) => validTime(savedTimes[index]) ? savedTimes[index] : fallback);
                // Older clients edit only time; keep that change as the first event.
                if (validTime(row.time)) times[0] = row.time;
                return { id: row.id, name: String(row.name || 'Ежедневное дело').slice(0, 80),
                    time: times[0], times, icon: icons.has(row.icon) ? row.icon : '🐾', checks, pushEnabled: row.pushEnabled !== false };
            });
    }
    function node(tag, text, className) {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        if (className) element.className = className;
        return element;
    }
    function taskArt(value) {
        const art = node('span', undefined, 'task-icon');
        art.dataset.kind = icons.get(value).kind;
        art.setAttribute('aria-hidden', 'true');
        return art;
    }
    for (const [value, { name }] of icons) {
        const label = node('label'), radio = node('input');
        label.title = name;
        radio.type = 'radio';
        radio.name = 'routineIcon';
        radio.value = value;
        radio.setAttribute('aria-label', name);
        label.append(radio, taskArt(value));
        $('routineIcons').append(label);
    }
    const iconChoices = $('routineForm').elements.namedItem('routineIcon');
    function showIconName() {
        $('routineIconName').textContent = icons.get(iconChoices.value).name;
    }
    $('routineIcons').addEventListener('change', showIconName);
    function control(label, action, className, id) {
        const button = node('button', label, className);
        button.type = 'button'; button.dataset.routine = action;
        if (id) button.dataset.taskId = id;
        return button;
    }
    // Times within a task can be out of order. Never sort the steps themselves:
    // the step index is part of the persisted completion ID.
    function nextSlot(tasks, completed, now) {
        let next;
        const minute = now.getHours() * 60 + now.getMinutes();
        for (const task of tasks) {
            for (let step = 1; step <= task.checks; step++) {
                const [h,m] = task.times[step-1].split(':').map(Number);
                const due = h * 60 + m;
                if (due < minute || (next && due >= next.due)) continue;
                const id = markId(task.id, step);
                if (!completed.has(id)) next = {id, due};
            }
        }
        return next;
    }
    function render(force = false, animateId) {
        if (!$('dailyTaskList')) return;
        if (editing && (editing.userId !== activeUserId || editing.petId !== getActivePetKey())) dialog.close();
        setTodayDate();
        const tasks = items().sort((a, b) => a.time.localeCompare(b.time));
        const date = getLocalDateInputValue(), petId = getActivePetKey(), completed = completedIds(date, petId);
        const preference = pushPreferences();
        const key = JSON.stringify([activeUserId, petId, date, tasks, preference, Boolean(pushSave)]);
        const now = new Date();
        const next = nextSlot(tasks, completed, now);
        clearTimeout(nextSlotTimer);
        if (next && !document.hidden && activeUserId) {
            const expires = new Date(now);
            expires.setHours(0, next.due + 1, 0, 50);
            nextSlotTimer = setTimeout(() => render(), Math.max(100, expires - now));
        }
        const checks = JSON.stringify([[...completed], [...pendingTasks.keys()], next?.id]);
        const rebuild = force || renderedKey !== key;
        if (!rebuild && checks === renderedChecks) return;
        renderedKey = key;
        renderedChecks = checks;
        // Keep the same buttons while marks sync, including during rapid taps on adjacent slots.
        if (rebuild) renderList(tasks, preference);
        const list = $('dailyTaskList');
        let total = 0, checked = 0, done = 0;
        tasks.forEach((task, index) => {
            const row = list.children[index];
            let count = 0, upcoming = false;
            row.querySelectorAll('.task-complete').forEach(button => {
                const step = Number(button.dataset.step), id = markId(task.id, step);
                const marked = completed.has(id), author = completed.get(id);
                if (marked) count++;
                const pending = pendingTasks.has(pendingKey(activeUserId, petId, date, id));
                if (button.disabled !== pending) button.disabled = pending;
                const time = task.times[step - 1];
                const stamp = task.checks > 1 ? button.nextElementSibling : row.querySelector('time');
                if (id === next?.id) {
                    stamp.setAttribute('aria-current', 'time');
                    upcoming = true;
                } else stamp.removeAttribute('aria-current');
                const title = `${step} из ${task.checks} · ${time}` + (author ? ' · ' + author : '');
                if (button.getAttribute('aria-pressed') === String(marked) && button.title === title) return;
                button.textContent = marked ? '✓' : task.checks > 1 ? String(step) : '○';
                button.setAttribute('aria-pressed', String(marked));
                button.setAttribute('aria-label', `${marked ? 'Снять отметку' : 'Отметить выполнение'}: ${task.name}, ${step} из ${task.checks}, ${time}` + (author ? ', ' + author : ''));
                button.title = title;
                const holder = task.checks > 1 ? button.parentElement : row.querySelector('.task-info p');
                holder.querySelector('.care-byline')?.remove();
                if (author) {
                    const byline = node('span', author, 'care-byline');
                    byline.title = author;
                    holder.append(byline);
                }
                button.classList.toggle('just-marked', marked && id === animateId && !matchMedia('(prefers-reduced-motion: reduce)').matches);
            });
            if (count === task.checks) done++;
            total += task.checks;
            checked += count;
            row.classList.toggle('done', count === task.checks);
            row.classList.toggle('upcoming', upcoming);
            const counter = row.querySelector('.routine-count');
            const text = ` · ${String(count).padStart(String(task.checks).length, '\u2007')} из ${task.checks}`;
            if (counter && counter.textContent !== text) counter.textContent = text;
        });
        let progress = `Выполнено ${done} из ${tasks.length}`;
        if (!tasks.length) progress = '';
        else if (done === tasks.length) progress = 'Все дела на сегодня выполнены';
        else if (total !== tasks.length) progress = `Отметки ${checked} из ${total} · Дела ${done} из ${tasks.length}`;
        if ($('routineProgressLabel').textContent !== progress) $('routineProgressLabel').textContent = progress;
        const meter = $('routineProgress');
        meter.max = Math.max(total, 1);
        meter.value = checked;
        meter.hidden = !tasks.length;
        // The arc and the native progress element both count individual marks.
        $('routineArc').setAttribute('stroke-dashoffset', String(100 * (1 - meter.position)));
        meter.parentElement.classList.toggle('is-complete', meter.position === 1);
    }
    function renderList(tasks, preference) {
        $('routinePushSettings').hidden = Boolean(appData.pet?.isPlaceholder);
        $('routinePushEnabled').checked = preference.enabled;
        $('routinePushMinutes').value = String(preference.minutes);
        $('routinePushEnabled').disabled = Boolean(pushSave) || !activeUserId;
        $('routinePushMinutes').disabled = Boolean(pushSave) || !preference.enabled;
        $('routinePushControls').hidden = !preference.enabled;
        $('routinePushHint').textContent = preference.enabled ? `Напомним за ${preference.minutes} мин до каждого дела без отметки.` : 'Только для ежедневных дел этого питомца.';
        const focused = document.activeElement?.closest('[data-routine][data-task-id]');
        const restoreFocus = focused ? { action: focused.dataset.routine, id: focused.dataset.taskId, step: focused.dataset.step } : null;
        const list = $('dailyTaskList');
        const scrollPositions = new Map([...list.querySelectorAll('.routine-checks')].map(group => [group.dataset.taskId, group.scrollLeft]));
        list.replaceChildren();
        for (const task of tasks) {
            const row = node('div', undefined, 'task'); row.dataset.task = task.id;
            row.classList.toggle('task-multiple', task.checks > 1);
            const icon = taskArt(task.icon);
            const info = node('div', undefined, 'task-info');
            const time = node('time', task.time); time.dateTime = task.time;
            const subline = node('p');
            if (task.checks === 1) subline.append(time, node('span', ' · каждый день', 'routine-frequency'));
            else subline.append(node('span', `${task.checks} раз в день`));
            if (task.checks > 1) subline.append(node('span', undefined, 'routine-count'));
            info.append(node('strong', task.name), subline);
            const actions = node('div', undefined, 'routine-row-actions');
            const edit = control('Изменить', 'edit', 'routine-edit', task.id);
            edit.prepend(window.PetCareExperience.icon('pencil'));
            edit.setAttribute('aria-label', `Изменить дело «${task.name}»`);
            const group = node('div', undefined, 'routine-checks'); group.dataset.taskId = task.id;
            group.setAttribute('role', 'group'); group.setAttribute('aria-label', `Отметки выполнения: ${task.name}`);
            for (let step = 1; step <= task.checks; step++) {
                const complete = control(undefined, 'toggle', 'task-complete', task.id);
                complete.dataset.step = String(step);
                if (task.checks > 1) {
                    const scheduledTime = task.times[step - 1];
                    const slot = node('div', undefined, 'routine-check-slot');
                    const label = node('time', scheduledTime, 'routine-check-time'); label.dateTime = scheduledTime;
                    slot.append(complete, label);
                    group.append(slot);
                } else {
                    group.append(complete);
                }
            }
            actions.append(edit, group); row.append(icon, info, actions); list.append(row);
            group.scrollLeft = scrollPositions.get(task.id) || 0;
        }
        if (!tasks.length) {
            const empty = node('div', undefined, 'routine-empty');
            empty.append(node('strong', appData.pet?.isPlaceholder ? 'Начните с профиля питомца' : 'Пока нет ежедневных дел'), node('p', appData.pet?.isPlaceholder ? 'Затем можно будет настроить распорядок дня.' : 'Добавьте кормление, прогулку или время для игры.'));
            if (appData.pet?.isPlaceholder) { const add = control('Добавить питомца', 'pet', 'routine-add'); empty.append(add); }
            list.append(empty);
        }
        document.querySelector('.routine-footer').hidden = Boolean(appData.pet?.isPlaceholder);
        document.querySelector('[data-routine="add"]').disabled = tasks.length >= 20;
        if (restoreFocus) [...list.querySelectorAll('[data-routine]')].find(b => b.dataset.routine === restoreFocus.action && b.dataset.taskId === restoreFocus.id && b.dataset.step === restoreFocus.step)?.focus({ preventScroll: true });
    }
    function open(id) {
        if (!activeUserId || appData.pet?.isPlaceholder) return;
        const task = id ? items().find(row => row.id === id) : null;
        if ((id && !task) || (!id && items().length >= 20)) return;
        editing = { userId: activeUserId, petId: getActivePetKey(), id, original: task ? JSON.stringify(task) : null,
            times: task ? [...task.times] : ['09:00'] };
        $('routineDialogTitle').textContent = task ? 'Изменить дело' : 'Новое дело';
        $('routineDialogDescription').textContent = `Ежедневный план · ${appData.pet.name || 'Ваш питомец'}`;
        $('routineName').value = task?.name || '';
        iconChoices.value = task?.icon || '🐾';
        showIconName();
        $('routineChecks').value = task?.checks || 1;
        $('routineTaskPush').checked = task?.pushEnabled !== false;
        renderTimeInputs(false);
        $('routineDelete').hidden = !task;
        $('routineFormStatus').textContent = '';
        $('routineStatus').textContent = '';
        busy = false; setBusy(false);
        dialog.showModal();
        dialog.scrollTop = 0;
        if (!task || !matchMedia('(pointer: coarse)').matches) $('routineName').focus({ preventScroll: true });
    }
    function rememberTimes() {
        if (!editing) return;
        for (const input of $('routineTimesGrid').querySelectorAll('input')) editing.times[Number(input.dataset.routineTime)] = input.value;
    }
    function renderTimeInputs(capture = true) {
        if (!editing) return;
        if (capture) rememberTimes();
        const count = Number($('routineChecks').value);
        if (!Number.isInteger(count) || count < 1 || count > 12) return;
        const fields = [];
        for (let index = 0; index < count; index++) {
            const field = node('div'), id = index === 0 ? 'routineTime' : `routineTime${index + 1}`;
            const label = node('label', count === 1 ? 'Время каждый день' : `${index + 1}-е выполнение`); label.htmlFor = id;
            const input = node('input'); input.id = id; input.type = 'time'; input.required = true;
            input.dataset.routineTime = String(index); input.value = editing.times[index] || '';
            field.append(label, input); fields.push(field);
        }
        $('routineTimesGrid').replaceChildren(...fields);
    }
    function setBusy(value) {
        busy = value;
        for (const element of $('routineForm').elements) element.disabled = value;
        updateStepper();
        $('routineSave').textContent = value ? 'Сохраняю…' : 'Сохранить';
        $('routineForm').setAttribute('aria-busy', String(value));
    }
    async function commit(remove = false) {
        if (busy || !editing) return;
        const draft = editing;
        if (draft.userId !== activeUserId || draft.petId !== getActivePetKey()) { dialog.close(); return; }
        const current = items();
        if (draft.id && JSON.stringify(current.find(task => task.id === draft.id)) !== draft.original) {
            $('routineFormStatus').textContent = 'Это дело уже изменилось на другом устройстве. Закройте редактор и откройте его заново, чтобы увидеть актуальные данные.'; return;
        }
        const name = $('routineName').value.trim(), checks = Number($('routineChecks').value);
        if (!remove && !name) { $('routineFormStatus').textContent = 'Введите название дела.'; $('routineName').focus(); return; }
        if (!remove && (!Number.isInteger(checks) || checks < 1 || checks > 12)) { $('routineFormStatus').textContent = 'Выберите от 1 до 12 отметок.'; $('routineChecks').focus(); return; }
        rememberTimes();
        if (!remove) {
            const missing = Array.from({ length: checks }, (_, index) => index).find(index => !validTime(draft.times[index]));
            if (missing !== undefined) {
                $('routineFormStatus').textContent = 'Укажите время для каждого выполнения.';
                $('routineTimesGrid').querySelector(`[data-routine-time="${missing}"]`)?.focus(); return;
            }
        }
        if (!draft.id && current.length >= 20) { $('routineFormStatus').textContent = 'Можно добавить до 20 ежедневных дел.'; return; }
        if (remove && !confirm('Удалить дело из ежедневного плана? Прошлые отметки останутся в истории.')) return;
        const previous = appData.pet.dailyRoutine;
        const next = remove ? current.filter(task => task.id !== draft.id) : current.slice();
        if (!remove) {
            const times = draft.times.slice(0, 12).map(time => validTime(time) ? time : draft.times[0]);
            const task = { id: draft.id || createEntryId('routine'), name, time: times[0], times, checks, icon: icons.has(iconChoices.value) ? iconChoices.value : '🐾', pushEnabled: $('routineTaskPush').checked };
            const index = next.findIndex(row => row.id === task.id);
            if (index < 0) next.push(task); else next[index] = task;
        }
        appData.pet.dailyRoutine = next;
        setBusy(true); render();
        try {
            if (!await saveOnDevice()) return;
            if (draft.userId !== activeUserId || draft.petId !== getActivePetKey()) return;
            if (editing === draft) dialog.close();
            $('routineStatus').textContent = remove ? 'Дело удалено из плана на устройстве.' : 'Ежедневный план сохранён на устройстве.';
        } catch {
            if (draft.userId === activeUserId && draft.petId === getActivePetKey()) {
                // Failed local persistence must not be presented as a successful edit.
                if (appData.pet.dailyRoutine === next) {
                    if (previous === undefined) delete appData.pet.dailyRoutine; else appData.pet.dailyRoutine = previous;
                }
                $('routineFormStatus').textContent = 'Не удалось сохранить на устройстве. Освободите место и повторите попытку.';
                $('routineStatus').textContent = 'Изменения пока не сохранены.'; render(true);
            }
        } finally { if (editing === draft) setBusy(false); }
    }
    function setMark(data, petId, date, task, step, done) {
        const id = markId(task.id, step);
        const matches = row => row.petId === petId && row.date === date;
        const historyId = `task-${petId}-${id}-${date}`;
        if (!done) {
            data.completedTasks = data.completedTasks.filter(row => !(matches(row) && row.id === id));
            data.activityHistory = data.activityHistory.filter(row =>
                !(matches(row) && [historyId, `task-${id}-${date}`].includes(row.id)));
        } else if (!data.completedTasks.some(row => matches(row) && row.id === id)) {
            const author = careSignature(data);
            data.completedTasks.push({ id, date, petId, ...author });
            if (!data.activityHistory.some(row => row.id === historyId && matches(row))) {
                data.activityHistory.push({ id: historyId, kind: 'task', date, petId, ...author,
                    title: `Выполнено: ${task.name}${task.checks > 1 ? ` · ${step} из ${task.checks}` : ''}`,
                    note: `Ежедневный уход · ${task.times[step - 1]}` });
            }
        }
    }
    async function toggle(element, taskId) {
        if (!activeUserId || appData.pet?.isPlaceholder) return;
        const id = taskId || element?.dataset.taskId || element?.closest('[data-task]')?.dataset.task;
        const task = items().find(row => row.id === id);
        if (!task) return;
        const step = Number(element?.dataset.step || 1);
        if (!Number.isInteger(step) || step < 1 || step > task.checks) return;
        const completionId = markId(id, step), token = Symbol();
        const uid = activeUserId, petId = getActivePetKey(), date = getLocalDateInputValue(), pending = pendingKey(uid, petId, date, completionId);
        if (pendingTasks.has(pending)) return;
        pendingTasks.set(pending, token);
        if (document.activeElement === element) markedFocus = { token, id, step };
        const match = row => row.id === completionId && row.date === date && row.petId === petId;
        const previous = appData.completedTasks.find(match);
        const historyId = `task-${petId}-${completionId}-${date}`;
        const hadHistory = appData.activityHistory.some(row => row.id === historyId);
        const priorEvents = appData.activityHistory.filter(row => row.petId === petId && row.date === date && [historyId, `task-${completionId}-${date}`].includes(row.id));
        setMark(appData, petId, date, task, step, !previous);
        render(false, previous ? undefined : completionId);
        // Lock only this occurrence until its local transaction finishes. An older
        // network response must not unlock a newer edit or move focus to another pet.
        const release = () => {
            if (pendingTasks.get(pending) !== token) return;
            pendingTasks.delete(pending);
            if (activeUserId !== uid) return;
            render();
            renderEventHistory();
            if ($('remindersPage')?.style.display === 'block') renderCalendar();
            if (markedFocus?.token !== token) return;
            markedFocus = null;
            if (document.activeElement !== document.body || petId !== getActivePetKey() || date !== getLocalDateInputValue()) return;
            const button = element?.isConnected ? element : [...$('dailyTaskList').querySelectorAll('[data-routine="toggle"]')]
                .find(button => button.dataset.taskId === id && Number(button.dataset.step) === step);
            if (button?.offsetParent) button.focus({ preventScroll: true });
        };
        try { await saveData({routineMark:true, onStored:release}); }
        catch {
            if (activeUserId === uid && pendingTasks.get(pending) === token) {
                appData.completedTasks = appData.completedTasks.filter(row => !match(row));
                if (previous) appData.completedTasks.push(copy(previous));
                if (!hadHistory) appData.activityHistory = appData.activityHistory.filter(row => row.id !== historyId);
                for (const event of priorEvents) if (!appData.activityHistory.some(row => row.id === event.id && row.petId === petId)) appData.activityHistory.push(event);
                $('routineStatus').textContent = 'Отметка не сохранена. Освободите место на устройстве и повторите попытку.';
            }
        } finally { release(); }
    }
    $('dailyTaskList').addEventListener('animationend', event => {
        if (event.animationName === 'pc-marked') event.target.classList.remove('just-marked');
    });
    $('routineForm').addEventListener('submit', event => { event.preventDefault(); commit(); });
    const countField = $('routineChecks');
    const stepButtons = dialog.querySelectorAll('[data-count-step]');
    function updateStepper() {
        const n = countField.valueAsNumber;
        for (const button of stepButtons) {
            button.disabled = busy || (button.dataset.countStep === '-1' ? n <= +countField.min : n >= +countField.max);
        }
    }
    for (const button of stepButtons) button.addEventListener('click', () => {
        const count = countField.valueAsNumber || 0;
        countField.value = Math.min(+countField.max, Math.max(+countField.min, Math.round(count) + Number(button.dataset.countStep)));
        countField.dispatchEvent(new Event('input', { bubbles: true }));
    });
    countField.addEventListener('input', () => { updateStepper(); renderTimeInputs(); });
    $('routineTimesGrid').addEventListener('input', rememberTimes);
    async function savePushPreferences() {
        if (pushSave || !activeUserId || appData.pet?.isPlaceholder) return;
        const pet = appData.pet, uid = activeUserId, petId = getActivePetKey(), previous = pet.dailyRoutinePush, previousRoutine = pet.dailyRoutine;
        const preference = { enabled: $('routinePushEnabled').checked, minutes: Number($('routinePushMinutes').value) };
        if (![5, 10, 15, 30].includes(preference.minutes)) return;
        const operation = {}; pushSave = operation;
        pet.dailyRoutinePush = preference;
        if (preference.enabled && !Array.isArray(pet.dailyRoutine)) pet.dailyRoutine = items(pet);
        render(true);
        try {
            const saved = await saveData();
            if (activeUserId !== uid || getActivePetKey() !== petId) return;
            $('routineStatus').textContent = saved ? preference.enabled ? `Push ежедневных дел включён за ${preference.minutes} минут. Подключите уведомления на этом устройстве, если ещё не сделали этого.` : 'Push ежедневных дел выключен для этого питомца.' : 'Настройка сохранена на устройстве. На сервере она применится после синхронизации.';
        } catch {
            if (activeUserId === uid && appData.pet === pet) {
                if (previous === undefined) delete pet.dailyRoutinePush; else pet.dailyRoutinePush = previous;
                if (previousRoutine === undefined) delete pet.dailyRoutine; else pet.dailyRoutine = previousRoutine;
                $('routineStatus').textContent = 'Не удалось сохранить настройку. Повторите попытку.';
            }
        } finally { if (pushSave === operation) pushSave = null; if (activeUserId === uid) render(true); }
    }
    $('routinePushEnabled').addEventListener('change', savePushPreferences);
    $('routinePushMinutes').addEventListener('change', savePushPreferences);
    document.addEventListener('click', event => {
        const button = event.target.closest?.('[data-routine]');
        if (!button || button.disabled) return;
        const action = button.dataset.routine;
        if (action === 'add') open();
        else if (action === 'edit') open(button.dataset.taskId);
        else if (action === 'toggle') toggle(button);
        else if (action === 'close') dialog.close();
        else if (action === 'delete') commit(true);
        else if (action === 'pet') openPetForm(true);
        else if (action === 'connect-push') enablePushNotifications();
    });
    dialog.addEventListener('close', () => {
        const previous = editing; editing = null;
        if (previous?.userId !== activeUserId || previous?.petId !== getActivePetKey()) return;
        const trigger = [...$('dailyTaskList').querySelectorAll('[data-routine="edit"]')].find(button => button.dataset.taskId === previous.id);
        (trigger || document.querySelector('[data-routine="add"]'))?.focus({ preventScroll: true });
    });
    // Reset the checklist at local midnight, also after resuming a suspended PWA.
    function refreshDay() {
        clearTimeout(midnightTimer);
        clearTimeout(nextSlotTimer);
        if (document.hidden) return;
        if (activeUserId) { render(); renderHomeReminders(); updateHomeOverview(); }
        const next = new Date(); next.setHours(24, 0, 0, 50);
        midnightTimer = setTimeout(refreshDay, next.getTime() - Date.now());
    }
    window.addEventListener('petcare:data-changed', () => render());
    window.addEventListener('petcare:account-ready', refreshDay);
    window.addEventListener('petcare:account-reset', () => {
        clearTimeout(nextSlotTimer);
        clearTimeout(midnightTimer);
        dialog.close(); renderedKey = renderedChecks = ''; markedFocus = null;
        pushSave = null; pendingTasks.clear(); $('routineStatus').textContent = '';
    });
    document.addEventListener('visibilitychange', refreshDay);
    window.PetCareRoutine = { render, items, open, toggle, isCompleted, setMark, markId, completedIds };
    render(); refreshDay();
})();
