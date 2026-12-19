const assert = require('node:assert/strict');

module.exports = async ({ page, context, profiles, uid, other, session, setAvailable }) => {
    const nav = page.locator('.bottom-menu');
    const shops = page.locator('#shopsPage');
    const card = shops.locator('[data-shop="zoozavr"]');
    await context.route('https://yandex.ru/map-widget/v1/**', route =>
        route.fulfill({ contentType: 'text/html', body: '<html lang="ru">Карта</html>' }));
    await context.setGeolocation({ latitude: 55.75, longitude: 37.61, accuracy: 10 });
    await context.grantPermissions(['geolocation']);

    await nav.getByRole('link', { name: 'Магазины' }).click();
    await shops.waitFor();
    assert(await shops.isVisible());
    assert(await shops.locator('#shopFoodPanel').isHidden());
    const search = shops.getByRole('searchbox');
    const cards = shops.locator('.shop-card');
    const count = await cards.count();
    assert(count >= 30);
    const type = shops.locator('#shopType');
    const favorites = shops.locator('#shopFavorites');
    const ozonHeart = shops.locator('[data-brand="ozon"] .shop-heart');
    await favorites.click();
    assert(await shops.getByText('Избранное пока пусто').isVisible());
    await shops.locator('#shopReset').click();
    await type.selectOption('Маркетплейс');
    assert.equal(await cards.count(), 4);
    await ozonHeart.click();
    assert.equal(await ozonHeart.getAttribute('aria-pressed'), 'true');
    assert(!await shops.locator('[data-shop="ozon"]').evaluate(node => node.open));
    await favorites.click();
    assert.equal(await cards.count(), 1);
    await shops.locator('#shopModeProduct').check();
    await shops.locator('#shopSuggestions').getByText('Корм', { exact:true }).click();
    assert.equal(await search.inputValue(), 'Корм для собак');
    assert.equal(await shops.locator('.shop-search-result').count(), 1);
    await shops.locator('#shopClear').click();
    await favorites.click();
    await type.selectOption('');
    await shops.locator('#shopModeStore').check();
    const stableCard = shops.locator('[data-shop="four-paws"]');
    await stableCard.locator('summary').click();
    await stableCard.evaluate(node => { node.dataset.testShopCard = 'original'; });
    await search.fill('4 лапы');
    assert.equal(await stableCard.getAttribute('data-test-shop-card'), 'original');
    assert(await stableCard.evaluate(node => node.open), 'A matching open card stays open while filtering');
    await search.fill('Ветна');
    await search.fill('');
    assert.equal(await stableCard.getAttribute('data-test-shop-card'), 'original');
    assert(await stableCard.evaluate(node => !node.open), 'A card filtered out no longer controls the accordion');
    for (const id of ['zoo-galereya', 'shustryi-hvost', 'kot-i-pes58']) {
        assert.equal(await shops.locator(`[data-shop="${id}"]`).count(), 0);
    }
    for (const [query, id] of [['  ОЗОН ', 'ozon'], ['wb', 'wildberries'], ['вайлдберрис', 'wildberries'], ['yandex market', 'yandex-market'], ['аквалого', 'aqua-logo']]) {
        await search.fill(query);
        assert.deepEqual(await cards.evaluateAll(items => items.map(item => item.dataset.shop)), [id]);
    }
    await search.fill('Хабаровск');
    assert.deepEqual(await cards.evaluateAll(items => items.map(item => item.dataset.shop)), ['zooslon', 'million-druzei', 'khabsobaka']);
    await search.fill('Ветна Уфа');
    assert.equal(await cards.count(), 1);
    assert.match(await cards.first().locator('summary').innerText(), /Уфа/);
    await search.fill('магазин которого нет');
    assert.equal(await cards.count(), 0);
    assert(await shops.locator('#shopSearchWeb').isVisible());
    await shops.getByLabel('Товар', { exact: true }).check();
    const product = 'корм для кошек 2 кг & рыба + рис';
    await search.fill(product);
    const links = shops.locator('.shop-search-result');
    assert.equal(await links.count(), count);
    for (const [name, host, parameter] of [['Ozon','www.ozon.ru','text'], ['Wildberries','www.wildberries.ru','search'], ['Яндекс Маркет','market.yandex.ru','text']]) {
        const url = new URL(await links.filter({hasText:name}).getAttribute('href'));
        assert.equal(url.hostname, host);
        assert.equal(url.searchParams.get(parameter), product);
    }
    const indirect = new URL(await links.filter({hasText:'Четыре Лапы'}).getAttribute('href'));
    assert.equal(indirect.searchParams.get('text'), product + ' site:4lapy.ru');
    const regional = links.filter({ hasText: 'ЗооЛайф' });
    assert.match(await regional.innerText(), /Челябинск/);
    const regionalUrl = new URL(await regional.getAttribute('href'));
    assert.equal(regionalUrl.origin, 'https://zoolife174.ru');
    assert.equal(regionalUrl.searchParams.get('q'), product);
    await search.fill('');
    assert.equal(await links.count(), 0);
    await shops.getByLabel('Магазин', { exact: true }).check();
    assert.equal(await cards.count(), count);

    const marketplaces = [
        ['ozon', 'www.ozon.ru', '/category/korm-dlya-sobak-12302/'],
        ['wildberries', 'www.wildberries.ru', '/catalog/aksessuary/tovary-dlya-zhivotnyh/korm-dlya-zhivotnyh'],
        ['yandex-market', 'market.yandex.ru', '/category/korm-dlya-sobak'],
        ['megamarket', 'megamarket.ru', '/catalog/korma-dlya-sobak/']
    ];
    const appUrl = page.url();
    for (const [id, host, dogFoodPath] of marketplaces) {
        await context.route(`https://${host}/**`, route => route.fulfill({ contentType: 'text/html', body: 'Категория' }));
        const market = shops.locator(`[data-shop="${id}"]`);
        await market.locator('summary').click();
        assert(await market.getByRole('heading', { name: 'Категории товаров' }).isVisible());
        if (id === 'yandex-market') assert.equal(await market.locator('.shop-actions > a').first().getAttribute('href'),
            'https://market.yandex.ru/category/tovary-dlya-zhivotnykh');
        const categories = market.locator('.shop-body ul a');
        assert.equal(await categories.count(), 6);
        assert.equal(await market.getByRole('link', { name: /Корм для собак/ }).getAttribute('href'), `https://${host}${dogFoodPath}`);
        const visited = new Set();
        for (const category of await categories.all()) {
            const href = await category.getAttribute('href');
            assert.equal(new URL(href).origin, `https://${host}`);
            assert(!visited.has(href), 'Each category opens its own page');
            visited.add(href);
            const [tab] = await Promise.all([page.waitForEvent('popup'), category.click()]);
            await tab.waitForLoadState();
            assert.equal(tab.url(), href);
            assert.equal(await tab.evaluate(() => window.opener), null);
            assert.equal(page.url(), appUrl);
            await tab.close();
        }
    }

    const categoriesByStore = await cards.evaluateAll(items => items.map(item => ({
        id: item.dataset.shop,
        categories: [...item.querySelectorAll('.shop-body ul li')].map(entry => ({
            label: entry.textContent,
            href: entry.firstElementChild?.href,
            target: entry.firstElementChild?.target
        }))
    })));
    for (const { id, categories } of categoriesByStore) {
        assert(categories.length >= 2, id);
        const urls = categories.map(category => category.href);
        assert.equal(new Set(urls).size, categories.length, id);
        for (const { label, href, target } of categories) {
            assert(label.endsWith(' ↗') && href?.startsWith('https://'), id);
            assert.equal(target, '_blank', id);
        }
    }
    const regionalCard = shops.locator('[data-shop="zoolife"]');
    await regionalCard.locator('summary').click();
    const foodCategory = 'https://zoolife174.ru/catalog/sobaki/sukhie_korma1/';
    await context.route(foodCategory, route => route.fulfill({ contentType: 'text/html', body: 'Корм для собак' }));
    const [foodTab] = await Promise.all([page.waitForEvent('popup'), regionalCard.getByRole('link', { name: /Сухой корм для собак/ }).click()]);
    await foodTab.waitForLoadState();
    assert.equal(foodTab.url(), foodCategory);
    await foodTab.close();

    await card.locator('summary').click();
    assert(await card.getByRole('heading', { name: 'Категории товаров' }).isVisible());
    await context.route('https://zoozavr.ru/**', route => route.fulfill({ contentType: 'text/html', body: 'Каталог' }));
    const [seller] = await Promise.all([page.waitForEvent('popup'), card.getByRole('link', { name: /Когтеточки/ }).click()]);
    await seller.waitForLoadState();
    assert.equal(seller.url(), 'https://zoozavr.ru/catalog/index/name/scratching_cats/');
    assert.equal(await seller.evaluate(() => window.opener), null);
    await seller.close();
    await card.getByRole('button', { name: 'Найти филиал' }).click();
    await page.waitForFunction(() => document.querySelector('.clinic-yandex-map')?.src.includes('pt='));
    const query = async () => new URL(await page.locator('.clinic-yandex-map').getAttribute('src')).searchParams;
    assert.match((await query()).get('text'), /Зоозавр/);
    assert.equal(await page.locator('#clinicShopChain option[value="ozon"]').count(), 0);
    assert.equal(await page.locator('#clinicShopChain option[value="dinozavrik"]').count(), 1);
    assert.equal(await page.locator('#clinicShopChain option[value="kot-i-pes58"], #clinicShopChain option[value="shustryi-hvost"]').count(), 0);
    await page.locator('#clinicShopChain').selectOption('zverushka');
    assert.match((await query()).get('text'), /ЗверУшка/);
    assert.equal((await query()).get('pt'), '37.61,55.75,pm2blm');
    await page.locator('#clinicShopChain').selectOption('');
    assert.equal((await query()).get('text'), 'зоомагазины');
    await page.locator('#clinicAddress').fill('Казань, Баумана');
    await page.locator('#clinicAddress').press('Enter');
    assert.match((await query()).get('text'), /зоомагазины.*Казань/);
    assert(await page.locator('#clinicOfficialMap').isHidden());
    await page.locator('#clinicsPage [data-pc-click="clinics-close"]').click();
    await shops.waitFor();
    assert(await shops.isVisible());
    await nav.locator('[data-pc-click="nav-home"]').click();
    await page.locator('#homePage [data-pc-click="clinics-open"]').click();
    await page.locator('#clinicCategory').selectOption('clinics');
    assert(await page.locator('#clinicShopFilter').isHidden());
    await page.locator('#clinicCategory').selectOption('shops');
    await page.locator('#clinicShopChain').selectOption('lemurrr');
    await page.getByRole('button', { name: 'Посмотреть каталоги магазинов' }).click();
    await shops.waitFor();
    assert(await shops.locator('[data-shop="lemurrr"]').evaluate(details => details.open));

    await nav.locator('[data-pc-click="nav-pet"]').click();
    await page.locator('#petPage button[data-kind="supplies"]').click();
    await page.getByRole('button', { name: 'Запас корма', exact: true }).click();
    const before = await page.evaluate(() => JSON.stringify(appData.foodStocks));
    await page.getByRole('button', { name: 'Купить корм' }).click();
    await shops.waitFor();
    assert.equal(await page.locator('#shopFoodTitle').innerText(), 'Корм для собак');
    assert.equal(await search.inputValue(), 'Корм для собак');
    assert(await shops.getByLabel('Товар', { exact: true }).isChecked());
    await search.fill('влажный корм');
    assert.match(await page.locator('#shopFoodQuickLink').getAttribute('href'), /korm-sobaki/);
    await shops.getByRole('button', { name: /Зоомагазины рядом/ }).click();
    await page.locator('#clinicShopChain').waitFor();
    assert.equal(await page.locator('#clinicShopChain').inputValue(), '');
    await page.locator('#clinicsPage [data-pc-click="clinics-close"]').click();
    await shops.waitFor();
    assert(await shops.locator('#shopFoodPanel').isVisible());
    assert.equal(await search.inputValue(), 'влажный корм');
    await shops.getByRole('button', { name: 'Назад' }).click();
    await page.getByRole('button', { name: 'Купить корм' }).waitFor();
    assert(await page.getByRole('button', { name: 'Купить корм' }).isVisible());
    assert.equal(await page.evaluate(() => JSON.stringify(appData.foodStocks)), before);
    await nav.getByRole('link', { name: 'Магазины' }).click();
    await shops.waitFor();
    assert(await shops.locator('#shopFoodPanel').isHidden());
    for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await nav.locator('[aria-current="page"]').getAttribute('data-pc-click'), 'nav-shops');
    }
    assert.equal(profiles.get(uid).data.preferences.favoriteShops.ozon, true);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    setAvailable(false); await context.setOffline(true);
    await shops.locator('[data-brand="wildberries"] .shop-heart').click();
    await page.waitForFunction(()=>PetCareSync.state.phase==='offline' && !profilePendingWrites.has(activeUserId));
    await page.reload();
    await nav.locator('[data-pc-click="nav-shops"]').click();
    await favorites.click();
    assert.equal(await cards.count(), 2);
    await ozonHeart.click();
    assert.equal(await cards.count(), 1);
    await page.waitForFunction(()=>!profilePendingWrites.has(activeUserId));
    setAvailable(true); await context.setOffline(false);
    await page.evaluate(()=>PetCareSync.flush());
    await page.waitForFunction(()=>PetCareSync.state.phase==='saved');
    assert.deepEqual(profiles.get(uid).data.preferences.favoriteShops, {wildberries:true});
    await page.evaluate(auth=>supabaseClient.auth.setSession({access_token:auth.access_token,refresh_token:auth.refresh_token}),session(other));
    await page.waitForFunction(id=>activeUserId===id && appData.pet.id==='pet-other',other);
    await nav.locator('[data-pc-click="nav-shops"]').click();
    await favorites.click();
    assert.equal(await cards.count(), 0);
    assert.equal(profiles.get(other).data.preferences.favoriteShops, undefined);
    console.log('PASS: shops, favorites, product links, branded maps, food stock round trip and responsive navigation.');
};
