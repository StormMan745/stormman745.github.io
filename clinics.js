// Yandex Maps is the directory provider for every country.
const $ = id => document.getElementById(id);
let initialized = false, point = null, address = '', mapMode = '__results__';
let mapFrame = null, permission = null, generation = 0, lastSearch = 0;
let locationRequest = null, locationAttempted = false, locationPermission = null;
let country = 'RU';
const countryCodes = new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
const countryNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['ru'], { type: 'region' }) : null;
const provider = () => 'Яндекс Карты';
const savedCountry = () => typeof appData !== 'undefined' && countryCodes.has(appData.mapCountry) ? appData.mapCountry : 'RU';
function placeholder(message = 'Разрешите геопозицию или укажите адрес.') {
    removeMap();
    ['clinicMapControls', 'clinicLocationLegend', 'clinicRefresh'].forEach(id => { $(id).hidden = true; });
    ['clinicAreaLabel', 'clinicResultSummary'].forEach(id => { $(id).textContent = ''; });
    $('clinicMapNote').textContent = 'Подробности откроются в карточке выбранного места.';
    const empty = document.createElement('div'); empty.className = 'clinic-map-empty';
    empty.textContent = `${provider()} · ${message}`; $('clinicMap').replaceChildren(empty);
}
function updateProvider() {
    $('clinicCountry').value = country;
    $('clinicProviderName').textContent = provider();
    $('clinicProviderIcon').textContent = 'Я';
    $('clinicProviderLink').href = 'https://yandex.ru/maps/';
    $('clinicProviderLink').setAttribute('aria-label', `Открыть ${provider()}`);
    $('clinicDirectoryTitle').textContent = `Справочник: ${provider()}`;
    $('clinicMap').setAttribute('aria-label', `Встроенная карта: ${provider()}`);
    $('clinicPrivacy').textContent = `Для поиска адрес или координаты передаются в ${provider()}. В профиле сохраняется только выбор страны, без местоположения.`;
    $('clinicExternalSearch').textContent = `Открыть поиск в ${provider()} ↗`;
    $('clinicSource').textContent = provider(); $('clinicSource').href = $('clinicProviderLink').href;
    $('clinicCategory').querySelector('[value="vaccination"]').textContent = country === 'RU' ? 'Пункты бесплатной вакцинации' : 'Вакцинация животных';
    $('clinicMapSelect').options[0].textContent = 'Места и моя геопозиция';
    $('clinicAddress').placeholder = country === 'RU' ? 'Например: Москва, Тверская 10' : 'Город, улица и номер дома';
    updateCategoryControls();
}
function changeCountry() {
    country = countryCodes.has($('clinicCountry').value) ? $('clinicCountry').value : 'RU';
    mapMode = '__results__'; updateProvider(); renderMap();
    if (typeof activeUserId !== 'undefined' && activeUserId) {
        appData.mapCountry = country;
        const token = generation;
        saveData().catch(() => { if (generation === token) status('Страна выбрана, но сохранить её не удалось. Повторите выбор.', 'error'); });
    }
}
const categories = Object.freeze({
    shops: { query: 'зоомагазины', label: 'зоомагазины', openOnly: false },
    clinics: { query: 'ветеринарные клиники', label: 'ветеринарные клиники', mapLayer: 0, openOnly: true },
    hospital: { query: 'круглосуточные ветеринарные стационары', label: 'круглосуточные стационары', mapLayer: 1, openOnly: false },
    vaccination: { query: 'пункты бесплатной вакцинации животных от бешенства', label: 'пункты бесплатной вакцинации', mapLayer: 2, openOnly: false },
    walking: { query: 'площадки для выгула собак', label: 'площадки для выгула собак', mapLayer: 3, openOnly: false },
    shelters: { query: 'приюты для животных', label: 'приюты для животных', mapLayer: 4, openOnly: false },
    hotels: { query: 'зоогостиницы', label: 'зоогостиницы', mapLayer: 5, openOnly: true }
});
function currentCategory() {
    const key = $('clinicCategory')?.value;
    const category = categories[key] || categories.clinics;
    if (key === 'shops' && $('clinicShopChain').value) {
        const name = $('clinicShopChain').selectedOptions[0].textContent;
        return { ...category, query: `зоомагазин ${name}`, label: `магазины сети «${name}»` };
    }
    return key === 'vaccination' && country !== 'RU' ? { ...category, query: 'вакцинация животных', label: 'вакцинация животных' } : category;
}

