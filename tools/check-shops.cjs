const assert = require('node:assert/strict');

module.exports = async ({ page, context }) => {
    const nav = page.locator('.bottom-menu');
    const shops = page.locator('#shopsPage');
    const card = shops.locator('[data-shop="zoozavr"]');
    await context.route('https://yandex.ru/map-widget/v1/**', route =>
        route.fulfill({ contentType: 'text/html', body: '<html lang="ru">Карта</html>' }));
    await context.setGeolocation({ latitude: 55.75, longitude: 37.61, accuracy: 10 });
    await context.grantPermissions(['geolocation']);

    await nav.getByRole('link', { name: 'Магазины' }).click();
    assert(await shops.isVisible());
    assert(await shops.locator('#shopFoodPanel').isHidden());
    await card.locator('summary').click();
    assert(await card.getByRole('heading', { name: 'Примерный ассортимент' }).isVisible());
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
    assert.equal((await query()).get('pt'), '37.61,55.75,pm2blm');
    await page.locator('#clinicShopChain').selectOption('');
    assert.equal((await query()).get('text'), 'зоомагазины');
    await page.locator('#clinicAddress').fill('Казань, Баумана');
    await page.locator('#clinicAddress').press('Enter');
    assert.match((await query()).get('text'), /зоомагазины.*Казань/);
    assert(await page.locator('#clinicOfficialMap').isHidden());
    await page.locator('#clinicsPage [data-pc-click="clinics-close"]').click();
    assert(await shops.isVisible());
    await nav.locator('[data-pc-click="nav-home"]').click();
    await page.locator('#homePage [data-pc-click="clinics-open"]').click();
    await page.locator('#clinicCategory').selectOption('clinics');
    assert(await page.locator('#clinicShopFilter').isHidden());
    await page.locator('#clinicCategory').selectOption('shops');
    await page.locator('#clinicShopChain').selectOption('lemurrr');
    await page.getByRole('button', { name: 'Посмотреть каталоги магазинов' }).click();
    assert(await shops.locator('[data-shop="lemurrr"]').evaluate(details => details.open));

    await nav.locator('[data-pc-click="nav-pet"]').click();
    await page.locator('#petPage button[data-kind="supplies"]').click();
    await page.getByRole('button', { name: 'Запас корма', exact: true }).click();
    const before = await page.evaluate(() => JSON.stringify(appData.foodStocks));
    await page.getByRole('button', { name: 'Купить корм' }).click();
    assert.equal(await page.locator('#shopFoodTitle').innerText(), 'Корм для собак');
    assert.match(await page.locator('#shopFoodQuickLink').getAttribute('href'), /korm-sobaki/);
    await shops.getByRole('button', { name: /Зоомагазины рядом/ }).click();
    assert.equal(await page.locator('#clinicShopChain').inputValue(), '');
    await page.locator('#clinicsPage [data-pc-click="clinics-close"]').click();
    assert(await shops.locator('#shopFoodPanel').isVisible());
    await shops.getByRole('button', { name: 'Назад' }).click();
    assert(await page.getByRole('button', { name: 'Купить корм' }).isVisible());
    assert.equal(await page.evaluate(() => JSON.stringify(appData.foodStocks)), before);
    await nav.getByRole('link', { name: 'Магазины' }).click();
    assert(await shops.locator('#shopFoodPanel').isHidden());
    for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await nav.locator('[aria-current="page"]').getAttribute('data-pc-click'), 'nav-shops');
    }
    console.log('PASS: shops tab, retailer links, general and branded maps, food stock round trip and responsive navigation.');
};
