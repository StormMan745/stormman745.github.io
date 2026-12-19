// Only an explicit link click sends the search text to an external site.
const PetCareShops = (() => {
    const marketplace = 'Маркетплейс', supermarket = 'Супермаркет';
    const stores = [
        { id: 'ozon', name: 'Ozon', aliases: 'озон озонру', kind: marketplace, icon: 'O', url: 'https://www.ozon.ru/category/tovary-dlya-zhivotnyh-12300/', search: ['/search/', 'text'], samples: [
            ['Корм для собак', '/category/korm-dlya-sobak-12302/'],
            ['Корм для кошек', '/category/korm-dlya-koshek-12348/'],
            ['Туалеты и наполнители', '/category/tualety-12365/'],
            ['Игрушки для кошек', '/category/igrushki-dlya-koshek-12359/'],
            ['Переноски для кошек', '/category/perenoski-dlya-koshek-34579/'],
            ['Аквариумы', '/category/akvariumy-12447/']
        ] },
        { id: 'wildberries', name: 'Wildberries', aliases: 'вайлдберрис вайлдберриз вайлдберис валберис валдберис вб wb', kind: marketplace, icon: 'WB', url: 'https://www.wildberries.ru/catalog/tovary-dlya-zhivotnyh', search: ['/catalog/0/search.aspx', 'search'], samples: [
            ['Корм для собак', '/catalog/aksessuary/tovary-dlya-zhivotnyh/korm-dlya-zhivotnyh'],
            ['Корм для кошек', '/catalog/tovary-dlya-zhivotnyh/dlya-koshek/korm-i-lakomstva'],
            ['Туалеты и наполнители', '/catalog/tovary-dlya-zhivotnyh/dlya-koshek/lotki-i-napolniteli'],
            ['Игрушки для кошек', '/catalog/tags/igrushki-dlja-zhivotnyh-koshek'],
            ['Товары для перевозки кошек', '/catalog/tovary-dlya-zhivotnyh/dlya-koshek/transportirovka'],
            ['Одежда для собак', '/catalog/asksseuary/tovary-dlya-zhivotnyh/odezhda']
        ] },
        { id: 'yandex-market', name: 'Яндекс Маркет', aliases: 'яндексмаркет ямаркет yandex market yandexmarket', kind: marketplace, icon: 'Я', url: 'https://market.yandex.ru/category/tovary-dlya-zhivotnykh', search: ['/search', 'text'], samples: [
            ['Корм для собак', '/category/korm-dlya-sobak'],
            ['Корм для кошек', '/category/korm-dlya-koshek'],
            ['Наполнители для кошачьих туалетов', '/category/napolniteli-dlya-koshachego-tualeta'],
            ['Игрушки для кошек', '/category/igrushki-dlya-koshek'],
            ['Переноски для кошек', '/category/perenoski-dlya-koshek'],
            ['Миски, кормушки и поилки', '/catalog--miski-kormushki-i-poilki-dlia-sobak/62857/list']
        ] },
        { id: 'megamarket', name: 'Мегамаркет', aliases: 'мега маркет сбермегамаркет megamarket', kind: marketplace, url: 'https://megamarket.ru/catalog/zootovary/', samples: [
            ['Корм для собак', '/catalog/korma-dlya-sobak/'],
            ['Корм для кошек', '/catalog/korma-dlya-koshek/'],
            ['Наполнители для кошачьих туалетов', '/catalog/napolniteli-dlya-koshachego-tualeta/'],
            ['Игрушки для кошек', '/catalog/igrushki-dlya-koshek/'],
            ['Переноски для кошек', '/catalog/perenoski-dlya-koshek/'],
            ['Гигиена и уход', '/catalog/gigiena-i-uhod-dlya-zhivotnyh/']
        ] },
        { id: 'four-paws', name: 'Четыре Лапы', aliases: '4 лапы 4лапы 4lapy', branches: true, icon: '🐾', url: 'https://4lapy.ru/catalog/', samples: [
            ['Корм для собак', '/catalog/sobaki/korm-sobaki/'], ['Ошейники и поводки', '/catalog/sobaki/namordniki-osheyniki-povodki/'], ['Наполнитель для кошек', '/catalog/koshki/napolniteli-koshki/']] },
        { id: 'lemurrr', name: 'Ле’Муррр', aliases: 'лемур лемуррр lemurrr', branches: true, icon: '🐈', url: 'https://lemurrr.ru/catalog', search: ['/search/', 'qs'], samples: [
            ['Игрушки для собак', '/catalog/dog/toys'], ['Корм для кошек', '/catalog/cat/food-nutrition'], ['Лакомства', '/catalog/food-nutrition/treats']] },
        { id: 'zoozavr', name: 'Зоозавр', aliases: 'zoozavr детский мир детмир', branches: true, icon: '🦖', url: 'https://zoozavr.ru/', samples: [
            ['Лежанки для собак', '/catalog/index/name/dog_beds/'], ['Когтеточки', '/catalog/index/name/scratching_cats/'], ['Корм для экзотических птиц', '/catalog/index/name/full_feed_for_exotic_birds/']] },
        { id: 'bethowen', name: 'Бетховен', aliases: 'bethowen beethoven', branches: true, url: 'https://www.bethowen.ru/catalogue/', samples: [
            ['Корм для собак', '/catalogue/dogs/korma/'],
            ['Игрушки для кошек', '/catalogue/cats/igrushki/'],
            ['Косметика и уход за собаками', '/catalogue/dogs/kosmetika-i-ukhod/']
        ] },
        { id: 'petshop', name: 'Petshop.ru', aliases: 'петшоп пет шоп пэтшоп', branches: true, url: 'https://www.petshop.ru/', samples: [
            ['Корм для собак', '/catalog/dogs/food'],
            ['Лакомства для кошек', '/catalog/cats/lakomstva'],
            ['Наполнители и туалеты', '/catalog/cats/napolniteli-i-tualety']
        ] },
        { id: 'zoopt', name: 'ЗооОптТорг', aliases: 'зоо опт торг zoopt', branches: true, url: 'https://zoopt.ru/', samples: [
            ['Корм для собак', '/catalog/tovary_dlya_sobak/korm_dlya_sobak/'],
            ['Миски для собак', '/catalog/tovary_dlya_sobak/miski_i_poilki/miski_dlya_sobak/'],
            ['Ошейники, поводки и шлейки', '/catalog/tovary_dlya_sobak/osheyniki_povodki_i_shleyki/']
        ] },
        { id: 'dinozavrik', name: 'Динозаврик', aliases: 'dinozavrik', branches: true, url: 'https://dinozavrik.ru/catalog', search: ['/search', 'query'], samples: [
            ['Корм для грызунов', '/search?query=%D0%BA%D0%BE%D1%80%D0%BC%20%D0%B4%D0%BB%D1%8F%20%D0%B3%D1%80%D1%8B%D0%B7%D1%83%D0%BD%D0%BE%D0%B2'],
            ['Товары для птиц', '/catalog/pticy'],
            ['Средства гигиены', '/search?query=%D0%B3%D0%B8%D0%B3%D0%B8%D0%B5%D0%BD%D0%B0']
        ] },
        { id: 'staraya-ferma', name: 'Старая Ферма', aliases: 'dogeat стараяферма', url: 'https://www.dogeat.ru/', samples: [
            ['Сухой корм для собак', '/catalog/korm/dlya-sobak/suhoy/'],
            ['Влажный корм для кошек', '/catalog/korm/dlya-koshek/pauchi/'],
            ['Лакомства', '/catalog/lakomstva/']
        ] },
        { id: 'zoopassage', name: 'ЗооПассаж', aliases: 'зоо пассаж zoopassage', branches: true, url: 'https://zoopassage.ru/catalog/', search: ['/search/index.php', 'q'], samples: [
            ['Сухой корм для собак', '/catalog/sobaki/korma/sukhie_povsednevnye/'],
            ['Поводки для собак', '/catalog/sobaki/aksessuary/povodki/'],
            ['Игрушки для дрессировки', '/catalog/sobaki/dressirovka_i_povedenie/igrushki_dlya_dressirovki/']
        ] },
        { id: 'lubimchik', name: 'Любимчик', aliases: 'lubimchik', branches: true, url: 'https://www.lubimchik.ru/', search: ['/catalog/', 'query'], samples: [
            ['Сухой корм для собак', '/sukhoy-korm-dlya-sobak/'],
            ['Наполнители и туалеты', '/napolniteli-i-tualety-dlya-koshek/'],
            ['Игрушки для собак', '/igrushki-dlya-sobak/']
        ] },
        { id: 'mokryi-nos', name: 'Мокрый Нос', aliases: 'мокрыйнос mokryinos', branches: true, url: 'https://mokryinos.ru/', samples: [
            ['Сухой корм для собак', '/catalog/sobaki/korma_sukhie'],
            ['Игрушки для кошек', '/catalog/koshki/igrushki'],
            ['Товары для грызунов', '/catalog/gryzuny_khorki']
        ] },
        { id: 'aqua-logo', name: 'Аква Лого', aliases: 'аквалого aqua logo aqua shop', branches: true, icon: '🐠', url: 'https://www.aqua-shop.ru/catalog.php', samples: [
            ['Аквариумы и тумбы', '/akvariumy_i_tumbyu/'],
            ['Корм для рыб', '/fresh/kormlenie/'],
            ['Фильтры и оборудование', '/fresh/filtratsiya/']
        ] },
        { id: 'groom-mir', name: 'Грум-Мир', aliases: 'грум мир грумир groom mir груминг', url: 'https://www.groom-mir.ru/katalog/', samples: [
            ['Ножницы для груминга', '/katalog/nozhnicy-dlya-gruminga/'],
            ['Машинки для стрижки', '/katalog/mashinki-dlya-strizhki/'],
            ['Расчёски', '/katalog/instrumenty/rascheska/']
        ] },
        { id: 'vkusvill', name: 'ВкусВилл', aliases: 'кусьвилл вкус вилл vkusvill', kind: supermarket, url: 'https://vkusvill.ru/goods/tovary-dlya-zhivotnykh/', samples: [
            ['Для кошек', '/goods/tovary-dlya-zhivotnykh/dlya-koshek/'],
            ['Для собак', '/goods/tovary-dlya-zhivotnykh/dlya-sobak/'],
            ['Лакомства для собак', '/goods/tovary-dlya-zhivotnykh/dlya-sobak/lakomstva-dlya-sobak/']
        ] },
        { id: 'lenta', name: 'Лента', aliases: 'lenta', kind: supermarket, url: 'https://lenta.com/catalog/tovary-dlya-zhivotnyh-18134/', samples: [
            ['Товары для собак', '/catalog/tovary-dlya-sobak-211026123/'],
            ['Лакомства для собак', '/catalog/lakomstva-201000025/'],
            ['Наполнители для кошек', '/catalog/napolniteli-201000111/']
        ] },
        { id: 'metro', name: 'METRO', aliases: 'метро метро кэш энд керри', kind: supermarket, url: 'https://online.metro-cc.ru/category/tovary-dlja-zhivotnyh', samples: [
            ['Корма для собак', '/category/tovary-dlja-zhivotnyh/korma-i-lakomstva-dlya-sobak'], ['Аксессуары и уход', '/category/tovary-dlja-zhivotnyh/aksessuary-i-ukhod-za-zhivotnymi']] },
        { id: 'perekrestok', name: 'Перекрёсток', aliases: 'perekrestok', kind: supermarket, url: 'https://www.perekrestok.ru/catalog/zootovary--268C47048', samples: [
            ['Для кошек', '/catalog/dlya-koshek--268C47049'],
            ['Для собак', '/catalog/dlya-sobak--268C47050'],
            ['Гигиена', '/catalog/gigiena--268C47065']
        ] },
        { id: 'zapovednik', name: 'Заповедник', area: 'Екатеринбург, Красноярск', aliases: 'zapovednik урал свердловская область', branches: true, url: 'https://zapovednik96.ru/catalog/', samples: [
            ['Корм для собак', '/catalog/tovary_dlya_sobak/korm_dlya_sobak/'],
            ['Игрушки для собак', '/catalog/tovary_dlya_sobak/igrushki_dlya_sobak/'],
            ['Переноски для кошек', '/catalog/tovary_dlya_koshek/perenoski_dlya_koshek/']
        ] },
        { id: 'vetna', name: 'Ветна', area: 'Уфа, Тюмень, Краснодар', aliases: 'vetna башкирия башкортостан тюмени', branches: true, url: 'https://vetna.info/', search: ['/search/', 'q'], samples: [
            ['Корм для собак', '/catalog/korma_4/'],
            ['Груминг и уход', '/catalog/gruming_kosmetika_i_ukhod_1/'],
            ['Игрушки для собак', '/catalog/igrushki_1/']
        ] },
        { id: 'zoolife', name: 'ЗооЛайф', area: 'Челябинск', aliases: 'зоо лайф zoolife', branches: true, url: 'https://zoolife174.ru/', search: ['/catalog/', 'q'], samples: [
            ['Сухой корм для собак', '/catalog/sobaki/sukhie_korma1/'],
            ['Наполнители', '/catalog/koshki/napolniteli/'],
            ['Товары для птиц', '/catalog/prochie_pitomtsy/ptitsy/']
        ] },
        { id: 'zebra74', name: 'Zebra', area: 'Челябинск', aliases: 'зебра зебра74 zebra74', url: 'https://www.zebra74.ru/', search: ['/search', 'q'], samples: [
            ['Сухие корма', '/catalog/category/suhije-korma-1'],
            ['Миски и кормушки', '/catalog/category/miski-i-kontejnery'],
            ['Гигиена и уход', '/catalog/category/gigijena-i-uhod']
        ] },
        { id: 'zverushka', name: 'ЗверУшка', area: 'Новосибирск', aliases: 'зверушка зверюшка новосиб zoo54', branches: true, url: 'https://zoo54.ru/', samples: [
            ['Сухой корм для собак', '/group/dlja-sobak/suhoj-korm'],
            ['Сухой корм для кошек', '/group/dlja-koshek/suhoj-korm'],
            ['Лакомства для собак', '/group/dlja-sobak/vitaminnye-lakomstva']
        ] },
        { id: 'gorod-zoo', name: 'Город ZOO', area: 'Томск', aliases: 'город зоо gorod zoo', branches: true, url: 'https://www.gorod-zoo.su/', search: ['/search', 'q'], samples: [
            ['Корм для кошек', '/collection/korma-dlya-koshek'],
            ['Игрушки для собак', '/collection/igrushki-dlya-sobak'],
            ['Аксессуары', '/collection/aksessuary']
        ] },
        { id: 'planeta-zoo', name: 'Планета Zoo', area: 'Томск, Северск', aliases: 'планетазоо планета зоо planetazoo', url: 'https://planetazoo.tomsk.ru/', search: ['/catalog', 'search'], samples: [
            ['Сухой корм для собак', '/sobaki/suhie-korma'],
            ['Лакомства для кошек', '/koshki/lakomstva'],
            ['Наполнители', '/koshki/napolniteli']
        ] },
        { id: 'zookurazh', name: 'Зоокураж', area: 'Красноярск', aliases: 'зоо кураж zookurazh', branches: true, url: 'https://zookurazh.ru/', search: ['/search/', 'query'], samples: [
            ['Сухой корм для кошек', '/category/dlya-koshek-i-kotyat/sukhie-korma-dlya-koshek/'],
            ['Игрушки для кошек', '/category/dlya-koshek-i-kotyat/igrushki/'],
            ['Переноски для кошек', '/category/dlya-koshek-i-kotyat/transportirovka-perenoski/']
        ] },
        { id: 'smart-pet-store', name: 'Smart Pet Store', area: 'Иркутск', aliases: 'смарт пет стор smartpetstore', url: 'https://smartpetstore.ru/', search: ['/search/', 'q'], samples: [
            ['Корм для собак', '/c/korm-dlya-sobak/'],
            ['Лакомства для собак', '/c/lakomstva-dlya-sobak/'],
            ['Аксессуары для собак', '/c/aksessuaryi-dlya-sobak/']
        ] },
        { id: 'zooslon', name: 'ЗооСлон', area: 'Хабаровск', aliases: 'зоо слон zooslon', branches: true, url: 'https://zooslon.ru/', search: ['/catalog/', 'q'], samples: [
            ['Корм для кошек', '/catalog/koshki/korm/'],
            ['Игрушки для собак', '/catalog/sobaki/igrushki_3/'],
            ['Средства для ухода за собакой', '/catalog/sobaki/sredstva_po_ukhodu_za_sobakoy/']
        ] },
        { id: 'million-druzei', name: 'Миллион друзей', area: 'Хабаровск', aliases: 'million druzei zoomagazin27', branches: true, url: 'https://zoomagazin27.ru/', search: ['/catalog/', 'q'], samples: [
            ['Сухой корм для собак', '/catalog/sobaki/korma_lakomstva/sukhie_korma_dlya_sobak/'],
            ['Лакомства для собак', '/catalog/sobaki/korma_lakomstva/lakomstva_dlya_sobak/'],
            ['Наполнители и туалеты', '/catalog/koshki/napolniteli_tualety/']
        ] },
        { id: 'khabsobaka', name: 'Хабсобака', area: 'Хабаровск', aliases: 'хаб собака khabsobaka', url: 'https://www.khabsobaka.ru/', samples: [
            ['Сухие корма', '/shop/eda/sukhie-korma-povsednevnye/'],
            ['Ошейники и поводки', '/shop/amunitsiya/osheyniki-i-povodki/'],
            ['Амуниция', '/shop/amunitsiya/']
        ] },
        { id: 'aqua-terrarium', name: 'Аква Террариум', area: 'Пермь', aliases: 'акватеррариум перми zoo perm', branches: true, url: 'https://zoo-perm.ru/', samples: [
            ['Аквариумы', '/category/dlya-ryb/akvariumy/'],
            ['Террариумы', '/category/dlya-reptilij/terrariumy/'],
            ['Фильтры для аквариумов', '/category/dlya-ryb/filtry-dlya-akvariumov/']
        ] },
        { id: 'korm-drugu', name: 'Корм Другу', area: 'Ростов-на-Дону', aliases: 'kormdrugu ростов дон', url: 'https://korm-drugu.ru/', samples: [
            ['Сухой корм для собак', '/catalog-zoo/zootovary-sobachkam/korm-sukhoj.html'],
            ['Сухой корм для кошек', '/catalog-zoo/zootovary-koshechkam/korm-sukhoj-1.html'],
            ['Лакомства для собак', '/catalog-zoo/zootovary-sobachkam/lakomstva-i-vitaminy.html']
        ] },
    ];
    const branchStores = stores.filter(store => store.branches);
    const byId = id => document.getElementById(id);
    const category = store => store.kind || 'Зоомагазин';
    const normalize = value => value.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
    const cards = new Map(), products = new Map();
    const icon = name => window.PetCareExperience.icon(name);
    let keywords, favoritesOnly = false;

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
    function badge(store) {
        const mark = element('span', store.icon || store.name.charAt(0), 'shop-icon');
        mark.setAttribute('aria-hidden', 'true');
        if (store.id === 'four-paws') mark.replaceChildren(icon('pet'));
        return mark;
    }

    function tile(store, content) {
        const wrapper = element('div', '', 'shop-tile');
        wrapper.dataset.brand = store.id;
        const favorite = element('button', '', 'shop-heart');
        favorite.type = 'button';
        favorite.setAttribute('aria-label', 'Магазин «' + store.name + '» в избранном');
        favorite.append(icon('favorite'));
        favorite.addEventListener('click', () => toggleFavorite(store.id, favorite));
        wrapper.append(content, favorite);
        return wrapper;
    }

    async function toggleFavorite(id, button) {
        const uid = activeUserId;
        if (!uid) return;
        const old = appData.preferences?.favoriteShops || {};
        const next = {...old};
        if (next[id]) delete next[id];
        else next[id] = true;
        appData.preferences = {...appData.preferences, favoriteShops: next};
        byId('shopError').hidden = true;
        render();
        if (!button.isConnected) byId('shopFavorites').focus({preventScroll:true});
        try {
            await saveData();
        } catch {
            if (activeUserId !== uid || appData.preferences?.favoriteShops !== next) return;
            appData.preferences.favoriteShops = old;
            render();
            byId('shopError').hidden = false;
            byId('shopError').textContent = 'Не удалось сохранить избранное. Проверьте свободное место и попробуйте ещё раз.';
        }
    }

    function storeCard(store) {
        const card = element('details', '', 'shop-card');
        card.setAttribute('name', 'shop-directory');
        card.dataset.shop = store.id;
        const summary = element('summary');
        const copy = element('span', '', 'shop-description');
        copy.append(element('strong', store.name), element('small', [category(store), store.area].filter(Boolean).join(' · ')));
        const arrow = icon('down');
        arrow.classList.add('shop-chevron');
        summary.append(badge(store), copy, arrow);
        const body = element('div', '', 'shop-body'), list = element('ul');
        for (const [name, path] of store.samples) {
            const row = element('li');
            row.append(link(name + ' ↗', new URL(path, store.url).href));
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
        body.append(element('h4', 'Категории товаров'), list, actions,
            element('small', 'Цены, наличие и оформление заказа — на сайте продавца.'));
        card.append(summary, body);
        return tile(store, card);
    }

    function productResult(store) {
        const result = link('', store.url, 'shop-search-result');
        const copy = element('span', '', 'shop-description');
        copy.append(element('strong', store.name),
            element('small', [store.area, store.search ? 'Поиск в магазине' : 'Через Яндекс по сайту'].filter(Boolean).join(' · ')));
        result.append(badge(store), copy, icon('external'));
        return tile(store, result);
    }

    function suggestions() {
        const animal = appData.pet?.animal;
        const type = {'🐶':'собак','🐕':'щенков','🐱':'кошек','🐰':'кроликов','🐹':'хомяков',
            '🐦':'птиц','🦜':'попугаев','🐠':'рыб','🐢':'черепах'}[animal] || 'животных';
        const names = ['🐠','🐢'].includes(animal)
            ? ['Корм', animal === '🐠' ? 'Аквариум' : 'Террариум', 'Фильтр', 'Грунт']
            : ['Корм', 'Игрушки', 'Лакомства', ...(['🐶','🐕'].includes(animal) ? ['Поводок'] :
                animal === '🐱' ? ['Наполнитель'] : ['Поилка'])];
        byId('shopSuggestions').replaceChildren(...names.map(name => {
            const button = element('button', name);
            button.type = 'button';
            const query = name + ' для ' + type;
            button.title = query;
            button.addEventListener('click', () => {
                byId('shopSearch').value = query;
                render();
            });
            return button;
        }));
    }

    function render() {
        const query = byId('shopSearch').value.trim(), product = byId('shopModeProduct').checked;
        const tokens = normalize(query).split(' ').filter(Boolean);
        const type = byId('shopType').value;
        const saved = appData.preferences?.favoriteShops || {};
        const count = stores.filter(store => saved[store.id]).length;
        const matches = stores.filter((store, i) => {
            if (favoritesOnly && !saved[store.id]) return false;
            if (type === 'branches' ? !store.branches : type && type !== category(store)) return false;
            return product ? !!query : tokens.every(token => keywords[i].includes(token));
        });
        if (product) matches.sort((a,b) => Number(!!b.search) - Number(!!a.search));
        const cache = product ? products : cards;
        const nodes = matches.map(store => {
            if (!cache.has(store.id)) cache.set(store.id, product ? productResult(store) : storeCard(store));
            const node = cache.get(store.id);
            if (product) node.firstElementChild.href = searchUrl(store, query);
            const heart = node.lastElementChild;
            heart.setAttribute('aria-pressed', String(!!saved[store.id]));
            heart.title = saved[store.id] ? 'Убрать из избранного' : 'В избранное';
            return node;
        });
        const results = byId('shopResults');
        results.classList.toggle('shop-product-results', product);
        if (results.children.length !== nodes.length || nodes.some((node, i) => results.children[i] !== node)) {
            const visible = new Set(nodes);
            for (const card of results.querySelectorAll('.shop-card[open]')) {
                if (!visible.has(card.parentElement)) card.open = false;
            }
            results.replaceChildren(...nodes);
        }
        byId('shopSearch').placeholder = product ? 'Товар или марка корма' : 'Магазин или город';
        byId('shopSearchLabel').textContent = byId('shopSearch').placeholder;
        byId('shopClear').hidden = !byId('shopSearch').value;
        byId('shopSuggestions').hidden = !product;
        byId('shopFavorites').setAttribute('aria-pressed', String(favoritesOnly));
        byId('shopFavoriteCount').hidden = !count;
        byId('shopFavoriteCount').textContent = count;
        byId('shopListTitle').textContent = product ? 'Где искать' : favoritesOnly ? 'Избранное' : query || type ? 'Найдено' : 'Каталог';
        byId('shopMatchCount').textContent = product && !query ? '' : nodes.length;
        byId('shopEmpty').hidden = !!nodes.length;
        if (!nodes.length) {
            const first = favoritesOnly && !count;
            const prompt = product && !query && !first;
            byId('shopEmptyTitle').textContent = first ? 'Избранное пока пусто' : prompt ? 'Какой товар ищем?' : 'Магазины не найдены';
            byId('shopEmptyText').textContent = first ? 'Нажмите на сердечко рядом с магазином, чтобы сохранить его здесь.' :
                prompt ? 'Введите название или выберите подсказку. Затем откройте поиск у нужного продавца.' :
                'Попробуйте другое название или сбросьте фильтры.';
            byId('shopReset').hidden = prompt;
        }
        const more = byId('shopSearchWeb');
        more.hidden = !query;
        if (!more.hidden) more.href = searchUrl(null, query);
        else more.removeAttribute('href');
    }
    function reset() {
        favoritesOnly = false;
        byId('shopModeStore').checked = true;
        byId('shopType').value = '';
        byId('shopSearch').value = '';
        byId('shopError').hidden = true;
        for (const item of cards.values()) item.firstElementChild.open = false;
    }
    function open({ shop, foodQuery, keepSearch }) {
        if (!keywords) {
            keywords = stores.map(store => normalize([store.name, store.aliases, store.area, new URL(store.url).hostname,
                category(store), ...store.samples.map(([name]) => name)].join(' ')));
            byId('shopSearch').addEventListener('input', render);
            byId('shopSearchModes').addEventListener('change', render);
            byId('shopType').addEventListener('change', render);
            byId('shopFavorites').addEventListener('click', () => {
                favoritesOnly = !favoritesOnly;
                render();
            });
            byId('shopClear').addEventListener('click', () => {
                byId('shopSearch').value = '';
                render();
                byId('shopSearch').focus();
            });
            byId('shopReset').addEventListener('click', () => {
                reset();
                render();
                byId('shopSearch').focus();
            });
            window.addEventListener('petcare:data-changed', () => {
                if (activeUserId && byId('shopsPage').offsetParent) render();
            });
            window.addEventListener('petcare:account-reset', () => {
                reset();
                cards.clear();
                products.clear();
                byId('shopResults').replaceChildren();
                byId('shopSuggestions').replaceChildren();
                byId('shopSearchWeb').removeAttribute('href');
                byId('shopFavoriteCount').textContent = '';
            });
        }
        suggestions();
        if (!keepSearch) {
            reset();
            byId(foodQuery && shop === undefined ? 'shopModeProduct' : 'shopModeStore').checked = true;
            byId('shopSearch').value = shop === undefined ? foodQuery || '' : '';
        }
        render();
        if (shop) {
            const card = cards.get(shop)?.firstElementChild;
            if (card) { card.open = true; card.querySelector('summary').focus(); }
        }
    }
    return { branchStores, open };
})();
