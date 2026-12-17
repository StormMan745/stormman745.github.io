(() => {
    const paths = {
        home: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z',
        pet: 'M4 13c-2.8-.4-3-6-.1-5.8C6.5 7.5 7 13.4 4 13Zm16 0c2.8-.4 3-6 .1-5.8C17.5 7.5 17 13.4 20 13ZM9 8C6 8 5.2 2 8.3 2 11 2 12 8 9 8Zm6 0c3 0 3.8-6 .7-6C13 2 12 8 15 8Zm-3 3c-3.2 0-5.3 3.4-6.7 5.8-1.6 3.4 1.6 5.7 4.3 4.6a7 7 0 0 1 4.8 0c2.7 1.1 5.9-1.2 4.3-4.6C17.3 14.4 15.2 11 12 11Z',
        health: 'M20 13.5C23 10 22.8 4 17 4c-2 0-3.5.8-5 2.7C10.5 4.8 9 4 7 4 3.7 4 2 6.5 2 9M3 13h5l2-3 3 6 2-3h6L12 21l-5-4.5',
        reminders: 'M6 9a6 6 0 0 1 12 0c0 5 2.8 5.5 2.8 7.6 0 .9-.6 1.4-1.6 1.4H4.8c-1 0-1.6-.5-1.6-1.4C3.2 14.5 6 14 6 9ZM10 21q2 2 4 0M12 2v1',
        shops: 'M4 8h16l1 11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM8 10V7a4 4 0 0 1 8 0v3',
        photos: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM3 17l5-5 4 4 4-5 5 6M16 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
        profile: 'M16.5 7.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM4 21c0-4 3.6-6 8-6s8 2 8 6Z',
        assistant: 'M10 5q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8Zm8-3v6m-3-3h6m-2 12v4m-2-2h4',
        pin: 'M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
        book: 'M12 6v15Q8 18 2 19V4q6-1 10 2 4-3 10-2v15q-6-1-10 2',
        history: 'M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2',
        folder: 'M2 7q0-2 2-2h5l3 3h8q2 0 2 2v8q0 2-2 2H4q-2 0-2-2ZM2 11h20',
        print: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6Z',
        mail: 'M5 5h14q3 0 3 3v8q0 3-3 3H5q-3 0-3-3V8q0-3 3-3ZM3 7l9 6 9-6',
        lock: 'M7 10V7a5 5 0 1 1 10 0v3M6.5 10h11q2.5 0 2.5 2.5v6q0 2.5-2.5 2.5h-11Q4 21 4 18.5v-6Q4 10 6.5 10ZM12 14v3',
        eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
        hidden: 'M3 3l18 18M10 5q7-1 12 7l-3 4M6 6l-4 6q6 10 15 6M10 10a3 3 0 0 0 4 4',
        cube: 'm12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10',
        forward: 'M4 12h16m-7-7 7 7-7 7',
        rotate: 'M21 5v6h-6M21 11a9 9 0 1 0-1 6',
        download: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
        check: 'm4 12 5 5L20 6',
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
        demoToggle.replaceChildren(icon(showDemo ? 'photos' : 'cube'), showDemo ? 'К фото' : 'Питомцы в 3D');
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
    function setScene(element, pet) {
        if (!element) return;
        element.dataset.animal = pet?.animal || '🐶';
        element.dataset.petName = pet?.name || labels[pet?.animal] || 'Питомец';
        element.setAttribute('aria-label', `Объёмная модель: ${labels[pet?.animal] || 'питомец'}`);
        const fallback = element.querySelector('.pet-scene-fallback');
        if (fallback) fallback.textContent = pet?.animal || '🐾';
    }
    function updatePet(pet) {
        const hasPet = pet && !pet.isPlaceholder;
        document.querySelectorAll('[data-pet-scene="profile"]').forEach(element => { element.hidden = !hasPet; setScene(element, pet); });
        const title = document.getElementById('welcomeTitle');
        title.textContent = hasPet ? 'Мой питомец' : 'Знакомство с PetCare';
        document.getElementById('homePetPhoto').hidden = !hasPet || !pet.photoData;
        const action = document.getElementById('welcomeAction');
        action.dataset.pcClick = hasPet ? 'pet' : 'pet-add';
        action.replaceChildren(hasPet ? 'Профиль питомца' : 'Добавить питомца', icon('forward'));
        document.querySelectorAll('[data-selected-pet-name]').forEach(element => element.textContent = hasPet ? pet.name || 'Мой питомец' : 'Ваш будущий любимец');
        document.querySelectorAll('[data-selected-pet-type]').forEach(element => element.textContent = labels[pet?.animal] || 'Питомец');
    }
    function previewPet(pet) { document.querySelectorAll('[data-pet-scene="preview"]').forEach(element => setScene(element, pet)); }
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
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const ease = 'cubic-bezier(.18,.8,.24,1)';
    let activeSlide;
    function slide(element, direction, distance = 28) {
        if (reducedMotion.matches || !element?.animate) return;
        const x = Math.min(innerWidth * .14, distance) * direction;
        return element.animate([
            { opacity: .18, transform: `translate3d(${x}px,0,0)` },
            { opacity: 1, transform: 'translate3d(0,0,0)' }
        ], { duration: distance > 30 ? 360 : 260, easing: ease });
    }

    // Measure the real menu items so the indicator also follows the mobile "More" item.
    function connectMenu(nav) {
        if (!window.ResizeObserver) return;
        const indicator = document.createElement('div');
        indicator.className = 'nav-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        nav.append(indicator);
        const move = () => {
            const active = nav.querySelector('a[aria-current="page"]');
            const item = active && !active.offsetWidth ? nav.querySelector('.care-nav-more') : active;
            nav.classList.toggle('has-indicator', !!item?.offsetWidth);
            if (!item?.offsetWidth) return;
            indicator.style.width = item.offsetWidth + 'px';
            indicator.style.height = item.offsetHeight + 'px';
            indicator.style.transform = `translate3d(${item.offsetLeft}px,${item.offsetTop}px,0)`;
        };
        const resize = new ResizeObserver(move);
        resize.observe(nav);
        nav.querySelectorAll('a,.care-nav-more').forEach(item => resize.observe(item));
        new MutationObserver(move).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
        move();
    }

    // Observe only screen visibility. Data refreshes within the same screen stay still.
    function connectMotion() {
        const pages = Array.from(document.querySelectorAll('.app > .page'));
        const nav = document.querySelector('.bottom-menu');
        connectMenu(nav);
        const order = Array.from(nav.querySelectorAll('a'), link => link.dataset.pcClick.slice(4) + 'Page');
        const visible = () => pages.find(page => ['block', 'flex'].includes(page.style.display));
        let current = visible();
        let back = false;
        document.addEventListener('click', event => {
            back = !!event.target.closest('.page-header > button:first-child');
            if (back) setTimeout(() => { back = false; }, 0);
        }, true);
        const observer = new MutationObserver(() => {
            const next = visible();
            if (!next || next === current) return;
            const from = order.indexOf(current?.id);
            const to = order.indexOf(next.id);
            const reverse = back || (to >= 0 && (from < 0 || from > to) && current?.id !== 'authPage');
            current = next;
            activeSlide?.cancel();
            activeSlide = slide(next, reverse ? -1 : 1, 84);
        });
        for (const page of pages) observer.observe(page, { attributes: true, attributeFilter: ['style'] });
        reducedMotion.addEventListener?.('change', () => activeSlide?.cancel());
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', connectMotion, { once: true });
    else queueMicrotask(connectMotion);
    window.PetCareExperience = { updatePet, previewPet, updateSummary, hidePasswords, icon, slide };
})();