function status(message, kind = '') {
    $('clinicStatus').textContent = message;
    $('clinicStatus').dataset.kind = kind;
}
function updateLocationControls() {
    $('clinicLocateButton').disabled = locationRequest !== null;
    $('clinicCancel').hidden = locationRequest === null;
}
function removeMap() { mapFrame?.remove(); mapFrame = null; }
function externalUrl() {
    const url = new URL('https://yandex.ru/maps/');
    const category = currentCategory();
    const searchAddress = mapMode === '__location__' ? '' : address;
    const countryHint = country !== 'RU' && (searchAddress || !point) ? countryNames?.of(country) || country : '';
    const area = [searchAddress, countryHint].filter(Boolean).join(', ');
    const query = `${category.query}${category.openOnly && $('clinicOpenOnly').checked ? ' открыто сейчас' : ''}${area ? ` рядом с ${area}` : ''}`;
    url.searchParams.set('text', query);
    if (point) {
        url.searchParams.set('pt', `${point.lon},${point.lat},pm2blm`);
        if (!searchAddress) {
            url.searchParams.set('ll', `${point.lon},${point.lat}`);
            url.searchParams.set('z', mapMode === '__location__' ? '16' : '13');
            // Keep the initial search area around the device instead of a single result.
            url.searchParams.set('spn', mapMode === '__location__' ? '0.015,0.01' : '0.12,0.08');
        }
    }
    return url;
}
function updateCategoryControls() {
    const category = currentCategory();
    const shops = $('clinicCategory').value === 'shops';
    $('clinicShopFilter').hidden = !shops;
    $('clinicShopInfo').hidden = !shops;
    $('clinicOpenOnlyLabel').hidden = !category.openOnly;
    $('clinicExternalSearch').href = externalUrl().href;
    $('clinicOfficialMap').hidden = country !== 'RU' || category.mapLayer == null;
    if (category.mapLayer != null) $('clinicOfficialMap').href = `https://www.mos.ru/pgu/ru/app/dvm/mypets/?page=info&map_layer=${category.mapLayer}`;
    else $('clinicOfficialMap').removeAttribute('href');
    $('clinicOfficialMap').textContent = `Городская карта: ${category.label} ↗`;
    $('clinicOfficialList').hidden = country !== 'RU' || $('clinicCategory').value !== 'vaccination';
}
function renderMap() {
    if (!point && !address && country === 'RU') { placeholder(); status('Укажите адрес или разрешите геопозицию для поиска.'); return; }
    removeMap();
    const ownLocation = point && mapMode === '__location__';
    const searchUrl = externalUrl();
    const url = new URL('https://yandex.ru/map-widget/v1/');
    url.searchParams.set('lang', 'ru_RU'); url.searchParams.set('mode', 'search');
    for (const key of ['text', 'll', 'z', 'pt', 'spn']) if (searchUrl.searchParams.has(key)) url.searchParams.set(key, searchUrl.searchParams.get(key));
    const frame = document.createElement('iframe');
    frame.className = 'clinic-provider-map clinic-yandex-map';
    frame.title = `${provider()} — ${ownLocation ? 'моё местоположение' : currentCategory().label}`;
    frame.referrerPolicy = 'no-referrer';
    frame.allowFullscreen = true;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
    frame.setAttribute('allow', "camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; clipboard-write 'none'");
    frame.addEventListener('load', () => {
        if (mapFrame !== frame) return;
        updateLocationControls();
        status(ownLocation ? 'На карте — ваше местоположение. Вернитесь к местам через переключатель над картой.' : `На карте: ${currentCategory().label}.${point ? ' Синяя метка — ваше местоположение.' : ' Разрешите геопозицию для поиска рядом с вами.'}`);
    });
    frame.addEventListener('error', () => {
        if (mapFrame !== frame) return;
        updateLocationControls();
        status(`Не удалось загрузить ${provider()}. Проверьте интернет или откройте поиск по ссылке ниже.`, 'error');
    });
    mapFrame = frame;
    $('clinicMap').replaceChildren(frame);
    frame.src = url.href;
    $('clinicMapControls').hidden = !point;
    $('clinicLocationLegend').hidden = !point;
    $('clinicMapSelect').value = mapMode;
    $('clinicRefresh').hidden = false;
    const nearby = point?.accuracy == null ? 'Рядом с вами' : `Рядом с вами · точность около ${Math.round(point.accuracy)} м`;
    $('clinicAreaLabel').textContent = address && !ownLocation ? `Поиск по адресу: ${address}` : point ? nearby : `Страна поиска: ${countryNames?.of(country) || country}`;
    $('clinicResultSummary').textContent = `Поиск: ${currentCategory().label}. Источник: ${provider()}.`;
    $('clinicMapNote').textContent = `${point ? 'Синяя метка — вы. ' : ''}Нажмите на метку места, чтобы открыть его карточку и маршрут.`;
    $('clinicExternalSearch').href = externalUrl().href;
    updateLocationControls();
    $('clinicCancel').hidden = false;
    status(`Открываю ${provider()}…`, 'loading');
}
function search(event) {
    event?.preventDefault();
    const query = $('clinicAddress').value.trim();
    if (query.length < 3) { status('Укажите город и адрес — не менее трёх символов.'); $('clinicAddress').focus(); return; }
    if (Date.now() - lastSearch < 700) return;
    if (!navigator.onLine) { status('Нет интернета. Для поиска мест нужно подключение к сети.', 'error'); return; }
    lastSearch = Date.now();
    address = query; mapMode = '__results__';
    renderMap();
    // Safari and installed mobile apps may have no Permissions API. Request GPS
    // from this user gesture; keep address results usable while permission is pending.
    if (!point && !locationAttempted) locate({ background: true });
}
function locationBlockedMessage(state) {
    if (state === 'services-disabled') return 'Геолокация на устройстве выключена. Включите её в системных настройках.';
    const platform = window.PetCareNative?.locationPlatform;
    if (platform === 'android') return 'Доступ запрещён. Откройте настройки Android → Приложения → PetCare → Разрешения → Местоположение.';
    if (platform === 'ios') return 'Доступ запрещён. Откройте Настройки → Конфиденциальность и безопасность → Службы геолокации → PetCare.';
    if (window.isAppleMobileDevice?.()) return 'Доступ запрещён. Проверьте Службы геолокации в настройках iPhone и разрешение геопозиции для PetCare в Safari.';
    if (/Android/i.test(navigator.userAgent)) return 'Доступ запрещён. Разрешите местоположение для Chrome в настройках телефона и для сайта PetCare в Chrome.';
    return 'Доступ запрещён. Разрешите геопозицию в настройках сайта в браузере или введите адрес.';
}
function permissionUi(state) {
    locationPermission = state;
    if (state === 'denied' || state === 'services-disabled') {
        if (point) {
            point = null;
            mapMode = '__results__';
            renderMap();
            $('clinicExternalSearch').href = externalUrl().href;
        }
        $('clinicLocateButton').textContent = '⌖ Проверить геопозицию снова';
        $('clinicLocationStatus').textContent = locationBlockedMessage(state);
        return;
    }
    $('clinicLocateButton').textContent = state === 'granted' ? '⌖ Обновить геопозицию' : '⌖ Разрешить геопозицию';
    $('clinicLocationStatus').textContent = state === 'granted' ? 'Доступ к геопозиции разрешён.'
        : 'Разрешите доступ, чтобы найти места рядом с вами.';
}
async function checkPermission({ retry = false } = {}) {
    if (!$('clinicsPage').offsetParent || locationRequest !== null) return;
    const token = generation;
    try {
        let state;
        if (window.PetCareNative?.checkLocationPermission) {
            state = await window.PetCareNative.checkLocationPermission();
        } else if (navigator.permissions?.query) {
            permission = permission || await navigator.permissions.query({ name: 'geolocation' });
            permission.onchange = () => checkPermission({ retry: true });
            state = permission.state;
        } else return;
        if (token !== generation || locationRequest !== null) return;
        if (state !== locationPermission) permissionUi(state);
        if (state === 'granted' && !point && (!locationAttempted || retry)) locate({ background: true });
    } catch { /* The request button also works without the Permissions API. */ }
}
function locate({ background = false } = {}) {
    if (locationRequest !== null) return;
    locationAttempted = true;
    if (!window.PetCareNative && (!navigator.geolocation || !window.isSecureContext)) {
        $('clinicLocationStatus').textContent = 'Геопозиция недоступна. Введите адрес вручную.';
        if (!background) status('Геопозиция недоступна. Введите адрес вручную.', 'error');
        return;
    }
    const token = ++generation;
    locationRequest = token;
    updateLocationControls();
    $('clinicLocationStatus').textContent = 'Определяем ваше местоположение. Если появится запрос, разрешите доступ.';
    if (!background) status('Определяем ваше местоположение…', 'loading');
    const geolocation = window.PetCareNative || navigator.geolocation;
    const failed = (error, highAccuracy) => {
        if (token !== generation) return;
        const blocked = error.servicesDisabled ? 'services-disabled' : error.code === 1 ? 'denied' : '';
        if (!blocked && highAccuracy && (error.code === 2 || error.code === 3)) {
            $('clinicLocationStatus').textContent = 'Пробуем определить приблизительное местоположение…';
            request(false);
            return;
        }
        locationRequest = null;
        updateLocationControls();
        if (blocked) permissionUi(blocked);
        const message = blocked ? locationBlockedMessage(blocked)
            : 'Не удалось определить местоположение. Проверьте, включена ли геолокация, повторите поиск или введите адрес.';
        $('clinicLocationStatus').textContent = message;
        if (!background) status(message, 'error');
    };
    const found = position => {
        if (token !== generation) return;
        const coords = position?.coords;
        if (!coords || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude) || Math.abs(coords.latitude) > 90 || Math.abs(coords.longitude) > 180) {
            failed({ code: 2 }, false); return;
        }
        locationRequest = null;
        const accuracy = Number.isFinite(coords.accuracy) && coords.accuracy >= 0 ? Math.round(coords.accuracy) : null;
        point = { lat: coords.latitude, lon: coords.longitude, accuracy };
        locationPermission = 'granted';
        if (!background) mapMode = '__results__';
        $('clinicLocateButton').textContent = '⌖ Обновить геопозицию';
        $('clinicLocationStatus').textContent = accuracy == null ? 'Геопозиция определена.' : `Геопозиция определена. Точность — около ${accuracy} м.`;
        renderMap();
    };
    function request(highAccuracy) {
        try {
            geolocation.getCurrentPosition(found, error => failed(error, highAccuracy),
                { enableHighAccuracy: highAccuracy, timeout: highAccuracy ? 10000 : 8000, maximumAge: highAccuracy ? 0 : 60000 });
        } catch { failed({ code: 2 }, highAccuracy); }
    }
    request(true);
}
function cancel() {
    generation++; locationRequest = null; locationAttempted = false; updateLocationControls(); removeMap();
    placeholder('Поиск отменён');
    status('Поиск отменён. Можно указать другой адрес или повторить поиск.');
}
export function open(shop) {
    if (!initialized) {
        initialized = true;
        const entries = [...countryCodes].map(code => [code, countryNames?.of(code) || code]).sort((a,b) => a[0] === 'RU' ? -1 : b[0] === 'RU' ? 1 : a[1].localeCompare(b[1], 'ru'));
        for (const [code, label] of entries) $('clinicCountry').add(new Option(label, code));
        for (const store of PetCareShops.branchStores) {
            $('clinicShopChain').add(new Option(store.name, store.id));
        }
        $('clinicCountry').addEventListener('change', changeCountry);
        $('clinicSearchForm').addEventListener('submit', search);
        $('clinicLocateButton').addEventListener('click', locate);
        $('clinicCancel').addEventListener('click', cancel);
        $('clinicRefresh').addEventListener('click', renderMap);
        $('clinicOpenOnly').addEventListener('change', () => { if (point || address || country !== 'RU') { mapMode = '__results__'; renderMap(); } });
        const refreshCategory = () => { mapMode = '__results__'; updateCategoryControls(); renderMap(); };
        $('clinicCategory').addEventListener('change', () => { $('clinicShopChain').value = ''; refreshCategory(); });
        $('clinicShopChain').addEventListener('change', refreshCategory);
        $('clinicMapSelect').addEventListener('change', event => { mapMode = event.target.value; renderMap(); });
        window.addEventListener('petcare:clinics-close', close);
        window.addEventListener('petcare:account-reset', reset);
        window.addEventListener('petcare:location-resume', () => checkPermission({ retry: true }));
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && !window.PetCareNative?.locationPlatform) checkPermission({ retry: true });
        });
        window.addEventListener('petcare:data-changed', () => {
            if (savedCountry() === country) return;
            country = savedCountry(); updateProvider();
            if ($('clinicsPage').offsetParent) renderMap();
        });
    }
    if (shop !== undefined) {
        $('clinicCategory').value = 'shops';
        $('clinicShopChain').value = shop;
        mapMode = '__results__';
    }
    country = savedCountry(); updateProvider();
    if (point || address || country !== 'RU') renderMap(); else placeholder();
    $('clinicAddress').focus({ preventScroll: true });
    checkPermission();
}
function close() { generation++; locationRequest = null; locationAttempted = false; updateLocationControls(); removeMap(); }
function reset() {
    close(); point = null; address = ''; mapMode = '__results__'; lastSearch = 0; country = 'RU';
    $('clinicAddress').value = ''; $('clinicOpenOnly').checked = true; $('clinicCategory').value = 'clinics';
    $('clinicShopChain').value = '';
    $('clinicMapControls').hidden = true; $('clinicLocationLegend').hidden = true; $('clinicRefresh').hidden = true;
    ['clinicAreaLabel', 'clinicResultSummary'].forEach(id => { $(id).textContent = ''; });
    placeholder(); updateProvider();
    permissionUi(permission?.state || 'prompt');
    status('Выберите страну, укажите адрес или разрешите геопозицию для поиска.');
}
