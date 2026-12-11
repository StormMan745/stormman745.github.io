// Only an explicit link click sends the search text to an external site.
const PetCareShops = (() => {
    const marketplace = 'Маркетплейс', supermarket = 'Супермаркет';
    const stores = [
        { id: 'ozon', name: 'Ozon', aliases: 'озон озонру', kind: marketplace, icon: 'O', url: 'https://www.ozon.ru/category/tovary-dlya-zhivotnyh-12300/', search: ['/search/', 'text'], samples: ['Корм для собак и кошек', 'Переноски', 'Товары для аквариума'] },
        { id: 'wildberries', name: 'Wildberries', aliases: 'вайлдберрис вайлдберриз вайлдберис валберис валдберис вб wb', kind: marketplace, icon: 'WB', url: 'https://www.wildberries.ru/catalog/tovary-dlya-zhivotnyh', search: ['/catalog/0/search.aspx', 'search'], samples: ['Корма', 'Одежда для собак', 'Игрушки для кошек'] },
        { id: 'yandex-market', name: 'Яндекс Маркет', aliases: 'яндексмаркет ямаркет yandex market yandexmarket', kind: marketplace, icon: 'Я', url: 'https://market.yandex.ru/catalog--tovary-dlya-zhivotnykh/54496/list', search: ['/search', 'text'], samples: ['Корма', 'Наполнители', 'Поилки и кормушки'] },
        { id: 'megamarket', name: 'Мегамаркет', aliases: 'мега маркет сбермегамаркет megamarket', kind: marketplace, url: 'https://megamarket.ru/catalog/zootovary/', samples: ['Корма', 'Гигиена и уход', 'Товары для собак'] },
        { id: 'four-paws', name: 'Четыре Лапы', aliases: '4 лапы 4лапы 4lapy', branches: true, icon: '🐾', url: 'https://4lapy.ru/catalog/', samples: [
            ['Корм для собак', '/catalog/sobaki/korm-sobaki/'], ['Ошейники и поводки', '/catalog/sobaki/namordniki-osheyniki-povodki/'], ['Наполнитель для кошек', '/catalog/koshki/napolniteli-koshki/']] },
        { id: 'lemurrr', name: 'Ле’Муррр', aliases: 'лемур лемуррр lemurrr', branches: true, icon: '🐈', url: 'https://lemurrr.ru/catalog', search: ['/search/', 'qs'], samples: [
            ['Игрушки для собак', '/catalog/dog/toys'], ['Корм для кошек', '/catalog/cat/food-nutrition'], ['Лакомства', '/catalog/food-nutrition/treats']] },
        { id: 'zoozavr', name: 'Зоозавр', aliases: 'zoozavr детский мир детмир', branches: true, icon: '🦖', url: 'https://zoozavr.ru/', samples: [
            ['Лежанки для собак', '/catalog/index/name/dog_beds/'], ['Когтеточки', '/catalog/index/name/scratching_cats/'], ['Корм для экзотических птиц', '/catalog/index/name/full_feed_for_exotic_birds/']] },
        { id: 'bethowen', name: 'Бетховен', aliases: 'bethowen beethoven', branches: true, url: 'https://www.bethowen.ru/catalogue/', samples: ['Корма', 'Игрушки', 'Товары для ухода'] },
        { id: 'petshop', name: 'Petshop.ru', aliases: 'петшоп пет шоп пэтшоп', branches: true, url: 'https://www.petshop.ru/', samples: ['Корм для кошек и собак', 'Лакомства', 'Наполнители'] },
        { id: 'zoopt', name: 'ЗооОптТорг', aliases: 'зоо опт торг zoopt', branches: true, url: 'https://zoopt.ru/', samples: ['Корма', 'Миски', 'Амуниция'] },
        { id: 'dinozavrik', name: 'Динозаврик', aliases: 'dinozavrik', branches: true, url: 'https://dinozavrik.ru/catalog', search: ['/search', 'query'], samples: ['Корм для грызунов', 'Товары для птиц', 'Гигиена'] },
        { id: 'staraya-ferma', name: 'Старая Ферма', aliases: 'dogeat стараяферма', url: 'https://www.dogeat.ru/', samples: ['Сухой корм', 'Влажный корм', 'Лакомства'] },
        { id: 'zoopassage', name: 'ЗооПассаж', aliases: 'зоо пассаж zoopassage', branches: true, url: 'https://zoopassage.ru/catalog/', search: ['/search/index.php', 'q'], samples: ['Корма', 'Поводки', 'Игрушки'] },
        { id: 'lubimchik', name: 'Любимчик', aliases: 'lubimchik', branches: true, url: 'https://www.lubimchik.ru/', search: ['/catalog/', 'query'], samples: ['Корм', 'Наполнители', 'Аксессуары'] },
        { id: 'zoo-galereya', name: 'Зоогалерея', aliases: 'зоо галерея zoo galereya', url: 'https://zoo-galereya.ru/', samples: ['Корм для собак', 'Корм для кошек', 'Лакомства'] },
        { id: 'mokryi-nos', name: 'Мокрый Нос', aliases: 'мокрыйнос mokryinos', branches: true, url: 'https://mokryinos.ru/', samples: ['Корма', 'Игрушки', 'Товары для грызунов'] },
        { id: 'aqua-logo', name: 'Аква Лого', aliases: 'аквалого aqua logo aqua shop', branches: true, icon: '🐠', url: 'https://www.aqua-shop.ru/catalog.php', samples: ['Аквариумы', 'Корм для рыб', 'Фильтры и оборудование'] },
        { id: 'groom-mir', name: 'Грум-Мир', aliases: 'грум мир грумир groom mir груминг', url: 'https://www.groom-mir.ru/katalog/', samples: ['Ножницы для груминга', 'Машинки для стрижки', 'Щётки и расчёски'] },
        { id: 'vkusvill', name: 'ВкусВилл', aliases: 'кусьвилл вкус вилл vkusvill', kind: supermarket, url: 'https://vkusvill.ru/goods/tovary-dlya-zhivotnykh/', samples: ['Корм для кошек', 'Корм для собак', 'Лакомства'] },
        { id: 'lenta', name: 'Лента', aliases: 'lenta', kind: supermarket, url: 'https://lenta.com/catalog/tovary-dlya-zhivotnyh-18134/', samples: ['Корма', 'Лакомства', 'Наполнители'] }
    ];
    const branchStores = stores.filter(store => store.branches);
    const byId = id => document.getElementById(id);
    const category = store => store.kind || 'Зоомагазин';
    const sampleName = sample => Array.isArray(sample) ? sample[0] : sample;
    const normalize = value => value.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
    const keywords = stores.map(store => normalize([store.name, store.aliases, new URL(store.url).hostname, category(store), ...store.samples.map(sampleName)].join(' ')));
    let initialized = false;

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }
    function link(text, href, className) {
        const node = element('a', text, className);
        node.href = href;
        node.target = '_blank';
        node.rel = 'noopener noreferrer';
        return node;
    }
    function searchUrl(store, query) {
        if (store?.search) {
            const [pathname, parameter] = store.search;
            const url = new URL(pathname, store.url);
            url.searchParams.set(parameter, query);
            return url.href;
        }
        const url = new URL('https://yandex.ru/search/');
        url.searchParams.set('text', store ? query + ' site:' + new URL(store.url).hostname : 'зоотовары ' + query);
        return url.href;
    }
    function storeCard(store) {
        const card = element('details', '', 'shop-card');
        card.setAttribute('name', 'shop-directory');
        card.dataset.shop = store.id;
        const summary = element('summary');
        const icon = element('span', store.icon || store.name.charAt(0), 'shop-icon');
        icon.setAttribute('aria-hidden', 'true');
        const copy = element('span', '', 'shop-description');
        copy.append(element('strong', store.name), element('small', category(store) + ' · ' + store.samples.map(sampleName).join(', ')));
        const arrow = element('span', '⌄', 'shop-chevron');
        arrow.setAttribute('aria-hidden', 'true');
        summary.append(icon, copy, arrow);
        const body = element('div', '', 'shop-body'), list = element('ul');
        for (const sample of store.samples) {
            const row = element('li');
            if (Array.isArray(sample)) row.append(link(sample[0] + ' ↗', new URL(sample[1], store.url).href));
            else row.append(element('span', sample, 'shop-sample'));
            list.append(row);
        }
        const actions = element('div', '', 'shop-actions');
        actions.append(link('Заказать на сайте ↗', store.url, 'shop-order'));
        if (store.branches) {
            const button = element('button', 'Найти филиал', 'clinic-button');
            button.type = 'button';
            button.dataset.pcClick = 'shops-map';
            actions.append(button);
        }
        body.append(element('h4', 'Примерный ассортимент'), list, actions);
        card.append(summary, body);
        return card;
    }
    function render() {
        const query = byId('shopSearch').value.trim(), product = byId('shopModeProduct').checked;
        const tokens = normalize(query).split(' ').filter(Boolean);
        const nodes = [];
        for (const [i, store] of stores.entries()) {
            if (product && query) {
                const result = link('', searchUrl(store, query), 'shop-search-result');
                result.append(element('strong', store.name), element('small', store.search ? 'Поиск в магазине ↗' : 'По сайту через Яндекс ↗'));
                nodes.push(result);
            } else if (!product && tokens.every(token => keywords[i].includes(token))) nodes.push(storeCard(store));
        }
        const results = byId('shopResults');
        results.classList.toggle('shop-product-results', product);
        results.replaceChildren(...nodes);
        byId('shopSearch').placeholder = product ? 'Например, когтеточка или название корма' : 'Например, Озон или зоомагазин';
        byId('shopSearchLabel').textContent = product ? 'Название товара' : 'Название или тип магазина';
        byId('shopMatchCount').textContent = product ? (query ? 'Выберите, где искать этот товар' : 'Введите название товара, чтобы выбрать продавца.') :
            (nodes.length ? 'Магазинов в списке: ' + nodes.length : 'Такого магазина в каталоге пока нет.');
        const more = byId('shopSearchWeb');
        more.hidden = !query;
        if (query) more.href = searchUrl(null, query);
        else more.removeAttribute('href');
    }
    function open({ shop, foodQuery, keepSearch }) {
        if (!initialized) {
            initialized = true;
            byId('shopSearch').addEventListener('input', render);
            byId('shopSearchModes').addEventListener('change', render);
            window.addEventListener('petcare:account-reset', () => {
                byId('shopModeStore').checked = true;
                byId('shopSearch').value = '';
                render();
            });
        }
        if (!keepSearch) {
            byId(foodQuery && shop === undefined ? 'shopModeProduct' : 'shopModeStore').checked = true;
            byId('shopSearch').value = shop === undefined ? foodQuery || '' : '';
            render();
        }
        if (shop) {
            const card = [...byId('shopResults').children].find(node => node.dataset.shop === shop);
            if (card) { card.open = true; card.querySelector('summary').focus(); }
        }
    }
    return { branchStores, open };
})();
