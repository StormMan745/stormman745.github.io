(() => {
    const paths = {
        menu: 'M3 5q0-2 2-2h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2ZM14 5q0-2 2-2h3q2 0 2 2v3q0 2-2 2h-3q-2 0-2-2ZM3 16q0-2 2-2h3q2 0 2 2v3q0 2-2 2H5q-2 0-2-2ZM14 17.5h7m-3.5-3.5v7',
        home: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z',
        pet: 'M4 13c-2.8-.4-3-6-.1-5.8C6.5 7.5 7 13.4 4 13Zm16 0c2.8-.4 3-6 .1-5.8C17.5 7.5 17 13.4 20 13ZM9 8C6 8 5.2 2 8.3 2 11 2 12 8 9 8Zm6 0c3 0 3.8-6 .7-6C13 2 12 8 15 8Zm-3 3c-3.2 0-5.3 3.4-6.7 5.8-1.6 3.4 1.6 5.7 4.3 4.6a7 7 0 0 1 4.8 0c2.7 1.1 5.9-1.2 4.3-4.6C17.3 14.4 15.2 11 12 11Z',
        health: 'M20 13.5C23 10 22.8 4 17 4c-2 0-3.5.8-5 2.7C10.5 4.8 9 4 7 4 3.7 4 2 6.5 2 9M3 13h5l2-3 3 6 2-3h6L12 21l-5-4.5',
        reminders: 'M6 9a6 6 0 0 1 12 0c0 5 2.8 5.5 2.8 7.6 0 .9-.6 1.4-1.6 1.4H4.8c-1 0-1.6-.5-1.6-1.4C3.2 14.5 6 14 6 9ZM10 21q2 2 4 0M12 2v1',
        shops: 'M4 8h16l1 11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM8 10V7a4 4 0 0 1 8 0v3',
        photos: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM3 17l5-5 4 4 4-5 5 6M16 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
        profile: 'M16.5 7.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM4 21c0-4 3.6-6 8-6s8 2 8 6Z',
        assistant: 'M10 5q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8Zm8-3v6m-3-3h6m-2 12v4m-2-2h4',
        pin: 'M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
        stethoscope: 'M5 3H3v5a5 5 0 0 0 10 0V3h-2M5 2v2m6-2v2M8 13v2.5a5.5 5.5 0 0 0 11 0V12m2.5-2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
        shield: 'M12 2c2 2 5 3 8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5c3 0 6-1 8-3ZM8.5 12l2.5 2.5 5-5',
        firstAid: 'M5 6h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM8 6V5q0-2 2-2h4q2 0 2 2v1M9 13h6m-3-3v6',
        external: 'M5 19 19 5M6 5h13v13',
        favorite: 'M12 21C9 18 2 13.5 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5.5-7 10-10 13Z',
        search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
        down: 'm6 9 6 6 6-6',
        book: 'M12 6v15Q8 18 2 19V4q6-1 10 2 4-3 10-2v15q-6-1-10 2',
        history: 'M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2',
        folder: 'M2 7q0-2 2-2h5l3 3h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2ZM2 11h20',
        print: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6Z',
        mail: 'M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3ZM3 7l9 6 9-6',
        lock: 'M7 10V7a5 5 0 1 1 10 0v3M6.5 10h11q2.5 0 2.5 2.5v6q0 2.5-2.5 2.5h-11Q4 21 4 18.5v-6Q4 10 6.5 10ZM12 14v3',
        eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
        hidden: 'M3 3l18 18M10 5q7-1 12 7l-3 4M6 6l-4 6q6 10 15 6M10 10a3 3 0 0 0 4 4',
        cube: 'm12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',
        pauseStudio: 'M8 5v14M16 5v14',
        playStudio: 'M7 4v16l13-8Z',
        dismissStudio: 'M6 6l12 12M6 18 18 6',
        forward: 'M4 12h16m-7-7 7 7-7 7',
        plus: 'M12 4v16M4 12h16',
        trash: 'M3 6h18M9 6V3h6v3m-10 0 1 13q.2 2 2 2h8q1.8 0 2-2l1-13M10 10v7m4-7v7',
        vaccine: 'M15 3l6 6m-2-4 2-2m-5 3-4 4m-3-3 8 8m-7-7L4 14v4h4l6-6M4 18l-2 2m4-8 2 2',
        lab: 'M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
        rotate: 'M21 5v6h-6M21 11a9 9 0 1 0-1 6',
        back: 'M20 12H4m7 7-7-7 7-7',
        pencil: 'm4 15 11-11a3.54 3.54 0 0 1 5 5L9 20l-6 1zM14 5l5 5M4 15l5 5',
        bowl: 'M4.5 10 2 18q0 2 2 2h16q2 0 2-2l-2.5-8zM5 10C3 6 6 4 9 6c1-5 7-4 7 0 3-2 6 1 3 4M10 15h4',
        walk: 'M8 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM6 7v1q0 4 4 4h4q4 0 4 3.5T14 19h-4M7 16l-3 3 3 3M20 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
        pill: 'M4 13 13 4a5 5 0 0 1 7 7l-9 9a5 5 0 0 1-7-7ZM8.5 8.5l7 7M14.5 7l1-1',
        water: 'M12 2C11 4 5 11 5 15a7 7 0 0 0 14 0c0-4-6-11-7-13ZM8.5 15q0 2 2 3',
        comb: 'M4 3h16a2 2 0 0 1 2 2v3H2V5a2 2 0 0 1 2-2ZM2 8v12M6 8v9M10 8v9M14 8v9M18 8v9M22 8v12',
        cake: 'M4 20v-8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8M2 20h20M4 14q2 3 4 0 2 3 4 0 2 3 4 0 2 3 4 0M8 10V7m4 3V7m4 3V7M8 4h.01M12 4h.01M16 4h.01',
        scale: 'M7 3h10q4 0 4 4v10q0 4-4 4H7q-4 0-4-4V7q0-4 4-4ZM7 8q5-4 10 0M12 13l1-4',
        sex: 'M15 13a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM10 18v4M7.5 20h5M14 9l6-6h-5m5 0v5',
        palette: 'M14 21a9 9 0 1 1 7-11q1 5-4 5c-4-1-5 1-3 3q2 2 0 3ZM8 9h.1M12 7h.1M7 13h.1M16 9h.1',
        chip: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
        play: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM7 5q0 12 12 12M5 7q12 0 12 12',
        download: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
        check: 'm4 12 5 5L20 6',
        camera: 'M4 6h3l1.5-2h7L17 6h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Zm12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
        calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2',
        send: 'M21 3 3 10l8 3 3 8ZM11 13 21 3'
    };
    function icon(name) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const path = document.createElementNS(svg.namespaceURI, 'path');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.classList.add('pc-icon');
        path.setAttribute('d', paths[name]);
        svg.append(path);
        return svg;
    }
    document.querySelectorAll('[data-icon]').forEach(node => node.replaceChildren(icon(node.dataset.icon)));
    document.querySelector('.assistant-input button').replaceChildren(icon('send'));
    const demoToggle = document.getElementById('demoToggle');
    demoToggle.addEventListener('click', () => {
        const scene = document.getElementById('demoScene');
        const showDemo = scene.hidden;
        scene.hidden = !showDemo;
        document.getElementById('demoPicker').hidden = !showDemo;
        demoToggle.setAttribute('aria-expanded', String(showDemo));
    });

    const passwordFields = document.querySelectorAll('.auth-field input[type="password"]');
    function setVisibility(input, visible) {
        const button = input.nextElementSibling;
        input.type = visible ? 'text' : 'password';
        button.setAttribute('aria-label', visible ? 'Скрыть пароль' : 'Показать пароль');
        button.replaceChildren(icon(visible ? 'hidden' : 'eye'));
    }
    passwordFields.forEach(input => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'password-visibility';
        button.setAttribute('aria-controls', input.id);
        button.addEventListener('click', () => setVisibility(input, input.type === 'password'));
        input.after(button);
        setVisibility(input, false);
    });
    function hidePasswords() {
        passwordFields.forEach(input => setVisibility(input, false));
    }

    const labels = { '🐶': 'Собака', '🐕': 'Щенок', '🐱': 'Кошка', '🐰': 'Кролик', '🐹': 'Хомяк', '🐦': 'Птица', '🦜': 'Попугай', '🐢': 'Черепаха', '🐠': 'Рыбка' };
    // A cosmetic option for one confirmed account. No address or user ID in the public build.
    const winterAnimal = '🐊', winterTitle = 'Крокодил в шубе';
    const winterOption = new Option(winterTitle+' '+winterAnimal, winterAnimal);
    let winterOwner = null, accountRevision = 0;
    const hasWinterPet = () => !!winterOwner && winterOwner === activeUserId;
    async function prepareAnimals(user) {
        const revision = ++accountRevision;
        let matches = false;
        if (user?.id && user.email_confirmed_at && user.email) {
            try {
                const bytes = new TextEncoder().encode('petcare:winter:'+user.id+':'+user.email.trim().toLowerCase());
                const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
                matches = Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('') === '9bb94a1d0a31213c4e8f5e16dae860b3bfb9aeef3d68b90f8c95357d156ef571';
            } catch { /* Missing Web Crypto must never block login. */ }
        }
        if (revision !== accountRevision || (user && activeUserId !== user.id)) return;
        winterOwner = matches ? user.id : null;
        if (matches) {
            labels[winterAnimal] = winterTitle;
            if (!winterOption.isConnected) document.getElementById('animalInput').add(winterOption);
        } else {
            delete labels[winterAnimal];
            winterOption.remove();
            for (const slot of document.querySelectorAll('.pet-scene[data-animal="🐊"]')) setScene(slot,null);
            if (formCatalog === PetCareWinter) previewPet();
            selections.delete(PetCareWinter);
            if (buttonCatalog === PetCareWinter) {
                coverDialog.close();
                buttonCatalog = null;
                modelButtons.clear();
                modelChoices.replaceChildren();
            }
        }
    }
    // Keep the visual choice separate from the breed used in the pet's records.
    const dogs = {...PetCareDogs, kind:'dog', field:'dogModel', label:'собаки', example:'корги'};
    const cats = {...PetCareCats, kind:'cat', field:'catModel', label:'кошки', example:'мейн-кун'};
    const catalogFor = animal => animal === winterAnimal ? (hasWinterPet() ? PetCareWinter : null)
        : animal === '🐱' ? cats : animal === '🐶' || animal === '🐕' ? dogs : PetCareSmall.get(animal) || null;
    const autoLabel = catalog => catalog.animal ? 'Авто' : 'По породе';
    const manualModel = (pet, catalog) => catalog?.byId.has(pet[catalog.field]) ? pet[catalog.field] : catalog?.defaultId || '';
    const modelFor = (pet, catalog) => catalog.byId.get(manualModel(pet,catalog)) || catalog.match(pet.breed);
    function portrait({index}, catalog) {
        const node = document.createElement('span');
        node.className = (catalog.animal ? 'small' : catalog.kind)+'-portrait';
        node.setAttribute('aria-hidden', 'true');
        if (catalog === PetCareWinter) node.classList.add('winter-portrait');
        const cols = catalog.columns, rows = catalog.row != null ? PetCareSmall.size : Math.ceil(catalog.models.length/cols);
        const row = catalog.row ?? Math.floor(index/cols);
        node.style.backgroundSize = cols*100+'% '+rows*100+'%';
        node.style.backgroundPosition = index%cols*100/(cols-1)+'% '+row*100/(rows-1)+'%';
        return node;
    }
    function petPortrait(pet) {
        if (pet?.animal === winterAnimal && !hasWinterPet()) return '🐾';
        const catalog = catalogFor(pet?.animal);
        return catalog && portrait(modelFor(pet,catalog),catalog);
    }
    function setScene(element, pet) {
        if (!element) return;
        if (pet?.animal === winterAnimal && !hasWinterPet()) pet = null;
        const animal = pet?.animal || '🐶';
        const catalog = catalogFor(pet?.animal);
        const selected = catalog && modelFor(pet,catalog);
        if (element.dataset.animal !== animal) element.dataset.animal = animal;
        for (const field of ['dogModel','catModel','smallPetModel']) {
            const id = field === catalog?.field ? selected.id : '';
            if (element.dataset[field] !== id) element.dataset[field] = id;
        }
        element.dataset.petName = pet?.name || labels[pet?.animal] || 'Питомец';
        const caption = [labels[pet?.animal] || 'питомец',selected?.name].filter(Boolean).join(' · ');
        element.setAttribute('aria-label', 'Объёмная модель · '+caption);
        const fallback = element.querySelector('.pet-scene-fallback');
        if (fallback) fallback.replaceChildren(petPortrait(pet) || pet?.animal || '🐾');
    }
    const welcome = document.querySelector('.studio-welcome');
    const greetings = { morning: 'Доброе утро!', day: 'Добрый день!', dusk: 'Добрый вечер!', night: 'Доброй ночи!' };
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const collections = {
        classic: {auto:'Авто', photo:'Своё фото', morning:'Утро', day:'День',
            dusk:'Закат', night:'Ночь', peaks:'Горы', sea:'Море'},
        places: {fjord:'Фьорд', lavender:'Лаванда', bamboo:'Бамбук', dunes:'Дюны',
            blossom:'Сакура', balloons:'Полёт', autumn:'Осень', winter:'Зима',
            savanna:'Саванна', city:'Город', aurora:'Сияние', space:'Космос'},
        nature: {meadow:'Ромашковый луг', lagoon:'Голубая лагуна', vineyard:'Виноградники', redwoods:'Секвойи',
            cascade:'Лесная заводь', marina:'У причала', lotus:'Лотосы', baikal:'Лёд Байкала',
            mesa:'Красные скалы', cape:'На краю мыса', galaxy:'Млечный Путь', drizzle:'После дождя',
            alpine:'Горное озеро', sunset:'Тихий океан', grove:'Золотая роща', lodge:'Вечер в горах'},
        depth: {express:'Горный экспресс', wheel:'Колесо обозрения', camp:'У костра',
            biplane:'Выше облаков', jelly:'Светящиеся медузы', castle:'Снежный замок',
            canyon:'Дорога в каньон', pond:'Над прудом', observatory:'Обсерватория', fairy:'Лесная сказка',
            harbor:'Свет маяка', falls:'Лесной водопад', rail:'Канатная дорога', orbit:'Лунная орбита',
            islands:'Парящие острова', reef:'Коралловый риф', lights:'Небесные фонарики', mill:'Мельница'}
    };
    const shortNames = {harbor:'Маяк', falls:'Водопад', rail:'Канатка', orbit:'Орбита',
        express:'Экспресс', wheel:'Колесо', biplane:'Биплан', jelly:'Медузы', castle:'Замок',
        canyon:'Каньон', observatory:'Телескоп', fairy:'Сказка', meadow:'Ромашки', lagoon:'Лагуна',
        islands:'Острова', reef:'Риф', lights:'Фонари'};
    const covers = new Map(Object.entries(collections).flatMap(([group,items]) =>
        Object.entries(items).map(([scene,name])=>[scene,{name,group}])));
    const coverDialog = document.getElementById('coverDialog');
    const preview = coverDialog.querySelector('.cover-preview');
    const scenery = welcome.querySelector('.pet-landscape').cloneNode(true);
    preview.prepend(scenery.cloneNode(true));
    const swatch = scenery.cloneNode(true);
    swatch.querySelector('.cover-park').replaceChildren();
    const choices = document.getElementById('coverChoices');
    const filters = document.getElementById('coverCollections');
    const pager = document.getElementById('coverPager');
    const pageSize = {nature:4, depth:6};
    const motion = document.getElementById('coverMotion');
    const modelChoices = document.getElementById('dogChoices');
    const modelSearch = document.getElementById('dogSearch');
    const modelCount = document.getElementById('dogCount');
    const modes = document.getElementById('coverModes');
    const file = document.getElementById('coverFile');
    const model = document.getElementById('coverModel');
    const focus = document.getElementById('coverFocus');
    const hint = document.getElementById('coverHint');
    const save = document.getElementById('coverSave');
    let activeCover = { scene: 'auto' }, draft, hasPet = false, timeOfDay;

    function readCover(value) {
        if (!covers.has(value?.scene)) return {scene:'auto'};
        if (value.scene !== 'photo') {
            return {scene:value.scene, model:value.model !== false, motion:value.motion !== false};
        }
        const photo = value.photo;
        if (typeof photo !== 'string' || photo.length > 524288 || !photo.startsWith('data:image/jpeg;base64,')) return {scene:'auto'};
        return {scene:'photo', photo, model:value.model === true,
            focus:Number.isFinite(value.focus) ? Math.min(100, Math.max(0, value.focus)) : 50};
    }

    // The small swatches use a single flat SVG. In the two large views the same
    // four groups sit at distinct camera depths, so there is no second WebGL context.
    function buildDepthView(landscape, artwork) {
        const view = document.createElement('div');
        view.className = 'depth-view';
        const camera = document.createElement('div');
        camera.className = 'depth-camera';
        const world = document.createElement('div');
        world.className = 'depth-world';
        for (const layer of artwork.children) {
            const plane = landscape.querySelector('svg').cloneNode(false);
            plane.classList.add('depth-plane');
            plane.append(layer.cloneNode(true));
            world.append(plane);
        }
        // The small moon crosses the foreground and passes behind the large one.
        if (artwork.id === 'landscape-orbit') {
            const orbit = document.createElement('span');
            orbit.className = 'moon-orbit';
            orbit.append(document.createElement('i'));
            world.append(orbit);
        }
        camera.append(world);
        view.append(camera);
        landscape.append(view);
    }

    function enableDepthView(container) {
        let frame = 0, x = 0, y = 0;
        const rest = () => {
            cancelAnimationFrame(frame);
            frame = 0;
            container.querySelector('.depth-camera')?.style.removeProperty('transform');
        };
        const move = event => {
            if (!container.classList.contains('moving-sky') || !container.classList.contains('depth-sky') || reducedMotion.matches) return;
            x = event.clientX;
            y = event.clientY;
            if (frame) return;
            frame = requestAnimationFrame(()=>{
                frame = 0;
                const camera = container.querySelector('.depth-camera');
                if (!camera || !container.classList.contains('moving-sky')) return;
                const box = container.getBoundingClientRect();
                if (!box.width || !box.height) return;
                const angle = n => Math.max(-1,Math.min(1,n*2-1));
                camera.style.transform = 'rotateX('+(-3*angle((y-box.top)/box.height))+'deg) rotateY('+
                    (4*angle((x-box.left)/box.width))+'deg)';
            });
        };
        container.addEventListener('pointermove',move,{passive:true});
        for (const name of ['pointerleave','pointercancel','pointerup']) container.addEventListener(name,rest);
        if (window.IntersectionObserver) {
            new IntersectionObserver(([entry])=>{
                container.classList.toggle('sky-visible',entry.isIntersecting);
                if (!entry.isIntersecting) rest();
            }).observe(container);
        } else container.classList.add('sky-visible');
    }
    enableDepthView(welcome);
    enableDepthView(preview);

    // Effects belong only to the two large views. Deterministic offsets keep the
    // same light and wind pattern when the user compares scenes or reopens one.
    const weather = {
        morning:'pollen', day:'pollen', dusk:'fireflies', night:'stars', peaks:'snow', sea:'glints',
        fjord:'glints', lavender:'pollen', bamboo:'leaves', dunes:'dust', blossom:'petals', balloons:'pollen',
        autumn:'leaves', winter:'snow', savanna:'dust', city:'stars', aurora:'stars', space:'stars',
        alpine:'glints', sunset:'glints', grove:'leaves', lodge:'snow',
        meadow:'pollen', lagoon:'glints', vineyard:'dust', redwoods:'pollen',
        cascade:'spray', marina:'glints', lotus:'fireflies', baikal:'snow',
        mesa:'dust', cape:'glints', galaxy:'stars', drizzle:'rain',
        express:'pollen', wheel:'fireflies', camp:'embers', biplane:'dust', jelly:'bubbles',
        castle:'snow', canyon:'dust', pond:'petals', observatory:'stars', fairy:'fireflies',
        harbor:'glints', falls:'spray', rail:'snow', orbit:'stars', islands:'pollen', reef:'bubbles', lights:'fireflies', mill:'pollen'
    };
    function setWeather(landscape, scene) {
        const type = weather[scene];
        const current = landscape.querySelector('.sky-weather');
        if (current?.dataset.effect === type) return;
        current?.remove();
        if (!type) return;
        const sky = document.createElement('div');
        sky.className = 'sky-weather';
        sky.dataset.effect = type;
        const count = ['snow','stars','glints'].includes(type) ? 18 : 10;
        for (let i=0; i<count; i++) {
            const mote = document.createElement('i');
            mote.style.setProperty('--across', (i*37+9)%100 + '%');
            mote.style.setProperty('--down', (i*71+18)%100 + '%');
            mote.style.setProperty('--size', .45 + (i*7%11)/11);
            mote.style.setProperty('--speed', .75 + (i*5%13)/16);
            mote.style.animationDelay = -(i*2.37+.7) + 's';
            sky.append(mote);
        }
        landscape.append(sky);
    }

    function setSky(container, scene) {
        if (container.dataset.sky === scene) return;
        container.dataset.sky = scene;
        const group = covers.get(scene)?.group;
        container.classList.toggle('nature-sky', group === 'nature');
        container.classList.toggle('painted-sky', group === 'places' || (group === 'classic' && scene !== 'photo'));
        container.classList.toggle('depth-sky', group === 'depth');
        const artwork = document.getElementById('landscape-' + scene);
        const layer = container.querySelector('.cover-art');
        if (container === welcome || container === preview) {
            container.querySelector('.depth-view')?.remove();
            if (artwork && group === 'depth') buildDepthView(layer.closest('.pet-landscape'),artwork);
        }
        if (artwork) layer.setAttribute('href', '#' + artwork.id);
        else layer.removeAttribute('href');
    }

    function showBackground(container, cover) {
        const custom = cover.scene === 'photo';
        container.classList.toggle('park-sky', cover.scene === 'auto' && hasPet);
        setSky(container, cover.scene === 'auto' ? (hasPet ? timeOfDay : 'friends') : cover.scene);
        const moving = (container === welcome || container === preview) && !reducedMotion.matches &&
            cover.motion !== false && !!weather[container.dataset.sky];
        container.classList.toggle('moving-sky',moving);
        if (container === welcome || container === preview) {
            setWeather(container.querySelector('.pet-landscape'),moving ? container.dataset.sky : null);
        }
        if (!moving) container.querySelector('.depth-camera')?.style.removeProperty('transform');
        const image = container.querySelector('.cover-photo');
        image.hidden = !custom;
        if (custom) {
            if (image.getAttribute('src') !== cover.photo) image.src = cover.photo;
            image.style.objectPosition = cover.focus + '% ' + cover.focus + '%';
        } else image.removeAttribute('src');
    }

    function showCover(cover) {
        activeCover = readCover(cover);
        showBackground(welcome, activeCover);
        if (activeCover.scene === 'auto' || activeCover.scene === 'photo') delete document.body.dataset.scenery;
        else document.body.dataset.scenery = activeCover.scene;
        welcome.querySelector('.hero-pet-scene').hidden = !hasPet || activeCover.model === false;
    }

    let skyTimer;
    function updateSky() {
        clearTimeout(skyTimer);
        if (document.hidden || !welcome) return;
        const now = new Date();
        const hour = now.getHours();
        timeOfDay = hour < 5 || hour >= 21 ? 'night' : hour < 10 ? 'morning' : hour < 17 ? 'day' : 'dusk';
        const greeting = document.getElementById('homeGreeting');
        greeting.parentElement.dataset.period = timeOfDay;
        greeting.textContent = greetings[timeOfDay];
        if (activeCover.scene === 'auto') showBackground(welcome, activeCover);
        if (draft && coverDialog.open) previewCover();
        const nextHour = new Date(now);
        nextHour.setHours(hour + 1, 0, 0, 0);
        skyTimer = setTimeout(updateSky, nextHour - now);
    }
    updateSky();
    document.addEventListener('visibilitychange', updateSky);

    function coverHint(text, error = false) {
        hint.classList.toggle('cover-error', error);
        hint.textContent = text;
    }
    function previewCover() {
        const photo = draft.scene === 'photo';
        const depth = covers.get(draft.scene).group === 'depth';
        const choosingModel = !modelChoices.hidden;
        motion.parentElement.hidden = choosingModel || photo || (draft.scene === 'auto' && !hasPet) || reducedMotion.matches;
        showBackground(preview, draft);
        const pet = draft.catalog ? {...appData.pet, [draft.catalog.field]:draft.choice} : appData.pet;
        setScene(preview.querySelector('.pet-scene'), pet);
        preview.querySelector('.pet-scene').hidden = !hasPet || !model.checked;
        coverDialog.querySelector('.cover-photo-tools').hidden = !photo || choosingModel;
        for (const option of choices.children) {
            const scene = option.dataset.cover;
            option.setAttribute('aria-pressed', String(scene === draft.scene));
            if (scene === 'auto') option.classList.toggle('park-sky',hasPet);
            if (scene === 'photo') {
                option.classList.toggle('has-image', !!draft.photo);
                showBackground(option, draft.photo ? {...draft, scene} : {scene:'day'});
            }
        }
        if (save.disabled) return;
        if (choosingModel) {
            const name = modelFor(pet,draft.catalog).name;
            coverHint(!model.checked ? 'Выберите модель, чтобы показать её на главной.'
                : draft.choice ? name + ' · Выбрано вручную' : autoLabel(draft.catalog) + ' · ' + name);
            return;
        }
        coverHint(photo ? 'Фото сохранится в аккаунте, пока выбрано заставкой.'
            : depth ? covers.get(draft.scene).name + (reducedMotion.matches ? ' · Движение отключено в системе' : ' · 3D-фон')
            : draft.scene === 'auto' ? 'Фон меняется в течение дня.'
            : covers.get(draft.scene).group === 'nature' ? covers.get(draft.scene).name + ' · Фотопейзаж'
            : 'Одна заставка для всех ваших питомцев.');
    }

    function chooseCover(scene) {
        if (scene === 'photo' && !draft.photo) return file.click();
        // Keep the user's switch position when comparing photos with landscapes.
        if (scene !== draft.scene && (scene === 'photo' || draft.scene === 'photo')) {
            if (scene === 'photo') {
                draft.landscapeModel = model.checked;
                model.checked = draft.photoModel ?? false;
            } else {
                draft.photoModel = model.checked;
                model.checked = draft.landscapeModel ?? true;
            }
        }
        draft.scene = scene;
        selectCollection(covers.get(scene).group);
        previewCover();
        if (!reducedMotion.matches) {
            preview.querySelector('.pet-landscape')?.animate?.([
                { opacity: .58, transform: 'scale(1.035)' },
                { opacity: 1, transform: 'none' }
            ], {duration: 310, easing: ease});
        }
    }

    function selectCollection(group, page) {
        for (const tab of filters.children) tab.setAttribute('aria-pressed',String(tab.dataset.collection === group));
        const scenes = Object.keys(collections[group]);
        const size = pageSize[group] || scenes.length;
        const total = Math.ceil(scenes.length / size);
        const selected = Math.max(0, scenes.indexOf(draft.scene));
        const current = page === undefined ? Math.floor(selected / size) : (page + total) % total;
        const start = current * size;
        const visible = new Set(scenes.slice(start, start + size));
        choices.dataset.group = group;
        choices.dataset.page = current;
        for (const option of choices.children) option.hidden = !visible.has(option.dataset.cover);
        pager.hidden = total === 1 || choices.hidden;
        pager.querySelector('span[role=status]').textContent = (start + 1) + '–' + (start + visible.size) + ' из ' + scenes.length;
    }
    function turnCoverPage(step) {
        if (pager.hidden || pager.inert || !draft) return;
        selectCollection(choices.dataset.group, Number(choices.dataset.page) + step);
        if (!reducedMotion.matches) choices.animate?.([
            {opacity:.55, transform:'translateX(' + step * 12 + 'px)'}, {opacity:1, transform:'none'}
        ], {duration:185, easing:ease});
    }
    pager.firstElementChild.addEventListener('click', () => turnCoverPage(-1));
    pager.lastElementChild.addEventListener('click', () => turnCoverPage(1));
    let swipeStart, lastSwipe = -Infinity;
    choices.addEventListener('touchstart', event => {
        swipeStart = !pager.hidden && event.touches.length === 1 ? event.touches[0] : null;
    }, {passive:true});
    choices.addEventListener('touchcancel', () => { swipeStart = null; }, {passive:true});
    choices.addEventListener('touchend', event => {
        if (!swipeStart) return;
        const touch = event.changedTouches[0];
        const dx = swipeStart.clientX - touch.clientX, dy = swipeStart.clientY - touch.clientY;
        swipeStart = null;
        if (Math.abs(dx) > Math.max(40, 1.5 * Math.abs(dy))) {
            if (event.cancelable) event.preventDefault();
            lastSwipe = event.timeStamp;
            turnCoverPage(Math.sign(dx));
        } else if (event.cancelable && event.timeStamp - lastSwipe < 500 && Math.hypot(dx, dy) < 10) {
            // Chrome can consume the first tap after a fast swipe to stop a fling.
            // Accept only a stationary tap ending on the same visible swatch.
            const option = event.target.closest('[data-cover]');
            if (option && option.contains(document.elementFromPoint(touch.clientX, touch.clientY))) {
                event.preventDefault();
                option.click();
            }
        }
    }, {passive:false});
    filters.addEventListener('click', event => {
        const tab = event.target.closest('[data-collection]');
        if (tab && draft) selectCollection(tab.dataset.collection);
    });
    function buildChoices() {
        for (const [scene, {name,group}] of covers) {
            const option = document.createElement('button');
            option.type = 'button';
            option.dataset.cover = scene;
            const thumb = document.createElement('span');
            thumb.className = 'cover-thumb';
            thumb.append((group === 'classic' ? scenery : swatch).cloneNode(true));
            if (scene === 'auto') {
                const night = document.createElement('span');
                night.dataset.sky = 'night';
                night.append(scenery.cloneNode(true));
                thumb.append(night);
            }
            if (scene === 'photo') thumb.append(icon('photos'));
            if (shortNames[scene]) {
                option.title = name;
                option.setAttribute('aria-label',name);
            }
            option.append(thumb, shortNames[scene] || name, icon('check'));
            setSky(option, scene === 'auto' ? 'morning' : scene);
            option.addEventListener('click', () => chooseCover(scene));
            choices.append(option);
        }
    }

    function switchPanel(showModels) {
        choices.hidden = filters.hidden = showModels;
        pager.hidden = showModels || !pageSize[choices.dataset.group];
        modelChoices.hidden = !showModels;
        modelSearch.parentElement.hidden = !showModels;
        if (showModels) {
            modelSearch.value = '';
            buildModelChoices();
        }
        modes.firstElementChild.setAttribute('aria-pressed',String(!showModels));
        modes.lastElementChild.setAttribute('aria-pressed',String(showModels));
        previewCover();
        if (!showModels) centerChoice(choices);
        coverDialog.scrollTop = 0;
    }
    function centerChoice(panel) {
        const selected = panel.querySelector('[aria-pressed=true]');
        if (selected) panel.scrollTop = selected.offsetTop - panel.offsetTop - (panel.clientHeight - selected.offsetHeight) / 2;
    }
    modes.firstElementChild.addEventListener('click', () => switchPanel(false));
    modes.lastElementChild.addEventListener('click', () => switchPanel(true));
    const modelButtons = new Map();
    let buttonCatalog;
    function modelButton(entry) {
        const {id,name,label} = entry;
        if (!id || !modelButtons.has(id)) {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset[draft.catalog.kind] = id;
            button.value = id;
            button.setAttribute('aria-label',name);
            button.title = name;
            button.append(id ? portrait(entry,draft.catalog) : icon('pet'), label || name, icon('check'));
            modelButtons.set(id,button);
        }
        const button = modelButtons.get(id);
        button.setAttribute('aria-pressed',String(draft.choice === id));
        return button;
    }
    function buildModelChoices() {
        const query = modelSearch.value.trim();
        const matches = query ? draft.catalog.search(query) : draft.catalog.alphabetic;
        const buttons = matches.map(modelButton);
        if (!query && !draft.catalog.defaultId) {
            const name = draft.catalog.animal ? 'Авто · '+draft.catalog.match(appData.pet.breed).name : autoLabel(draft.catalog);
            buttons.unshift(modelButton({id:'',name}));
        }
        modelCount.textContent = query ? matches.length+' из '+draft.catalog.models.length : String(draft.catalog.models.length);
        if (buttons.length) modelChoices.replaceChildren(...buttons);
        else {
            const empty = document.createElement('p');
            empty.textContent = 'Такой модели пока нет. Попробуйте другое название или его часть.';
            modelChoices.replaceChildren(empty);
        }
        if (query) modelChoices.scrollTop = 0;
        else centerChoice(modelChoices);
    }
    modelChoices.addEventListener('click', event => {
        const button = event.target.closest('button[value]');
        if (!button || !draft) return;
        modelButtons.get(draft.choice)?.setAttribute('aria-pressed','false');
        draft.choice = button.value;
        button.setAttribute('aria-pressed','true');
        model.checked = true;
        previewCover();
    });
    modelSearch.addEventListener('input',buildModelChoices);
    modelSearch.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            modelChoices.querySelector('button')?.focus();
        }
    });
    function openCover() {
        if (!activeUserId || coverDialog.open) return;
        if (!choices.children.length) buildChoices();
        const catalog = hasPet ? catalogFor(appData.pet.animal) : null;
        modes.hidden = !catalog;
        document.getElementById('coverTitle').hidden = !!catalog;
        if (catalog) modelChoices.setAttribute('aria-label','3D-модель '+catalog.label);
        if (buttonCatalog !== catalog) {
            buttonCatalog = catalog;
            modelChoices.classList.toggle('small-pet-choices',!!catalog?.animal);
            modelButtons.clear();
            modelChoices.replaceChildren();
            modelSearch.placeholder = catalog?.animal ? 'Найти модель' : catalog === cats ? 'Порода или окрас' : 'Поиск по породе';
            modelSearch.setAttribute('aria-label',modelSearch.placeholder);
        }
        draft = {...activeCover, uid:activeUserId, petId:getActivePetKey(), catalog, choice:manualModel(appData.pet,catalog)};
        selectCollection(covers.get(activeCover.scene).group);
        motion.checked = activeCover.motion !== false;
        model.checked = activeCover.model !== false;
        model.parentElement.hidden = !hasPet;
        focus.value = draft.focus ?? 50;
        document.getElementById('coverPetName').textContent = document.getElementById('homePetName').textContent;
        coverDialog.showModal();
        switchPanel(false);
    }
    function currentDraft(edit) {
        return edit && edit === draft && coverDialog.open && edit.uid === activeUserId && edit.petId === getActivePetKey()
            && edit.catalog === (hasPet ? catalogFor(appData.pet.animal) : null);
    }
    function coverBusy(busy, saving = false) {
        save.disabled = busy;
        save.textContent = saving ? 'Сохранение…' : 'Сохранить';
        choices.inert = filters.inert = pager.inert = busy;
        modes.inert = modelChoices.inert = modelSearch.disabled = busy;
        document.getElementById('coverReplace').disabled = busy;
        model.disabled = motion.disabled = focus.disabled = busy;
        document.getElementById('coverCancel').disabled = saving;
        coverDialog.querySelector('.cover-close').disabled = saving;
    }
    document.getElementById('coverOpen').addEventListener('click', openCover);
    document.getElementById('coverReplace').addEventListener('click', () => file.click());
    model.addEventListener('change', previewCover);
    motion.addEventListener('change', () => {
        draft.motion = motion.checked;
        previewCover();
    });
    reducedMotion.addEventListener?.('change', () => {
        showBackground(welcome, activeCover);
        if (draft && coverDialog.open) previewCover();
    });
    focus.addEventListener('input', () => {
        draft.focus = focus.valueAsNumber;
        previewCover();
    });
    file.addEventListener('change', async () => {
        const image = file.files[0], edit = draft;
        file.value = '';
        if (!image || !currentDraft(edit)) return;
        if (!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(image.type) || image.size > 10 * 1024 * 1024) {
            return coverHint('Выберите фотографию до 10 МБ в формате JPG, PNG, WebP, HEIC или AVIF.', true);
        }
        coverBusy(true);
        coverHint('Подготавливаем фото…');
        try {
            let photo = await compressPetPhoto(image, 1200, .8);
            if (photo.length > 524288) photo = await compressPetPhoto(image, 850, .7);
            if (!currentDraft(edit)) return;
            if (readCover({scene:'photo', photo}).scene !== 'photo') throw new Error('invalid_cover');
            Object.assign(edit, {photo, focus:50});
            focus.value = 50;
            coverBusy(false);
            chooseCover('photo');
        } catch {
            if (!currentDraft(edit)) return;
            coverBusy(false);
            coverHint('Не удалось открыть фотографию. Попробуйте JPG или PNG.', true);
        }
    });
    save.addEventListener('click', async () => {
        const edit = draft;
        if (!currentDraft(edit) || save.disabled) return;
        const previous = appData.preferences?.homeCover;
        const pet = appData.pet, field = edit.catalog?.field;
        const previousModel = field && pet[field];
        const changed = field && manualModel(pet,edit.catalog) !== edit.choice;
        const selected = readCover({...edit, model:model.checked});
        coverBusy(true, true);
        appData.preferences = {...appData.preferences, homeCover:selected};
        if (changed) pet[field] = edit.choice;
        try {
            // Offline saves are queued locally and can return false without failing.
            await saveData();
            if (!currentDraft(edit)) return;
            updatePet(appData.pet);
            coverDialog.close();
        } catch {
            if (changed && pet[field] === edit.choice) pet[field] = previousModel;
            if (activeUserId === edit.uid && appData.preferences?.homeCover === selected) {
                appData.preferences.homeCover = previous;
            }
            if (!currentDraft(edit)) return;
            coverBusy(false);
            coverHint('Не удалось сохранить заставку. Проверьте свободное место и повторите попытку.', true);
        }
    });
    coverDialog.addEventListener('cancel', event => {
        if (document.getElementById('coverCancel').disabled) event.preventDefault();
    });
    for (const button of coverDialog.querySelectorAll('#coverCancel,.cover-close')) {
        button.addEventListener('click', () => coverDialog.close());
    }
    coverDialog.addEventListener('close', () => {
        if (coverDialog.open) return;
        draft = null;
        coverBusy(false);
        preview.querySelector('.pet-scene').hidden = true;
        preview.querySelector('strong').textContent = '';
        coverDialog.querySelectorAll('.cover-photo').forEach(image => image.removeAttribute('src'));
    });
    window.addEventListener('petcare:account-reset', () => {
        prepareAnimals(null);
        coverDialog.close();
        hasPet = false;
        showCover(null);
    });

    function updatePet(pet) {
        hasPet = !!pet && !pet.isPlaceholder;
        if (coverDialog.open && !currentDraft(draft)) coverDialog.close();
        setScene(welcome.querySelector('.hero-pet-scene'), pet);
        showCover(appData.preferences?.homeCover);
        const title = document.getElementById('welcomeTitle');
        title.textContent = hasPet ? 'Мой питомец' : 'Знакомство с PetCare';
        document.getElementById('homePetPhoto').hidden = !hasPet || !pet.photoData;
        const action = document.getElementById('welcomeAction');
        action.dataset.pcClick = hasPet ? 'pet' : 'pet-add';
        action.replaceChildren(hasPet ? 'Профиль питомца' : 'Добавить питомца', icon('forward'));
        document.querySelectorAll('[data-selected-pet-name]').forEach(element => element.textContent = hasPet ? pet.name || 'Мой питомец' : 'Ваш будущий любимец');
        document.querySelectorAll('[data-selected-pet-type]').forEach(element => element.textContent = labels[pet?.animal] || 'Питомец');
    }
    const breedInput = document.getElementById('breedInput');
    const modelInput = document.getElementById('dogModelInput');
    const selector = document.getElementById('dogSelector');
    const breedList = document.getElementById('dogBreeds');
    let formCatalog;
    const selections = new Map();
    function populateModels(catalog) {
        formCatalog = catalog;
        selector.hidden = !catalog;
        document.querySelector('label[for="breedInput"]').textContent = catalog?.animal ? 'Вид или порода' : 'Порода';
        breedInput.placeholder = catalog ? 'Например, '+catalog.example : 'Введите породу';
        if (!catalog) {
            breedInput.removeAttribute('list');
            return;
        }
        modelInput.setAttribute('aria-label','Выбор 3D-модели '+catalog.label);
        modelInput.replaceChildren();
        if (!catalog.defaultId) modelInput.add(new Option(autoLabel(catalog), ''));
        breedList.replaceChildren();
        for (const entry of catalog.alphabetic) {
            modelInput.add(new Option(entry.label,entry.id));
            if ((entry.index || catalog.animal) && !entry.style.coatOnly) breedList.append(new Option(entry.name,entry.name));
        }
        if (breedList.childElementCount) breedInput.setAttribute('list',breedList.id);
        else breedInput.removeAttribute('list');
    }
    populateModels(dogs);
    function previewPet(pet) {
        const animal = document.getElementById('animalInput').value;
        const catalog = catalogFor(animal);
        if (pet) selections.clear();
        if (catalog !== formCatalog) {
            if (!pet && formCatalog) selections.set(formCatalog,modelInput.value);
            populateModels(catalog);
            modelInput.value = selections.get(catalog) || catalog?.defaultId || '';
        }
        if (pet) modelInput.value = manualModel(pet,catalog);
        const draft = {animal,breed:breedInput.value};
        if (catalog) draft[catalog.field] = modelInput.value;
        setScene(document.querySelector('[data-pet-scene="preview"]'), draft);
        const selected = catalog && modelFor(draft,catalog);
        document.getElementById('petModelName').textContent = selected ? selected.name : labels[animal];
        document.getElementById('petModelHint').textContent = catalog === PetCareWinter ? 'Листайте образы стрелками. Кнопка поворота покажет шубу со всех сторон.'
            : !catalog ? 'Фото останется в профиле.'
            : modelInput.value ? 'Модель меняет только вид заставки.'
            : catalog.animal ? 'Подбираем по виду или породе. Можно выбрать вручную.'
            : selected !== catalog.models[0] ? 'Подобрали по породе. Можно выбрать другую модель.'
            : draft.breed.trim() ? 'Для этой породы пока нет модели. Выберите похожую.'
            : 'Укажите породу выше или выберите модель вручную.';
    }
    breedInput.addEventListener('input', () => previewPet());
    modelInput.addEventListener('change', () => previewPet());
    for (const [i,button] of [...selector.querySelectorAll('button')].entries()) {
        button.addEventListener('click', () => {
            modelInput.selectedIndex = (modelInput.selectedIndex + modelInput.length + (i ? 1 : -1)) % modelInput.length;
            previewPet();
        });
    }
    function updateSummary(summary) {
        for (const key of ['health', 'reminders', 'photos']) {
            const node = document.getElementById(`overview-${key}`);
            if (node) node.textContent = String(summary[key] || 0);
        }
    }
    document.querySelectorAll('[data-demo-animal]').forEach(button => button.addEventListener('click', () => {
        document.querySelectorAll('[data-demo-animal]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
        setScene(document.querySelector('[data-pet-scene="demo"]'), { animal: button.dataset.demoAnimal });
    }));
    const bottomNav = matchMedia('(max-width: 899px)');
    const phone = matchMedia('(max-width: 759px)');
    for (const button of document.querySelectorAll('[data-phone-jump]')) {
        button.addEventListener('click', () => {
            const section = document.getElementById(button.dataset.phoneJump);
            section.focus({preventScroll:true});
            section.scrollIntoView({block:'start',behavior:reducedMotion.matches ? 'instant' : 'smooth'});
        });
    }
    document.querySelector('[data-phone-open="documents"]').addEventListener('click', () => window.PetCareDocuments?.open(''));

    // Presets are shortcuts into the ordinary editable fields. Keep custom notification text intact.
    const reminderKind = document.getElementById('reminderType');
    const reminderText = document.getElementById('reminderName');
    const reminderDay = document.getElementById('reminderDate');
    const reminderClock = document.getElementById('reminderTime');
    const presets = document.getElementById('reminderPresets');
    const customReminder = document.getElementById('customReminder');
    const presetButtons = presets.querySelectorAll('[data-type]');
    let suggestedText = '';
    function updatePresets() {
        const preset = presets.hasAttribute('data-preset');
        customReminder.setAttribute('aria-expanded',String(!preset));
        for (const button of presetButtons) {
            button.setAttribute('aria-pressed',String(preset && button.dataset.type === reminderKind.value));
        }
    }
    function fillField(input,value) {
        input.value = value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    customReminder.addEventListener('click',()=>{
        presets.removeAttribute('data-preset');
        updatePresets();
        reminderKind.focus();
        reminderKind.select();
    });
    reminderKind.addEventListener('input',()=>{
        presets.removeAttribute('data-preset');
        updatePresets();
    });
    reminderText.addEventListener('input',()=>{ suggestedText = ''; });
    for (const button of presetButtons) {
        button.addEventListener('click', () => {
            const kind = button.dataset.type;
            fillField(reminderKind,kind);
            presets.setAttribute('data-preset','');
            updatePresets();
            if (!reminderText.value.trim() || reminderText.value === suggestedText) {
                fillField(reminderText,kind);
                suggestedText = kind;
            }
        });
    }
    for (const button of document.querySelectorAll('#reminderTimes button')) {
        button.addEventListener('click', () => {
            const date = new Date();
            if (button.hasAttribute('data-tomorrow')) {
                date.setDate(date.getDate()+1);
                date.setHours(9,0,0,0);
            } else date.setTime(date.getTime()+Number(button.dataset.minutes)*60000);
            fillField(reminderDay,getLocalDateInputValue(date));
            fillField(reminderClock,date.toTimeString().slice(0,5));
        });
    }
    function prepareEntry(form) {
        if (form.id === 'reminderForm') {
            suggestedText = '';
            presets.removeAttribute('data-preset');
            updatePresets();
        }
        form.querySelectorAll('[aria-invalid=true]').forEach(clearEntryError);
    }
    function clearEntryError(input) {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-errormessage');
        document.getElementById(input.id+'Error')?.remove();
    }
    function entryError(id,text) {
        const input = document.getElementById(id);
        const message = document.createElement('small');
        clearEntryError(input);
        message.id = id+'Error';
        message.className = 'entry-error';
        message.setAttribute('role','alert');
        message.textContent = text;
        input.after(message);
        input.setAttribute('aria-invalid','true');
        input.setAttribute('aria-errormessage',message.id);
        input.focus({preventScroll:true});
        input.scrollIntoView({block:'center',behavior:'instant'});
    }
    for (const form of document.querySelectorAll('#reminderForm,#healthForm')) {
        form.addEventListener('input',event=>{
            if (event.target.getAttribute('aria-invalid') === 'true') clearEntryError(event.target);
        });
    }

    const ease = 'cubic-bezier(.18,.8,.24,1)';
    const root = document.documentElement;
    let activeSlide;
    let turn;

    // Some mobile keyboards shrink the layout, others only shrink the visual viewport.
    // Leave room for the keyboard once and keep the composer in the visible area.
    function connectPhoneKeyboard() {
        const viewport = window.visualViewport;
        const chat = document.getElementById('assistantMessages');
        let frame = 0, normalHeight = innerHeight, keyboard = false, revealField = false;
        function keepFieldVisible(input,height) {
            if (input.closest('#assistantPage')) return;
            const rect = input.getBoundingClientRect();
            const dialog = input.closest('dialog');
            const top = viewport?.offsetTop || 0;
            const footer = input.closest('.page')?.querySelector('.form-commit') || dialog?.querySelector('.routine-form-actions');
            const bottom = Math.min(top+height,footer?.getBoundingClientRect().top ?? Infinity);
            if (rect.top>=top+12 && rect.bottom<=bottom-12) return;
            if (dialog) input.scrollIntoView({block:'center',behavior:'instant'});
            else window.scrollBy({top:rect.top-top-Math.max(12,(bottom-top-rect.height)/2),behavior:'instant'});
        }
        function fit() {
            frame = 0;
            const typing = phone.matches && document.activeElement?.matches(
                'textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=password],[type=tel],[type=number],[type=url])'
            );
            const height = viewport?.height || innerHeight;
            if (!typing && !keyboard) normalHeight = innerHeight;
            const covered = innerHeight-height;
            const open = typing && (!viewport || viewport.scale<=1.05) &&
                (covered>105 || normalHeight-innerHeight>105 || innerHeight<=540);
            if (!open && !keyboard) return;
            const atEnd = chat.clientHeight && chat.scrollHeight-chat.scrollTop-chat.clientHeight<24;
            keyboard = open;
            root.classList.toggle('phone-keyboard',open);
            if (open) {
                const top = viewport?.offsetTop || 0;
                root.style.setProperty('--phone-height',Math.round(height)+'px');
                root.style.setProperty('--phone-inset',Math.max(0,Math.round(covered-top))+'px');
                root.style.setProperty('--phone-top',Math.round(top)+'px');
            } else {
                for (const prop of ['--phone-height','--phone-inset','--phone-top']) root.style.removeProperty(prop);
            }
            if (atEnd) scrollAssistantToBottom(true);
            if (open && revealField) keepFieldVisible(document.activeElement,height);
            revealField = false;
        }
        const schedule = event => {
            if (event?.type==='focusin' || event?.type==='resize') revealField = true;
            frame ||= requestAnimationFrame(fit);
        };
        document.addEventListener('focusin',schedule);
        document.addEventListener('focusout',schedule);
        window.addEventListener('resize',schedule);
        viewport?.addEventListener('resize',schedule);
        viewport?.addEventListener('scroll',()=>{ if (keyboard) schedule(); });
    }

    // Only keep positions for top-level pages. Forms, search results and other
    // pets never inherit a scroll offset from the previously active tab.
    const tabPositions = new Map();
    window.addEventListener('petcare:account-reset',()=>tabPositions.clear());
    phone.addEventListener?.('change',()=>tabPositions.clear());
    function phoneNavigate(event,render) {
        const tab = event?.target.closest('.bottom-menu a, #careMoreMenu button[data-target^="nav-"]');
        const back = event?.target.closest('.page-header > button:first-child');
        const current = () => document.querySelector('.app > .page[style*="display: block"]');
        const from = current();
        const key = getActivePetKey();
        if (from && document.querySelector('.bottom-menu a[aria-current="page"]')?.dataset.pcClick ===
            'nav-'+from.id.replace(/Page$/,'')) {
            if (tab?.getAttribute('aria-current') === 'page') {
                window.scrollTo({top:0,behavior:reducedMotion.matches?'instant':'smooth'});
                return;
            }
            tabPositions.set(from.id,{key,y:scrollY});
        }
        const result = render();
        if (tab || back) {
            const saved = tabPositions.get(current()?.id);
            if (saved?.key === getActivePetKey() && saved.y>0) window.scrollTo({top:saved.y,behavior:'instant'});
        }
        return result;
    }

    function stopTurn() {
        turn?.transition.skipTransition();
        turn = null;
        delete root.dataset.turn;
    }

    // Only navigation gestures take snapshots. Saving, account changes, file pickers
    // and programmatic routing must stay synchronous and never wait for a frame.
    function navigate(event, render) {
        if (turn) {
            stopTurn();
            return render();
        }
        // On phones show the destination immediately. connectMotion animates that
        // one live page, without capturing the whole screen and the WebGL canvas.
        if (phone.matches && event) return phoneNavigate(event,render);
        if (bottomNav.matches || !event?.isTrusted || !document.startViewTransition ||
            reducedMotion.matches || document.hidden || event.target.closest('.bottom-menu [aria-current=page]')) return render();
        activeSlide?.cancel();
        const request = { back: !!event.target.closest('.page-header > button:first-child') };
        root.dataset.turn = 'forward';
        try {
            request.transition = document.startViewTransition(() => {
                if (turn !== request) return;
                request.committed = true;
                request.result = render();
            });
        } catch {
            delete root.dataset.turn;
            return render();
        }
        turn = request;
        const clear = () => {
            if (turn === request) {
                turn = null;
                delete root.dataset.turn;
            }
        };
        request.transition.finished.then(clear, clear);
        return request.transition.updateCallbackDone.then(() => request.result);
    }
    window.addEventListener('petcare:account-reset', stopTurn);
    function slide(element, direction) {
        if (reducedMotion.matches || document.hidden || !element?.animate) return;
        const x = Math.min(innerWidth * .065, bottomNav.matches ? 30 : 48) * direction;
        return element.animate([
            { opacity: .4, transform: `translate3d(${x}px,0,0)` },
            { opacity: 1, transform: 'translate3d(0,0,0)' }
        ], { id: 'pc-slide', duration: 290, easing: ease });
    }

    // Animate whole cards, leaving forms, the map and the chat's own scroll area alone.
    const revealCards = [
        '.task', '.routine-push-settings', '.routine-footer', '.home-reminders', '.clinic-entry',
        '.data-item', '.pet-profile-actions', '.extras-entry:not(.extras-search-entry)',
        '.passport-grid > div', '.health-passport-action', '.weight-section', '.history-access-card',
        '.appointment-section', '.reminder', '.calendar-card', '.push-settings-card', '.history-event',
        '.document-card', '.guide-card', '.vet-services a', '.shop-card', '.shop-search-result', '.memory-library-photo',
        '#storiesPage > .primary-button', '.stories-storage-note', '.story-card', '.profile-item',
        '.profile-highlights', '.care-card', '.extras-card', '.extras-record'
    ].join(',');
    function watchReveals(page) {
        if (!page || reducedMotion.matches || !window.IntersectionObserver || !page.animate ||
            page.matches('#authPage, #assistantPage, [id$="Form"]')) return;

        const below = new WeakSet();
        const running = new Set();
        // Start just behind the mobile navigation. Cards are never hidden while
        // waiting for an observer, so jumping, searching and printing stay safe.
        const viewport = new IntersectionObserver(entries => {
            let stagger = 0;
            const mobile = bottomNav.matches;
            for (const {target, isIntersecting, boundingClientRect: rect, rootBounds} of entries) {
                if (!rootBounds || !rect.height) continue;
                if (!isIntersecting && rect.top >= rootBounds.bottom) {
                    below.add(target);
                    continue;
                }
                viewport.unobserve(target);
                // Skip the initial screen, upward entries and big scroll jumps.
                if (!isIntersecting || !below.has(target) || rect.top < rootBounds.height * .45 ||
                    !window.scrollY || document.hidden || target.matches(':focus-within') || !page.contains(target)) continue;
                // A long swipe may already have carried the card well into view.
                // Start partway through its motion so the text catches up immediately.
                if (running.size >= 5 || (mobile && rect.top < rootBounds.height * .62)) continue;
                const advance = Math.min(140, Math.max(0, rootBounds.bottom - rect.top - 50) * .6);
                const lift = Math.min(mobile ? 16 : 24, Math.max(10, rect.height * .14));
                const animation = target.animate([
                    { opacity: .5, translate: '0 ' + lift + 'px' },
                    { opacity: 1, translate: '0 0' }
                ], { id: 'pc-reveal', duration: mobile ? 325 : 420, delay: stagger - advance, easing: ease, fill: 'backwards' });
                stagger = Math.min(stagger + 25, 50);
                running.add(animation);
                animation.onfinish = animation.oncancel = () => running.delete(animation);
            }
        }, { rootMargin: bottomNav.matches ? '0px 0px -64px 0px' : '0px' });

        // Lists can be replaced after a search or sync. Only visit changed branches.
        function track(node, added) {
            if (node.nodeType !== Node.ELEMENT_NODE) return;
            const visit = card => added ? viewport.observe(card) : viewport.unobserve(card);
            if (node.matches(revealCards)) visit(node);
            if (node.childElementCount) node.querySelectorAll(revealCards).forEach(visit);
        }
        track(page, true);
        const changes = new MutationObserver(records => {
            for (const record of records) {
                record.removedNodes.forEach(node => track(node, false));
                record.addedNodes.forEach(node => track(node, true));
            }
        });
        changes.observe(page, { childList: true, subtree: true });
        function showFocused(event) {
            for (const animation of running) {
                if (animation.effect.target.contains(event.target)) animation.cancel();
            }
        }
        page.addEventListener('focusin', showFocused);
        return () => {
            viewport.disconnect();
            changes.disconnect();
            page.removeEventListener('focusin', showFocused);
            for (const animation of running) animation.cancel();
        };
    }

    // Measure the real menu items so the indicator also follows the mobile "More" item.
    function connectMenu(nav) {
        if (!window.ResizeObserver) return;
        const indicator = document.createElement('div');
        indicator.className = 'nav-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        nav.append(indicator);
        let frame = 0;
        const move = () => {
            frame = 0;
            const active = nav.querySelector('a[aria-current="page"]');
            const item = active && !active.offsetWidth ? nav.querySelector('.care-nav-more') : active;
            if (!item?.offsetWidth) {
                nav.classList.remove('has-indicator');
                return;
            }
            const { offsetWidth, offsetHeight, offsetLeft, offsetTop } = item;
            nav.classList.add('has-indicator');
            indicator.style.width = offsetWidth + 'px';
            indicator.style.height = offsetHeight + 'px';
            indicator.style.transform = `translate3d(${offsetLeft}px,${offsetTop}px,0)`;
        };
        const schedule = () => { frame ||= requestAnimationFrame(move); };
        const resize = new ResizeObserver(schedule);
        resize.observe(nav);
        nav.querySelectorAll('a,.care-nav-more').forEach(item => resize.observe(item));
        new MutationObserver(schedule).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current','data-in-more'] });
        schedule();
    }

    // Observe only screen visibility. Data refreshes within the same screen stay still.
    function connectMotion() {
        connectPhoneKeyboard();
        const pages = Array.from(document.querySelectorAll('.app > .page'));
        const nav = document.querySelector('.bottom-menu');
        connectMenu(nav);
        for (const button of document.querySelectorAll('.page-header > button:first-child')) {
            if (button.textContent.trim() !== '←') continue;
            if (!button.hasAttribute('aria-label')) button.setAttribute('aria-label', 'Назад');
            button.replaceChildren(icon('back'));
        }
        const order = Array.from(nav.querySelectorAll('a'), link => link.dataset.pcClick.slice(4) + 'Page');
        const visible = () => pages.find(page => ['block', 'flex'].includes(page.style.display));
        let current = visible();
        let stopReveals = watchReveals(current);
        function refreshReveals() {
            stopReveals?.();
            stopReveals = watchReveals(current);
        }
        let back = false;
        document.addEventListener('click', event => {
            back = !!event.target.closest('.page-header > button:first-child');
            if (back) setTimeout(() => { back = false; }, 0);
        }, true);
        const observer = new MutationObserver(() => {
            const next = visible();
            if (!next || next === current) return;
            const firstPage = !current;
            const from = order.indexOf(current?.id);
            const to = order.indexOf(next.id);
            const reverse = back || turn?.back || (to >= 0 && (from < 0 || from > to) && current?.id !== 'authPage');
            current = next;
            refreshReveals();
            activeSlide?.cancel();
            if (turn?.committed && !turn.moved) {
                turn.moved = true;
                root.dataset.turn = reverse ? 'back' : 'forward';
                return;
            }
            if (turn) stopTurn();
            // On launch there is no previous page to slide away from.
            if (!firstPage) activeSlide = slide(next, reverse ? -1 : 1);
        });
        for (const page of pages) observer.observe(page, { attributes: true, attributeFilter: ['style'] });
        reducedMotion.addEventListener?.('change', () => { activeSlide?.cancel(); stopTurn(); refreshReveals(); });
        bottomNav.addEventListener?.('change', refreshReveals);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', connectMotion, { once: true });
    else queueMicrotask(connectMotion);
    window.PetCareExperience = { updatePet, previewPet, petPortrait, prepareAnimals, hasWinterPet, catalogFor, animalName: animal => labels[animal], updateSummary, hidePasswords, icon, slide, navigate, prepareEntry, entryError };
})();
