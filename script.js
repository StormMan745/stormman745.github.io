// ==============================
// SUPABASE
// ==============================

const SUPABASE_URL = "https://qexiyikdmdbdxgusqnee.supabase.co";
const PETCARE_SITE = "https://stormman745.github.io/";
const AUTH_STORAGE_KEY = "sb-qexiyikdmdbdxgusqnee-auth-token";
const SUPABASE_KEY = "sb_publishable_HSR87zEuGFNjwEYoa-zrSw_cTWchorw";
const STORY_STORAGE_BUCKET = "petcare-stories";
const STORY_MAX_PHOTOS = 12;
const ASSISTANT_DISPLAY_NAME = "PetCare ассистент";
const PUSH_VAPID_PUBLIC_KEY = "BNYHRT4U9ZG-jFDEBAR2MVz0Z-4-4W3BWaCNpR-tMqnlXZ2OHH3DavEBOyyC1Ph5VLbsakWuewhUpwCiZwciKd8";

// Keep the deadline through the small auth response body. A stalled request
// otherwise holds the SDK's session lock and blocks subsequent requests too.
async function petCareFetch(input, init = {}) {
    const url = input?.url || String(input);
    if (!url.startsWith(SUPABASE_URL + '/auth/v1/')) return fetch(input, init);
    const controller = new AbortController();
    const cancel = () => controller.abort();
    const signal = init.signal || input?.signal;
    if (signal?.aborted) cancel();
    else signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), 15000);
    try {
        if (url === SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token' && typeof init.body === 'string') {
            return await PetCareSync.transport('auth/v1/token?grant_type=refresh_token', { ...init, signal: controller.signal });
        }
        const response = await fetch(input, { ...init, signal: controller.signal });
        if (!response.body) return response;
        const { status, statusText, headers } = response;
        return new Response(await response.arrayBuffer(), { status, statusText, headers });
    } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
    }
}

const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    { auth: { storageKey: AUTH_STORAGE_KEY }, global: { fetch: petCareFetch } }
);


// ==============================
// ЛОКАЛЬНЫЕ ДАННЫЕ
// ==============================

const STORAGE_KEY = "petcareData";
const CLOUD_TABLE = "petcare_data";
let activeUserId = null;
let activeDataLoadToken = 0;
const storyMediaUrlCache = new Map();
const storyCollageBlobCache = new Map();
const storyMovieBlobCache = new Map();
const storyOperationsInProgress = new Set();
let activeStoryMovie = null;
let storyMusicPreview = null;
let storyMovieRuntimePromise = null;
let storyMoviesSyncing = false;
let activeAssistantRequest = null;
let assistantLiveChannel = null;
let assistantLiveTimer = null;
let assistantLiveController = null;
let assistantLiveRefresh = null;
let assistantLiveGeneration = 0;
let assistantLive = { userId: null, petId: null, snapshot: null, answerContext: null, localKey: null, cloudKey: null, localDirty: false, phase: "loading", connected: false, refreshAgain: false };
const profilePendingWrites = new Map();

function createInitialAppData() {
    return {
        pet: {
            id: "legacy-default",
            name: "Барни",
            breed: "Золотистый ретривер",
            weight: "28",
            animal: "🐶",
            dbId: null
        },
        pets: [],
        activePetId: null,
        healthRecords: [],
        reminders: [],
        completedTasks: [],
        activityHistory: [],
        assistantConversation: [],
        storyProjects: [],
        wellbeingEntries: [], expenses: [], foodStocks: []
    };
}

let appData = createInitialAppData();
let calendarCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedCalendarDate = getLocalDateInputValue();
let historyReturnPageId = "homePage";

function clearAuthFields() {
    for (const input of document.querySelectorAll('#authPage input[autocomplete="username"], #loginPassword, #registerPassword, #registerPassword2, #registerEmail')) {
        input.value = "";
    }
    window.PetCareExperience?.hidePasswords();
}

// Remove account content even from hidden tabs. Offline drafts and pending
// writes stay in the originating user's store, never in the next user's UI.
function clearAccountViews() {
    clearAuthFields();
    pendingPetPhoto = undefined;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    for (const video of document.querySelectorAll('#storiesList video')) {
        video.pause();
        video.removeAttribute('src');
        video.load();
    }
    for (const input of document.querySelectorAll(
        ':is(#petForm,#healthForm,#reminderForm,#appointmentForm,#entryHistoryPage,#routineForm) :is(input,textarea),' +
        '#assistantQuestion,#weightLogValue,#storyPhotoInput,#storyCameraInput,#memoryLibraryInput'
    )) {
        if (!['checkbox','radio','button','submit','range','hidden'].includes(input.type)) input.value = '';
    }
    for (const list of document.querySelectorAll('.pet-switcher-select')) list.replaceChildren();
    const grid = document.getElementById("calendarGrid");
    if (grid) grid.onclick = grid.onkeydown = null;
    const privateNodes = [
        'activeReminderCount','userEmail','assistantMessages','dailyTaskList','routineDialogDescription','homeRemindersList',
        'homePetPhoto','homePetName','homePetBreed','coverPetName','petPhoto','petPhotoPreview',
        'petName','petBreed','petAge','petWeight','petSex','petColor','petChip',
        'healthAvatar','healthPetName','healthAllergies','healthMedications','healthVetClinic','healthVetPhone',
        'weightLatest','weightChart','appointmentList','eventHistory','historyResultCount','remindersList',
        'healthExportPetName','healthExportRecords','healthExportWeights','healthExportSelectionStatus',
        'calendarGrid','calendarDayEvents','storiesList','memoryLibraryPet','supportPageContent'
    ];
    for (const id of privateNodes) document.getElementById(id)?.replaceChildren();
}

function resetActiveAccountData() {
    setCalendarDate(new Date());
    window.dispatchEvent(new Event('petcare:account-reset'));
    if (activeUserId) clearAccountViews();
    cancelAssistantRequest();
    stopAssistantProfileLive();
    activeDataLoadToken += 1;
    activeUserId = null;
    storyMediaUrlCache.forEach(item => {
        if (item.url?.startsWith("blob:")) URL.revokeObjectURL(item.url);
    });
    storyMediaUrlCache.clear();
    storyCollageBlobCache.clear();
    storyMovieBlobCache.clear();
    appData = createInitialAppData();
}

function getPetKey(pet) {
    return String(pet?.dbId ?? pet?.id ?? "legacy-default");
}

function getActivePetKey() {
    return getPetKey(appData.pet);
}

function createEntryId(prefix) {
    const uniqueId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}-${uniqueId}`;
}

function normalizeAppData() {
    const previousPet = appData.pet && typeof appData.pet === "object"
        ? { ...appData.pet }
        : null;
    const petsById = new Map();

    (Array.isArray(appData.pets) ? appData.pets : []).forEach(pet => {
        if (!pet || typeof pet !== "object") return;
        const normalizedPet = { ...pet };
        if (!normalizedPet.id) normalizedPet.id = normalizedPet.dbId ?? `pet-${Date.now()}`;
        normalizedPet.weightHistory = Array.isArray(normalizedPet.weightHistory)
            ? normalizedPet.weightHistory
            : (Number(normalizedPet.weight) > 0
                ? [{ id: `initial-${getPetKey(normalizedPet)}`, date: getLocalDateInputValue(), value: Number(normalizedPet.weight) }]
                : []);
        petsById.set(getPetKey(normalizedPet), normalizedPet);
    });

    if (previousPet) {
        const previousKey = getPetKey(previousPet);
        const existing = petsById.get(previousKey);
        petsById.set(previousKey, { ...(existing || {}), ...previousPet, id: previousPet.id || previousPet.dbId || previousKey });
    }

    if (!petsById.size) {
        const fallbackPet = previousPet || {
            id: "legacy-default",
            name: "Барни",
            breed: "Золотистый ретривер",
            weight: "28",
            animal: "🐶",
            dbId: null
        };
        petsById.set(getPetKey(fallbackPet), fallbackPet);
    }

    const pets = [...petsById.values()];
    pets.forEach(pet => {
        // Older profiles stored puppies as a separate animal type.
        if (pet.animal === "🐕") pet.animal = "🐶";
        if (!Array.isArray(pet.weightHistory)) {
            pet.weightHistory = Number(pet.weight) > 0
                ? [{ id: `initial-${getPetKey(pet)}`, date: getLocalDateInputValue(), value: Number(pet.weight) }]
                : [];
        }
        pet.weightHistory = pet.weightHistory.map(entry => ({
            ...entry,
            id: entry.id ?? createEntryId("weight")
        }));
    });
    const desiredId = appData.activePetId == null
        ? (previousPet ? getPetKey(previousPet) : getPetKey(pets[0]))
        : String(appData.activePetId);
    const activePet = pets.find(pet => getPetKey(pet) === desiredId) || pets[0];

    appData.pets = pets;
    appData.pet = activePet;
    appData.activePetId = getPetKey(activePet);
    appData.healthRecords = Array.isArray(appData.healthRecords) ? appData.healthRecords : [];
    appData.reminders = Array.isArray(appData.reminders) ? appData.reminders : [];
    appData.completedTasks = Array.isArray(appData.completedTasks) ? appData.completedTasks : [];
    appData.activityHistory = Array.isArray(appData.activityHistory) ? appData.activityHistory : [];
    appData.assistantConversation = Array.isArray(appData.assistantConversation) ? appData.assistantConversation : [];
    appData.storyProjects = Array.isArray(appData.storyProjects) ? appData.storyProjects : [];
    for (const key of ['wellbeingEntries','expenses','foodStocks']) appData[key] = Array.isArray(appData[key]) ? appData[key].filter(row => row && typeof row === 'object' && typeof row.id === 'string' && typeof row.petId === 'string') : [];

    const legacyPetId = previousPet ? getPetKey(previousPet) : getPetKey(activePet);
    const legacyTaskIds = new Map([
        ["Кормление", "feeding"],
        ["Прогулка", "walk"],
        ["Витамины", "vitamins"]
    ]);
    appData.completedTasks = appData.completedTasks.map(task => {
        if (typeof task === "string") {
            return {
                id: legacyTaskIds.get(task) || task,
                date: getLocalDateInputValue(),
                petId: getActivePetKey()
            };
        }
        if (!task || typeof task !== "object") return null;
        return {
            id: String(task.id ?? task.taskId ?? ""),
            date: String(task.date ?? getLocalDateInputValue()),
            petId: String(task.petId ?? legacyPetId),
            ...(typeof task.markedBy === "string" && {markedBy: task.markedBy}),
            ...(typeof task.markedByName === "string" && {markedByName: task.markedByName.slice(0, 60)})
        };
    }).filter(task => task && task.id && task.date && task.petId);

    appData.healthRecords = appData.healthRecords.map(record => ({
        ...record,
        id: record.id ?? createEntryId("health"),
        petId: record.petId == null ? legacyPetId : String(record.petId)
    }));
    appData.reminders = appData.reminders.map(reminder => ({
        ...reminder,
        id: reminder.id ?? createEntryId("reminder"),
        petId: reminder.petId == null ? legacyPetId : String(reminder.petId),
        repeat: reminder.repeat || "once",
        completed: Boolean(reminder.completed),
        completedForDate: reminder.completedForDate || null
    }));
    appData.activityHistory = appData.activityHistory.map(event => ({
        ...event,
        id: String(event.id || `event-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
        date: String(event.date || getLocalDateInputValue()),
        petId: String(event.petId ?? legacyPetId)
    }));
}


// ==============================
// СОХРАНЕНИЕ ДАННЫХ
// ==============================

async function saveData(options = {}) {
    if (!activeUserId) return false;
    if (!options.routineMark) updateHomeOverview();
    const userId=activeUserId;
    // PetCareSync captures the profile before its first await. Keep just the
    // assistant's key here instead of cloning all photos and records twice.
    const savedKey=notifyAssistantLocalChange(appData,userId);
    profilePendingWrites.set(userId,(profilePendingWrites.get(userId)||0)+1);
    try {
        const synced=await PetCareSync.save(appData,userId,options);
        if(activeUserId!==userId)return false;
        if(savedKey && assistantLive.userId===userId && assistantLive.localKey===savedKey){
            const changed=synced&&savedKey!==assistantLive.cloudKey;
            if(synced)assistantLive.cloudKey=savedKey;
            assistantLive.localDirty=!synced;assistantLive.phase=synced?'ready':'error';updateAssistantProfileStatus();
            if(changed)scheduleAssistantProfileRefresh(0);
        }
        window.dispatchEvent(new Event('petcare:data-changed'));
        return synced;
    } finally {
        const count=Math.max(0,(profilePendingWrites.get(userId)||1)-1);
        if(count)profilePendingWrites.set(userId,count);else profilePendingWrites.delete(userId);
    }
}


// Forms can finish as soon as the account's IndexedDB transaction commits.
// saveData keeps tracking the server receipt and updating the sync indicator.
// Actions that publish, share or remove server files still await saveData.
function saveOnDevice() {
    return new Promise((resolve,reject) => {
        saveData({onStored:()=>resolve(true)}).then(resolve,reject);
    });
}

// ==============================
// ЗАГРУЗКА ДАННЫХ
// ==============================

function applyAccountData(savedData) {
    const defaults = createInitialAppData();

    appData = {
        ...defaults,
        ...savedData,
        pet: { ...defaults.pet, breed: "", ...(savedData.pet || {}) },
        healthRecords: Array.isArray(savedData.healthRecords) ? savedData.healthRecords : [],
        reminders: Array.isArray(savedData.reminders) ? savedData.reminders : [],
        completedTasks: Array.isArray(savedData.completedTasks) ? savedData.completedTasks : [],
        activityHistory: Array.isArray(savedData.activityHistory) ? savedData.activityHistory : [],
        assistantConversation: Array.isArray(savedData.assistantConversation) ? savedData.assistantConversation : [],
        storyProjects: Array.isArray(savedData.storyProjects) ? savedData.storyProjects : []
    };
    normalizeAppData();
}

async function loadDataFromDatabase(userId, token) {
    cancelAssistantRequest();stopAssistantProfileLive();
    activeUserId=userId;appData=createInitialAppData();
    let legacy=null;try{legacy=JSON.parse(localStorage.getItem(STORAGE_KEY+':'+userId)||'null')}catch{}
    const data=await PetCareSync.load(userId,legacy);
    if(token!==activeDataLoadToken || activeUserId!==userId)return;
    if(data && Object.keys(data).length)applyAccountData(data);
    else {appData=createInitialAppData();appData.pet={id:'new-pet',name:'',animal:'🐾',isPlaceholder:true};appData.pets=[appData.pet];normalizeAppData();}
}


// ==============================
// СКРЫТЬ ВСЕ СТРАНИЦЫ
// ==============================

function hideAllPages() {
    attachmentViewer.close();
    stopStoryMusicPreview();
    document.querySelectorAll('.story-memory-video').forEach(video => video.pause());
    // Reset before removing the current page: otherwise scroll anchoring keeps
    // the old position when the next page is shorter.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    window.dispatchEvent(new Event('petcare:clinics-close'));
    const pages = document.querySelectorAll(".page");

    pages.forEach(page => {
        page.style.display = "none";
    });
    document.querySelectorAll('.bottom-menu [aria-current="page"]').forEach(link => link.removeAttribute("aria-current"));
}

let clinicsReturnPage = 'homePage';
let clinicsRuntimePromise = null;
function loadClinicsRuntime() {
    if (window.PetCareClinics?.open) return Promise.resolve(window.PetCareClinics);
    if (!clinicsRuntimePromise) clinicsRuntimePromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'clinics.bundle.js?v=20261212-location';
        const fail = () => {
            script.remove();
            clinicsRuntimePromise = null;
            reject(new Error('CLINICS_LOAD_FAILED'));
        };
        script.onerror = fail;
        script.onload = () => window.PetCareClinics?.open ? resolve(window.PetCareClinics) : fail();
        document.head.append(script);
    });
    return clinicsRuntimePromise;
}
let shopsFromStock = false;
function showShops({ shop, fromStock = false, keepSearch = false } = {}) {
    if (!activeUserId) return;
    hideAllPages();
    const page = document.getElementById('shopsPage');
    page.style.display = 'block';
    markActiveNavigation('nav-shops');
    shopsFromStock = fromStock;
    document.getElementById('shopFoodPanel').hidden = !fromStock;
    let foodQuery = '';
    if (fromStock) {
        const dog = ['собак', 'sobaki/korm-sobaki/', 'dog/food-nutrition'];
        const bird = ['птиц', 'ptitsy/korm/'];
        const rodent = ['грызунов', 'gryzuny-i-khorki/korm-gryzuni/', 'rodent-ferret/food-nutrition/dry-food'];
        const food = { '🐶': dog, '🐕': dog, '🐱': ['кошек', 'koshki/korm-koshki/', 'cat/food-nutrition'],
            '🐰': rodent, '🐹': rodent, '🐦': bird, '🦜': bird,
            '🐠': ['рыб', 'ryby/korm-i-podkormk/', 'food-nutrition/granulated-fish-food'],
            '🐢': ['рептилий', 'reptilii/korm-i-podkormka/', 'exotic-pets/food-nutrition'] }[appData.pet?.animal];
        foodQuery = food ? `Корм для ${food[0]}` : 'Корм';
        document.getElementById('shopFoodTitle').textContent = food ? foodQuery : 'Пополнить запас корма';
        document.getElementById('shopFoodQuickLink').href = 'https://4lapy.ru/catalog/' + (food?.[1] || '');
        const alternative = document.getElementById('shopFoodAlternative');
        alternative.href = food === bird ? 'https://zoozavr.ru/catalog/index/name/full_feed_for_exotic_birds/' : 'https://lemurrr.ru/catalog' + (food?.[2] ? '/' + food[2] : '');
        alternative.textContent = food === bird ? 'Зоозавр · для экзотических птиц ↗' : 'Ле’Муррр ↗';
    }
    PetCareShops.open({ shop, foodQuery, keepSearch });
    if (!shop) document.getElementById('shopsTitle').focus({ preventScroll: true });
}

async function showClinics(shop) {
    const currentPage = Array.from(document.querySelectorAll('.page')).find(page => page.offsetParent);
    if (currentPage && currentPage.id !== 'clinicsPage') clinicsReturnPage = currentPage.id;
    hideAllPages();
    document.getElementById('clinicsPage').style.display = 'block';
    const navigation = { healthPage: 'nav-health', profilePage: 'nav-profile', shopsPage: 'nav-shops' };
    markActiveNavigation(navigation[clinicsReturnPage] || 'nav-home');
    window.scrollTo({ top: 0, behavior: 'instant' });
    try {
        const clinics = await loadClinicsRuntime();
        if (document.getElementById('clinicsPage').offsetParent) clinics.open(shop);
    } catch {
        const status = document.getElementById('clinicStatus');
        status.textContent = 'Не удалось загрузить карту. Проверьте интернет и откройте раздел ещё раз.';
        status.dataset.kind = 'error';
    }
}
function closeClinics() {
    if (clinicsReturnPage === 'healthPage') showHealth();
    else if (clinicsReturnPage === 'profilePage') showProfile();
    else if (clinicsReturnPage === 'guidesPage') showGuides();
    else if (clinicsReturnPage === 'shopsPage') showShops({ fromStock: shopsFromStock, keepSearch: true });
    else showHome();
}

function markActiveNavigation(action) {
    document.querySelectorAll(".bottom-menu a").forEach(link => {
        if (link.dataset.pcClick === action) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    });
}


// ==============================
// ГЛАВНАЯ
// ==============================

function showHome() {
    hideAllPages();
    markActiveNavigation("nav-home");

    const homePage = document.getElementById("homePage");

    if (homePage) {
        homePage.style.display = "block";
    }

    restoreTasks();
    renderHomeReminders();
}


// ==============================
// СТРАНИЦА ПИТОМЦА
// ==============================

function showPet() {
    hideAllPages();
    markActiveNavigation("nav-pet");

    const petPage = document.getElementById("petPage");

    if (petPage) {
        petPage.style.display = "block";
    }

    updatePetOnScreen();
}


// ==============================
// ЗДОРОВЬЕ
// ==============================

function setupVetLinks() {
    const section = document.getElementById('vetHelpPage');
    const services = section.querySelector('.vet-services');
    const links = Array.from(services.querySelectorAll('a'));
    const help = document.getElementById('vetLinkHelp');
    const choice = document.getElementById('vetLinkChoice');
    const status = document.getElementById('vetLinkStatus');
    const manual = document.getElementById('vetManualLink');
    const chooser = document.getElementById('vetChooseApp');
    const chrome = document.getElementById('vetChrome');
    const nativeOpen = window.PetCareNative?.openVetLink;
    const android = !!nativeOpen || /Android/i.test(navigator.userAgent);
    const installedWeb = android && !window.PetCareNative && matchMedia('(display-mode: standalone)').matches;
    document.getElementById('vetAndroidApp').hidden = !android;
    chooser.hidden = !nativeOpen;
    chrome.hidden = !android || !!window.PetCareNative || !/Chrome\//.test(navigator.userAgent);
    for (const link of links) {
        choice.add(new Option(link.querySelector('strong').textContent, link.href));
        // Let Android hand an out-of-scope navigation to the browser without a popup.
        if (installedWeb) link.target = '_self';
    }
    function selectLink() {
        status.textContent = '';
        manual.hidden = true;
        manual.value = choice.value;
        if (!chrome.hidden) {
            const url = new URL(choice.value);
            chrome.href = 'intent://' + url.host + url.pathname +
                '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
                encodeURIComponent(url.href) + ';end';
        }
    }
    function explain(message) {
        help.open = true;
        status.textContent = message;
        help.scrollIntoView({block:'nearest'});
    }
    function launch(choose) {
        nativeOpen(choice.value, choose).catch(() => {
            explain('Не удалось запустить браузер. Скопируйте ссылку и откройте её вручную.');
        });
    }
    function checkConnection(event) {
        if (navigator.onLine) return true;
        event.preventDefault();
        explain('Нет связи. Подключитесь к интернету и попробуйте ещё раз.');
        return false;
    }
    choice.addEventListener('change', selectLink);
    selectLink();
    services.addEventListener('click', event => {
        const link = event.target.closest('a');
        if (!link || event.defaultPrevented) return;
        choice.value = link.href;
        selectLink();
        if (!checkConnection(event)) return;
        if (nativeOpen) {
            event.preventDefault();
            launch(false);
        }
    });
    chooser.addEventListener('click', event => { if (nativeOpen && checkConnection(event)) launch(true); });
    chrome.addEventListener('click', checkConnection);
    document.getElementById('vetCopy').addEventListener('click', async () => {
        const url = choice.value;
        try {
            await navigator.clipboard.writeText(url);
            if (choice.value === url) status.textContent = 'Ссылка скопирована.';
        } catch {
            if (choice.value !== url) return;
            manual.hidden = false;
            manual.focus();
            manual.select();
            status.textContent = 'Скопируйте выделенную ссылку.';
        }
    });
    window.addEventListener('petcare:account-reset', () => {
        help.open = false;
        choice.selectedIndex = 0;
        selectLink();
    });
}
setupVetLinks();

function showVetHelp() {
    const page = document.getElementById("vetHelpPage");
    if (page.offsetParent) return;
    page.querySelector(".page-header button").dataset.pcClick =
        document.getElementById("healthPage").offsetParent ? "health" : "home";
    hideAllPages();
    markActiveNavigation("nav-vethelp");
    page.style.display = "block";
    document.getElementById("vetHelpTitle").focus({ preventScroll: true });
}

function showHealth() {
    hideAllPages();
    markActiveNavigation("nav-health");

    const healthPage = document.getElementById("healthPage");

    if (healthPage) {
        healthPage.style.display = "block";
    }

    updatePetOnScreen();
    renderHealthRecords();
    const weightDateInput = document.getElementById("weightLogDate");
    if (weightDateInput && !weightDateInput.value) weightDateInput.value = getLocalDateInputValue();
}


// ==============================
// НАПОМИНАНИЯ
// ==============================

function showReminders() {
    hideAllPages();
    markActiveNavigation("nav-reminders");

    const remindersPage = document.getElementById("remindersPage");

    if (remindersPage) {
        remindersPage.style.display = "block";
    }

    renderReminders();
    renderCalendar();
    renderPushSettings();
}

function showStories() {
    hideAllPages();
    markActiveNavigation("nav-stories");
    const page = document.getElementById("storiesPage");
    if (page) page.style.display = "block";
    renderStories();
}


// ==============================
// ПРОФИЛЬ
// ==============================

function showProfile() {
    hideAllPages();
    markActiveNavigation("nav-profile");

    const profilePage = document.getElementById("profilePage");

    if (profilePage) {
        profilePage.style.display = "block";
    }

    window.PetCareCare?.renderOwner();
    loadUserProfile();
}

let guidesReturnPage = "homePage";
function showGuides() {
    const currentPage = Array.from(document.querySelectorAll(".page")).find(page => page.offsetParent);
    if (currentPage && currentPage.id !== "guidesPage" && currentPage.id !== "clinicsPage") {
        guidesReturnPage = currentPage.id;
    }
    hideAllPages();
    markActiveNavigation(guidesReturnPage === "petPage" ? "nav-pet" : "nav-home");
    const page = document.getElementById("guidesPage");
    if (page) page.style.display = "block";
    window.scrollTo(0, 0);
}
function closeGuides() {
    if (guidesReturnPage === "petPage") showPet();
    else showHome();
}


// ==============================
// ФОРМА ПИТОМЦА
// ==============================

let petFormMode = "edit";
let petFormReturnPage = "petPage";
let pendingPetPhoto;
let pendingHealthPhotos = [];
let pendingReminderPhotos = [];
let photoSelectionTasks = { health: Promise.resolve(), reminder: Promise.resolve() };
let photoSelectionTokens = { health: 0, reminder: 0 };

function renderPetAvatar(element, pet) {
    if (!element) return;
    element.replaceChildren();
    element.classList.toggle("has-photo", Boolean(pet?.photoData));

    if (pet?.photoData) {
        const image = document.createElement("img");
        image.src = pet.photoData;
        image.alt = pet.name ? `Фото питомца ${pet.name}` : "Фото питомца";
        element.appendChild(image);
        return;
    }

    if (element.id === "homePetPhoto") return;
    const portrait = window.PetCareExperience?.petPortrait?.(pet);
    element.append(portrait || pet?.animal || "🐾");
}


async function compressPetPhoto(file, maxSide = 720, quality = 0.78) {
    const image = new Image();
    const canvas = document.createElement("canvas");
    const url = URL.createObjectURL(file);
    try {
        image.src = url;
        await image.decode();
        const { naturalWidth: width, naturalHeight: height } = image;
        if (!width || !height) throw new Error("Не удалось открыть изображение.");
        const scale = Math.min(1, maxSide / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Не удалось обработать изображение.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const jpeg = canvas.toDataURL("image/jpeg", quality);
        if (!jpeg.startsWith("data:image/jpeg;base64,")) throw new Error("Не удалось сохранить изображение.");
        return jpeg;
    } finally {
        URL.revokeObjectURL(url);
        canvas.width = canvas.height = 0;
    }
}

function attachmentSources(item) {
    return Array.isArray(item?.photos) && item.photos.length
        ? item.photos
        : (item?.photoData ? [item.photoData] : []);
}

function isAttachmentPhoto(photo) {
    return typeof photo === "string" && photo.startsWith("data:image/");
}

function getAttachmentPhotos(item) {
    return attachmentSources(item).filter(isAttachmentPhoto);
}

// Keep the viewer local to one card. Never mix attachments from different entries.
const attachmentViewer = (() => {
    const dialog = document.getElementById("attachmentViewer");
    const stage = dialog.querySelector(".attachment-stage");
    const image = stage.querySelector("img");
    const nav = dialog.querySelector(".attachment-navigation");
    const zoom = dialog.querySelector(".attachment-zoom");
    let photos = [], position = 0, petId, touch;

    function fit() {
        image.style.width = "";
        stage.classList.remove("zoomed");
        zoom.textContent = "Увеличить";
        stage.scrollLeft = stage.scrollTop = 0;
    }

    function toggleZoom(event) {
        if (stage.classList.contains("zoomed")) return fit();
        if (!image.naturalWidth) return;
        const x = event.target === image ? event.offsetX / image.clientWidth : .5;
        const y = event.target === image ? event.offsetY / image.clientHeight : .5;
        image.style.width = image.clientWidth * 2 + "px";
        stage.classList.add("zoomed");
        zoom.textContent = "Целиком";
        stage.scrollLeft = image.clientWidth * x - stage.clientWidth / 2;
        stage.scrollTop = image.clientHeight * y - stage.clientHeight / 2;
    }

    function show(index) {
        if (!photos.length) return;
        fit();
        position = (index + photos.length) % photos.length;
        const photo = photos[position];
        image.alt = photo.alt;
        image.src = photo.src;
        nav.hidden = photos.length < 2;
        nav.querySelector("span").textContent = `${position + 1} из ${photos.length}`;
    }

    function open(button) {
        const group = button.closest(".record-attachments, .photo-preview");
        const items = [...group.querySelectorAll(".attachment-open img")];
        const start = items.indexOf(button.querySelector("img"));
        if (start < 0 || dialog.open) return;
        petId = getActivePetKey();
        photos = items.map(img => ({src: img.src, alt: img.alt}));
        const reminder = group.id === "reminderPhotoPreview" || group.dataset.collection === "reminders";
        dialog.querySelector("h2").textContent = reminder ? "Фото к напоминанию" : "Фото к записи";
        show(start);
        dialog.showModal();
    }

    function clear() {
        if (dialog.open) return;
        photos = [];
        touch = null;
        image.removeAttribute("src");
        image.alt = "";
        fit();
    }
    function close() {
        if (dialog.open) dialog.close();
        if (photos.length) clear();
    }
    dialog.addEventListener("close", clear);
    window.addEventListener("resize", () => { if (dialog.open && stage.classList.contains("zoomed")) fit(); });
    dialog.querySelector(".attachment-close").addEventListener("click", close);
    dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
    zoom.addEventListener("click", toggleZoom);
    image.addEventListener("click", toggleZoom);
    nav.querySelector('[data-icon="back"]').addEventListener("click", () => show(position - 1));
    nav.querySelector('[data-icon="forward"]').addEventListener("click", () => show(position + 1));
    dialog.addEventListener("keydown", event => {
        if (photos.length < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        show(position + (event.key === "ArrowRight" ? 1 : -1));
    });
    // Let the browser pan a magnified photo and handle multi-touch zoom.
    stage.addEventListener("touchstart", event => {
        touch = event.touches.length === 1 && !stage.classList.contains("zoomed") ? event.touches[0] : null;
    }, {passive: true});
    stage.addEventListener("touchcancel", () => { touch = null; });
    stage.addEventListener("touchend", event => {
        if (!touch || photos.length < 2) return;
        const dx = event.changedTouches[0].clientX - touch.clientX;
        const dy = event.changedTouches[0].clientY - touch.clientY;
        touch = null;
        if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) show(position + (dx < 0 ? 1 : -1));
    }, {passive: true});
    return { open, close, checkPet() { if (dialog.open && petId !== getActivePetKey()) close(); } };
})();

function attachmentButton(photo, alt) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "attachment-open";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "Открыть " + alt);
    const image = new Image();
    image.alt = alt;
    image.src = photo;
    button.append(image);
    button.addEventListener("click", () => attachmentViewer.open(button));
    return button;
}

// Older versions shrank the first attachments to one or two pixels. The
// original can only be supplied again by the person editing the entry.
function offerPhotoReplacement(button, collection, item, index, original) {
    const user = activeUserId, token = activeDataLoadToken, pet = getActivePetKey();
    const current = () => user && user === activeUserId && token === activeDataLoadToken && pet === getActivePetKey();
    const gallery = button.parentElement;
    if (!gallery) return;
    if (!gallery.querySelector(".repair-note")) {
        const note = document.createElement("small");
        note.className = "repair-note";
        note.textContent = "Повреждённые снимки можно выбрать заново из галереи.";
        gallery.prepend(note);
    }
    const label = document.createElement("label");
    label.className = "photo-upload-button repair-photo";
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.className = "photo-file-input";
    const caption = document.createElement("span");
    const title = `Заменить фото ${index + 1}`;
    caption.textContent = title;
    input.setAttribute("aria-label", title + ". Снимок повреждён.");
    label.append(input, caption);
    button.replaceWith(label);
    input.addEventListener("change", async () => {
        const file = input.files[0];
        input.value = "";
        if (!file || !current() || input.disabled) return;
        input.disabled = true;
        caption.textContent = "Сохранение…";
        try {
            const photo = await prepareAttachmentPhoto(file);
            if (!current()) return;
            const entry = appData[collection].find(row => row.id === item.id && String(row.petId) === pet);
            if (!entry || attachmentSources(entry)[index] !== original) {
                return alert("Запись изменилась. Откройте её ещё раз.");
            }
            const key = entry.photos?.length ? "photos" : "photoData";
            const previous = entry[key];
            const replacement = key === "photos" ? previous.map((src,i) => i === index ? photo : src) : photo;
            entry[key] = replacement;
            try { await saveData(); }
            catch {
                if (entry[key] === replacement) entry[key] = previous;
                if (current()) alert("Не удалось сохранить снимок. Проверьте свободное место и повторите попытку.");
                return;
            }
            if (current()) {
                renderEventHistory();
                if (collection === "reminders") renderReminders();
            }
        } catch {
            if (current()) alert("Не удалось открыть снимок. Выберите JPG или PNG до 10 МБ.");
        } finally {
            input.disabled = false;
            caption.textContent = title;
        }
    });
}

function appendAttachmentPhotos(container, item, collection) {
    const photos = attachmentSources(item);
    if (!photos.length) return;

    const gallery = document.createElement("div");
    gallery.className = "record-attachments";
    gallery.dataset.collection = collection;
    const type = collection === "reminders" ? "напоминанию" : "записи";
    photos.forEach((photoData, index) => {
        if (!isAttachmentPhoto(photoData)) return;
        const button = attachmentButton(photoData, `фото к ${type} «${item.name}», снимок ${index + 1}`);
        const image = button.querySelector("img");
        image.className = "record-attachment";
        const repair = () => offerPhotoReplacement(button, collection, item, index, photoData);
        image.addEventListener("error", repair, { once: true });
        image.addEventListener("load", () => {
            if (Math.max(image.naturalWidth, image.naturalHeight) <= 8) repair();
        }, { once: true });
        gallery.append(button);
    });
    if (gallery.childElementCount) container.appendChild(gallery);
}

function renderAttachmentPreview(containerId, photos, altText, onRemove) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.replaceChildren();
    if (!Array.isArray(photos)) return;

    photos.forEach((photoData, index) => {
        if (!isAttachmentPhoto(photoData)) return;

        const item = document.createElement("div");
        item.className = "photo-preview-item";

        const open = attachmentButton(photoData, `${altText.toLowerCase()}, снимок ${index + 1}`);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "attachment-remove-button";
        removeButton.textContent = "Убрать";
        removeButton.setAttribute("aria-label", `Убрать фото ${index + 1}`);
        removeButton.addEventListener("click", () => onRemove(index));

        item.append(open, removeButton);
        container.appendChild(item);
    });
}

function prepareAttachmentPhoto(file) {
    const supported = file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name);
    if (!supported || !file.size || file.size > 10 * 1024 * 1024) throw new Error("invalid_photo");
    return compressPetPhoto(file);
}

function queueAttachmentPhotoSelection(event, section) {
    const input = event.target;
    const files = Array.from(input.files || []);
    input.value = "";
    if (!files.length) return;
    const token = photoSelectionTokens[section];
    // Decode one camera image at a time. Never pass the file index as maxSide.
    photoSelectionTasks[section] = photoSelectionTasks[section].then(async () => {
        const photos = [];
        for (const file of files) {
            if (token !== photoSelectionTokens[section]) return;
            try { photos.push(await prepareAttachmentPhoto(file)); }
            catch { /* Keep the readable images in their original order. */ }
        }
        if (token !== photoSelectionTokens[section]) return;
        if (section === "health") {
            pendingHealthPhotos.push(...photos);
            renderAttachmentPreview("recordPhotoPreview", pendingHealthPhotos, "Фото к записи о здоровье", removeHealthPhoto);
        } else {
            pendingReminderPhotos.push(...photos);
            renderAttachmentPreview("reminderPhotoPreview", pendingReminderPhotos, "Фото к напоминанию", removeReminderPhoto);
        }
        if (photos.length !== files.length) {
            PetCareExperience.entryError(input.id, `Добавлено фото: ${photos.length} из ${files.length}. Для остальных выберите JPG или PNG до 10 МБ.`);
        }
    });
}

async function waitForPhotoSelection(section) {
    let task;
    do {
        task = photoSelectionTasks[section];
        await task;
    } while (task !== photoSelectionTasks[section]);
}

function removeHealthPhoto(index) {
    pendingHealthPhotos.splice(index, 1);
    renderAttachmentPreview("recordPhotoPreview", pendingHealthPhotos, "Фото к записи о здоровье", removeHealthPhoto);
}

function clearHealthPhotos() {
    photoSelectionTokens.health += 1;
    photoSelectionTasks.health = Promise.resolve();
    pendingHealthPhotos = [];
    const input = document.getElementById("recordPhotoInput");
    if (input) input.value = "";
    renderAttachmentPreview("recordPhotoPreview", pendingHealthPhotos, "Фото к записи о здоровье", removeHealthPhoto);
}

function removeReminderPhoto(index) {
    pendingReminderPhotos.splice(index, 1);
    renderAttachmentPreview("reminderPhotoPreview", pendingReminderPhotos, "Фото к напоминанию", removeReminderPhoto);
}

function clearReminderPhotos() {
    photoSelectionTokens.reminder += 1;
    photoSelectionTasks.reminder = Promise.resolve();
    pendingReminderPhotos = [];
    const input = document.getElementById("reminderPhotoInput");
    if (input) input.value = "";
    renderAttachmentPreview("reminderPhotoPreview", pendingReminderPhotos, "Фото к напоминанию", removeReminderPhoto);
}

window.addEventListener("petcare:account-reset", () => {
    attachmentViewer.close();
    clearHealthPhotos();
    clearReminderPhotos();
});


async function handlePetPhotoSelection(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const user = activeUserId, token = activeDataLoadToken, pet = getActivePetKey();
    const current = () => user && user === activeUserId && token === activeDataLoadToken &&
        pet === getActivePetKey() && event.target.files?.[0] === file;
    if (!file.type.startsWith("image/")) {
        alert("Выберите файл изображения.");
        event.target.value = "";
        return;
    }
    if (file.size > 10 * 1024 * 1024) {
        alert("Размер исходного фото должен быть не больше 10 МБ.");
        event.target.value = "";
        return;
    }

    try {
        const photo = await compressPetPhoto(file);
        if (!current()) return;
        pendingPetPhoto = photo;
        renderPetAvatar(document.getElementById("petPhotoPreview"), {
            name: document.getElementById("nameInput")?.value.trim(),
            photoData: pendingPetPhoto
        });
    } catch (error) {
        if (!current()) return;
        console.error("Ошибка обработки фото питомца:", error);
        alert("Не удалось подготовить фотографию. Попробуйте выбрать другой файл.");
        event.target.value = "";
    }
}


function removePetPhoto() {
    pendingPetPhoto = null;
    const photoInput = document.getElementById("petPhotoInput");
    if (photoInput) photoInput.value = "";
    renderPetAvatar(document.getElementById("petPhotoPreview"), {
        animal: document.getElementById("animalInput")?.value || "🐶"
    });
}

function openPetForm(createNew = false, returnPage = "petPage") {
    petFormMode = createNew ? "create" : "edit";
    petFormReturnPage = returnPage;
    hideAllPages();
    markActiveNavigation(returnPage === "healthPage" ? "nav-health" : "nav-pet");

    const petForm = document.getElementById("petForm");

    if (petForm) {
        petForm.style.display = "block";
    }

    fillPetForm();
}


function closePetForm() {
    if (petFormReturnPage === "healthPage") showHealth();
    else if (petFormReturnPage === "remindersPage") showReminders();
    else showPet();
}


function fillPetForm() {
    const nameInput = document.getElementById("nameInput");
    const breedInput = document.getElementById("breedInput");
    const weightInput = document.getElementById("weightInput");
    const birthDateInput = document.getElementById("birthDateInput");
    const sexInput = document.getElementById("sexInput");
    const colorInput = document.getElementById("colorInput");
    const chipInput = document.getElementById("chipInput");
    const allergiesInput = document.getElementById("allergiesInput");
    const medicationsInput = document.getElementById("medicationsInput");
    const vetClinicInput = document.getElementById("vetClinicInput");
    const vetPhoneInput = document.getElementById("vetPhoneInput");
    const animalInput = document.getElementById("animalInput");
    const formTitle = document.getElementById("petFormTitle");
    const saveButton = document.getElementById("savePetButton");
    const photoInput = document.getElementById("petPhotoInput");
    const formPet = petFormMode === "create" ? null : appData.pet;

    pendingPetPhoto = undefined;
    if (photoInput) photoInput.value = "";
    if (formTitle) formTitle.textContent = petFormMode === "create" ? "Новый питомец" : "Данные питомца";
    if (saveButton) saveButton.textContent = petFormMode === "create" ? "💾 Добавить питомца" : "💾 Сохранить";

    if (nameInput) {
        nameInput.value = formPet?.name || "";
    }

    if (breedInput) {
        breedInput.value = formPet?.breed || "";
    }

    if (weightInput) {
        weightInput.value = formPet?.weight || "";
    }

    if (birthDateInput) birthDateInput.value = formPet?.birthDate || "";
    if (sexInput) sexInput.value = formPet?.sex || "";
    if (colorInput) colorInput.value = formPet?.color || "";
    if (chipInput) chipInput.value = formPet?.chipNumber || "";
    if (allergiesInput) allergiesInput.value = formPet?.allergies || "";
    if (medicationsInput) medicationsInput.value = formPet?.medications || "";
    if (vetClinicInput) vetClinicInput.value = formPet?.vetClinic || "";
    if (vetPhoneInput) vetPhoneInput.value = formPet?.vetPhone || "";

    if (animalInput) {
        animalInput.value = formPet?.animal || "🐶";
    }

    renderPetAvatar(document.getElementById("petPhotoPreview"), formPet || { animal: animalInput?.value || "🐶" });
    window.PetCareExperience?.previewPet(formPet || { animal: animalInput?.value || "🐶" });
}


// ==============================
// СОХРАНЕНИЕ ПИТОМЦА
// ==============================

async function savePet() {
    const nameInput = document.getElementById("nameInput");
    const breedInput = document.getElementById("breedInput");
    const weightInput = document.getElementById("weightInput");
    const birthDateInput = document.getElementById("birthDateInput");
    const sexInput = document.getElementById("sexInput");
    const colorInput = document.getElementById("colorInput");
    const chipInput = document.getElementById("chipInput");
    const allergiesInput = document.getElementById("allergiesInput");
    const medicationsInput = document.getElementById("medicationsInput");
    const vetClinicInput = document.getElementById("vetClinicInput");
    const vetPhoneInput = document.getElementById("vetPhoneInput");
    const animalInput = document.getElementById("animalInput");

    const isCreating = petFormMode === "create";
    const previousPet = isCreating ? null : appData.pet;
    const name = nameInput ? nameInput.value.trim() : "";
    const breed = breedInput ? breedInput.value.trim() : "";
    const weight = weightInput ? weightInput.value : "";
    const animal = animalInput ? animalInput.value : "🐶";
    if (!animal || (animal === "🐊" && !PetCareExperience.hasWinterPet())) {
        alert("Выберите доступный тип животного.");
        return;
    }
    const chipNumber = chipInput?.value.trim() || "";

    if (!name) {
        alert("Введите имя питомца!");
        return;
    }

    const { data: userData, error: userError } = await getPetCareUser();
    if (userError || !userData.user || userData.user.id !== activeUserId) {
        alert("Сначала войдите в аккаунт!");
        return;
    }

    const pet = {
        ...(previousPet || {}),
        id: previousPet ? getPetKey(previousPet) : `pet-${Date.now()}`,
        name,
        breed,
        weight: weight ? Number(weight) : null,
        animal,
        dogModel: animal === "🐶" ? document.getElementById("dogModelInput").value : "",
        catModel: animal === "🐱" ? document.getElementById("dogModelInput").value : "",
        smallPetModel: PetCareExperience.catalogFor(animal)?.field === "smallPetModel" ? document.getElementById("dogModelInput").value : "",
        birthDate: birthDateInput?.value || "",
        sex: sexInput?.value || "",
        color: colorInput?.value.trim() || "",
        chipNumber,
        allergies: allergiesInput?.value.trim() || "",
        medications: medicationsInput?.value.trim() || "",
        vetClinic: vetClinicInput?.value.trim() || "",
        vetPhone: vetPhoneInput?.value.trim() || "",
        photoData: pendingPetPhoto === undefined ? (previousPet?.photoData || null) : pendingPetPhoto,
        dbId: previousPet?.dbId || null,
        isPlaceholder: false,
        weightHistory: Array.isArray(previousPet?.weightHistory) ? [...previousPet.weightHistory] : []
    };
    if (!pet.weightHistory.length && Number(previousPet?.weight) > 0) {
        pet.weightHistory.push({ id: `initial-${getPetKey(previousPet)}`, date: getLocalDateInputValue(), value: Number(previousPet.weight) });
    }
    if (Number(weight) > 0 && Number(weight) !== Number(previousPet?.weight)) {
        pet.weightHistory.push({ id: `weight-${Date.now()}`, date: getLocalDateInputValue(), value: Number(weight) });
    }
    const before = {...appData,pets:[...appData.pets]};
    appData.legacyPetsImported=true;

    const previousKey = previousPet ? getPetKey(previousPet) : null;
    const newPetKey = getPetKey(pet);
    if (!isCreating && previousKey !== newPetKey) {
        appData.healthRecords = appData.healthRecords.map(record =>
            String(record.petId) === previousKey ? { ...record, petId: newPetKey } : record
        );
        appData.reminders = appData.reminders.map(reminder =>
            String(reminder.petId) === previousKey ? { ...reminder, petId: newPetKey } : reminder
        );
    }

    if (isCreating) {
        appData.pets.push(pet);
    } else {
        const petIndex = appData.pets.findIndex(existing => getPetKey(existing) === previousKey);
        if (petIndex >= 0) appData.pets[petIndex] = pet;
        else appData.pets.push(pet);
    }

    appData.pet = pet;
    appData.activePetId = getPetKey(pet);
    normalizeAppData();
    const savedPet=appData.pet;
    try {
        if (!await saveOnDevice() || activeUserId !== userData.user.id) return;
    } catch {
        if (appData.pet===savedPet) {
            Object.assign(appData,before);
            updateHomeOverview();
            alert("Не удалось сохранить питомца на устройстве. Проверьте свободное место и повторите.");
        }
        return;
    }
    if(isCreating)window.PetCareCare?.recordEvent("pet_added");
    updatePetOnScreen();
    closePetForm();

    alert("Питомец сохранён на устройстве.");
}


async function deletePet() {
    const pet = appData.pet;
    if (!pet || pet.isPlaceholder) {
        alert("Сначала добавьте питомца в профиль.");
        return;
    }

    const petName = pet.name || "этого питомца";
    const confirmed = window.confirm(
        `Удалить ${petName}? Вместе с карточкой будут удалены его документы, записи о здоровье, напоминания и история. Это действие нельзя отменить.`
    );
    if (!confirmed) return;

    const { data: userData, error: userError } = await getPetCareUser();
    if (userError || !userData.user || userData.user.id !== activeUserId) {
        alert("Сначала войдите в аккаунт.");
        return;
    }

    try {
        if (!window.PetCareDocuments) throw new Error("Раздел документов ещё не загружен. Обновите страницу и повторите удаление.");
        await window.PetCareDocuments.removePet(getPetKey(pet), userData.user.id);
        if (activeUserId !== userData.user.id) return;
    } catch (error) {
        alert(error.message || "Не удалось удалить документы питомца. Повторите попытку.");
        return;
    }

    if(pet.dbId!=null)await PetCareFiles.legacyDelete(pet.dbId);

    appData.legacyPetsImported=true;
    const deletedPetId = getPetKey(pet);
    appData.medicationCourses=(appData.medicationCourses||[]).filter(r=>String(r.petId)!==deletedPetId);
    appData.medicationIntakes=(appData.medicationIntakes||[]).filter(r=>String(r.petId)!==deletedPetId);
    for (const key of ['wellbeingEntries','expenses','foodStocks']) appData[key]=(appData[key]||[]).filter(r=>String(r.petId)!==deletedPetId);
    const remainingPets = appData.pets.filter(item => getPetKey(item) !== deletedPetId);
    appData.healthRecords = appData.healthRecords.filter(record => String(record.petId ?? deletedPetId) !== deletedPetId);
    appData.reminders = appData.reminders.filter(reminder => String(reminder.petId ?? deletedPetId) !== deletedPetId);
    appData.completedTasks = appData.completedTasks.filter(task => String(task.petId) !== deletedPetId);
    appData.activityHistory = appData.activityHistory.filter(event => String(event.petId) !== deletedPetId);
    const removedStories = appData.storyProjects.filter(story => String(story.petId) === deletedPetId);
    const removedStoryPaths = removedStories.flatMap(story => [
        story.videoPath, story.previousVideoPath, story.videoPosterPath, story.previousVideoPosterPath, story.collagePath,
        ...(Array.isArray(story.photos) ? story.photos.map(photo => photo.path) : [])
    ]).filter(Boolean);
    appData.storyProjects = appData.storyProjects.filter(story => String(story.petId) !== deletedPetId);

    const nextPet = remainingPets[0] || {
        id: `empty-${Date.now()}`,
        name: "",
        breed: "",
        weight: null,
        animal: "🐾",
        dbId: null,
        isPlaceholder: true,
        weightHistory: []
    };
    appData.pets = remainingPets.length ? remainingPets : [nextPet];
    appData.pet = nextPet;
    appData.activePetId = getPetKey(nextPet);
    normalizeAppData();
    if (removedStoryPaths.length) {
        const { error: storageError } = await supabaseClient.storage
            .from(STORY_STORAGE_BUCKET)
            .remove(removedStoryPaths);
        if (storageError) console.warn("Не удалось удалить часть файлов истории питомца из хранилища:", storageError);
        removedStoryPaths.forEach(path => {
            storyMediaUrlCache.delete(path);
            storyCollageBlobCache.delete(path);
            storyMovieBlobCache.delete(path);
        });
    }
    let synced = await saveData();
    if (!synced) synced = await saveData();
    updatePetOnScreen();
    renderHealthRecords();
    renderReminders();
    renderHomeReminders();
    renderCalendar();
    renderStories();

    if (!synced) {
        alert("Питомец удалён на этом устройстве, но не удалось сохранить изменения в облаке. Проверьте интернет и повторите действие позже.");
    } else {
        alert(remainingPets.length
            ? `${petName} удалён из профиля.`
            : `${petName} удалён. Добавьте питомца, чтобы продолжить работу с карточкой.`);
    }
}


// ==============================
// ОБНОВЛЕНИЕ ПИТОМЦА НА ЭКРАНЕ
// ==============================

function updatePetOnScreen() {
    attachmentViewer.checkPet();
    const pet = appData.pet || {};
    window.PetCareExperience?.updatePet(pet);
    updateHomeOverview();

    const name = pet.name || (pet.isPlaceholder ? "Добавьте питомца" : "Барни");
    const breed = pet.breed || (pet.isPlaceholder ? "Начните с имени и фотографии" : window.PetCareExperience?.animalName?.(pet.animal) || "Порода не указана");
    const weight = pet.weight;

    const nameElement = document.getElementById("petName");
    const breedElement = document.getElementById("petBreed");
    const weightElement = document.getElementById("petWeight");
    const photoElement = document.getElementById("petPhoto");

    if (nameElement) nameElement.textContent = name;
    if (breedElement) breedElement.textContent = breed;

    if (weightElement) {
        weightElement.textContent = weight ? weight + " кг" : "Не указан";
    }
    const identityFields = {
        petSex: pet.sex === "male" ? "Самец" : pet.sex === "female" ? "Самка" : "Не указан",
        petColor: pet.color || "Не указан",
        petChip: pet.chipNumber || "Не указан"
    };
    Object.entries(identityFields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });

    renderPetAvatar(photoElement, pet);
    const photoAction = document.querySelector("#petPage .photo-edit-text");
    if (photoAction) photoAction.textContent = pet.photoData ? "Изменить фото" : "Выбрать фото";

    const homeName = document.getElementById("homePetName");
    const homeBreed = document.getElementById("homePetBreed");
    const homePhoto = document.getElementById("homePetPhoto");

    if (homeName) {
        homeName.textContent = name;
        homeName.classList.toggle("long-name", name.length > 9);
    }
    if (homeBreed) {
        const age = pet.birthDate && formatPetAge(pet.birthDate).replace(/(\d) /g, "$1\u00a0");
        const details = [age, weight && weight + "\u00a0кг"].filter(Boolean);
        homeBreed.textContent = breed;
        if (details.length) {
            const stats = document.createElement("span");
            stats.classList.toggle("two-stats", details.length === 2);
            stats.textContent = details.join(" · ");
            homeBreed.append(stats);
        }
    }
    renderPetAvatar(homePhoto, pet);

    const healthName = document.getElementById("healthPetName");

    if (healthName) {
        healthName.textContent = name;
    }
    const healthAvatar = document.getElementById("healthAvatar");
    if (healthAvatar) {
        healthAvatar.hidden = !pet.photoData;
        if (pet.photoData) renderPetAvatar(healthAvatar, pet);
        else healthAvatar.replaceChildren();
    }

    const noDetails = ![pet.allergies, pet.medications, pet.vetClinic, pet.vetPhone].some(value => String(value || "").trim());
    document.getElementById("passportEmpty").hidden = !noDetails;
    document.querySelector("#healthPage .passport-grid").hidden = noDetails;
    document.querySelector("#healthPage [data-pc-click=pet-edit-health]").textContent = noDetails ? "Заполнить" : "Изменить";
    const healthFields = {
        healthAllergies: pet.allergies || "Не указаны",
        healthMedications: pet.medications || "Не указаны",
        healthVetClinic: pet.vetClinic || "Не указана",
        healthVetPhone: pet.vetPhone || "Не указан"
    };
    Object.entries(healthFields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
    const ageElement = document.getElementById("petAge");
    if (ageElement) ageElement.textContent = formatPetAge(pet.birthDate);

    renderPetSwitcher();
    renderWeightHistory();
    renderEventHistory();
    renderCalendar();
    renderAppointments();
}

function updateHomeOverview() {
    const petId = getActivePetKey();
    const belongs = row => String(row.petId ?? petId) === petId;
    window.PetCareExperience?.updateSummary({
        health: (appData.healthRecords || []).filter(belongs).length,
        reminders: (appData.reminders || []).filter(belongs).filter(row => !isReminderCompleted(row)).length,
        photos: (appData.storyProjects || []).filter(belongs).reduce((sum, story) => sum + (story.photos || []).length, 0)
    });
}

function formatPetAge(birthDate) {
    if (!birthDate) return "Возраст не указан";
    const birth = parseReminderDate(birthDate);
    if (!birth || birth > new Date()) return "Возраст не указан";
    const today = new Date();
    let months = (today.getFullYear() - birth.getFullYear()) * 12 + today.getMonth() - birth.getMonth();
    if (today.getDate() < birth.getDate()) months -= 1;
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    if (years === 0) return `${Math.max(0, remainingMonths)} мес.`;
    const unit = { one: "год", few: "года", many: "лет" }[new Intl.PluralRules("ru").select(years)] || "лет";
    return `${years} ${unit}` + (remainingMonths ? ` ${remainingMonths} мес.` : "");
}


function renderPetSwitcher() {
    document.querySelectorAll(".pet-switcher-select").forEach(switcher => {
        switcher.replaceChildren();
        appData.pets.forEach(pet => {
            const option = document.createElement("option");
            option.value = getPetKey(pet);
            option.textContent = pet.name || "Питомец без имени";
            switcher.appendChild(option);
        });
        switcher.value = getActivePetKey();
    });
}


async function switchPet(petId) {
    const selectedPet = appData.pets.find(pet => getPetKey(pet) === String(petId));
    if (!selectedPet) return;
    cancelAssistantRequest();

    appData.pet = selectedPet;
    appData.activePetId = getPetKey(selectedPet);
    window.PetCareDocuments?.refreshPet();
    normalizeAppData();
    updatePetOnScreen();
    renderHealthRecords();
    renderReminders();
    renderWeightHistory();
    renderEventHistory();
    renderCalendar();
    renderHomeReminders();
    renderStories();
    restoreTasks();
    if (document.getElementById("assistantPage")?.style.display === "block") {
        renderAssistantConversation();
        updateAssistantProfileStatus();
    }
    await saveData();
    if(navigator.onLine)startAssistantProfileLive();

}


// ==============================
// ЗАГРУЗКА ПИТОМЦА ИЗ SUPABASE
// ==============================

async function loadPetFromDatabase(expectedUserId, token) {
    const current = () => activeUserId === expectedUserId && activeDataLoadToken === token && !appData.legacyPetsImported;
    try {
        const { data: userData, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !userData.user || userData.user.id !== expectedUserId || !current()) {
            console.error("Пользователь не авторизован.");
            return;
        }

        const result = await supabaseClient
            .from("pets")
            .select("*")
            .eq("user_id", userData.user.id)
            .order("id", { ascending: false });

        if (!current()) return;

        if (result.error) {
            console.error("Ошибка загрузки питомца:", result.error);
            return;
        }

        const databasePets = Array.isArray(result.data) ? result.data : [];
        if (!databasePets.length) return true;

        const savedPetsById = new Map(appData.pets
            .filter(pet => pet.dbId != null)
            .map(pet => [String(pet.dbId), pet]));
        const isDefaultPlaceholder = pet => getPetKey(pet) === "legacy-default"
            && pet.name === "Барни"
            && pet.breed === "Золотистый ретривер"
            && String(pet.weight) === "28"
            && !pet.photoData;
        const loadedPets = databasePets.map(row => {
            const savedPet = savedPetsById.get(String(row.id)) || {};
            return {
                ...savedPet,
                id: String(row.id),
                dbId: row.id,
                name: row.name || savedPet.name || "Барни",
                breed: row.breed ?? savedPet.breed ?? "",
                weight: Array.isArray(savedPet.weightHistory)
                    ? (savedPet.weight ?? null)
                    : (row.weight ?? savedPet.weight ?? ""),
                animal: row.animal || savedPet.animal || "🐶",
                photoData: savedPet.photoData || null
            };
        });
        const databaseIds = new Set(loadedPets.map(pet => String(pet.dbId)));
        const localOnlyPets = appData.pets.filter(pet => {
            return !pet.isPlaceholder && pet.dbId == null && !databaseIds.has(getPetKey(pet)) && !isDefaultPlaceholder(pet);
        });
        appData.pets = [...loadedPets, ...localOnlyPets];

        const selectedPet = appData.pets.find(pet => getPetKey(pet) === String(appData.activePetId))
            || loadedPets[0]
            || appData.pets[0];
        const defaultPlaceholderWasRemoved = appData.pets.every(pet => !isDefaultPlaceholder(pet));
        if (defaultPlaceholderWasRemoved) {
            appData.healthRecords = appData.healthRecords.map(record =>
                String(record.petId) === "legacy-default"
                    ? { ...record, petId: getPetKey(selectedPet) }
                    : record
            );
            appData.reminders = appData.reminders.map(reminder =>
                String(reminder.petId) === "legacy-default"
                    ? { ...reminder, petId: getPetKey(selectedPet) }
                    : reminder
            );
        }
        appData.activePetId = getPetKey(selectedPet);
        appData.pet = selectedPet;
        normalizeAppData();
        updatePetOnScreen();
        renderHealthRecords();
        renderReminders();
        restoreTasks();
        return true;
    } catch (error) {
        console.error("Ошибка загрузки питомца:", error);
    }
}

 

// ==============================
// ЗДОРОВЬЕ — ФОРМА
// ==============================

function openHealthForm() {
    clearHealthPhotos();

    const dateInput = document.getElementById("recordDate");
    const nextDateInput = document.getElementById("recordNextDate");
    const nameInput = document.getElementById("recordName");
    const noteInput = document.getElementById("recordNote");
    if (dateInput) dateInput.value = getLocalDateInputValue();
    if (nextDateInput) nextDateInput.value = "";
    if (nameInput) nameInput.value = "";
    if (noteInput) noteInput.value = "";
    ["recordClinic", "recordDiagnosis", "recordPrescription", "recordLabName", "recordLabResult", "recordTreatment"].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.value = "";
    });
    const typeInput = document.getElementById("recordType");
    if (typeInput) typeInput.value = "Прививка";
    updateHealthRecordFields();

    hideAllPages();
    markActiveNavigation("nav-health");

    const healthForm = document.getElementById("healthForm");

    if (healthForm) {
        renderPetSwitcher();
        window.PetCareExperience.prepareEntry(healthForm);
        healthForm.style.display = "block";
    }
}

function closeHealthForm() {
    showHealth();
}

function updateHealthRecordFields() {
    const type = document.getElementById("recordType")?.value;
    const groups = {
        recordVisitFields: type === "Ветеринар",
        recordLabFields: type === "Анализы",
        recordParasiteFields: type === "Обработка от паразитов"
    };
    Object.entries(groups).forEach(([id, visible]) => {
        const group = document.getElementById(id);
        if (group) group.hidden = !visible;
    });
}


// ==============================
// СОХРАНЕНИЕ ЗАПИСИ ЗДОРОВЬЯ
// ==============================

// A second tap or a late photo from an earlier form must not create another
// entry or attach the photo to a different pet.
async function submitPetEntry(button, section, save) {
    if (!activeUserId || button.disabled) return;
    const form = button.closest('.page');
    const picker = form.querySelector('.entry-pet select');
    const user = activeUserId, pet = getActivePetKey(), token = photoSelectionTokens[section];
    const current = () => activeUserId === user && getActivePetKey() === pet &&
        photoSelectionTokens[section] === token && form.style.display === 'block';
    button.disabled = picker.disabled = true;
    button.setAttribute('aria-busy','true');
    try {
        await waitForPhotoSelection(section);
        if (!current()) return;
        if (form.querySelector('.photo-file-input[aria-invalid=true]') &&
            !confirm("Не все фотографии добавлены. Сохранить запись без недостающих снимков?")) return;
        await save(current);
    } finally {
        button.disabled = picker.disabled = false;
        button.removeAttribute('aria-busy');
    }
}

async function saveHealthRecord(current) {

    const type = document.getElementById("recordType").value;
    const name = document.getElementById("recordName").value.trim();
    const date = document.getElementById("recordDate").value;
    const nextDate = document.getElementById("recordNextDate")?.value || "";
    const note = document.getElementById("recordNote").value.trim();
    const fieldValue = id => document.getElementById(id)?.value.trim() || "";

    if (!name) return PetCareExperience.entryError('recordName','Введите название записи.');
    if (!date) return PetCareExperience.entryError('recordDate','Укажите дату записи.');
    if (type === "Анализы" && !fieldValue("recordLabResult")) {
        return PetCareExperience.entryError('recordLabResult','Укажите результат исследования.');
    }

    const record = {
        id: createEntryId("health"),
        type: type,
        name: name,
        date: date,
        nextDate,
        note: note,
        clinic: type === "Ветеринар" ? fieldValue("recordClinic") : "",
        diagnosis: type === "Ветеринар" ? fieldValue("recordDiagnosis") : "",
        prescription: type === "Ветеринар" ? fieldValue("recordPrescription") : "",
        labName: type === "Анализы" ? fieldValue("recordLabName") : "",
        labResult: type === "Анализы" ? fieldValue("recordLabResult") : "",
        treatment: type === "Обработка от паразитов" ? fieldValue("recordTreatment") : "",
        photos: [...pendingHealthPhotos],
        petId: getActivePetKey()
    };

    const profile=appData;
    appData.healthRecords.push(record);
    if (nextDate) {
        const followUpTypes = {
            "Прививка": "Прививка",
            "Лекарство": "Лекарство",
            "Ветеринар": "Ветеринар",
            "Обработка от паразитов": "Обработка от паразитов и клещей",
            "Анализы": "Ветеринар"
        };
        appData.reminders.push({
            id: `health-followup-${record.id}`,
            type: followUpTypes[type] || "Уход",
            name: `Повтор: ${name}`,
            date: nextDate,
            time: "",
            repeat: "once",
            photos: [],
            petId: getActivePetKey(),
            sourceRecordId: String(record.id)
        });
    }

    try {
        if (!await saveOnDevice()) return;
    } catch {
        // Keep the draft and photos in the form. Retrying must not duplicate
        // either the health entry or its automatically scheduled follow-up.
        if (profile !== appData) return;
        appData.healthRecords = appData.healthRecords.filter(item => item !== record);
        appData.reminders = appData.reminders.filter(item => item.sourceRecordId !== String(record.id));
        updateHomeOverview();
        if (current()) PetCareExperience.entryError('recordName','Не удалось сохранить запись на устройстве. Проверьте свободное место и повторите.');
        return;
    }
    if (!current()) return;
    renderHealthRecords();
    renderReminders();
    renderHomeReminders();
    renderCalendar();
    clearHealthPhotos();
    closeHealthForm();
}


// ==============================
// ДОБАВИТЬ ЗАПИСЬ ЗДОРОВЬЯ
// ==============================

function addHealthRecordToScreen(record) {
    const container = document.getElementById("healthRecords");

    if (!container) {
        return;
    }

    const recordElement = document.createElement("div");
    recordElement.className = "health-record";

    const iconElement = document.createElement("div");
    iconElement.className = "record-icon";
    iconElement.append(PetCareExperience.icon(entryIcon(record.type, "health")));

    const info = document.createElement("div");
    info.className = "record-info";
    const title = document.createElement("strong");
    title.textContent = record.name;
    const date = document.createElement("small");
    date.textContent = record.date ? formatHistoryDate(record.date) : "Дата не указана";
    info.append(title, date);
    if (record.nextDate) {
        const followUp = document.createElement("small");
        followUp.className = "follow-up-date";
        followUp.textContent = `Следующая процедура: ${formatHistoryDate(record.nextDate)}`;
        info.appendChild(followUp);
    }
    if (record.note) {
        const note = document.createElement("small");
        note.textContent = record.note;
        info.appendChild(note);
    }
    appendHealthRecordDetails(info, record);
    appendAttachmentPhotos(info, record, "healthRecords");
    recordElement.append(iconElement, info, createEntryDeleteButton(
        "health-delete", record.id, record.petId ?? getActivePetKey(), `Удалить запись «${record.name}»`
    ));

    container.appendChild(recordElement);
}

function appendHealthRecordDetails(container, record) {
    if (record.source?.kind === "clinic-connection") {
        const source = document.createElement("small");
        source.className = "clinic-import-label";
        source.textContent = "Получено из клиники";
        container.appendChild(source);
    }
    const fields = [
        ["Клиника", record.clinic],
        ["Диагноз", record.diagnosis],
        ["Назначения", record.prescription],
        ["Исследование", record.labName],
        ["Результат", record.labResult],
        ["Обработка", record.treatment]
    ].filter(([, value]) => value);
    if (!fields.length) return;
    const details = document.createElement("dl");
    details.className = "health-record-details";
    fields.forEach(([label, value]) => {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = value;
        details.append(term, description);
    });
    container.appendChild(details);
}


// ==============================
// ПОКАЗАТЬ ВСЕ ЗАПИСИ ЗДОРОВЬЯ
// ==============================

function renderHealthRecords() {
    renderEventHistory();
}

function formatHistoryDate(value) {
    const date = parseReminderDate(value);
    return date ? date.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "Дата не указана";
}

function resetEntryHistoryFilters(kind = "all") {
    ["historySearch", "historyFromDate", "historyToDate"].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.value = "";
    });
    const select = document.getElementById("historyTypeFilter");
    if (select) select.value = ["all", "health", "weight", "reminder", "task"].includes(kind) ? kind : "all";
    renderEventHistory();
}

function openEntryHistory(button) {
    if (!activeUserId) return;
    const allowedPages = ["homePage", "petPage", "healthPage", "remindersPage", "storiesPage", "profilePage"];
    historyReturnPageId = allowedPages.find(id => document.getElementById(id)?.style.display === "block") || "homePage";
    const navigation = { homePage: "nav-home", petPage: "nav-pet", healthPage: "nav-health", remindersPage: "nav-reminders", storiesPage: "nav-stories", profilePage: "nav-profile" };
    hideAllPages();
    markActiveNavigation(navigation[historyReturnPageId]);
    const page = document.getElementById("entryHistoryPage");
    if (!page) return;
    page.style.display = "block";
    renderPetSwitcher();
    resetEntryHistoryFilters(button?.dataset.historyType || "all");
    window.scrollTo(0, 0);
    document.getElementById("entryHistoryTitle")?.focus({ preventScroll: true });
}

function closeEntryHistory() {
    const destinations = { homePage: showHome, petPage: showPet, healthPage: showHealth, remindersPage: showReminders, storiesPage: showStories, profilePage: showProfile };
    const destination = historyReturnPageId;
    (destinations[destination] || showHome)();
    window.scrollTo(0, 0);
    document.getElementById(destination)?.querySelector('[data-pc-click="history-open"]')?.focus({ preventScroll: true });
}

function buildPetEventHistory() {
    const petId = getActivePetKey();
    const health = appData.healthRecords
        .filter(record => String(record.petId ?? petId) === petId)
        .map(record => ({
            id: `health-${record.id}`,
            entryType: "health",
            entryId: record.id,
            petId,
            kind: "health",
            date: record.date || getLocalDateInputValue(),
            title: record.name,
            note: [record.type, record.note, record.nextDate ? `Следующая процедура: ${formatHistoryDate(record.nextDate)}` : ""].filter(Boolean).join(" · "),
            searchText: [record.clinic, record.diagnosis, record.prescription, record.labName, record.labResult, record.treatment].filter(Boolean).join(" "),
            icon: entryIcon(record.type, "health")
        }));
    const weights = (appData.pet?.weightHistory || []).map(entry => ({
        id: `weight-${entry.id}`,
        entryType: "weight",
        entryId: entry.id,
        petId,
        kind: "weight",
        date: entry.date || getLocalDateInputValue(),
        title: `Взвешивание · ${entry.value} кг`,
        note: "Изменение веса",
        icon: "scale"
    }));
    const scopedReminders = appData.reminders.filter(reminder => String(reminder.petId ?? petId) === petId);
    const activities = appData.activityHistory
        .filter(event => String(event.petId ?? petId) === petId && ["reminder", "task"].includes(event.kind))
        .map(event => ({
            id: `activity-${event.id}`,
            entryType: "activity",
            entryId: event.id,
            petId,
            kind: event.kind,
            date: event.date,
            title: event.title,
            note: [event.note, event.markedByName].filter(Boolean).join(" · "),
            reminderId: event.kind === "reminder" ? scopedReminders.find(reminder => String(event.id) === `reminder-${reminder.id}-${event.date}`)?.id : null,
            icon: event.kind === "task" ? "check" : "reminders"
        }));
    const completedReminders = scopedReminders.filter(reminder => reminder.repeat === "once" ? Boolean(reminder.completed) : Boolean(reminder.completedForDate))
        .filter(reminder => !activities.some(event => String(event.reminderId) === String(reminder.id) && event.date === (reminder.completedForDate || reminder.date)))
        .map(reminder => ({
            id: `completed-reminder-${reminder.id}`, entryType: "reminder", entryId: reminder.id, reminderId: reminder.id, petId, kind: "reminder",
            date: reminder.completedForDate || reminder.date || getLocalDateInputValue(), title: `Выполнено: ${reminder.name}`,
            note: [reminder.type, reminder.time, reminder.markedByName].filter(Boolean).join(" · "), icon: "check"
        }));
    return [...health, ...weights, ...activities, ...completedReminders].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function renderEventHistory() {
    const container = document.getElementById("eventHistory");
    if (!container || document.getElementById("entryHistoryPage")?.style.display !== "block") return;
    container.replaceChildren();
    const query = (document.getElementById("historySearch")?.value || "").trim().toLocaleLowerCase("ru-RU");
    const kind = document.getElementById("historyTypeFilter")?.value || "all";
    const historyTitle = document.getElementById("entryHistoryTitle");
    if (historyTitle) historyTitle.textContent = ({ health: "История здоровья", reminder: "История напоминаний", weight: "История взвешиваний", task: "История задач" })[kind] || "История записей";
    const fromDate = document.getElementById("historyFromDate")?.value || "";
    const toDate = document.getElementById("historyToDate")?.value || "";
    const allEvents = buildPetEventHistory();
    const events = allEvents.filter(event => {
        const matchesKind = kind === "all" || event.kind === kind;
        const text = `${event.title} ${event.note} ${event.searchText || ""}`.toLocaleLowerCase("ru-RU");
        const matchesDate = (!fromDate || event.date >= fromDate) && (!toDate || event.date <= toDate);
        return matchesKind && matchesDate && (!query || text.includes(query));
    });
    const resultCount = document.getElementById("historyResultCount");
    if (resultCount) resultCount.textContent = `Найдено: ${events.length} · Всего записей: ${allEvents.length}`;
    if (!events.length) {
        const empty = document.createElement("p");
        empty.className = "empty-state";
        empty.textContent = allEvents.length ? "По этим фильтрам ничего не найдено. Попробуйте изменить тип или период." : "Здесь появятся записи о здоровье, взвешивания и выполненные дела питомца.";
        container.appendChild(empty);
        return;
    }
    events.forEach(event => {
        const card = document.createElement("article");
        card.className = "history-event";
        const icon = document.createElement("span");
        icon.className = "history-event-icon";
        icon.append(PetCareExperience.icon(event.icon));
        const content = document.createElement("div");
        content.className = "history-event-content";
        const title = document.createElement("strong");
        title.textContent = event.title;
        const meta = document.createElement("small");
        meta.textContent = [formatHistoryDate(event.date), event.note].filter(Boolean).join(" · ");
        content.append(title, meta);
        if (event.kind === "health") {
            const record = appData.healthRecords.find(item => String(item.id) === String(event.entryId) && String(item.petId ?? event.petId) === event.petId);
            if (record) {
                appendHealthRecordDetails(content, record);
                appendAttachmentPhotos(content, record, "healthRecords");
                const documentsButton = document.createElement("button");
                documentsButton.type = "button";
                documentsButton.className = "document-button";
                documentsButton.dataset.pcClick = "documents-open";
                documentsButton.dataset.recordId = String(record.id);
                documentsButton.textContent = "Документы и заключения ↗";
                content.appendChild(documentsButton);
            }
        }
        const reminder = event.reminderId == null ? null : appData.reminders.find(item => String(item.id) === String(event.reminderId) && String(item.petId ?? event.petId) === event.petId);
        if (reminder) appendAttachmentPhotos(content, reminder, "reminders");
        card.append(icon, content);
        if (reminder && isReminderCompleted(reminder) && event.date === (reminder.completedForDate || reminder.date)) {
            card.appendChild(createReminderActions(reminder, true));
        } else card.appendChild(createEntryDeleteButton(
            `${event.entryType}-delete`, event.entryId, event.petId, `Удалить: ${event.title}`
        ));
        container.appendChild(card);
    });
}

function sortedWeights(pet) {
    return (pet?.weightHistory || [])
        .filter(row => Number.isFinite(Number(row.value)) && Number(row.value) > 0 && row.date)
        .sort((a,b) => String(a.date).localeCompare(String(b.date)));
}

function renderWeightHistory() {
    const chart = document.getElementById("weightChart");
    const latest = document.getElementById("weightLatest");
    if (!chart) return;
    const entries = sortedWeights(appData.pet);
    const kg = number => Number(number).toLocaleString("ru-RU",{maximumFractionDigits:3})+" кг";
    const last = entries.at(-1);
    latest.textContent = last && entries.length===1 ? kg(last.value) : "";
    latest.hidden = !last;
    chart.replaceChildren();
    if (entries.length < 2) {
        const hint = document.createElement("p");
        hint.textContent = last ? "Первое взвешивание · "+formatHistoryDate(last.date)+". Добавьте ещё одно для сравнения."
            : "Запишите вес питомца. После второго взвешивания здесь появится график.";
        chart.append(PetCareExperience.icon("scale"),hint);
        return;
    }

    // One equal-width touch target per measurement, including same-day entries.
    const samples = entries.slice(-8);
    const values = samples.map(entry => Number(entry.value));
    const low = Math.min(...values), range = Math.max(...values)-low;
    const readout = document.createElement("div");
    readout.className = "weight-readout";
    readout.setAttribute("role","status");
    const current = document.createElement("button");
    current.type = "button";
    current.className = "weight-current";
    current.textContent = "К последнему";
    current.addEventListener("click",()=>{ select(samples.length-1); marks.at(-1).focus({preventScroll:true}); });
    latest.append(current);
    const graph = document.createElement("div");
    graph.className = "weight-plot";
    graph.setAttribute("role","group");
    graph.setAttribute("aria-label","Выберите взвешивание для сравнения с предыдущим");
    const vector = (tag,attrs) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg",tag);
        for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
        return el;
    };
    const svg = vector("svg",{viewBox:"0 0 100 100",preserveAspectRatio:"none","aria-hidden":"true"});
    const fade = vector("linearGradient",{id:"weightFade",x2:0,y2:1});
    fade.append(vector("stop",{"stop-color":"#2fa184","stop-opacity":.28}),
        vector("stop",{offset:1,"stop-color":"#2fa184","stop-opacity":0}));
    const dots = values.map((value,i) => ({
        x:(i+.5)*100/samples.length, y:range ? 83-(value-low)*66/range : 50
    }));
    const points = dots.map(({x,y})=>x+","+y).join(" ");
    svg.append(fade,vector("polygon",{points:dots[0].x+",100 "+points+" "+dots.at(-1).x+",100",fill:"url(#weightFade)"}),
        vector("polyline",{points,fill:"none",stroke:"currentColor","stroke-width":3,"stroke-linejoin":"round","vector-effect":"non-scaling-stroke"}));
    graph.append(svg);

    const marks = samples.map((entry,i) => {
        const mark = document.createElement("button");
        mark.type = "button";
        mark.style.setProperty("--level",dots[i].y+"%");
        mark.setAttribute("aria-label",formatHistoryDate(entry.date)+", "+kg(entry.value));
        mark.addEventListener("click",()=>select(i));
        graph.append(mark);
        return mark;
    });
    graph.addEventListener("keydown",event=>{
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        const i = marks.indexOf(event.target);
        const next = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:marks.length-1}[event.key];
        if (i<0 || next===undefined) return;
        event.preventDefault();
        if (!marks[next]) return;
        select(next);
        marks[next].focus({preventScroll:true});
    });
    function select(index) {
        marks.forEach((button,i)=>{
            button.setAttribute("aria-pressed",String(index===i));
            button.tabIndex = index===i ? 0 : -1;
        });
        current.hidden = index === samples.length-1;
        latest.hidden = current.hidden;
        const entry = samples[index];
        const previous = entries[entries.length-samples.length+index-1];
        const date = document.createElement("span");
        const weight = document.createElement("strong");
        date.textContent = formatHistoryDate(entry.date);
        weight.textContent = kg(entry.value);
        const description = document.createElement("small");
        if (previous) {
            const delta = Math.round((Number(entry.value)-Number(previous.value))*1000)/1000;
            description.textContent = (delta ? (delta>0 ? "+" : "−")+kg(Math.abs(delta)) : "Без изменений")
                +" с "+formatHistoryDate(previous.date);
        } else description.textContent = "Первое взвешивание";
        readout.replaceChildren(weight,date,description);
    }
    const caption = document.createElement("small");
    caption.textContent = entries.length>8 ? "Последние 8 взвешиваний · выберите точку" : "Выберите точку, чтобы посмотреть вес";
    select(samples.length-1);
    chart.append(readout,graph,caption);
}

async function savePetWeight() {
    const valueInput = document.getElementById("weightLogValue");
    const dateInput = document.getElementById("weightLogDate");
    const value = Number(valueInput?.value);
    const date = dateInput?.value || getLocalDateInputValue();
    if (!Number.isFinite(value) || !(value > 0)) {
        alert("Укажите вес больше нуля.");
        return;
    }
    const entry = { id: `weight-${Date.now()}`, date, value };
    const pet=appData.pet, oldWeight=pet.weight;
    pet.weightHistory = [...(pet.weightHistory || []), entry];
    // Backfilled measurements must not replace the most recent weight.
    pet.weight = Number(sortedWeights(pet).at(-1).value);
    addActivityEvent("weight", `Взвешивание · ${value} кг`, date, "Изменение веса", `weight-${entry.id}`);
    try {
        if (!await saveOnDevice() || pet !== appData.pet) return;
    } catch {
        if (pet === appData.pet) {
            if (pet.weightHistory.at(-1)===entry) pet.weight=oldWeight;
            pet.weightHistory=pet.weightHistory.filter(row=>row!==entry);
            appData.activityHistory=appData.activityHistory.filter(row=>row.id!==`weight-${entry.id}`);
            alert("Не удалось сохранить вес на устройстве. Проверьте свободное место и повторите.");
        }
        return;
    }
    if (valueInput) valueInput.value = "";
    updatePetOnScreen();
}

function addActivityEvent(kind, title, date = getLocalDateInputValue(), note = "", id = `event-${Date.now()}`) {
    if (!appData.activityHistory.some(event => String(event.id) === String(id))) {
        appData.activityHistory.push({ id: String(id), kind, title, date, note, petId: getActivePetKey() });
    }
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
}

function createHealthExportOption(value, title, detail, name) {
    const label = document.createElement("label");
    label.className = "health-export-option";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = name;
    input.value = String(value);
    input.dataset.pcChange = "health-export-selection";
    const text = document.createElement("span");
    const heading = document.createElement("strong");
    heading.textContent = title;
    text.appendChild(heading);
    if (detail) {
        const description = document.createElement("small");
        description.textContent = detail;
        text.appendChild(description);
    }
    label.append(input, text);
    return label;
}

function openHealthExportDialog() {
    const dialog = document.getElementById("healthExportDialog");
    if (!dialog) return;
    if (!activeUserId || !appData.pet || appData.pet.isPlaceholder) {
        alert("Войдите в аккаунт и выберите питомца для экспорта.");
        return;
    }
    const petId = getActivePetKey();
    dialog.dataset.userId = activeUserId;
    dialog.dataset.petId = petId;
    document.getElementById("healthExportPetName").textContent = `Питомец: ${appData.pet.name || "Без имени"}. Отметьте только то, что нужно напечатать.`;
    dialog.querySelectorAll('[name="healthExportField"]').forEach(input => {
        input.checked = input.value === "basic";
    });

    const records = appData.healthRecords
        .filter(record => String(record.petId ?? petId) === petId)
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const weights = [...(appData.pet.weightHistory || [])]
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const groups = [
        ["healthExportRecords", records, "healthExportRecord", record => [record.name || "Без названия", [record.type, formatHistoryDate(record.date)].filter(Boolean).join(" · ")], "Медицинских записей пока нет."],
        ["healthExportWeights", weights, "healthExportWeight", entry => [`${entry.value} кг`, formatHistoryDate(entry.date)], "Взвешиваний пока нет."]
    ];
    groups.forEach(([id, entries, name, describe, emptyText]) => {
        const container = document.getElementById(id);
        container.replaceChildren();
        entries.forEach(entry => {
            const [title, detail] = describe(entry);
            container.appendChild(createHealthExportOption(entry.id, title, detail, name));
        });
        if (!entries.length) {
            const empty = document.createElement("p");
            empty.className = "health-export-empty";
            empty.textContent = emptyText;
            container.appendChild(empty);
        }
        dialog.querySelectorAll(`[data-export-group="${id}"]`).forEach(button => {
            button.disabled = entries.length === 0;
        });
    });
    updateHealthExportSelection();
    if (!dialog.open) {
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
    }
}

function closeHealthExportDialog() {
    const dialog = document.getElementById("healthExportDialog");
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
}

function updateHealthExportSelection() {
    const dialog = document.getElementById("healthExportDialog");
    if (!dialog) return;
    const count = dialog.querySelectorAll('input[type="checkbox"]:checked').length;
    document.getElementById("healthExportPrintButton").disabled = count === 0;
    document.getElementById("healthExportSelectionStatus").textContent = count
        ? `Выбрано пунктов: ${count}`
        : "Выберите хотя бы один пункт для печати.";
}

function setHealthExportGroup(groupId, checked) {
    if (!["healthExportRecords", "healthExportWeights"].includes(groupId)) return;
    document.getElementById(groupId)?.querySelectorAll('input[type="checkbox"]').forEach(input => {
        input.checked = checked;
    });
    updateHealthExportSelection();
}

function buildPetHealthPrintHtml(pet, fields, records, weights) {
    const cards = [];
    const addCard = (label, value) => cards.push(`<div class="card"><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></div>`);
    if (fields.has("basic")) {
        addCard("Вид и порода", [pet.animal, pet.breed].filter(Boolean).join(" · ") || "Не указаны");
        addCard("Возраст и текущий вес", `${formatPetAge(pet.birthDate)} · ${pet.weight ? `${pet.weight} кг` : "Вес не указан"}`);
        addCard("Пол и окрас", [pet.sex === "male" ? "Самец" : pet.sex === "female" ? "Самка" : "", pet.color].filter(Boolean).join(" · ") || "Не указаны");
        addCard("Номер микрочипа", pet.chipNumber || "Не указан");
    }
    if (fields.has("allergies")) addCard("Аллергии", pet.allergies || "Не указаны");
    if (fields.has("medications")) addCard("Постоянные лекарства", pet.medications || "Не указаны");
    if (fields.has("vet")) addCard("Ветеринарная клиника и телефон", [pet.vetClinic, pet.vetPhone].filter(Boolean).join(" · ") || "Не указаны");
    const recordRows = records.map(record => `
        <article class="entry"><strong>${escapeHtml(record.name)}</strong><small>${escapeHtml(record.type)} · ${escapeHtml(formatHistoryDate(record.date))}</small>
        ${record.nextDate ? `<small>Следующая процедура: ${escapeHtml(formatHistoryDate(record.nextDate))}</small>` : ""}
        ${[["Клиника", record.clinic], ["Диагноз", record.diagnosis], ["Назначения", record.prescription], ["Исследование", record.labName], ["Результат", record.labResult], ["Обработка", record.treatment]]
            .filter(([, value]) => value).map(([label, value]) => `<p><b>${escapeHtml(label)}:</b> ${escapeHtml(value)}</p>`).join("")}
        ${record.note ? `<p>${escapeHtml(record.note)}</p>` : ""}</article>`).join("");
    const weightRows = weights.map(entry => `<li>${escapeHtml(formatHistoryDate(entry.date))} — <strong>${escapeHtml(entry.value)} кг</strong></li>`).join("");
    return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Здоровье — ${escapeHtml(pet.name || "Питомец")}</title>
        <style>
            @page{size:A4;margin:16mm}
            *{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#24382a;max-width:760px;margin:32px auto;padding:0 20px;line-height:1.5;overflow-wrap:anywhere}
            h1,h2{color:#216044}h1{font-size:24px;margin-bottom:4px}h2{font-size:18px;break-after:avoid}.subtitle{color:#728277;margin-top:0}
            .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:22px 0}
            .card,.entry{border:1px solid #dce9df;border-radius:10px;padding:12px;break-inside:avoid}.entry{margin:10px 0}
            .card small,.entry small{display:block;color:#6c7f70;margin:4px 0}.card strong,.entry p{display:block;white-space:pre-wrap}
            ul{padding-left:20px}li{margin:6px 0;break-inside:avoid}.section{margin-top:24px}
            @media print{body{max-width:none;margin:0;padding:0}}
        </style></head><body>
        <h1>Здоровье питомца · ${escapeHtml(pet.name || "Без имени")}</h1>
        <p class="subtitle">PetCare · Сформировано ${escapeHtml(new Date().toLocaleDateString("ru-RU"))}</p>
        ${cards.length ? `<div class="grid">${cards.join("")}</div>` : ""}
        ${records.length ? `<section class="section"><h2>Медицинские записи</h2>${recordRows}</section>` : ""}
        ${weights.length ? `<section class="section"><h2>История веса</h2><ul>${weightRows}</ul></section>` : ""}
        </body></html>`;
}

function exportPetHealthPdf() {
    const dialog = document.getElementById("healthExportDialog");
    if (!dialog?.open) return;
    if (!activeUserId || dialog.dataset.userId !== activeUserId || dialog.dataset.petId !== getActivePetKey()) {
        closeHealthExportDialog();
        alert("Питомец или аккаунт изменился. Откройте выбор данных для PDF ещё раз.");
        return;
    }
    const selectedValues = name => new Set([...dialog.querySelectorAll(`input[name="${name}"]:checked`)].map(input => input.value));
    const fields = selectedValues("healthExportField");
    const recordIds = selectedValues("healthExportRecord");
    const weightIds = selectedValues("healthExportWeight");
    const petId = getActivePetKey();
    const records = appData.healthRecords.filter(record =>
        String(record.petId ?? petId) === petId && recordIds.has(String(record.id))
    ).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const weights = (appData.pet.weightHistory || []).filter(entry => weightIds.has(String(entry.id)))
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    if (!fields.size && !records.length && !weights.length) {
        alert("Выберите хотя бы один пункт для печати.");
        updateHealthExportSelection();
        return;
    }
    const html = buildPetHealthPrintHtml(appData.pet, fields, records, weights);
    if (window.PetCareNative) {
        closeHealthExportDialog();
        window.PetCareNative.printHtml(html).catch(() => alert("Не удалось открыть системную печать. Попробуйте ещё раз."));
        return;
    }
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
        alert("Разрешите открытие нового окна, чтобы распечатать выбранные данные или сохранить PDF.");
        return;
    }
    printWindow.document.write(html);
    printWindow.document.close();
    closeHealthExportDialog();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 300);
}

let editingAppointmentId = null;
function openAppointmentForm(reminderId = null) {
    if (!activeUserId || !appData.pet || appData.pet.isPlaceholder) {
        alert("Сначала выберите питомца.");
        return;
    }
    const reminder = reminderId == null ? null : appData.reminders.find(item =>
        String(item.id) === String(reminderId) && item.appointment === true
        && String(item.petId) === getActivePetKey() && !item.completed
    );
    if (reminderId != null && !reminder) return;
    editingAppointmentId = reminder ? String(reminder.id) : null;
    const form = document.getElementById("appointmentForm");
    form.dataset.userId = activeUserId;
    form.dataset.petId = getActivePetKey();
    document.getElementById("appointmentFormTitle").textContent = reminder ? "Изменить приём" : "Приём у ветеринара";
    document.getElementById("appointmentPurpose").value = reminder?.appointmentPurpose || "";
    document.getElementById("appointmentClinic").value = reminder?.appointmentClinic || "";
    document.getElementById("appointmentDate").value = reminder?.date || getLocalDateInputValue();
    document.getElementById("appointmentTime").value = reminder?.time || "";
    hideAllPages();
    markActiveNavigation("nav-health");
    form.style.display = "block";
    window.scrollTo(0, 0);
}

function closeAppointmentForm() {
    editingAppointmentId = null;
    showHealth();
}

async function saveAppointment() {
    const form = document.getElementById("appointmentForm");
    if (!activeUserId || form?.dataset.userId !== activeUserId || form.dataset.petId !== getActivePetKey()) {
        alert("Аккаунт или питомец изменился. Откройте форму заново.");
        return;
    }
    const purpose = document.getElementById("appointmentPurpose").value.trim();
    const clinic = document.getElementById("appointmentClinic").value.trim();
    const date = document.getElementById("appointmentDate").value;
    const time = document.getElementById("appointmentTime").value;
    if (!date || !time) {
        alert("Укажите дату и время приёма.");
        return;
    }
    if (new Date(`${date}T${time}`).getTime() <= Date.now()) {
        alert("Укажите будущую дату и время приёма.");
        return;
    }
    const existing = editingAppointmentId == null ? null : appData.reminders.find(item =>
        String(item.id) === editingAppointmentId && item.appointment === true
        && String(item.petId) === getActivePetKey()
    );
    if (editingAppointmentId != null && !existing) return;
    const reminder = {
        ...(existing || {}),
        id: existing?.id || createEntryId("appointment"),
        type: "Ветеринар",
        name: purpose ? `Приём у ветеринара: ${purpose}` : "Приём у ветеринара",
        date,
        time,
        repeat: "once",
        appointment: true,
        appointmentPurpose: purpose,
        appointmentClinic: clinic,
        completed: false,
        photos: existing?.photos || [],
        petId: getActivePetKey()
    };
    const previous = existing && {...existing};
    const profile=appData;
    if (existing) Object.assign(existing, reminder);
    else appData.reminders.push(reminder);
    try {
        if (!await saveOnDevice()) return;
    } catch {
        if (profile !== appData) return;
        if (existing) appData.reminders = appData.reminders.map(row=>row===existing?previous:row);
        else appData.reminders = appData.reminders.filter(row=>row!==reminder);
        updateHomeOverview();
        alert("Не удалось сохранить приём на устройстве. Проверьте свободное место и повторите.");
        return;
    }
    if (form.dataset.userId !== activeUserId || form.dataset.petId !== getActivePetKey()) return;
    updatePetOnScreen();
    renderReminders();
    renderHomeReminders();
    closeAppointmentForm();
}

function renderAppointments() {
    const container = document.getElementById("appointmentList");
    if (!container) return;
    container.replaceChildren();
    const petId = getActivePetKey();
    const appointments = appData.reminders.filter(item =>
        item.appointment === true && String(item.petId) === petId && !item.completed
    ).sort((a, b) => `${a.date || ""}T${a.time || ""}`.localeCompare(`${b.date || ""}T${b.time || ""}`));
    if (!appointments.length) {
        const empty = document.createElement("p");
        empty.className = "empty-state";
        empty.textContent = "Предстоящих приёмов пока нет.";
        container.appendChild(empty);
        return;
    }
    appointments.forEach(reminder => {
        const card = document.createElement("article");
        card.className = "appointment-card";
        const info = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = reminder.appointmentPurpose || "Приём у ветеринара";
        const detail = document.createElement("small");
        detail.textContent = [formatHistoryDate(reminder.date), reminder.time, reminder.appointmentClinic].filter(Boolean).join(" · ");
        info.append(title, detail);
        if (reminder.date && reminder.date < getLocalDateInputValue()) {
            const overdue = document.createElement("small");
            overdue.textContent = "Дата прошла — отметьте визит выполненным или измените запись.";
            overdue.className = "appointment-overdue";
            info.appendChild(overdue);
        }
        const actions = document.createElement("div");
        actions.className = "entry-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "appointment-edit-button";
        edit.textContent = "Изменить";
        edit.dataset.pcClick = "appointment-edit";
        edit.dataset.entryId = String(reminder.id);
        actions.append(edit, createReminderCompletionButton(reminder, false), createEntryDeleteButton(
            "reminder-delete", reminder.id, petId, `Удалить приём «${reminder.name}»`
        ));
        card.append(info, actions);
        container.appendChild(card);
    });
}


// ==============================
// НАПОМИНАНИЯ — ФОРМА
// ==============================

function openReminderForm(date = getLocalDateInputValue()) {
    clearReminderPhotos();

    hideAllPages();
    markActiveNavigation("nav-reminders");

    const reminderForm = document.getElementById("reminderForm");
    const dateInput = document.getElementById("reminderDate");
    const repeatInput = document.getElementById("reminderRepeat");
    const typeInput = document.getElementById("reminderType");
    const nameInput = document.getElementById("reminderName");
    const timeInput = document.getElementById("reminderTime");
    if (dateInput) dateInput.value = date;
    if (typeInput) typeInput.value = "";
    if (nameInput) nameInput.value = "";
    if (timeInput) timeInput.value = "";
    if (repeatInput) repeatInput.value = "once";

    if (reminderForm) {
        renderPetSwitcher();
        window.PetCareExperience.prepareEntry(reminderForm);
        reminderForm.style.display = "block";
    }
}

function closeReminderForm() {
    showReminders();
}


// ==============================
// СОХРАНЕНИЕ НАПОМИНАНИЯ
// ==============================

async function saveReminder(current) {
    const typeInput = document.getElementById("reminderType");
    const type = typeInput.value.trim();
    const name = document.getElementById("reminderName").value.trim();
    const date = document.getElementById("reminderDate").value;
    const time = document.getElementById("reminderTime").value;
    const repeat = document.getElementById("reminderRepeat").value;

    if (!type) return PetCareExperience.entryError('reminderType','Выберите или введите тип напоминания.');
    if (!name) return PetCareExperience.entryError('reminderName','Введите текст напоминания.');

    const reminder = {
        id: Date.now(),
        type: type,
        name: name,
        date: date || getLocalDateInputValue(),
        time: time,
        repeat,
        photos: [...pendingReminderPhotos],
        petId: getActivePetKey()
    };

    const profile=appData;
    appData.reminders.push(reminder);

    try {
        if (!await saveOnDevice()) return;
    } catch {
        if (profile !== appData) return;
        appData.reminders = appData.reminders.filter(item => item !== reminder);
        updateHomeOverview();
        if (current()) PetCareExperience.entryError('reminderName','Не удалось сохранить напоминание на устройстве. Проверьте свободное место и повторите.');
        return;
    }
    if (!current()) return;
    window.PetCareCare?.recordEvent("reminder_created");
    setCalendarDate(parseReminderDate(reminder.date) || new Date());
    renderHomeReminders();
    clearReminderPhotos();
    closeReminderForm();
}


// ==============================
// ДОБАВИТЬ НАПОМИНАНИЕ НА ЭКРАН
// ==============================

function isReminderCompleted(reminder) {
    if(reminder.endDate && getLocalDateInputValue()>reminder.endDate)return true;
    if (!reminder.repeat || reminder.repeat === "once") return Boolean(reminder.completed);
    const dueDate = getNextReminderDate(reminder);
    const dueDateKey = dueDate ? getLocalDateInputValue(dueDate) : getLocalDateInputValue();
    if (reminder.endDate && dueDateKey > reminder.endDate) return true;
    return reminder.completedForDate === dueDateKey || (Array.isArray(reminder.completedDates)&&reminder.completedDates.includes(dueDateKey));
}

const entryIcons = new Map([
    ["Кормление","bowl"], ["Прогулка","walk"], ["Лекарство","pill"],
    ["Прививка","vaccine"], ["Прививки","vaccine"], ["Ветеринар","stethoscope"],
    ["Обработка от паразитов и клещей","shield"], ["Обработка от паразитов","shield"],
    ["Уход","comb"], ["Анализы","lab"], ["Фото питомца","camera"]
]);
function entryIcon(type, fallback = "reminders") {
    return entryIcons.get(type) || fallback;
}

function createReminderCompletionButton(reminder, completed) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reminder-complete";
    button.textContent = completed ? "✓" : "○";
    button.setAttribute("aria-pressed", String(completed));
    button.setAttribute("aria-label", completed ? "Снять отметку выполнения" : "Отметить выполненным");
    button.addEventListener("click", () => toggleReminderCompletion(reminder.id));
    return button;
}

function createReminderActions(reminder, completed) {
    const actions = document.createElement("div");
    actions.className = "entry-actions";
    actions.append(createReminderCompletionButton(reminder, completed), createEntryDeleteButton(
        "reminder-delete", reminder.id, reminder.petId ?? getActivePetKey(), `Удалить напоминание «${reminder.name}»`
    ));
    return actions;
}

function activeRemindersByDate() {
    const petId = getActivePetKey();
    return appData.reminders
        .filter(row => String(row.petId ?? petId) === petId && !isReminderCompleted(row))
        .map(reminder => ({reminder, date: getNextReminderDate(reminder)}))
        .sort((a,b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity)
            || String(a.reminder.time || "24:00").localeCompare(String(b.reminder.time || "24:00")));
}

function reminderCard({reminder, date}, home = false) {
    const card = document.createElement(home ? "article" : "div");
    card.className = home ? "home-reminder" : "reminder";
    const icon = document.createElement("div");
    icon.className = "reminder-icon";
    icon.append(PetCareExperience.icon(entryIcon(reminder.type)));
    const info = document.createElement("div");
    info.className = home ? "record-info home-reminder-info" : "record-info";
    const title = document.createElement("strong");
    title.textContent = reminder.name;
    const when = document.createElement("span");
    when.className = "reminder-when";
    const key = date && getLocalDateInputValue(date);
    const today = getLocalDateInputValue();
    const overdue = key && key < today;
    if (overdue || key === today) card.dataset.due = overdue ? "past" : "today";
    const stamp = [date ? formatReminderDate(date) : "Без даты", reminder.time].filter(Boolean).join(" · ");
    when.textContent = overdue ? "Просрочено"+(home ? "\n" : " · ")+stamp : stamp;
    const repeat = { daily: "Каждый день", weekly: "Каждую неделю" }[reminder.repeat];
    const detail = document.createElement("small");
    detail.textContent = [reminder.type !== reminder.name && reminder.type, repeat].filter(Boolean).join(" · ");
    info.append(when, title);
    if (detail.textContent) info.append(detail);
    if (!home) appendAttachmentPhotos(info, reminder, "reminders");
    const actions = createReminderActions(reminder, false);
    const remove = actions.querySelector(".entry-delete-button");
    remove.title = "Удалить напоминание";
    remove.replaceChildren(PetCareExperience.icon("trash"));
    card.append(icon, info, actions);
    return card;
}

function renderHomeReminders() {
    const container = document.getElementById("homeRemindersList");
    if (!container) return;
    const items = activeRemindersByDate();
    if (items.length) container.replaceChildren(...items.map(item => reminderCard(item,true)));
    else container.replaceChildren(document.getElementById("homeRemindersEmpty").content.cloneNode(true));
}

// Local bylines also work offline. The server verifies the author on sync.
function careSignature(data) {
    const name = appData.ownerProfile?.name;
    return {
        markedBy: activeUserId,
        markedByName: (typeof name === "string" && name.trim().slice(0, 60)) ||
            (data === appData ? "Владелец" : "Участник семьи")
    };
}

function changeReminderMark(data, reminder, petId) {
    let completedDate = null;
    let uncompletedDate = null;
    if (reminder.repeat === "once") {
        if (reminder.completed) uncompletedDate = reminder.date || getLocalDateInputValue();
        reminder.completed = !reminder.completed;
        if (reminder.completed) completedDate = reminder.date || getLocalDateInputValue();
    } else {
        const dueDate = getNextReminderDate(reminder);
        const dueDateKey = dueDate ? getLocalDateInputValue(dueDate) : getLocalDateInputValue();
        if (reminder.completedForDate === dueDateKey) uncompletedDate = dueDateKey;
        reminder.completedForDate = reminder.completedForDate === dueDateKey ? null : dueDateKey;
        if (reminder.completedForDate) completedDate = dueDateKey;
    }

    if (completedDate) {
        const author = careSignature(data);
        Object.assign(reminder, author);
        const id = `reminder-${reminder.id}-${completedDate}`;
        if (!data.activityHistory.some(event => event.id === id && event.petId === petId)) {
            data.activityHistory.push({id, petId, kind: "reminder", date: completedDate, ...author,
                title: `Выполнено: ${reminder.name}`, note: reminder.time || reminder.type || "Напоминание"});
        }
    }
    if (uncompletedDate) {
        delete reminder.markedBy;
        delete reminder.markedByName;
        data.activityHistory = data.activityHistory.filter(event => !(String(event.petId ?? petId) === petId && String(event.id) === `reminder-${reminder.id}-${uncompletedDate}`));
    }
}

async function toggleReminderCompletion(reminderId) {
    const reminder = appData.reminders.find(item =>
        String(item.id) === String(reminderId)
        && String(item.petId ?? getActivePetKey()) === getActivePetKey()
    );
    if (!reminder) return;
    if(reminder.courseId && window.PetCareCare)return PetCareCare.markReminder(reminder);
    const previous={...reminder},petId=getActivePetKey();
    const ownEvent=event=>String(event.petId ?? petId)===petId &&
        event.id===`reminder-${reminder.id}-${event.date}`;
    const history=appData.activityHistory.filter(ownEvent);
    changeReminderMark(appData, reminder, petId);

    try {
        if (!await saveOnDevice()) return;
    } catch {
        if (!appData.reminders.includes(reminder)) return;
        appData.reminders=appData.reminders.map(row=>row===reminder?previous:row);
        appData.activityHistory=appData.activityHistory.filter(event=>!ownEvent(event)).concat(history);
        updateHomeOverview();
    }
    renderReminders();
    renderHomeReminders();
    renderEventHistory();
    renderCalendar();
    renderAppointments();
}

function parseReminderDate(value) {
    if (!value) return null;
    const [year, month, day] = value.split("-").map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
}


function getLocalDateInputValue(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}


function getNextReminderDate(reminder) {
    const startDate = parseReminderDate(reminder.date);
    if (!startDate) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    startDate.setHours(0, 0, 0, 0);

    if (reminder.repeat === "daily" && startDate < today) return today;
    if (reminder.repeat === "weekly" && startDate < today) {
        const daysSinceStart = Math.round((today - startDate) / 86400000);
        startDate.setDate(startDate.getDate() + Math.ceil(daysSinceStart / 7) * 7);
    }
    return startDate;
}


function formatReminderDate(date) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);

    if (day.getTime() === today.getTime()) return "Сегодня";
    if (day.getTime() === tomorrow.getTime()) return "Завтра";
    const year = day.getFullYear() === today.getFullYear() ? undefined : "numeric";
    return day.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year });
}

function setCalendarDate(date) {
    calendarCursor = new Date(date.getFullYear(),date.getMonth(),1);
    selectedCalendarDate = getLocalDateInputValue(date);
}

function changeCalendarMonth(offset) {
    const year = calendarCursor.getFullYear(), month = calendarCursor.getMonth()+offset;
    const day = parseReminderDate(selectedCalendarDate).getDate();
    setCalendarDate(new Date(year,month,Math.min(day,new Date(year,month+1,0).getDate())));
    renderCalendar();
    window.PetCareExperience.slide(document.getElementById("calendarGrid"), offset);
}

function selectCalendarDay(date, focus) {
    setCalendarDate(date);
    renderCalendar();
    if (focus) document.querySelector("#calendarGrid .selected")?.focus({preventScroll:true});
}

function showCalendarAgenda(dayEvents, events) {
    const heading = document.createElement("strong");
    heading.className = "calendar-selected-date";
    heading.textContent = formatHistoryDate(selectedCalendarDate);
    const add = document.createElement("button");
    add.type = "button";
    add.dataset.pcClick = "reminder-add";
    add.dataset.calendarAdd = "";
    add.append(PetCareExperience.icon("plus"),"Добавить");
    add.setAttribute("aria-label", "Добавить напоминание на "+heading.textContent);
    const header = document.createElement("div");
    header.className = "agenda-heading";
    header.append(heading, add);
    dayEvents.replaceChildren(header);
    if (!events.length) {
        const empty = document.createElement("small");
        empty.textContent = "На этот день напоминаний нет";
        dayEvents.appendChild(empty);
        return;
    }
    events.sort((a,b) => String(a.time || "24:00").localeCompare(String(b.time || "24:00")));
    for (const reminder of events) {
        const row = document.createElement("div");
        row.className = "calendar-event-row";
        const stamp = document.createElement("span");
        stamp.textContent = reminder.time || "Весь день";
        const title = document.createElement("span");
        title.textContent = reminder.name;
        row.append(stamp, PetCareExperience.icon(entryIcon(reminder.type)), title);
        dayEvents.appendChild(row);
    }
}

const calendarDateLabel = new Intl.DateTimeFormat("ru-RU", {day:"numeric",month:"long",year:"numeric"});
function renderCalendar() {
    const grid = document.getElementById("calendarGrid");
    const label = document.getElementById("calendarMonthLabel");
    const dayEvents = document.getElementById("calendarDayEvents");
    if (!grid || !label || !dayEvents) return;
    if (document.getElementById("remindersPage").style.display !== "block") {
        // Only the open calendar needs a month of buttons and a copy of the agenda.
        grid.onclick = grid.onkeydown = null;
        grid.replaceChildren();
        dayEvents.replaceChildren();
        return;
    }
    const year = calendarCursor.getFullYear();
    const month = calendarCursor.getMonth();
    label.textContent = calendarCursor.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const eventsByDate = new Map();
    const monthKey = getLocalDateInputValue(firstDay).slice(0,7);
    const restoreFocus = grid.contains(document.activeElement);
    const activeId = getActivePetKey();
    const completedReminderIds = new Set(appData.activityHistory
        .filter(event => String(event.petId ?? activeId) === activeId && event.kind === "reminder")
        .map(event => String(event.id)));
    const addPlannedReminder = (date, reminder) => {
        const key = typeof date === "string" ? date : getLocalDateInputValue(date);
        if (!key.startsWith(monthKey) || (reminder.endDate && key > reminder.endDate)) return;
        if(Array.isArray(reminder.completedDates)&&reminder.completedDates.includes(key))return;
        if (reminder.completedForDate === key || completedReminderIds.has(`reminder-${reminder.id}-${key}`)) return;
        if (!eventsByDate.has(key)) eventsByDate.set(key,[]);
        eventsByDate.get(key).push(reminder);
    };
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    appData.reminders.filter(item => String(item.petId ?? activeId) === activeId).forEach(reminder => {
        if ((reminder.repeat === "once" || !reminder.repeat) && reminder.completed) return;
        const start = parseReminderDate(reminder.date);
        if (!start) return;
        start.setHours(0, 0, 0, 0);
        if (reminder.repeat === "daily") {
            const cursor = new Date(Math.max(start.getTime(), monthStart.getTime()));
            while (cursor <= monthEnd) {
                addPlannedReminder(cursor, reminder);
                cursor.setDate(cursor.getDate() + 1);
            }
        } else if (reminder.repeat === "weekly") {
            const cursor = new Date(start);
            if (cursor < monthStart) {
                const days = Math.round((monthStart - cursor) / 86400000);
                cursor.setDate(cursor.getDate() + 7*Math.ceil(days/7));
            }
            while (cursor <= monthEnd) {
                addPlannedReminder(cursor, reminder);
                cursor.setDate(cursor.getDate() + 7);
            }
        } else {
            addPlannedReminder(reminder.date, reminder);
        }
    });

    grid.replaceChildren();
    const offset = (firstDay.getDay() + 6) % 7;
    for (let i = 0; i < offset; i += 1) {
        const blank = document.createElement("span");
        blank.className = "calendar-empty-day";
        grid.appendChild(blank);
    }
    const todayKey = getLocalDateInputValue();
    for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, month, day);
        const dateKey = getLocalDateInputValue(date);
        const events = eventsByDate.get(dateKey) || [];
        const button = document.createElement("button");
        button.type = "button";
        button.className = "calendar-day";
        button.dataset.date = dateKey;
        button.tabIndex = dateKey === selectedCalendarDate ? 0 : -1;
        if (dateKey === todayKey) {
            button.classList.add("today");
            button.setAttribute("aria-current","date");
        }
        if (dateKey === selectedCalendarDate) button.classList.add("selected");
        button.setAttribute("aria-pressed", String(dateKey === selectedCalendarDate));
        button.setAttribute("aria-label", calendarDateLabel.format(date)+(events.length ? ", событий "+events.length : ""));
        button.append(document.createTextNode(String(day)));
        if (events.length) {
            const marker = document.createElement("span");
            marker.className = "calendar-marker";
            marker.setAttribute("aria-hidden", "true");
            button.appendChild(marker);
        }
        grid.appendChild(button);
    }
    const remainder = (7 - ((offset + daysInMonth) % 7)) % 7;
    for (let i = 0; i < remainder; i += 1) {
        const blank = document.createElement("span");
        blank.className = "calendar-empty-day";
        grid.appendChild(blank);
    }
    // Keep focus and the rest of the month intact when selecting a day.
    function pick(button, focus) {
        if (!button) return;
        const old = grid.querySelector(".selected");
        if (old) {
            old.classList.remove("selected");
            old.setAttribute("aria-pressed","false");
            old.tabIndex = -1;
        }
        selectedCalendarDate = button.dataset.date;
        button.classList.add("selected");
        button.setAttribute("aria-pressed","true");
        button.tabIndex = 0;
        if (focus) button.focus({preventScroll:true});
        showCalendarAgenda(dayEvents, eventsByDate.get(selectedCalendarDate) || []);
    }
    grid.onclick = event => pick(event.target.closest("button[data-date]"), true);
    grid.onkeydown = event => {
        const offset = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
        if (!offset || event.metaKey || event.altKey || event.ctrlKey) return;
        event.preventDefault();
        const date = parseReminderDate(selectedCalendarDate);
        date.setDate(date.getDate()+offset);
        const next = grid.querySelector('[data-date="'+getLocalDateInputValue(date)+'"]');
        if (next) pick(next,true);
        else selectCalendarDay(date,true);
    };
    if (restoreFocus) grid.querySelector(".selected")?.focus({preventScroll:true});
    showCalendarAgenda(dayEvents, eventsByDate.get(selectedCalendarDate) || []);
}

function renderReminders() {
    const container = document.getElementById("remindersList");
    if (!container) return;
    const items = activeRemindersByDate();
    const count = document.getElementById("activeReminderCount");
    count.textContent = items.length || "";
    if (items.length) {
        container.replaceChildren(...items.map(item => reminderCard(item)));
        return;
    }
    const empty = document.getElementById("reminderRest").content.cloneNode(true);
    empty.prepend(document.getElementById("homeRemindersEmpty").content.querySelector("svg").cloneNode(true));
    container.replaceChildren(empty);
}

// Удаление всегда ограничено открытым аккаунтом и выбранным питомцем.
function createEntryDeleteButton(action, entryId, petId, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "entry-delete-button";
    button.textContent = "Удалить";
    button.dataset.pcClick = action;
    button.dataset.entryId = String(entryId);
    button.dataset.petId = String(petId);
    button.setAttribute("aria-label", label);
    return button;
}

function canDeleteEntry(petId) {
    if (!activeUserId) {
        alert("Войдите в аккаунт, чтобы удалить запись.");
        return false;
    }
    return String(petId) === getActivePetKey();
}

function removeReminderActivity(reminders, petId) {
    const eventIds = new Set();
    appData.activityHistory.forEach(event => {
        if (event.kind !== "reminder" || String(event.petId ?? petId) !== petId) return;
        if (reminders.some(reminder => String(event.id) === `reminder-${reminder.id}-${event.date}`)) {
            eventIds.add(String(event.id));
        }
    });
    appData.activityHistory = appData.activityHistory.filter(event =>
        String(event.petId ?? petId) !== petId || !eventIds.has(String(event.id))
    );
}

function refreshDeletedEntries() {
    updatePetOnScreen();
    renderHealthRecords();
    renderReminders();
    renderHomeReminders();
    renderStories();
}

async function saveEntryDeletion(expectedUserId) {
    refreshDeletedEntries();
    try {
        const synced = await saveData();
        if (!synced && activeUserId === expectedUserId) {
            alert("Удалено на этом устройстве, но сохранить удаление в аккаунте не удалось. Проверьте интернет. До синхронизации запись может появиться снова после входа, а напоминания — продолжить приходить.");
        }
        return Boolean(synced);
    } catch (error) {
        console.error("Не удалось сохранить удаление записи:", error);
        if (activeUserId === expectedUserId) alert("Не удалось сохранить удаление. Проверьте подключение и повторите попытку.");
        return false;
    }
}

async function deleteHealthRecord(recordId, petId = getActivePetKey()) {
    petId = String(petId);
    if (!canDeleteEntry(petId)) return;
    const record = appData.healthRecords.find(item =>
        String(item.id) === String(recordId) && String(item.petId ?? petId) === petId
    );
    if (!record) return;
    if (!window.confirm(`Удалить запись «${record.name}» вместе с фото и напоминанием о повторной процедуре?`)) return;

    const userId = activeUserId;
    const relatedReminders = appData.reminders.filter(reminder =>
        String(reminder.petId ?? petId) === petId
        && (String(reminder.sourceRecordId) === String(record.id) || String(reminder.id) === `health-followup-${record.id}`)
    );
    appData.healthRecords = appData.healthRecords.filter(item => item !== record);
    appData.reminders = appData.reminders.filter(item => !relatedReminders.includes(item));
    removeReminderActivity(relatedReminders, petId);
    await saveEntryDeletion(userId);
}

async function deleteReminder(reminderId, petId = getActivePetKey()) {
    petId = String(petId);
    if (!canDeleteEntry(petId)) return;
    const reminder = appData.reminders.find(item =>
        String(item.id) === String(reminderId) && String(item.petId ?? petId) === petId
    );
    if (!reminder) return;
    const question = ["daily", "weekly"].includes(reminder.repeat)
        ? `Удалить напоминание «${reminder.name}» и все его будущие повторы?`
        : `Удалить напоминание «${reminder.name}»?`;
    if (!window.confirm(question)) return;

    const userId = activeUserId;
    appData.reminders = appData.reminders.filter(item => item !== reminder);
    removeReminderActivity([reminder], petId);
    await saveEntryDeletion(userId);
}

async function deleteWeightEntry(entryId, petId = getActivePetKey()) {
    petId = String(petId);
    if (!canDeleteEntry(petId)) return;
    const pet = appData.pet;
    const entry = (pet.weightHistory || []).find(item => String(item.id) === String(entryId));
    if (!entry) return;
    if (!window.confirm(`Удалить взвешивание ${entry.value} кг за ${formatHistoryDate(entry.date)}?`)) return;

    const userId = activeUserId;
    pet.weightHistory = pet.weightHistory.filter(item => item !== entry);
    const remaining = sortedWeights(pet);
    pet.weight = remaining.length ? Number(remaining.at(-1).value) : null;
    const savedPet = appData.pets.find(item => getPetKey(item) === petId);
    if (savedPet) {
        savedPet.weightHistory = pet.weightHistory;
        savedPet.weight = pet.weight;
    }
    appData.activityHistory = appData.activityHistory.filter(event =>
        String(event.petId ?? petId) !== petId || String(event.id) !== `weight-${entry.id}`
    );
    await saveEntryDeletion(userId);
}

async function deleteActivityEntry(entryId, petId = getActivePetKey()) {
    petId = String(petId);
    if (!canDeleteEntry(petId)) return;
    const entry = appData.activityHistory.find(item =>
        String(item.id) === String(entryId) && String(item.petId ?? petId) === petId
    );
    if (!entry || !window.confirm(`Удалить событие «${entry.title}» из истории?`)) return;
    const userId = activeUserId;
    appData.activityHistory = appData.activityHistory.filter(item => item !== entry);
    await saveEntryDeletion(userId);
}

async function deleteStory(storyId, petId = getActivePetKey()) {
    petId = String(petId);
    if (!canDeleteEntry(petId)) return;
    const story = appData.storyProjects.find(item =>
        String(item.id) === String(storyId) && String(item.petId) === petId
    );
    if (!story) return;
    const userId = activeUserId;
    const operationKey = `${userId}:${story.id}`;
    if (storyOperationsInProgress.has(operationKey)) {
        alert("Дождитесь сохранения фото или создания видео, затем удалите подборку.");
        return;
    }
    if (!window.confirm(`Удалить воспоминание «${formatStoryMonth(story.month)}» вместе с фото, видео и напоминаниями о съёмке?`)) return;

    storyOperationsInProgress.add(operationKey);
    try {
        const reminders = appData.reminders.filter(item =>
            String(item.petId ?? petId) === petId && String(item.sourceStoryId) === String(story.id)
        );
        appData.storyProjects = appData.storyProjects.filter(item => item !== story);
        appData.reminders = appData.reminders.filter(item => !reminders.includes(item));
        removeReminderActivity(reminders, petId);
        const synced = await saveEntryDeletion(userId);
        if (!synced || activeUserId !== userId) return;

        const prefix = `${userId}/${story.id}/`;
        const photos = Array.isArray(story.photos) ? story.photos : [];
        const paths = [...new Set([story.videoPath, story.previousVideoPath, story.videoPosterPath, story.previousVideoPosterPath, story.collagePath, ...photos.map(photo => photo.path)])]
            .filter(path => typeof path === "string" && path.startsWith(prefix) && !path.split("/").includes(".."));
        if (paths.length) {
            const { error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).remove(paths);
            paths.forEach(path => {
                const cached = storyMediaUrlCache.get(path);
                if (cached?.url?.startsWith("blob:")) URL.revokeObjectURL(cached.url);
                storyMediaUrlCache.delete(path);
                storyCollageBlobCache.delete(path);
                storyMovieBlobCache.delete(path);
            });
            if (error) throw error;
        }
    } catch (error) {
        console.error("Не удалось очистить файлы удалённой истории:", error);
        if (activeUserId === userId) alert("История удалена из списка, но часть её файлов не удалось удалить из хранилища.");
    } finally {
        storyOperationsInProgress.delete(operationKey);
    }
}

async function withStoryOperation(storyId, operation) {
    const userId = activeUserId;
    const key = `${userId}:${storyId}`;
    if (!userId || storyOperationsInProgress.has(key)) return;
    if (!appData.storyProjects.some(story => String(story.id) === String(storyId) && String(story.petId) === getActivePetKey())) return;
    storyOperationsInProgress.add(key);
    setStoryControlsBusy(storyId, true);
    try {
        return await operation();
    } finally {
        storyOperationsInProgress.delete(key);
        if (activeUserId === userId) setStoryControlsBusy(storyId, false);
    }
}

function pushBase64UrlToBytes(base64Url) {
    const normalized = String(base64Url || "").replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
}

function getPushTimezone() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
        return "UTC";
    }
}

let pushActionBusy = false;
let pushSettingsRevision = 0;
function pushRequiresInstallation() {
    return isAppleMobileDevice() && !isPetCareInstalled();
}
function pushKeyMatches(subscription) {
    const key = subscription?.options?.applicationServerKey;
    if (!key) return true; // Older browsers do not expose the key.
    const expected = pushBase64UrlToBytes(PUSH_VAPID_PUBLIC_KEY);
    const actual = new Uint8Array(key);
    return actual.length === expected.length && actual.every((byte, index) => byte === expected[index]);
}
async function waitForPushWorker() {
    await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    let timer;
    try {
        return await Promise.race([navigator.serviceWorker.ready,
            new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('push_worker_timeout')), 12000); })]);
    } finally { clearTimeout(timer); }
}
function showPushResult(message) {
    const status = document.getElementById('pushSettingsStatus');
    if (status) status.textContent = message;
}

async function testPushNotification() {
    if (pushActionBusy) return;
    if (window.PetCareNative) return window.PetCareNative.testNotifications?.();
    const userId = activeUserId;
    if (!userId || !('serviceWorker' in navigator)) return;
    const button = document.getElementById('pushTestButton');
    const check = window.PetCareNotificationStatus?.begin();
    pushActionBusy = true;
    if (button) { button.disabled = true; button.textContent = 'Отправляю…'; }
    try {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const subscription = await registration?.pushManager?.getSubscription();
        if (!subscription || Notification.permission !== 'granted') throw new Error('subscription_missing');
        const { data, error: sessionError } = await supabaseClient.auth.getSession();
        const session = data?.session;
        if (sessionError || !session || session.user?.id !== userId || activeUserId !== userId) throw new Error('authentication_required');
        const response = await fetch(SUPABASE_URL + '/functions/v1/petcare-push-reminders', {
            method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'test', endpoint: subscription.endpoint }), signal: AbortSignal.timeout(20000), cache: 'no-store'
        });
        const result = await response.json();
        if (activeUserId !== userId) return;
        if (check && !window.PetCareNotificationStatus?.isCurrent(check)) return;
        if (!response.ok || result.accepted !== true) {
            if (response.status === 410 || result.error === 'subscription_missing') {
                await subscription.unsubscribe();
                await renderPushSettings();
            }
            throw new Error(result.error || 'push_test_failed');
        }
        showPushResult('Пробное уведомление принято push-службой. Проверьте центр уведомлений. Если звука нет, проверьте звук PetCare и режим «Не беспокоить» в настройках устройства.');
        window.PetCareNotificationStatus?.finish(check);
    } catch (error) {
        if (activeUserId !== userId) return;
        const messages = {
            subscription_missing: 'Подключите уведомления заново кнопкой «Включить push».',
            subscription_expired: 'Подписка устройства истекла. Включите push заново.',
            authentication_required: 'Войдите в аккаунт заново, затем повторите проверку.',
            test_recently_sent: 'Проверка уже отправлена. Следующую можно отправить через минуту.',
            rate_limited: 'Слишком много проверок. Подождите минуту и повторите.',
            push_not_configured: 'Сервер уведомлений пока не настроен.',
            push_service_unavailable: 'Push-служба временно недоступна. Повторите проверку немного позже.'
        };
        const message = messages[error.message] || 'Не удалось отправить проверку. Проверьте интернет и повторите попытку.';
        showPushResult(message);
        window.PetCareNotificationStatus?.finish(check, message, true);
    } finally {
        pushActionBusy = false;
        if (button) { button.disabled = false; button.textContent = 'Проверить уведомления'; }
    }
}

async function savePushSubscription(subscription, expectedUserId = activeUserId) {
    if (!expectedUserId || expectedUserId !== activeUserId) {
        throw new Error("Войдите в свой аккаунт и повторите попытку.");
    }
    const { error } = await supabaseClient.rpc("petcare_register_push_subscription", {
        p_subscription: subscription.toJSON(),
        p_timezone_name: getPushTimezone()
    });
    if (error) throw error;
}

async function renderPushSettings() {
    if (window.PetCareNative) return window.PetCareNative.renderNotificationSettings();
    const status = document.getElementById("pushSettingsStatus");
    const enableButton = document.getElementById("pushEnableButton");
    const disableButton = document.getElementById("pushDisableButton");
    const testButton = document.getElementById('pushTestButton');
    if (!status || !enableButton || !disableButton) return;

    const userId = activeUserId;
    const revision = ++pushSettingsRevision;
    const current = () => activeUserId === userId && revision === pushSettingsRevision;
    const health = window.PetCareNotificationStatus;
    const permission = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
    health?.device({ schedule: 'Проверяется…', scheduleState: 'unknown',
        permission: permission === 'granted' ? 'Разрешено браузером' : permission === 'denied' ? 'Запрещено — измените настройки устройства' : permission === 'unsupported' ? 'Недоступно в этом браузере' : 'Разрешение ещё не получено',
        permissionState: permission === 'granted' ? 'ok' : 'warning' });
    enableButton.hidden = false;
    enableButton.disabled = false;
    disableButton.hidden = true;
    if (testButton) testButton.hidden = true;

    if (!userId) {
        status.textContent = "Войдите в аккаунт, чтобы настроить уведомления.";
        enableButton.disabled = true;
        return;
    }
    if (pushRequiresInstallation()) {
        health?.device({ schedule: 'Сначала установите PetCare на главный экран', scheduleState: 'warning' });
        status.textContent = "Установите PetCare на главный экран, чтобы получать push-уведомления.";
        enableButton.textContent = "Как установить";
        return;
    }
    enableButton.textContent = "Включить push";
    if (!window.isSecureContext || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        health?.device({ schedule: 'Недоступна в этом браузере', scheduleState: 'warning' });
        status.textContent = "Этот браузер не поддерживает push-уведомления PetCare.";
        enableButton.disabled = true;
        return;
    }
    if (Notification.permission === "denied") {
        health?.reset();
        health?.device({ schedule: 'Заблокирована разрешением устройства', scheduleState: 'warning' });
        status.textContent = "Уведомления запрещены в настройках телефона или браузера.";
        enableButton.textContent = "Как разрешить";
        return;
    }

    status.textContent = "Проверяю подключение…";
    try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager?.getSubscription();
        if (!current()) return;
        if (!subscription || Notification.permission !== "granted") {
            health?.reset();
            health?.device({ schedule: 'Выключена на этом устройстве', scheduleState: 'warning' });
            status.textContent = "Push выключен на этом устройстве.";
            return;
        }
        if (!pushKeyMatches(subscription)) {
            health?.reset();
            health?.device({ schedule: 'Подключение устарело — включите заново', scheduleState: 'warning' });
            status.textContent = 'Подключение устройства устарело. Включите push заново.';
            return;
        }

        const { data: linked, error } = await supabaseClient.rpc("petcare_has_push_subscription", {
            p_endpoint: subscription.endpoint
        });
        if (error) throw error;
        if (!current()) return;
        if (linked) {
            await savePushSubscription(subscription, userId);
            if (!current()) return;
            health?.device({ schedule: 'Включена для этого аккаунта. Используется сохранённое на сервере расписание', scheduleState: 'ok' });
            status.textContent = "После изменения расписания дождитесь сохранения в аккаунте. Уведомления могут приходить при закрытом PetCare. Показ и звук зависят от сети и настроек устройства.";
            enableButton.hidden = true;
            disableButton.hidden = false;
            if (testButton) testButton.hidden = false;
        } else {
            health?.reset();
            health?.device({ schedule: 'Не подключена к этому аккаунту', scheduleState: 'warning' });
            status.textContent = "Разрешение на телефоне есть. Подключите push к этому аккаунту.";
            enableButton.textContent = "Подключить push";
        }
    } catch (error) {
        if (!current()) return;
        health?.device({ schedule: navigator.onLine ? 'Не удалось проверить подключение' : 'Нет связи — подключение не проверено', scheduleState: 'unknown' });
        console.error("Не удалось проверить push-подписку:", error);
        status.textContent = navigator.onLine ? "Не удалось проверить подключение к аккаунту. Нажмите «Включить push», чтобы повторить." : "Нет связи. Ранее подключённые уведомления возобновятся при появлении интернета.";
    }
}

async function enablePushNotifications() {
    if (window.PetCareNative) return window.PetCareNative.enableNotifications();
    if (pushActionBusy) return;
    if (!activeUserId) {
        alert("Сначала войдите в аккаунт PetCare.");
        return;
    }
    const userId = activeUserId;
    if (pushRequiresInstallation()) {
        openInstallHelp(isAppleMobileDevice() ? "ios" : "android");
        return;
    }
    if (!window.isSecureContext || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        alert("Push-уведомления недоступны в этом браузере. Откройте установленный PetCare в актуальном Safari или Chrome.");
        return;
    }

    const button = document.getElementById('pushEnableButton');
    pushActionBusy = true;
    if (button) { button.disabled = true; button.textContent = 'Подключаю…'; }
    try {
        const permission = Notification.permission === "default"
            ? await Notification.requestPermission()
            : Notification.permission;
        if (permission !== "granted") {
            alert(permission === "denied"
                ? "Разрешите уведомления PetCare в настройках телефона или браузера, затем попробуйте снова."
                : "Для push-напоминаний нужно разрешить уведомления.");
            await renderPushSettings();
            return;
        }

        const registration = await waitForPushWorker();
        if (activeUserId !== userId) return;
        let subscription = await registration.pushManager.getSubscription();
        if (subscription) {
            const { data: linked, error } = await supabaseClient.rpc("petcare_has_push_subscription", {
                p_endpoint: subscription.endpoint
            });
            if (error) throw error;
            if (activeUserId !== userId) return;
            if (!linked || !pushKeyMatches(subscription)) {
                await subscription.unsubscribe();
                subscription = null;
            }
        }
        if (!subscription) {
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: pushBase64UrlToBytes(PUSH_VAPID_PUBLIC_KEY)
            });
        }
        await savePushSubscription(subscription, userId);
        if (activeUserId !== userId) return;
        window.PetCareNotificationStatus?.reset();
        const status = document.getElementById("pushSettingsStatus");
        if (status) status.textContent = "Готово! Напоминания будут приходить на это устройство.";
        await renderPushSettings();
    } catch (error) {
        console.error("Не удалось включить push-уведомления:", error);
        alert("Не удалось включить push-уведомления. Проверьте интернет и разрешение на уведомления, затем попробуйте снова.");
        await renderPushSettings();
    } finally {
        pushActionBusy = false;
        if (button) button.disabled = false;
    }
}

async function disablePushNotifications(options = {}) {
    if (window.PetCareNative) return window.PetCareNative.disableNotifications();
    const silent = Boolean(options.silent);
    if (!activeUserId) return;
    const userId = activeUserId;
    try {
        const registration = await navigator.serviceWorker?.getRegistration("/");
        const subscription = await registration?.pushManager?.getSubscription();
        if (subscription) {
            const { error } = await supabaseClient.rpc("petcare_unregister_push_subscription", {
                p_endpoint: subscription.endpoint
            });
            if (error) throw error;
            if (activeUserId !== userId) return;
            window.PetCareNotificationStatus?.reset();
            await subscription.unsubscribe();
        }
        if (activeUserId !== userId) return;
        window.PetCareNotificationStatus?.reset();
        if (!silent) await renderPushSettings();
    } catch (error) {
        console.error("Не удалось отключить push-уведомления:", error);
        if (!silent) alert("Не удалось отключить уведомления на сервере. Попробуйте ещё раз.");
    }
}

// ==============================
// КОЛЛАЖИ ПИТОМЦА
// ==============================

function formatStoryMonth(monthKey) {
    if (!/^\d{4}-\d{2}$/.test(String(monthKey || ""))) return "Воспоминание без даты";
    const label = new Date(monthKey + "-01T12:00:00").toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
    return label.charAt(0).toLocaleUpperCase("ru-RU") + label.slice(1);
}

function getStorySignedUrl(path) {
    const cached = storyMediaUrlCache.get(path);
    if (cached && cached.expiresAt > Date.now() + 60000) return Promise.resolve(cached.url);
    return supabaseClient.storage.from(STORY_STORAGE_BUCKET).createSignedUrl(path, 3600).then(({ data, error }) => {
        if (error || !data?.signedUrl) throw error || new Error("Не удалось открыть фото.");
        storyMediaUrlCache.set(path, { url: data.signedUrl, expiresAt: Date.now() + 3500000 });
        return data.signedUrl;
    });
}

function setStoryMediaSource(element, path) {
    const userId = activeUserId;
    getStorySignedUrl(path).then(url => {
        if (element.isConnected && activeUserId === userId) element.src = url;
    }).catch(error => {
        if (element.isConnected) element.alt = "Фото пока недоступно. Проверьте подключение.";
        console.warn("Не удалось загрузить фото:", error);
    });
}

function getStoryPhotos(story) {
    return Array.from({ length: STORY_MAX_PHOTOS }, (_, index) => index + 1).map(week => (story.photos || []).find(photo => Number(photo.week) === week && photo.path))
        .filter(Boolean).sort((left, right) => String(left.date || "9999-12-31").localeCompare(String(right.date || "9999-12-31")) || Number(left.week) - Number(right.week));
}

function getStoryCollageSignature(story) {
    const pet = appData.pets.find(item => getPetKey(item) === String(story.petId)) || appData.pet;
    return JSON.stringify([pet?.name || "Питомец", story.month, story.collageLayout || "grid",
        getStoryPhotos(story).map(photo => [photo.week, photo.path, photo.date])]);
}

function isStoryCollageCurrent(story) {
    return Boolean(story.collagePath && story.collageSignature === getStoryCollageSignature(story));
}

function findCurrentStory(storyId) {
    return appData.storyProjects.find(story => String(story.id) === String(storyId) && String(story.petId) === getActivePetKey());
}

function createStoryButton(label, action, story, week) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "story-week-button";
    button.textContent = label;
    button.dataset.pcClick = action;
    button.dataset.storyId = story.id;
    if (week) button.dataset.storyWeek = String(week);
    return button;
}

function makeStoryWeekCard(story, week) {
    const photo = (story.photos || []).find(item => Number(item.week) === week && item.path);
    const slot = document.createElement("article");
    slot.className = "story-week";
    const imageWrap = document.createElement("div");
    imageWrap.className = "story-week-image-wrap";
    if (photo) {
        const image = document.createElement("img");
        image.className = "story-week-photo";
        image.alt = `Фото ${appData.pet?.name || "питомца"}, кадр ${week}`;
        image.loading = "lazy";
        setStoryMediaSource(image, photo.path);
        imageWrap.appendChild(image);
    } else {
        const placeholder = document.createElement("span");
        placeholder.className = "story-week-empty";
        placeholder.textContent = "📷";
        imageWrap.appendChild(placeholder);
    }
    const info = document.createElement("div");
    info.className = "story-week-info";
    const title = document.createElement("strong");
    title.textContent = `Кадр ${week}`;
    info.appendChild(title);
    if (photo) {
        const label = document.createElement("label");
        label.className = "story-photo-date-label";
        label.textContent = "Дата фото (необязательно)";
        const date = document.createElement("input");
        date.type = "date";
        date.value = photo.date || "";
        date.dataset.pcChange = "story-photo-date";
        date.dataset.storyId = story.id;
        date.dataset.storyWeek = String(week);
        date.setAttribute("aria-label", `Дата фото, кадр ${week}`);
        label.appendChild(date);
        info.appendChild(label);
    } else {
        const empty = document.createElement("small");
        empty.textContent = "Добавьте момент взросления";
        info.appendChild(empty);
    }
    info.appendChild(createStoryButton(photo ? "↻ Заменить фото" : "＋ Загрузить фото", "story-take-photo", story, week));
    const camera = createStoryButton("📸 Камера", "story-camera", story, week);
    camera.classList.add("story-camera-button");
    info.appendChild(camera);
    slot.append(imageWrap, info);
    return slot;
}

function setStoryStatus(storyId, text) {
    const card = [...document.querySelectorAll("[data-story-card-id]")].find(item => item.dataset.storyCardId === String(storyId));
    const status = card?.querySelector(".story-status");
    if (status) status.textContent = text;
}

function setStoryControlsBusy(storyId, busy) {
    const story = findCurrentStory(storyId);
    const card = [...document.querySelectorAll("[data-story-card-id]")].find(item => item.dataset.storyCardId === String(storyId));
    if (!card || !story) return;
    card.setAttribute("aria-busy", String(busy));
    card.querySelectorAll("button, input, select").forEach(control => {
        if (control.dataset.allowBusy) return;
        control.disabled = busy || Number(control.dataset.minPhotos || 0) > getStoryPhotos(story).length;
    });
}

function renderStoryCard(story, container, editorOpen) {
    const card = document.createElement("article");
    card.className = "story-card";
    card.dataset.storyCardId = story.id;
    const count = getStoryPhotos(story).length;
    const heading = document.createElement("div");
    heading.className = "story-card-heading";
    const titleBlock = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = formatStoryMonth(story.month);
    const subtitle = document.createElement("small");
    subtitle.textContent = `${appData.pet?.name || "Питомец"} · ${count} из ${STORY_MAX_PHOTOS} фото${count >= 2 ? ` · ${count * 5} секунд` : ''}`;
    titleBlock.append(title, subtitle);
    heading.append(titleBlock, createEntryDeleteButton("story-delete", story.id, story.petId, `Удалить воспоминание: ${formatStoryMonth(story.month)}`));
    const progressTrack = document.createElement("div");
    progressTrack.className = "story-progress-track";
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", "Количество добавленных фотографий");
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", String(STORY_MAX_PHOTOS));
    progressTrack.setAttribute("aria-valuenow", String(count));
    const progress = document.createElement("div");
    progress.className = "story-progress-value";
    progress.style.width = `${count / STORY_MAX_PHOTOS * 100}%`;
    progressTrack.appendChild(progress);
    card.append(heading);
    renderStoryMemory(story, card);
    const editor = document.createElement('details');
    editor.className = 'story-photo-editor';
    editor.open = editorOpen ?? count < 2;
    const editorTitle = document.createElement('summary');
    editorTitle.textContent = `Фото и даты · ${count} из ${STORY_MAX_PHOTOS}`;
    editor.append(editorTitle, progressTrack);
    if (count < STORY_MAX_PHOTOS) {
        const upload = createStoryButton("＋ Загрузить несколько фото", "story-upload-many", story);
        upload.classList.add("story-batch-button");
        editor.appendChild(upload);
    }
    const weekGrid = document.createElement("div");
    weekGrid.className = "story-week-grid";
    const visibleSlots = Math.min(STORY_MAX_PHOTOS, Math.max(4, ...getStoryPhotos(story).map(photo => Number(photo.week) + 1)));
    Array.from({ length: visibleSlots }, (_, index) => index + 1).forEach(week => weekGrid.appendChild(makeStoryWeekCard(story, week)));
    editor.appendChild(weekGrid);
    card.appendChild(editor);
    if (isStoryCollageCurrent(story)) {
        const image = document.createElement("img");
        image.className = "story-collage-preview";
        image.alt = `Коллаж: как растёт ${appData.pet?.name || "питомец"}`;
        image.loading = "lazy";
        setStoryMediaSource(image, story.collagePath);
        const save = createStoryButton("⬇ Скачать / поделиться", "story-save-collage", story);
        save.className = "secondary-button story-save-button";
        const note = document.createElement("p");
        note.className = "story-save-note";
        note.textContent = "На телефоне выберите сохранение изображения в меню «Поделиться». Если меню недоступно, коллаж скачается файлом JPEG.";
        const legacy = document.createElement('details');
        legacy.className = 'story-legacy-collage';
        const summary = document.createElement('summary');
        summary.textContent = 'Сохранённый фотоколлаж';
        legacy.append(summary, image, save, note);
        card.appendChild(legacy);
    }
    container.appendChild(card);
    setStoryControlsBusy(story.id, storyOperationsInProgress.has(`${activeUserId}:${story.id}`));
}

function renderStories() {
    stopStoryMusicPreview();
    window.PetCarePhotoLibrary?.render();
    const container = document.getElementById("storiesList");
    if (!container) return;
    const editors = new Map(container.dataset.userId === activeUserId ? [...container.querySelectorAll('[data-story-card-id]')].map(card => [card.dataset.storyCardId, card.querySelector('.story-photo-editor')?.open]) : []);
    container.dataset.userId = activeUserId || '';
    container.querySelectorAll('video').forEach(video => video.pause());
    container.replaceChildren();
    const stories = (appData.storyProjects || []).filter(story => story.kind !== 'photo-library' && String(story.petId) === getActivePetKey())
        .sort((left, right) => String(right.month || right.createdAt || "").localeCompare(String(left.month || left.createdAt || "")));
    if (!stories.length) {
        const empty = document.createElement("p");
        empty.className = "empty-state";
        empty.textContent = `Здесь будут ваши маленькие фильмы. Создайте воспоминание и добавьте от 2 до ${STORY_MAX_PHOTOS} любимых фото.`;
        container.appendChild(empty);
    }
    stories.forEach(story => renderStoryCard(story, container, editors.get(String(story.id))));
}

function openStorySetup() {
    if (!activeUserId || appData.pet?.isPlaceholder) {
        alert("Войдите в аккаунт и добавьте питомца, чтобы сохранять воспоминания.");
        return;
    }
    document.getElementById("storyMonthInput").value = '';
    document.getElementById("storyStartDateInput").value = '';
    document.getElementById("storyStartDateInput").disabled = true;
    document.getElementById("storyReminderStartField").hidden = true;
    document.getElementById("storyRemindersEnabled").checked = false;
    document.getElementById("storyReminderTimeInput").disabled = true;
    const dialog = document.getElementById("storySetupDialog");
    dialog.dataset.userId = activeUserId;
    dialog.dataset.petId = getActivePetKey();
    dialog.showModal();
}

async function createStoryPlan() {
    const dialog = document.getElementById("storySetupDialog");
    if (!activeUserId || appData.pet?.isPlaceholder || dialog.dataset.userId !== activeUserId || dialog.dataset.petId !== getActivePetKey()) return;
    const month = document.getElementById("storyMonthInput").value || null;
    const time = document.getElementById("storyReminderTimeInput").value || "09:00";
    const remindersEnabled = document.getElementById("storyRemindersEnabled").checked;
    const startDate = remindersEnabled ? document.getElementById("storyStartDateInput").value : null;
    if ((month && (!/^\d{4}-\d{2}$/.test(month) || !document.getElementById('storyMonthInput').validity.valid)) || (remindersEnabled && (!startDate || !document.getElementById('storyStartDateInput').validity.valid))) {
        alert("Проверьте месяц подборки, если он указан, и дату первого напоминания, если напоминания включены.");
        return;
    }
    const userId = activeUserId;
    const petId = getActivePetKey();
    const storyId = createEntryId("story");
    appData.storyProjects.push({ id: storyId, petId, month, startDate, createdAt: new Date().toISOString(), photos: [], collageLayout: "grid", memoryMusic: 'warm', memoryFormat: 'portrait' });
    if (remindersEnabled) {
        for (let week = 1; week <= 4; week += 1) {
            const dueDate = new Date(startDate + "T12:00:00");
            dueDate.setDate(dueDate.getDate() + (week - 1) * 7);
            appData.reminders.push({
                id: `story-reminder-${storyId}-${week}`, type: "Фото питомца", name: `Фото для воспоминания · неделя ${week}`,
                date: getLocalDateInputValue(dueDate), time, repeat: "once", photos: [], petId, completed: false,
                completedForDate: null, sourceStoryId: storyId, sourceStoryWeek: week
            });
        }
    }
    dialog.close();
    renderStories();
    renderReminders();
    renderHomeReminders();
    renderCalendar();
    const synced = await saveData();
    if (activeUserId === userId && !synced) alert("Подборка сохранена на устройстве. Для синхронизации с аккаунтом проверьте подключение.");
}

function requestStoryPhoto(button, camera = false, multiple = false) {
    const story = findCurrentStory(button?.dataset.storyId);
    if (!activeUserId || !story || storyOperationsInProgress.has(`${activeUserId}:${story.id}`)) return;
    const input = document.getElementById(camera ? "storyCameraInput" : "storyPhotoInput");
    input.dataset.storyId = story.id;
    input.dataset.storyWeek = multiple ? "" : button.dataset.storyWeek;
    input.dataset.userId = activeUserId;
    input.dataset.petId = getActivePetKey();
    input.multiple = multiple;
    input.value = "";
    input.click();
}

function storyPhotoDataToBlob(dataUrl) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
    if (!match) throw new Error("Не удалось подготовить фото.");
    const binary = atob(match[2]);
    return new Blob([Uint8Array.from(binary, char => char.charCodeAt(0))], { type: match[1] });
}

async function removeUnusedStoryFiles(paths, story, userId) {
    if (activeUserId !== userId) return;
    const prefix = `${userId}/${story.id}/`;
    const safePaths = [...new Set(paths)].filter(path => typeof path === "string" && path.startsWith(prefix) && !path.split("/").includes(".."));
    if (!safePaths.length) return;
    const { error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).remove(safePaths);
    if (error) { console.warn("Не удалось удалить прежние файлы коллажа:", error); return; }
    safePaths.forEach(path => {
        const cached = storyMediaUrlCache.get(path);
        if (cached?.url?.startsWith("blob:")) URL.revokeObjectURL(cached.url);
        storyMediaUrlCache.delete(path);
        storyCollageBlobCache.delete(path);
        storyMovieBlobCache.delete(path);
    });
}

async function handleStoryPhotoSelection(input) {
    const files = [...(input.files || [])];
    const week = Number(input.dataset.storyWeek);
    let story = findCurrentStory(input.dataset.storyId);
    const userId = activeUserId;
    input.value = "";
    if (!files.length || !story || !userId || input.dataset.userId !== userId || input.dataset.petId !== getActivePetKey()) return;
    const slots = week >= 1 && week <= STORY_MAX_PHOTOS ? [week] : Array.from({ length: STORY_MAX_PHOTOS }, (_, index) => index + 1).filter(slot => !(story.photos || []).some(photo => Number(photo.week) === slot && photo.path));
    if (!slots.length) { alert(`Все ${STORY_MAX_PHOTOS} кадров заполнены. Замените нужное фото отдельно.`); return; }
    const storyId = String(story.id), petId = String(story.petId);
    const isCurrent = () => {
        const current = activeUserId === userId && appData.storyProjects.find(item => String(item.id) === storyId && String(item.petId) === petId);
        if (current) story = current;
        return Boolean(current);
    };
    let added = 0;
    const errors = [];
    if (files.length > slots.length) errors.push(`В подборке осталось мест: ${slots.length}. Лишние фото не добавлены.`);
    try {
        for (const file of files.slice(0, slots.length)) {
            if (!isCurrent()) return;
            if ((!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name)) || file.size > 20 * 1024 * 1024) {
                errors.push(`${file.name}: выберите фотографию до 20 МБ.`);
                continue;
            }
            const slot = slots[added];
            setStoryStatus(story.id, `Загружаю фото ${added + 1} из ${Math.min(files.length, slots.length)}…`);
            let photoData;
            try { photoData = await compressPetPhoto(file, 1800, 0.88); }
            catch { errors.push(`${file.name}: фото не открылось. Попробуйте JPEG, PNG или WebP.`); continue; }
            if (!isCurrent()) return;
            const path = `${userId}/${story.id}/photo-${slot}-${createEntryId("image")}.jpg`;
            const { error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).upload(path, storyPhotoDataToBlob(photoData), {
                cacheControl: "3600", contentType: "image/jpeg", upsert: false
            });
            if (error) throw error;
            if (!isCurrent()) return;
            const previous = (story.photos || []).find(photo => Number(photo.week) === slot);
            const oldCollage = story.collagePath;
            story.photos = (story.photos || []).filter(photo => Number(photo.week) !== slot);
            const fileDate = file.lastModified ? getLocalDateInputValue(new Date(file.lastModified)) : getLocalDateInputValue();
            story.photos.push({ week: slot, path, date: previous?.date || fileDate, takenAt: new Date().toISOString() });
            story.collagePath = null;
            story.collageSignature = null;
            storyMediaUrlCache.set(path, { url: photoData, expiresAt: Number.MAX_SAFE_INTEGER });
            const reminder = appData.reminders.find(item => item.sourceStoryId === story.id && Number(item.sourceStoryWeek) === slot && String(item.petId) === String(story.petId));
            if (reminder) reminder.completed = true;
            added += 1;
            const synced = await saveData();
            if (!isCurrent()) return;
            if (synced) await removeUnusedStoryFiles([previous?.path, oldCollage], story, userId);
            else errors.push("Фото сохранено на устройстве, но синхронизация подборки ещё не завершена. Проверьте подключение.");
        }
    } catch (error) {
        console.error("Не удалось загрузить фото коллажа:", error);
        errors.push("Загрузка прервана. Уже добавленные фото сохранены; остальные можно выбрать ещё раз.");
    } finally {
        if (isCurrent()) {
            if (getActivePetKey() === String(story.petId)) {
                renderStories(); renderReminders(); renderHomeReminders(); renderCalendar();
                setStoryStatus(story.id, errors.length ? errors.join(" ") : `Добавлено фото: ${added}. Проверьте даты снимков и создайте видео.`);
            }
            if (errors.length) alert(errors.join("\n"));
        }
    }
}

async function updateStoryCollageSetting(input) {
    const story = findCurrentStory(input.dataset.storyId);
    if (!story || !activeUserId) return;
    const userId = activeUserId;
    if (input.dataset.pcChange === 'story-memory-music') {
        if (!STORY_MUSIC.some(([id]) => id === input.value)) return;
        story.memoryMusic = input.value;
    } else if (input.dataset.pcChange === 'story-memory-format') {
        if (!['portrait', 'landscape'].includes(input.value)) return;
        story.memoryFormat = input.value;
    } else if (input.dataset.pcChange === "story-layout") {
        if (!["grid", "timeline"].includes(input.value)) return;
        story.collageLayout = input.value;
    } else {
        if (!input.validity.valid) { renderStories(); return; }
        const photo = (story.photos || []).find(item => Number(item.week) === Number(input.dataset.storyWeek));
        if (!photo) return;
        photo.date = input.value || null;
    }
    renderStories();
    const synced = await saveData();
    if (activeUserId === userId && !synced) setStoryStatus(story.id, "Изменение сохранено на устройстве. Проверьте подключение для синхронизации.");
}

async function loadStoryImage(path, maxDimension = 0) {
    const { data, error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).download(path);
    if (error || !data) throw error || new Error("Не удалось загрузить фото для коллажа.");
    const objectUrl = URL.createObjectURL(data);
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
            if (!maxDimension || Math.max(image.naturalWidth, image.naturalHeight) <= maxDimension) { resolve({ image, objectUrl }); return; }
            const canvas = document.createElement('canvas');
            const scale = maxDimension / Math.max(image.naturalWidth, image.naturalHeight);
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext('2d');
            if (!context) { URL.revokeObjectURL(objectUrl); reject(new Error('Не удалось подготовить фотографию для видео.')); return; }
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(objectUrl); image.onload = null; image.onerror = null; image.removeAttribute('src');
            resolve({ image: canvas, objectUrl, cleanup: () => { canvas.width = 0; canvas.height = 0; } });
        };
        image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Не удалось открыть фото для коллажа.")); };
        image.src = objectUrl;
    });
}

function drawCollagePhoto(context, image, x, y, width, height) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    context.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2,
        sourceWidth, sourceHeight, x, y, width, height);
}

function drawStoryCollage(story, photos, images, petName) {
    const timeline = story.collageLayout === "timeline";
    const width = 1600;
    const margin = 64;
    const gap = 28;
    const top = 246;
    const cellWidth = timeline ? width - margin * 2 : (width - margin * 2 - gap) / 2;
    const photoHeight = timeline ? 690 : 650;
    const captionHeight = 108;
    const rows = timeline ? photos.length : Math.ceil(photos.length / 2);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = top + rows * (photoHeight + captionHeight + gap) - gap + 100;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Браузер не смог создать изображение коллажа.");
    context.fillStyle = "#eff5ef";
    context.fillRect(0, 0, width, canvas.height);
    context.fillStyle = "#537c65";
    context.font = "bold 23px Arial";
    context.fillText("PETCARE · ИСТОРИЯ РОСТА", margin, 67);
    context.fillStyle = "#174c3b";
    context.font = "bold 66px Arial";
    let name = petName;
    while (context.measureText(name).width > width - margin * 2 && name.length > 1) name = name.slice(0, -1);
    if (name !== petName) name = name.slice(0, -1) + "…";
    context.fillText(name, margin, 148);
    context.fillStyle = "#6b8173";
    context.font = "28px Arial";
    context.fillText(`Как растёт мой питомец · ${formatStoryMonth(story.month)}`, margin, 200);
    photos.forEach((photo, index) => {
        const row = timeline ? index : Math.floor(index / 2);
        const col = timeline ? 0 : index % 2;
        const loneLast = !timeline && photos.length % 2 && index === photos.length - 1;
        const x = loneLast ? (width - cellWidth) / 2 : margin + col * (cellWidth + gap);
        const y = top + row * (photoHeight + captionHeight + gap);
        context.save();
        context.beginPath();
        if (context.roundRect) context.roundRect(x, y, cellWidth, photoHeight + captionHeight, 28);
        else context.rect(x, y, cellWidth, photoHeight + captionHeight);
        context.clip();
        context.fillStyle = "#ffffff";
        context.fillRect(x, y, cellWidth, photoHeight + captionHeight);
        drawCollagePhoto(context, images[index].image, x, y, cellWidth, photoHeight);
        context.fillStyle = "#174c3b";
        context.font = "bold 27px Arial";
        context.fillText(`${String(index + 1).padStart(2, "0")}${photo.date ? `  ·  ${formatHistoryDate(photo.date)}` : ''}`, x + 26, y + photoHeight + 48);
        context.fillStyle = "#7b8d80";
        context.font = "22px Arial";
        context.fillText(index === 0 ? "Начало нашей истории" : "Ещё один момент вместе", x + 26, y + photoHeight + 82);
        context.restore();
    });
    context.fillStyle = "#7b8d80";
    context.font = "23px Arial";
    context.fillText("Маленькие моменты. Большая любовь.", margin, canvas.height - 38);
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Не удалось сохранить изображение коллажа.")), "image/jpeg", 0.92));
}

async function generatePetStoryCollage(button) {
    const story = findCurrentStory(button?.dataset.storyId);
    const userId = activeUserId;
    if (!story || !userId) return;
    const photos = getStoryPhotos(story);
    if (photos.length < 2) { alert("Добавьте хотя бы 2 фото питомца."); return; }
    const signature = getStoryCollageSignature(story);
    const petName = appData.pet?.name || "Мой питомец";
    const isCurrent = () => activeUserId === userId && appData.storyProjects.includes(story);
    const loaded = [];
    try {
        setStoryStatus(story.id, "Создаю коллаж…");
        for (const photo of photos) {
            loaded.push(await loadStoryImage(photo.path));
            if (!isCurrent()) return;
        }
        const blob = await drawStoryCollage(story, photos, loaded, petName);
        if (!isCurrent()) return;
        if (signature !== getStoryCollageSignature(story)) {
            setStoryStatus(story.id, "Данные подборки изменились. Создайте коллаж ещё раз.");
            return;
        }
        const path = `${userId}/${story.id}/${createEntryId("collage")}.jpg`;
        const { error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).upload(path, blob, {
            cacheControl: "3600", contentType: "image/jpeg", upsert: false
        });
        if (error) throw error;
        if (!isCurrent()) return;
        const oldPath = story.collagePath;
        story.collagePath = path;
        story.collageCreatedAt = new Date().toISOString();
        story.collageSignature = signature;
        storyMediaUrlCache.set(path, { url: URL.createObjectURL(blob), expiresAt: Number.MAX_SAFE_INTEGER });
        storyCollageBlobCache.set(path, blob);
        const synced = await saveData();
        if (!isCurrent()) return;
        if (synced) await removeUnusedStoryFiles([oldPath], story, userId);
        if (getActivePetKey() === String(story.petId)) renderStories();
        if (!synced) setStoryStatus(story.id, "Коллаж создан и доступен для скачивания. Данные подборки пока не синхронизированы — проверьте подключение.");
    } catch (error) {
        console.error("Не удалось создать коллаж:", error);
        if (isCurrent()) setStoryStatus(story.id, "Не удалось создать коллаж. Проверьте подключение и повторите попытку.");
    } finally {
        loaded.forEach(item => URL.revokeObjectURL(item.objectUrl));
    }
}

const STORY_MUSIC = [
    ['warm', 'Тёплые моменты · пиано', 'Спокойные'],
    ['waltz', 'Вальс у окна · пиано', 'Спокойные'],
    ['shore', 'У моря · гитара', 'Спокойные'],
    ['rain', 'После дождя · лоу-фай', 'Спокойные'],
    ['lullaby', 'Тихий час · шкатулка', 'Спокойные'],
    ['bright', 'Лёгкий день · нежная мелодия', 'Бодрые'],
    ['picnic', 'Пикник · укулеле', 'Бодрые'],
    ['island', 'Остров · калимба', 'Бодрые'],
    ['bossa', 'Летний дворик · босса-нова', 'Бодрые'],
    ['swing', 'Воскресенье · джаз', 'Бодрые'],
    ['snow', 'Первый снег · арфа', 'Мечтательные'],
    ['moon', 'Лунная тропа · флейта', 'Мечтательные'],
    ['cinema', 'Вместе · струнные', 'Мечтательные'],
    ['dream', 'Над облаками · эмбиент', 'Мечтательные'],
    ['none', 'Без музыки']
];

function stopStoryMusicPreview() {
    if (!storyMusicPreview) return;
    const { button, context, source } = storyMusicPreview;
    storyMusicPreview = null;
    if (source) {
        source.onended = null;
        source.stop();
    }
    context.close().catch(() => {});
    button.textContent = 'Послушать';
    button.title = 'Послушать 10 секунд';
    delete button.dataset.playing;
}

async function toggleStoryMusicPreview(button) {
    const same = storyMusicPreview?.button === button;
    stopStoryMusicPreview();
    const story = findCurrentStory(button.dataset.storyId);
    if (same || !story || story.memoryMusic === 'none') return;
    document.querySelectorAll('.story-memory-video').forEach(video => video.pause());
    let preview;
    try {
        // Unlock audio inside the tap, before the video runtime loads on mobile.
        const Audio = window.AudioContext || window.webkitAudioContext;
        const context = new Audio();
        storyMusicPreview = preview = { button, context };
        button.textContent = 'Загрузка…';
        button.title = 'Остановить';
        const [runtime] = await Promise.all([loadStoryMovieRuntime(), context.resume()]);
        if (storyMusicPreview !== preview) return;
        if (!button.isConnected || document.hidden) { stopStoryMusicPreview(); return; }
        const source = context.createBufferSource();
        // A short lower-rate excerpt keeps the first tap responsive on phones.
        source.buffer = runtime.createMusic(10, story.memoryMusic || 'warm', 22050);
        source.connect(context.destination);
        source.onended = () => { if (storyMusicPreview === preview) stopStoryMusicPreview(); };
        source.start();
        preview.source = source;
        button.textContent = 'Остановить';
        button.dataset.playing = 'true';
    } catch {
        if (preview && storyMusicPreview !== preview) return;
        stopStoryMusicPreview();
        setStoryStatus(story.id, 'Не удалось воспроизвести музыку. Проверьте доступ к звуку и попробуйте ещё раз.');
    }
}

function getStoryMemorySignature(story) {
    const pet = appData.pets.find(item => getPetKey(item) === String(story.petId)) || appData.pet;
    return JSON.stringify(['memory-v1', pet?.name || 'Мой питомец', story.month, story.memoryFormat || 'portrait', story.memoryMusic || 'warm',
        getStoryPhotos(story).map(photo => [photo.week, photo.path, photo.date])]);
}

function setStoryMemorySource(video, story) {
    const userId = activeUserId, paths = [...new Set([story.videoPath, story.previousVideoPath].filter(Boolean))];
    let next = 0;
    const load = async () => {
        while (next < paths.length && activeUserId === userId && video.isConnected) {
            try { const url = await getStorySignedUrl(paths[next++]); if (activeUserId === userId && video.isConnected) video.src = url; return; }
            catch { /* A second device can still play the previous confirmed movie. */ }
        }
    };
    video.addEventListener('error', load);
    queueMicrotask(load);
}

function renderStoryMemory(story, card) {
    const photos = getStoryPhotos(story), title = appData.pet?.name || 'Мой питомец';
    const stage = document.createElement('div');
    stage.className = 'story-memory-stage';
    stage.dataset.format = story.videoPath ? story.videoFormat || 'portrait' : story.memoryFormat || 'portrait';
    stage.dataset.empty = String(!photos.length && !story.videoPath);
    if (story.videoPath) {
        const video = document.createElement('video');
        video.className = 'story-memory-video'; video.controls = true; video.playsInline = true; video.preload = 'metadata';
        video.setAttribute('aria-label', `Воспоминание: ${title}, ${formatStoryMonth(story.month)}`);
        setStoryMemorySource(video, story);
        if (story.videoPosterPath || photos[0]) {
            const userId = activeUserId;
            getStorySignedUrl(story.videoPosterPath || photos[0].path).then(url => { if (video.isConnected && activeUserId === userId) video.poster = url; }).catch(() => {});
        }
        video.addEventListener('play', () => {
            stopStoryMusicPreview();
            document.querySelectorAll('.story-memory-video').forEach(other => { if (other !== video) other.pause(); });
        });
        stage.appendChild(video);
    } else {
        if (photos[0]) {
            const image = document.createElement('img'); image.alt = `Обложка воспоминания: ${title}`;
            setStoryMediaSource(image, photos[0].path); stage.appendChild(image);
        }
        const tag = document.createElement('span'); tag.className = 'story-memory-tag'; tag.textContent = 'ВАШЕ ВОСПОМИНАНИЕ';
        const caption = document.createElement('div'); caption.className = 'story-memory-caption';
        const name = document.createElement('h4'); name.textContent = title;
        const period = document.createElement('span'); period.textContent = formatStoryMonth(story.month);
        caption.append(name, period); stage.append(tag, caption);
    }
    const studio = document.createElement('div'); studio.className = 'story-memory-studio';
    studio.appendChild(stage);
    const controls = document.createElement('div'); controls.className = 'story-memory-controls';
    const introduction = document.createElement('p'); introduction.className = 'story-memory-description';
    introduction.textContent = 'Маленький фильм о большой любви. Плавное движение кадров, мягкие переходы и ваша история вместе.';
    controls.appendChild(introduction);
    const settings = document.createElement('div'); settings.className = 'story-memory-settings';
    for (const [key, labelText, choices, current] of [
        ['story-memory-music', 'Музыка', STORY_MUSIC, story.memoryMusic || 'warm'],
        ['story-memory-format', 'Формат', [['portrait', 'Вертикальный · 9:16'], ['landscape', 'Горизонтальный · 16:9']], story.memoryFormat || 'portrait']
    ]) {
        const label = document.createElement('label'); label.textContent = labelText;
        const select = document.createElement('select'); select.dataset.pcChange = key; select.dataset.storyId = story.id;
        let group;
        for (const [value, text, mood] of choices) {
            if (mood && group?.label !== mood) {
                group = document.createElement('optgroup'); group.label = mood; select.appendChild(group);
            }
            const option = document.createElement('option'); option.value = value; option.textContent = text;
            (mood ? group : select).appendChild(option);
        }
        select.value = current;
        if (select.selectedIndex < 0) select.selectedIndex = 0;
        label.appendChild(select);
        if (key === 'story-memory-music' && select.value !== 'none' && window.AudioBuffer && (window.AudioContext || window.webkitAudioContext)) {
            const row = document.createElement('div'); row.className = 'story-music-field';
            const preview = createStoryButton('Послушать', 'story-memory-preview', story);
            preview.className = 'story-music-preview';
            preview.title = 'Послушать 10 секунд';
            row.append(label, preview); settings.appendChild(row);
        } else settings.appendChild(label);
    }
    const status = document.createElement('p'); status.className = 'story-status story-save-note'; status.setAttribute('role', 'status');
    const stale = story.videoPath && story.videoSignature !== getStoryMemorySignature(story);
    status.textContent = story.videoPending ? 'Видео готово на этом устройстве. Ожидает отправки в аккаунт; его уже можно скачать.' : story.videoPath ? stale ? 'Фото или настройки изменились. Обновите видео; предыдущая версия пока доступна.' : 'Видео сохранено в аккаунте. Нажмите ▶, чтобы посмотреть со звуком.'
        : photos.length >= 2 ? `${photos.length * 5} секунд воспоминаний. Фото идут по датам съёмки.` : `Добавьте от 2 до ${STORY_MAX_PHOTOS} фото с телефона или компьютера.`;
    const actions = document.createElement('div'); actions.className = 'story-memory-actions';
    const generate = createStoryButton(story.videoPending && !stale ? '↻ Повторить отправку' : story.videoPath ? '↻ Обновить видео' : '✦ Создать видео', 'story-memory-generate', story);
    generate.className = 'primary-button'; generate.dataset.minPhotos = '2'; actions.appendChild(generate);
    if (story.videoPath) {
        const save = createStoryButton('↓ Сохранить видео', 'story-memory-save', story); save.className = 'secondary-button'; actions.appendChild(save);
    }
    const creating = activeStoryMovie?.userId === activeUserId && activeStoryMovie.storyId === String(story.id);
    const progress = document.createElement('progress'); progress.className = 'story-memory-progress'; progress.max = 1; progress.value = creating ? activeStoryMovie.progress || 0 : 0; progress.hidden = !creating; progress.setAttribute('aria-label', 'Создание видео');
    const cancel = createStoryButton('Отменить создание', 'story-memory-cancel', story); cancel.dataset.allowBusy = 'true'; cancel.classList.add('story-memory-cancel'); cancel.hidden = !creating;
    controls.append(settings, actions, status, progress, cancel);
    if (story.videoPath) {
        const note = document.createElement('p'); note.className = 'story-save-note';
        note.textContent = `Видео ${story.videoMime === 'video/webm' || /\.webm$/i.test(story.videoPath) ? 'WebM' : 'MP4'} · На телефоне выберите «Сохранить видео» в меню «Поделиться», если оно доступно.`;
        controls.appendChild(note);
    }
    studio.appendChild(controls); card.appendChild(studio);
}

function loadStoryMovieRuntime() {
    if (window.PetCareMemories) return Promise.resolve(window.PetCareMemories);
    if (!storyMovieRuntimePromise) storyMovieRuntimePromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const timer = setTimeout(() => { script.remove(); reject(new Error('Не удалось загрузить создание видео. Проверьте интернет и повторите.')); }, 20000);
        script.src = 'memories.bundle.js?v=20261229-1';
        script.onload = () => { clearTimeout(timer); window.PetCareMemories ? resolve(window.PetCareMemories) : reject(new Error('Не удалось открыть создание видео. Обновите страницу.')); };
        script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error('Не удалось загрузить создание видео. Проверьте интернет и повторите.')); };
        document.head.appendChild(script);
    }).catch(error => { storyMovieRuntimePromise = null; throw error; });
    return storyMovieRuntimePromise;
}

window.addEventListener('petcare:account-reset', () => {
    stopStoryMusicPreview();
    activeStoryMovie?.controller.abort();
});
window.addEventListener('pagehide', stopStoryMusicPreview);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopStoryMusicPreview(); });
window.addEventListener('petcare:files-changed', () => refreshStoryMovieUploads().catch(() => {}));
window.addEventListener('petcare:account-ready', () => refreshStoryMovieUploads().catch(() => {}));

async function refreshStoryMovieUploads() {
    const userId = activeUserId;
    if (!userId || storyMoviesSyncing || activeStoryMovie) return;
    const pending = appData.storyProjects.filter(story => story.videoPending && story.videoPath);
    if (!pending.length) return;
    storyMoviesSyncing = true;
    try {
        const jobs = await PetCareSync.all('outbox', userId);
        for (const item of pending) {
            if (activeUserId !== userId) return;
            const path = item.videoPath;
            if (jobs.some(job => job.type === 'upload' && job.bucket === STORY_STORAGE_BUCKET && [path, item.videoPosterPath].includes(job.path))) continue;
            // Only this device's successful upload/cache can confirm completion.
            const cached = await PetCareSync.get('files', `${userId}:${STORY_STORAGE_BUCKET}:${path}`);
            if (!cached?.blob || activeUserId !== userId) continue;
            const current = appData.storyProjects.find(story => story.id === item.id && story.videoPath === path);
            if (!current) continue;
            const previous = [current.previousVideoPath, current.previousVideoPosterPath];
            current.videoPending = false;
            const synced = await saveData();
            if (activeUserId !== userId) return;
            if (synced) await removeUnusedStoryFiles(previous, current, userId);
        }
        if (activeUserId === userId && document.getElementById('storiesPage')?.style.display === 'block') renderStories();
    } finally { storyMoviesSyncing = false; }
}

async function generateStoryMemory(button) {
    stopStoryMusicPreview();
    let story = findCurrentStory(button?.dataset.storyId);
    const userId = activeUserId;
    if (!story || !userId || getStoryPhotos(story).length < 2) return;
    if (story.videoPending && story.videoSignature === getStoryMemorySignature(story)) {
        setStoryStatus(story.id, 'Повторяю отправку видео…');
        await window.PetCareFiles?.flush(); await refreshStoryMovieUploads();
        return;
    }
    if (activeStoryMovie) { setStoryStatus(story.id, 'Уже создаётся другое видео. Дождитесь его завершения.'); return; }
    const controller = new AbortController(), job = { userId, storyId: String(story.id), controller };
    activeStoryMovie = job;
    // Unlock the audio context during the owner's click for the Safari recorder fallback.
    let audioContext;
    try { const Audio = window.AudioContext || window.webkitAudioContext; if (Audio) { audioContext = new Audio(); audioContext.resume().catch(() => {}); } } catch {}
    const petId = String(story.petId);
    const isCurrent = () => {
        const current = activeUserId === userId && !controller.signal.aborted && appData.storyProjects.find(item => String(item.id) === job.storyId && String(item.petId) === petId);
        if (current) story = current;
        return Boolean(current);
    };
    const loaded = [], photos = getStoryPhotos(story), signature = getStoryMemorySignature(story);
    const card = [...document.querySelectorAll('[data-story-card-id]')].find(item => item.dataset.storyCardId === String(story.id));
    const progress = card?.querySelector('.story-memory-progress'), cancel = card?.querySelector('.story-memory-cancel');
    if (progress) progress.hidden = false;
    if (cancel) cancel.hidden = false;
    let uploadedPath = null, uploadedPosterPath = null, attached = false;
    try {
        setStoryStatus(story.id, 'Готовлю фотографии и музыку…');
        const runtime = await loadStoryMovieRuntime();
        if (!isCurrent()) return;
        for (const photo of photos) { loaded.push(await loadStoryImage(photo.path, 1280)); if (!isCurrent()) return; }
        const result = await runtime.create({
            images: loaded.map(item => item.image), photos, title: appData.pets.find(pet => getPetKey(pet) === String(story.petId))?.name || appData.pet?.name || 'Мой питомец',
            month: story.month ? formatStoryMonth(story.month) : '', format: story.memoryFormat || 'portrait', music: story.memoryMusic || 'warm', signal: controller.signal, audioContext,
            onProgress: value => {
                if (!isCurrent()) return;
                job.progress = value;
                const currentCard = [...document.querySelectorAll('[data-story-card-id]')].find(item => item.dataset.storyCardId === String(story.id));
                const currentProgress = currentCard?.querySelector('.story-memory-progress');
                if (currentProgress) currentProgress.value = value;
                setStoryStatus(story.id, `Создаю видео · ${Math.round(value * 100)}%. Оставьте приложение открытым.`);
            }
        });
        if (!isCurrent()) return;
        if (signature !== getStoryMemorySignature(story)) { setStoryStatus(story.id, 'Фотографии изменились. Создайте видео заново.'); return; }
        setStoryStatus(story.id, 'Сохраняю видео в аккаунт…');
        const path = `${userId}/${story.id}/${createEntryId('memory')}.${result.extension}`;
        const { error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).upload(path, result.blob, { cacheControl: '3600', contentType: result.blob.type, upsert: false });
        if (error) throw error;
        uploadedPath = path;
        if (result.poster && isCurrent()) {
            const posterPath = path.replace(/\.[^.]+$/, '-poster.jpg');
            const posterResult = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).upload(posterPath, result.poster, { cacheControl: '3600', contentType: 'image/jpeg', upsert: false });
            if (!posterResult.error) {
                uploadedPosterPath = posterPath;
                storyMediaUrlCache.set(posterPath, { url: URL.createObjectURL(result.poster), expiresAt: Number.MAX_SAFE_INTEGER });
            }
        }
        await window.PetCareFiles?.flush();
        const pendingFiles = await PetCareSync.all('outbox', userId);
        const videoPending = pendingFiles.some(job => job.type === 'upload' && job.bucket === STORY_STORAGE_BUCKET && [path, uploadedPosterPath].includes(job.path));
        if (!isCurrent()) return;
        if (signature !== getStoryMemorySignature(story)) { setStoryStatus(story.id, 'Фотографии изменились. Создайте видео заново.'); return; }
        const oldPath = story.videoPath;
        const previousPath = story.videoPending ? story.previousVideoPath : oldPath;
        const oldPoster = story.videoPosterPath, previousPoster = story.videoPending ? story.previousVideoPosterPath : oldPoster;
        story.videoPath = path; story.videoSignature = signature; story.videoMime = result.blob.type; story.videoDuration = result.duration; story.videoFormat = story.memoryFormat || 'portrait'; story.videoCreatedAt = new Date().toISOString();
        story.videoPending = videoPending;
        story.previousVideoPath = videoPending ? previousPath || null : null;
        story.videoPosterPath = uploadedPosterPath;
        story.previousVideoPosterPath = videoPending ? previousPoster || null : null;
        storyMovieBlobCache.set(path, result.blob);
        storyMediaUrlCache.set(path, { url: URL.createObjectURL(result.blob), expiresAt: Number.MAX_SAFE_INTEGER });
        attached = true;
        const synced = await saveData();
        if (!isCurrent()) return;
        if (synced && !videoPending) await removeUnusedStoryFiles([oldPath, previousPath, oldPoster, previousPoster], story, userId);
        if (getActivePetKey() === String(story.petId)) renderStories();
        if (!synced) setStoryStatus(story.id, 'Видео готово и доступно для скачивания. Синхронизация подборки ещё ожидается.');
    } catch (error) {
        if (activeUserId === userId && appData.storyProjects.includes(story)) setStoryStatus(story.id, controller.signal.aborted ? 'Создание отменено. Фотографии сохранены.' : error?.message || 'Не удалось создать видео. Проверьте подключение и повторите.');
        if (!controller.signal.aborted) console.warn('Не удалось создать воспоминание:', error);
    } finally {
        if (uploadedPath && !attached && activeUserId === userId) await removeUnusedStoryFiles([uploadedPath, uploadedPosterPath], story, userId);
        loaded.forEach(item => { URL.revokeObjectURL(item.objectUrl); item.cleanup?.(); });
        await audioContext?.close().catch(() => {});
        if (progress) progress.hidden = true;
        if (cancel) cancel.hidden = true;
        if (activeStoryMovie === job) activeStoryMovie = null;
        const currentCard = [...document.querySelectorAll('[data-story-card-id]')].find(item => item.dataset.storyCardId === String(story.id));
        currentCard?.querySelectorAll('.story-memory-progress,.story-memory-cancel').forEach(control => { control.hidden = true; });
    }
}

async function saveStoryMemory(button) {
    const story = findCurrentStory(button?.dataset.storyId), userId = activeUserId;
    if (!story?.videoPath || !userId) return;
    const path = story.videoPath;
    try {
        let blob = storyMovieBlobCache.get(path);
        if (!blob) {
            const { data, error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).download(path);
            if (error || !data) throw error || new Error('Не удалось скачать видео.');
            blob = data; storyMovieBlobCache.set(path, blob);
        }
        if (activeUserId !== userId || !appData.storyProjects.some(item => String(item.id) === String(story.id) && String(item.petId) === String(story.petId) && item.videoPath === path)) return;
        const extension = /\.webm$/i.test(path) ? 'webm' : 'mp4', filename = `PetCare-${story.month || story.id}.${extension}`;
        const file = new File([blob], filename, { type: extension === 'mp4' ? 'video/mp4' : 'video/webm' });
        if (window.PetCareNative) { await PetCareNative.shareFile(file, filename); return; }
        const share = { files: [file], title: 'Наши воспоминания · PetCare' };
        if (navigator.share && navigator.canShare?.(share)) {
            try { await navigator.share(share); return; } catch (error) { if (error?.name === 'AbortError') return; }
        }
        triggerStoryCollageDownload(file, filename);
        setStoryStatus(story.id, 'Видео скачано. На телефоне откройте файл и сохраните его в Фото / Галерею.');
    } catch (error) {
        if (activeUserId === userId) setStoryStatus(story.id, 'Не удалось сохранить видео. Проверьте подключение и повторите.');
        console.warn('Не удалось скачать воспоминание:', error);
    }
}

function triggerStoryCollageDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function saveStoryCollage(button) {
    const story = findCurrentStory(button?.dataset.storyId);
    const userId = activeUserId;
    if (!userId || !story || !isStoryCollageCurrent(story)) return;
    const path = story.collagePath;
    const filename = `PetCare-${story.month || story.id}.jpg`;
    try {
        let blob = storyCollageBlobCache.get(path);
        if (!blob) {
            const { data, error } = await supabaseClient.storage.from(STORY_STORAGE_BUCKET).download(path);
            if (error || !data) throw error || new Error("Не удалось загрузить коллаж.");
            blob = data;
            storyCollageBlobCache.set(path, blob);
        }
        if (activeUserId !== userId || !appData.storyProjects.includes(story) || story.collagePath !== path) return;
        if (window.PetCareNative) {
            await window.PetCareNative.shareFile(blob, filename);
            return;
        }
        const file = new File([blob], filename, { type: "image/jpeg" });
        const shareData = { files: [file], title: "Как растёт мой питомец · PetCare" };
        if (navigator.share && navigator.canShare?.(shareData)) {
            try { await navigator.share(shareData); return; }
            catch (error) { if (error?.name === "AbortError") return; }
        }
        triggerStoryCollageDownload(blob, filename);
        setStoryStatus(story.id, "Коллаж скачан в формате JPEG. На телефоне откройте файл и выберите сохранение в Фото / Галерею.");
    } catch (error) {
        console.error("Не удалось сохранить коллаж:", error);
        if (activeUserId === userId) setStoryStatus(story.id, "Не удалось скачать коллаж. Проверьте подключение и попробуйте ещё раз.");
    }
}



function isHomeTaskCompleted(taskId, date = getLocalDateInputValue()) {
    if (window.PetCareRoutine) return PetCareRoutine.isCompleted(taskId, date);
    const petId = getActivePetKey();
    return appData.completedTasks.some(task =>
        task.id === taskId && task.date === date && task.petId === petId
    );
}

async function completeTask(element, taskId) {
    return window.PetCareRoutine?.toggle(element, taskId);
}


// ==============================
// ВОССТАНОВИТЬ ВЫПОЛНЕННЫЕ ЗАДАЧИ
// ==============================

function restoreTasks() {
    window.PetCareRoutine?.render();
}


// ==============================
// ТЕКУЩАЯ ДАТА
// ==============================

function setTodayDate() {
    const dateElement = document.getElementById("todayDate");

    if (!dateElement) {
        return;
    }

    const date = new Date().toLocaleDateString("ru-RU", {weekday: "long", day: "numeric", month: "long"});
    dateElement.textContent = date[0].toUpperCase() + date.slice(1);
}
// ==============================
// РЕГИСТРАЦИЯ И ВХОД
// ==============================

function setAuthMode(mode) {
    for (const name of ["login", "register"]) {
        const selected = name === mode;
        const tab = document.getElementById(name + "Tab");
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-pressed", String(selected));
        document.getElementById(name + "Form").style.display = selected ? "block" : "none";
    }
    const register = mode === "register";
    document.getElementById("authHeading").textContent = register ? "Создайте аккаунт" : "С возвращением!";
    document.getElementById("authSubtitle").textContent = register ? "Укажите почту и придумайте пароль." : "Войдите, чтобы открыть дневник питомца.";
    document.getElementById("authMessage").textContent = "";
    window.PetCareExperience.hidePasswords();
}

function showLoginForm() {
    setAuthMode("login");
}

function showRegisterForm() {
    setAuthMode("register");
}


// ==============================
// РЕГИСТРАЦИЯ ПОЛЬЗОВАТЕЛЯ
// ==============================

let authSubmitting = false;
const registerUser = () => submitAuth(true);
const loginUser = () => submitAuth(false);

async function withAuthControls(label, action) {
    if (authSubmitting) return;
    const message = document.getElementById("authMessage");
    const controls = ["loginButton", "registerButton", "loginTab", "registerTab"]
        .map(id => document.getElementById(id)).filter(Boolean);
    const disabled = controls.map(control => control.disabled);
    authSubmitting = true;
    controls.forEach(control => { control.disabled = true; });
    message.setAttribute("aria-busy", "true");
    message.textContent = label;
    try {
        await action();
    } finally {
        authSubmitting = false;
        controls.forEach((control, index) => { control.disabled = disabled[index]; });
        message.removeAttribute("aria-busy");
    }
}

async function submitAuth(register) {
    if (authSubmitting) return;
    const prefix = register ? "register" : "login";
    const email = document.getElementById(prefix + "Email")?.value.trim();
    const password = document.getElementById(prefix + "Password")?.value;
    const confirmation = document.getElementById("registerPassword2")?.value;
    const message = document.getElementById("authMessage");
    if (!message) return;
    if (!navigator.onLine) {
        message.textContent = "Для входа по паролю и регистрации нужен интернет.";
        return;
    }
    if (!email || !password || (register && !confirmation)) {
        message.textContent = register ? "Заполни все поля." : "Введите email и пароль.";
        return;
    }
    if (register && password.length < 6) {
        message.textContent = "Пароль должен содержать минимум 6 символов.";
        return;
    }
    if (register && password !== confirmation) {
        message.textContent = "Пароли не совпадают.";
        return;
    }
    return withAuthControls(register ? "Регистрация…" : "Выполняется вход…", async () => {
        const { data, error } = register
            ? await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: PETCARE_SITE } })
            : await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) {
            if (error.name === 'AuthRetryableFetchError' || error.status === 0 || error.status >= 500) {
                message.textContent = register
                    ? "Сервер не ответил. Проверьте почту перед повторной регистрацией."
                    : "Сервер не ответил. Проверьте подключение и повторите вход.";
                return;
            }
            message.textContent = error.message.toLowerCase().includes("email not confirmed")
                ? "Сначала подтверди email через письмо."
                : (register ? "Ошибка регистрации: " : "Ошибка входа: ") + error.message;
            return;
        }
        if (register && !data.session) {
            clearAuthFields();
            message.textContent = "Регистрация успешна! Проверь почту и подтверди email.";
            return;
        }
        if (!data.user || !data.session) {
            message.textContent = "Не удалось подтвердить вход.";
            return;
        }
        message.textContent = "Вход выполнен. Загружаем профиль…";
        const attempt = ++activeDataLoadToken;
        try {
            await openMainAfterLogin(data.user, attempt);
        } catch (error) {
            if (attempt === activeDataLoadToken) showProfileLoadError(error);
        }
    }).catch(() => {
        message.textContent = "Не удалось завершить вход. Проверьте подключение и попробуйте ещё раз.";
    });
}

// ==============================
// ОТКРЫТЬ ГЛАВНУЮ ПОСЛЕ ВХОДА
// ==============================

// The persisted session selects a local snapshot only. Supabase still handles
// token refresh and authorization for every request to the server.
function savedDeviceUser() {
    try {
        const session = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY));
        if (!session?.user?.id || !session.refresh_token || !session.expires_at) return null;
        const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const { sub } = JSON.parse(atob(payload));
        return sub === session.user.id ? session.user : null;
    } catch { return null; }
}

async function getPetCareUser(redirect = false) {
    if (!redirect) {
        const user = savedDeviceUser();
        if (user || !navigator.onLine) return { data: { user }, error: null };
        try {
            if (localStorage.getItem(AUTH_STORAGE_KEY)) return { data: { user: null }, error: new Error('invalid_session') };
        } catch { /* The SDK may be using in-memory storage. */ }
    }
    const { data, error } = await supabaseClient.auth.getSession();
    return { data: { user: data.session?.user || null }, error };
}

async function openMainAfterLogin(user, token = ++activeDataLoadToken) {
    const userId = user.id;
    await Promise.all([loadDataFromDatabase(userId, token), window.PetCareExperience?.prepareAnimals(user)]);
    if (token !== activeDataLoadToken || activeUserId !== userId) return;

    clearAuthFields();
    setTodayDate();
    updatePetOnScreen();
    document.getElementById('userEmail').textContent = user.email || '';
    document.getElementById('appOpening')?.remove();
    document.getElementById('authPage').style.display = 'none';
    document.querySelector('.bottom-menu').style.display = 'flex';
    if (new URLSearchParams(window.location.search).get("page") === "reminders") {
        showReminders();
        window.history.replaceState({}, "", window.location.pathname);
    } else {
        showHome();
    }
    window.dispatchEvent(new Event("petcare:account-ready"));
    renderHealthRecords();
    renderReminders();
    startAssistantProfileLive();
    window.PetCareNative?.syncReminders();
}

// Never block entry on the old pets table. Retry only after a successful sync,
// including when an offline launch later reconnects.
let importingLegacyFor = null;
window.addEventListener('petcare:sync-status', async event => {
    const uid = activeUserId, token = activeDataLoadToken;
    if (event.detail.phase !== 'saved' || !uid || appData.legacyPetsImported || importingLegacyFor === token) return;
    importingLegacyFor = token;
    try {
        if (appData.pet?.isPlaceholder || (getActivePetKey() === 'legacy-default' && appData.pet.name === 'Барни')) {
            if (!await loadPetFromDatabase(uid, token)) return;
        }
        if (uid !== activeUserId || token !== activeDataLoadToken || appData.legacyPetsImported) return;
        appData.legacyPetsImported = true;
        await saveData();
    } catch {
        if (token === activeDataLoadToken) appData.legacyPetsImported = false;
    } finally {
        if (importingLegacyFor === token) importingLegacyFor = null;
    }
});

// ==============================
// ПРОВЕРКА АВТОРИЗАЦИИ
// ==============================

function showSignedOut(message = '') {
    resetActiveAccountData();
    hideAllPages();
    document.getElementById('appOpening')?.remove();
    document.getElementById('authPage').style.display = 'flex';
    document.querySelector('.bottom-menu').style.display = 'none';
    document.getElementById('userEmail').textContent = '';
    showLoginForm();
    document.getElementById('authMessage').textContent = message;
}

function showProfileLoadError(error, retryDelay = 5000) {
    const userId = activeUserId;
    const canRetry = ['profile_not_cached', 'profile_unavailable'].includes(error?.message)
        && userId && savedDeviceUser()?.id === userId;
    if (!canRetry) {
        showSignedOut(error?.name === 'QuotaExceededError' ? 'Не удалось сохранить профиль. Освободите место на устройстве.' :
            'Не удалось открыть профиль. Подключитесь к интернету и повторите вход.');
        return;
    }
    showSignedOut('Не удалось загрузить профиль. Повторим автоматически, когда будет связь. Вводить пароль заново не нужно.');
    const retry = document.createElement('button');
    retry.id = 'retryProfileButton';
    retry.dataset.account = userId;
    retry.type = 'button';
    retry.className = 'secondary-button';
    retry.textContent = 'Загрузить профиль ещё раз';
    retry.addEventListener('click', () => {
        clearTimeout(timer);
        if (savedDeviceUser()?.id !== userId) return showSignedOut();
        withAuthControls('Загружаем профиль…', () => checkAuth(Math.min(60000, retryDelay * 2)));
    });
    document.getElementById('authMessage').append(document.createElement('br'), retry);
    // A mobile data outage often generates no offline/online event at all.
    // Only this particular retry prompt may trigger its scheduled attempt.
    const timer = setTimeout(() => {
        if (retry.isConnected && !document.activeElement?.matches('#loginForm input')) resumeProfileLoad();
    }, retryDelay);
}

// Resume only the interrupted read, never a password submission. A new login
// or a different saved account must supersede the interrupted session.
function resumeProfileLoad() {
    const retry = document.getElementById('retryProfileButton');
    if (!retry || document.hidden || !navigator.onLine || authSubmitting || activeUserId || retry.dataset.account !== savedDeviceUser()?.id) return;
    if (document.getElementById('loginEmail').value || document.getElementById('loginPassword').value) return;
    retry.click();
}
window.addEventListener('online', resumeProfileLoad);
document.addEventListener('visibilitychange', resumeProfileLoad);

async function checkAuth(retryDelay = 5000) {
    if (window.self !== window.top) return;
    const attempt = ++activeDataLoadToken;
    try {
        // A password recovery or confirmation link can replace the saved account.
        const redirect = /[?#&](?:access_token|code|error|token_hash)=/.test(location.search + location.hash);
        const { data } = await getPetCareUser(redirect);
        if (attempt !== activeDataLoadToken) return;
        if (!data.user) return showSignedOut(navigator.onLine ? '' : 'Для первого входа на этом устройстве нужен интернет.');
        await openMainAfterLogin(data.user, attempt);
    } catch (error) {
        if (attempt !== activeDataLoadToken) return;
        showProfileLoadError(error, retryDelay);
    }
}


// ==============================
// ВЫХОД ИЗ АККАУНТА
// ==============================

async function logoutUser() {
    if(!navigator.onLine){
        const uid=activeUserId;
        try{if(savedDeviceUser()?.id===uid)localStorage.removeItem(AUTH_STORAGE_KEY);}catch{}
        supabaseClient.auth.stopAutoRefresh();
        navigator.serviceWorker?.getRegistration('/').then(r=>r?.pushManager?.getSubscription()).then(subscription=>subscription?.unsubscribe()).catch(()=>{});
        window.dispatchEvent(new CustomEvent('petcare:local-signout',{detail:{userId:uid}}));
        showSignedOut('Вы вышли. Неотправленные изменения сохранены на устройстве для следующего входа.');
        return;
    }
    try {
        await disablePushNotifications({ silent: true });
        const { error } = await supabaseClient.auth.signOut({ scope: navigator.onLine ? "global" : "local" });

        if (error) {
            console.error("Ошибка выхода:", error);
            alert("Не удалось выйти из аккаунта: " + error.message);
            return;
        }

        if (activeUserId) showSignedOut();
    } catch (error) {
        console.error("Ошибка выхода:", error);
        alert("Не удалось выйти из аккаунта.");
    }
}


// ==============================
// ДАННЫЕ ПОЛЬЗОВАТЕЛЯ
// ==============================

async function loadUserProfile(expectedUserId = activeUserId) {
    try {
        const { data, error } = await getPetCareUser();

        if (error || !data.user || data.user.id !== expectedUserId || activeUserId !== expectedUserId) {
            return;
        }

        const emailElement = document.getElementById("userEmail");

        if (emailElement) {
            emailElement.textContent = data.user.email || "";
        }
    } catch (error) {
        console.error("Ошибка загрузки профиля:", error);
    }
}


// ==============================
// СЛЕДИМ ЗА ИЗМЕНЕНИЕМ АВТОРИЗАЦИИ
// ==============================

supabaseClient.auth.onAuthStateChange((event, session) => {
    if (session?.user?.id && activeUserId && session.user.id !== activeUserId) {
        resetActiveAccountData();
        hideAllPages();
        document.querySelector('.bottom-menu').style.display = 'none';
        window.setTimeout(() => checkAuth(), 0);
        return;
    }

    if (event === "USER_UPDATED" && activeUserId && session?.user?.id === activeUserId) {
        window.PetCareExperience?.prepareAnimals(session.user).then(() => {
            if (activeUserId === session.user.id) updatePetOnScreen();
        });
    }
    if (event === "TOKEN_REFRESHED" && activeUserId && session?.user?.id === activeUserId && PetCareSync.state.phase === "auth") {
        const uid = activeUserId;
        setTimeout(() => { if (activeUserId === uid) PetCareSync.flush(uid); }, 0);
    }
    if (event === "SIGNED_OUT") showSignedOut();
});


// ==============================
// ЗАПУСК ПРИЛОЖЕНИЯ
// ==============================

document.getElementById("petPhotoInput")?.addEventListener("change", handlePetPhotoSelection);
document.getElementById("recordPhotoInput")?.addEventListener("change", event => queueAttachmentPhotoSelection(event, "health"));
document.getElementById("reminderPhotoInput")?.addEventListener("change", event => queueAttachmentPhotoSelection(event, "reminder"));
document.getElementById("animalInput")?.addEventListener("change", event => {
    window.PetCareExperience?.previewPet();
    const currentPhoto = pendingPetPhoto !== undefined
        ? pendingPetPhoto
        : (petFormMode === "create" ? null : appData.pet?.photoData);
    if (!currentPhoto) {
        renderPetAvatar(document.getElementById("petPhotoPreview"), { animal: event.target.value });
    }
});

checkAuth();
function showAssistant() {
    hideAllPages();
    markActiveNavigation("nav-assistant");
    const assistantPage = document.getElementById("assistantPage");

    if (assistantPage) assistantPage.style.display = "block";
    const information = document.getElementById('assistantInfo');
    if (information) information.open = false;

    renderPetSwitcher();
    startAssistantProfileLive();
    updateAssistantProfileStatus();
    renderAssistantConversation();
}

document.addEventListener('pointerdown', event => {
    const information = document.getElementById('assistantInfo');
    if (information?.open && !information.contains(event.target)) information.open = false;
});
document.addEventListener('keydown', event => {
    const information = document.getElementById('assistantInfo');
    if (event.key === 'Escape' && information?.open) {
        information.open = false;
        document.getElementById('assistantInfoSummary')?.focus({ preventScroll: true });
    }
});

function cancelAssistantRequest() {
    const request = activeAssistantRequest;
    activeAssistantRequest = null;
    if (request) {
        request.controller.abort();
        window.clearTimeout(request.timeoutId);
        request.typingBubble?.remove();
    }
    const button = document.querySelector("#assistantForm button[type='submit']");
    if (button) button.disabled = false;
}

function getAssistantLocalProfileKey(data = appData, petId = getActivePetKey()) {
    const savedPet = (data.pets || []).find(item => getPetKey(item) === petId) || {};
    const pet = getPetKey(data.pet) === petId ? { ...savedPet, ...data.pet } : savedPet;
    const values = (row, keys) => keys.map(key => row?.[key] ?? null);
    const own = row => String(row.petId ?? getPetKey(data.pet)) === petId;
    return JSON.stringify([
        petId, values(pet, ["name", "animal", "breed", "birthDate", "sex", "color", "chipNumber", "weight", "allergies", "medications", "vetClinic", "vetPhone"]),
        (pet.dailyRoutine || []).map(row => values(row, ["id", "name", "time", "times", "checks"])),
        (pet.weightHistory || []).map(row => values(row, ["id", "date", "value"])),
        (data.healthRecords || []).filter(own).map(row => [...values(row, ["id", "name", "type", "date", "nextDate", "note", "diagnosis", "prescription", "clinic"]), getAttachmentPhotos(row).length]),
        (data.reminders || []).filter(own).map(row => values(row, ["id", "name", "type", "date", "time", "repeat", "endDate", "completed", "completedForDate", "completedDates", "note", "appointmentPurpose", "appointmentClinic"])),
        (data.activityHistory || []).filter(own).map(row => values(row, ["id", "title", "kind", "date", "note"])),
        (data.completedTasks || []).filter(own).map(row => values(row, ["id", "date"])),
        (data.medicationCourses || []).filter(own).map(row => values(row,["id","name","dosage","instructions","prescriber","startDate","endDate","times","stopped","initialStock","unitsPerDose","restock"])),
        (data.medicationIntakes || []).filter(own).map(row => values(row,["id","courseId","date","time","status","units"])),
        (data.wellbeingEntries || []).filter(own).map(row => values(row,["id","date","appetite","activity","mood","note"])),
        (data.expenses || []).filter(own).map(row => values(row,["id","title","category","amountKopecks","date","note"])),
        (data.foodStocks || []).filter(own).map(row => values(row,["id","name","grams","dailyGrams","date","leadDays"])),
        (data.storyProjects || []).filter(own).map(row => [row.id, row.month, row.startDate, Boolean(row.collagePath), (row.photos || []).map(photo => [photo.week, photo.date])])
    ]);
}

function stopAssistantProfileLive() {
    assistantLiveGeneration += 1;
    window.clearTimeout(assistantLiveTimer);
    assistantLiveController?.abort();
    assistantLiveController = null;
    assistantLiveRefresh = null;
    assistantLiveTimer = null;
    const channel = assistantLiveChannel;
    assistantLiveChannel = null;
    if (channel) supabaseClient.removeChannel(channel).catch(() => {});
    assistantLive = { userId: null, petId: null, snapshot: null, answerContext: null, localKey: null, cloudKey: null, localDirty: false, phase: "loading", connected: false, refreshAgain: false };
}

function startAssistantProfileLive() {
    if(!navigator.onLine){assistantLive.phase="offline";updateAssistantProfileStatus();return;}
    const userId = activeUserId;
    const petId = getActivePetKey();
    if (!userId || appData.pet?.isPlaceholder) { updateAssistantProfileStatus(); return; }
    if (assistantLive.userId !== userId || assistantLive.petId !== petId) {
        stopAssistantProfileLive();
        const profileKey = getAssistantLocalProfileKey();
        assistantLive = { ...assistantLive, userId, petId, localKey: profileKey, cloudKey: profileKey, phase: "loading" };
    }
    // Keep tracking unsent edits locally. Open the assistant's subscription
    // and request its profile only when the owner actually visits the chat.
    if (document.getElementById('assistantPage')?.style.display !== 'block') return;
    if (assistantLiveChannel) {
        if (assistantLive.phase === 'error') scheduleAssistantProfileRefresh(0);
        return;
    }
    const generation = assistantLiveGeneration;
    assistantLiveChannel = supabaseClient.channel(`petcare-profile-${userId}-${generation}`)
        .on("postgres_changes", { event: "*", schema: "public", table: CLOUD_TABLE, filter: `user_id=eq.${userId}` }, payload => {
            if (activeUserId !== userId || generation !== assistantLiveGeneration) return;
            const saved = payload.new?.data;
            if (payload.new?.user_id !== userId || !saved || typeof saved !== "object") return;
            const key = getAssistantLocalProfileKey(saved, petId);
            if (key === assistantLive.cloudKey) return;
            assistantLive.cloudKey = key;
            assistantLive.answerContext = null;
            // Chat-only updates never reload the profile or delay an answer.
            scheduleAssistantProfileRefresh();
        });
    const channel = assistantLiveChannel;
    PetCareSync.authorizeRealtime(userId).then(() => {
        if (assistantLiveChannel !== channel || generation !== assistantLiveGeneration || activeUserId !== userId) return;
        channel.subscribe(status => {
            if (assistantLiveChannel !== channel || generation !== assistantLiveGeneration || activeUserId !== userId) return;
            assistantLive.connected = status === "SUBSCRIBED";
            updateAssistantProfileStatus();
        });
    }).catch(() => {
        if (assistantLiveChannel !== channel) return;
        assistantLiveChannel = null;
        supabaseClient.removeChannel(channel).catch(() => {});
    });
    scheduleAssistantProfileRefresh(0);
    refreshAssistantDocumentState();
    updateAssistantProfileStatus();
}

async function assistantPendingDocuments(userId, petId) {
    if (!window.PetCareSync) return [];
    const jobs = await PetCareSync.all('outbox', userId);
    return jobs.filter(job => ['document-put', 'document-edit', 'document-delete', 'pet-documents-delete'].includes(job.type)
        && String(job.petId ?? job.row?.pet_id) === petId);
}

async function refreshAssistantDocumentState() {
    const userId = activeUserId, petId = getActivePetKey(), generation = assistantLiveGeneration;
    if (!assistantLiveChannel || !userId || assistantLive.userId !== userId || !window.PetCareFiles) return;
    try {
        const [rows, jobs] = await Promise.all([PetCareFiles.documentRows(userId, false), assistantPendingDocuments(userId, petId)]);
        if (activeUserId !== userId || getActivePetKey() !== petId || assistantLiveGeneration !== generation) return;
        const key = JSON.stringify([rows.filter(row => String(row.pet_id) === petId).map(row => [row.id, row.title, row.category, row.document_date, row.record_id, row.revision, Boolean(row.pending)]), jobs.map(job => [job.type, job.id || job.row?.id, job.generation])]);
        const previous = assistantLive.documentKey;
        assistantLive.documentKey = key;
        assistantLive.documentsPending = jobs.length > 0;
        if (previous !== key) {
            assistantLive.answerContext = null;
            if (previous !== undefined && !jobs.length) scheduleAssistantProfileRefresh();
        }
        updateAssistantProfileStatus();
    } catch { /* The next question still reads the authoritative document list. */ }
}
window.addEventListener('petcare:files-changed', refreshAssistantDocumentState);

function scheduleAssistantProfileRefresh(delay = 200, retry = true) {
    if (!navigator.onLine || !assistantLiveChannel) return;
    if (!activeUserId || assistantLive.userId !== activeUserId) return;
    window.clearTimeout(assistantLiveTimer);
    assistantLiveTimer = window.setTimeout(() => {
        if (!retry && (assistantLive.localDirty || document.getElementById('assistantPage')?.style.display !== 'block')) return;
        refreshAssistantProfile(retry);
    }, delay);
}

function notifyAssistantLocalChange(snapshot, userId) {
    if (activeUserId !== userId || assistantLive.userId !== userId || assistantLive.petId !== getActivePetKey()) return;
    const key = getAssistantLocalProfileKey(snapshot, assistantLive.petId);
    if (key !== assistantLive.localKey) {
        assistantLive.localKey = key;
        assistantLive.localDirty = true;
        assistantLive.phase = "saving";
        assistantLive.answerContext = null;
        updateAssistantProfileStatus();
    }
    return key;
}

async function requestAssistantEndpoint(body, signal) {
    const userId = activeUserId;
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    const session = data?.session;
    if (!userId || activeUserId !== userId || !session?.access_token || session.user?.id !== userId) throw new Error("PETCARE_AUTH_REQUIRED");
    const response = await fetch(`${SUPABASE_URL}/functions/v1/petcare-assistant`, {
        method: "POST", headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_KEY, "Content-Type": "application/json" },
        body: JSON.stringify(body), signal
    });
    const errorResponse = response.clone();
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
        const failure = new Error(payload?.code || "PETCARE_ASSISTANT_HTTP_ERROR");
        failure.context = errorResponse;
        failure.profileContext = payload?.profileContext;
        throw failure;
    }
    return payload;
}

function refreshAssistantProfile(retry = true) {
    const userId = activeUserId;
    const petId = getActivePetKey();
    if (!userId || assistantLive.userId !== userId || assistantLive.petId !== petId || appData.pet?.isPlaceholder) return Promise.resolve(null);
    window.clearTimeout(assistantLiveTimer);
    if (assistantLiveRefresh) { assistantLive.refreshAgain = true; return assistantLiveRefresh; }
    const generation = assistantLiveGeneration;
    const controller = new AbortController();
    assistantLiveController = controller;
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    const current = () => activeUserId === userId && getActivePetKey() === petId && assistantLiveGeneration === generation;
    if (!assistantLive.localDirty) assistantLive.phase = assistantLive.snapshot ? "refreshing" : "loading";
    updateAssistantProfileStatus();
    const operation = (async () => {
        try {
            const result = await requestAssistantEndpoint({ action: "profile-status", petId }, controller.signal);
            if (!current()) return null;
            const snapshot = result?.profileContext;
            if (snapshot?.source !== "account" || String(snapshot.petId) !== petId || typeof snapshot.signature !== "string") throw new Error("PETCARE_PROFILE_MISMATCH");
            if (assistantLive.snapshot?.signature !== snapshot.signature) assistantLive.answerContext = null;
            assistantLive.snapshot = snapshot;
            assistantLive.phase = assistantLive.localDirty ? "saving" : "ready";
            return snapshot;
        } catch (error) {
            if (!current()) return null;
            assistantLive.phase = navigator.onLine === false ? "offline" : "error";
            const status = error.context?.status;
            const transient = ['AbortError','TypeError','NetworkError','AuthRetryableFetchError'].includes(error.name)
                || status === 408 || status >= 500;
            // Only retry profile-status. A chat message must never be replayed.
            if (retry && transient && !assistantLive.refreshAgain && !assistantLive.localDirty &&
                document.getElementById('assistantPage')?.style.display === 'block') {
                scheduleAssistantProfileRefresh(800, false);
            }
            return null;
        } finally {
            window.clearTimeout(timeout);
            if (current()) {
                assistantLiveRefresh = null;
                assistantLiveController = null;
                updateAssistantProfileStatus();
                if (assistantLive.refreshAgain) { assistantLive.refreshAgain = false; scheduleAssistantProfileRefresh(); }
            }
        }
    })();
    assistantLiveRefresh = operation;
    return operation;
}

function mergeAssistantMessages(remote, incoming) {
    const merged = [];
    const keys = new Set();
    [remote, incoming].forEach(list => {
        const occurrences = new Map();
        (Array.isArray(list) ? list : []).forEach(message => {
            if (!message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string") return;
            const signature = JSON.stringify([message.petId || "", message.role, message.content]);
            const occurrence = (occurrences.get(signature) || 0) + 1;
            occurrences.set(signature, occurrence);
            const key = message.id ? `id:${message.id}` : `legacy:${signature}:${occurrence}`;
            if (!keys.has(key)) { keys.add(key); merged.push(message); }
        });
    });
    return merged.slice(-30);
}

function saveAssistantConversation() { return saveData(); }

function updateAssistantProfileStatus(context) {
    const badge = document.getElementById("assistantLiveBadge");
    if (context?.source === "account" && String(context.petId) === getActivePetKey()) assistantLive.answerContext = context;
    const live = assistantLive;
    let label = "Обновляю записи";
    let state = "loading";
    if (appData.pet?.isPlaceholder) {
        label = "Выберите питомца";
    } else if (["offline", "error"].includes(live.phase)) {
        label = "Ожидаю подключение";
        state = "offline";
    } else if (live.documentsPending) {
        label = "Сохраняю документы";
    } else if (live.localDirty || live.phase === "saving") {
        label = "Сохраняю записи";
    } else if (live.snapshot && live.petId === getActivePetKey()) {
        label = live.connected ? "Записи актуальны · онлайн" : "Записи актуальны · автообновление";
        state = "ready";
        const coverage = live.answerContext || live.snapshot;
        if (coverage.partial) label = `Для ответа учтено ${coverage.includedEntries} из ${coverage.availableEntries} записей`;
    }
    if (badge) { badge.textContent = label; badge.dataset.state = state; }
}

window.addEventListener("online", () => {
    // PetCareSync owns the offline queue. Re-saving a stale view can undo a peer's changes.
    if (activeUserId && !assistantLiveChannel) startAssistantProfileLive();
    else if (!assistantLive.localDirty) scheduleAssistantProfileRefresh(0);
});
window.addEventListener('petcare:sync-status', event => {
    if (event.detail.phase !== 'saved' || !assistantLive.localDirty || profilePendingWrites.has(activeUserId)
        || assistantLive.userId !== activeUserId || assistantLive.petId !== getActivePetKey()) return;
    assistantLive.cloudKey = assistantLive.localKey = getAssistantLocalProfileKey();
    assistantLive.localDirty = false;
    scheduleAssistantProfileRefresh(0);
});
window.addEventListener("storage", event => {
    if (!activeUserId || event.key !== `${STORAGE_KEY}:${activeUserId}` || !event.newValue) return;
    try {
        const key = getAssistantLocalProfileKey(JSON.parse(event.newValue), assistantLive.petId);
        const previousKey = event.oldValue ? getAssistantLocalProfileKey(JSON.parse(event.oldValue), assistantLive.petId) : null;
        if (key !== previousKey && key !== assistantLive.cloudKey) scheduleAssistantProfileRefresh();
    } catch (_) { /* Ignore invalid or unrelated browser storage. */ }
});


function scrollAssistantToBottom(instant = false) {
    const container = document.getElementById("assistantMessages");
    if (!container) return;

    if (instant) {
        const previousBehavior = container.style.scrollBehavior;
        container.style.scrollBehavior = "auto";
        container.scrollTop = container.scrollHeight;
        requestAnimationFrame(() => {
            container.style.scrollBehavior = previousBehavior;
        });
        return;
    }

    container.scrollTop = container.scrollHeight;
}

// Show the supplied result of a standalone calculation. Never evaluate model text
// or remove numbers from ordinary sentences, dates, ranges or prescriptions.
function assistantResultLine(line) {
    const equation = line.match(/^(?:([^:\d=≈]+):\s*)?(.+)\s*([=≈])\s*([+-]?\d.*)$/u);
    if (!equation) return line;
    const [, label = "", expression, sign, result] = equation;
    const numbers = expression.replace(/(?:ккал|кг|г|мл|л|раза?|дней|день|сутки|в день|в сутки|руб\.?|₽)(?!\p{L})/giu, "");
    if (!/^[\d.,\s()^%+×÷*/−=-]+$/u.test(numbers) ||
        !/\d[\d.,%()\s]*[+×÷*/^−-]\s*\(?\d/u.test(numbers)) return line;
    const prefix = label && !/^(?:расч[её]т|формула|вычисление)$/iu.test(label) ? label + ": " : "";
    return prefix + (sign === "≈" ? "около " : "") + result;
}

function formatAssistantMessage(content) {
    return content.replace(/\r\n?/g, "\n")
        .replace(/\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)*/gu, "")
        .replace(/\\(?:times|cdot)(?![a-z])/gi, "×").replace(/\\div(?![a-z])/gi, "÷").replace(/\\approx(?![a-z])/gi, "≈")
        .replace(/\\[,;!]/g, " ").replace(/\^\{([\d.,+-]+)\}/g, "^$1")
        .replace(/\\(?:text|mathrm)\{([^{}\n]*)\}/g, "$1")
        .replace(/\\frac\{([^{}\n]+)\}\{([^{}\n]+)\}/g, "($1) / ($2)")
        .replace(/\\[\[\]()]|\$\$/g, "").replace(/\$([^$\n]+)\$/g, "$1")
        .split("\n").map(raw => {
            let line = raw.trim();
            if (/^(?:[-*_]{3,}|[| :\t-]*\|[| :\t-]*|~{3,}.*|\x60{3,}.*)$/.test(line)) return "";
            line = line.replace(/^#{1,6}\s+|\s+#+$/g, "")
                .replace(/^(?:[-+*•▪–]|>(?!\s*\d))\s+/, "")
                .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)")
                .replace(/(\d)\*\*(?=\d)/g, "$1^")
                .replace(/([*_~])\1{1,}|\x60/g, "")
                .replace(/(^|[\s(])([*_])([^\s*_][^*_]*?)\2(?=$|[\s.,!?;:)])/g, "$1$3")
                .replace(/(\d)\s*\*\s*(?=\d)/g, "$1 × ")
                .replace(/[ \t]{2,}/g, " ").trim();
            if (line.startsWith("|") && line.endsWith("|")) {
                line = line.slice(1,-1).split("|").map(cell => cell.trim()).join(" — ");
            }
            return assistantResultLine(line);
        }).join("\n").replace(/^(?:расч[её]т|формула|вычисление):?\s*\n(?=\s*(?:около )?\d)/gimu, "")
        .replace(/\n{3,}/g, "\n\n").trim();
}

function addAssistantBubble(role, content, scroll = true) {
    const container = document.getElementById("assistantMessages");
    if (!container) return null;
    container.querySelector(".assistant-welcome")?.remove();

    const bubble = document.createElement("div");
    bubble.className = `assistant-message ${role === "user" ? "user-message" : "bot-message"}`;
    if (role === "assistant") {
        const sender = document.createElement("div");
        sender.className = "assistant-sender";
        sender.textContent = ASSISTANT_DISPLAY_NAME;

        const message = document.createElement("div");
        message.className = "assistant-message-content";
        message.textContent = formatAssistantMessage(content);
        bubble.append(sender, message);
    } else {
        bubble.textContent = content;
    }
    container.appendChild(bubble);
    if (scroll) scrollAssistantToBottom();
    return bubble;
}

function showAssistantWelcome(container) {
    const welcome = document.createElement("div");
    welcome.className = "assistant-welcome";
    const portrait = document.createElement("div");
    portrait.className = "assistant-portrait";
    renderPetAvatar(portrait, appData.pet);
    portrait.append(PetCareExperience.icon("assistant"));
    const heading = document.createElement("h3");
    heading.textContent = "Чем помочь?";
    welcome.append(document.getElementById("assistantSky").content.cloneNode(true), portrait, heading);
    const input = document.getElementById("assistantQuestion");
    for (const [icon, question] of [
        ["calendar", "Что в планах на сегодня?"],
        ["scale", "Как менялся вес питомца?"],
        ["stethoscope", "Что взять на приём к врачу?"]
    ]) {
        const button = document.createElement("button");
        button.type = "button";
        button.append(PetCareExperience.icon(icon), question, PetCareExperience.icon("forward"));
        button.addEventListener("click", () => {
            if (!input.value) input.value = question;
            input.focus();
        });
        welcome.append(button);
    }
    container.append(welcome);
}

function renderAssistantConversation() {
    const container = document.getElementById("assistantMessages");
    if (!container) return;

    container.replaceChildren();
    const messages = Array.isArray(appData.assistantConversation)
        ? appData.assistantConversation
        : [];

    messages.forEach(message => {
        if (message && (!message.petId || String(message.petId) === getActivePetKey()) && ["user", "assistant"].includes(message.role) && typeof message.content === "string") {
            const bubble = addAssistantBubble(message.role, message.content, false);
            if (message.role === 'assistant') window.PetCareExtras?.renderDraft(message, bubble);
        }
    });
    if (activeAssistantRequest?.phase === "waiting" && activeAssistantRequest.petId === getActivePetKey()) {
        activeAssistantRequest.typingBubble = addAssistantBubble("assistant", activeAssistantRequest.typingText, false);
    }
    if (!container.childElementCount) {
        showAssistantWelcome(container);
        return;
    }
    scrollAssistantToBottom(true);
}

async function getAssistantErrorMessage(error) {
    console.error("PetCare assistant request failed:", error);
    const response = error?.context;
    if (response instanceof Response) {
        const payload = await response.clone().json().catch(() => null);
        if (typeof payload?.error === "string") return payload.error;
        if (response.status === 401) return "Сессия аккаунта истекла. Войдите в PetCare снова.";
        return `Сервер помощника ответил с ошибкой (HTTP ${response.status}).`;
    }

    if (error?.message === "PETCARE_AUTH_REQUIRED") {
        return "Войдите в аккаунт PetCare, чтобы пользоваться помощником.";
    }
    if (error?.message === "PETCARE_PROFILE_SYNC_FAILED") {
        return "Не удалось синхронизировать записи профиля. Проверьте подключение и попробуйте снова — для ответа нужны актуальные данные.";
    }
    if (error?.message === 'PETCARE_DOCUMENT_SYNC_FAILED') {
        return 'Новые изменения документов пока не отправлены в аккаунт. Дождитесь сохранения или устраните конфликт в разделе «Мои данные», затем повторите вопрос.';
    }
    if (error?.name === "AbortError") {
        return "Ответ занял слишком много времени. Попробуйте задать вопрос ещё раз.";
    }
    if (error?.name === "FunctionsFetchError" || error?.name === "TypeError") {
        return "Не удалось подключиться к серверу помощника. Проверьте интернет и попробуйте ещё раз.";
    }
    if (error?.name === "FunctionsRelayError") {
        return "Supabase не смог запустить помощника. Обновите страницу и попробуйте позже.";
    }
    return "Не удалось получить ответ PetCare ассистента. Обновите страницу и попробуйте ещё раз.";
}

async function sendAssistantMessage(event) {
    event?.preventDefault();
    if (await window.PetCareExtras?.handleChatRequest(event)) return;
    if(!navigator.onLine){event?.preventDefault?.();alert('История чата доступна без связи. Для нового ответа помощника нужен интернет.');return;}
    event?.preventDefault();
    const input = document.getElementById("assistantQuestion");
    const sendButton = document.querySelector("#assistantForm button[type='submit']");
    const question = input?.value.trim();
    if (!question || sendButton?.disabled || activeAssistantRequest) return;
    if (!activeUserId || appData.pet?.isPlaceholder) {
        addAssistantBubble("assistant", "Войдите в аккаунт и выберите питомца с заполненным профилем.");
        return;
    }

    const accountData = appData;
    const userId = activeUserId;
    const petId = getActivePetKey();
    const loadToken = activeDataLoadToken;
    const request = { controller: new AbortController(), timeoutId: null, typingBubble: null, phase: "waiting", petId, typingText: `${ASSISTANT_DISPLAY_NAME} отвечает…` };
    activeAssistantRequest = request;
    const isCurrent = () => activeAssistantRequest === request && activeUserId === userId
        && appData === accountData && activeDataLoadToken === loadToken && getActivePetKey() === petId;
    const conversation = Array.isArray(accountData.assistantConversation) ? accountData.assistantConversation : [];
    accountData.assistantConversation = [...conversation, { id: createEntryId("chat"), role: "user", content: question, petId, createdAt: new Date().toISOString() }].slice(-30);
    const messages = accountData.assistantConversation.filter(message => message.petId === petId && ["user", "assistant"].includes(message.role))
        .slice(-12).map(({role, content}) => ({role, content: role === "assistant" ? formatAssistantMessage(content) : content}));
    addAssistantBubble("user", question);
    input.value = "";
    input.blur();
    if (sendButton) sendButton.disabled = true;

    const typingBubble = addAssistantBubble("assistant", request.typingText);
    request.typingBubble = typingBubble;

    try {
        request.timeoutId = window.setTimeout(() => request.controller.abort(), 85000);
        // Only a newly changed profile needs to finish saving before the question.
        if (!isCurrent()) return;
        if (assistantLive.localDirty && !await saveData()) throw new Error("PETCARE_PROFILE_SYNC_FAILED");
        if (!isCurrent()) return;
        if ((await assistantPendingDocuments(userId, petId)).length) {
            await window.PetCareFiles?.flush();
            if (!isCurrent()) return;
            if ((await assistantPendingDocuments(userId, petId)).length) throw new Error('PETCARE_DOCUMENT_SYNC_FAILED');
        }
        if (!isCurrent()) return;
        saveAssistantConversation();
        const data = await requestAssistantEndpoint({ messages, petId, today: getLocalDateInputValue() }, request.controller.signal);
        if (!isCurrent()) return;
        const answer = typeof data?.answer === "string" ? formatAssistantMessage(data.answer).trim() : "";
        if (!answer) throw new Error(`${ASSISTANT_DISPLAY_NAME} вернул пустой ответ.`);
        if (data.profileContext && String(data.profileContext.petId) !== petId) throw new Error("PETCARE_PROFILE_MISMATCH");

        request.phase = "done";
        request.typingBubble?.remove();
        typingBubble?.remove();
        accountData.assistantConversation.push({ id: createEntryId("chat"), role: "assistant", content: answer, petId, createdAt: new Date().toISOString() });
        accountData.assistantConversation = accountData.assistantConversation.slice(-30);
        renderAssistantConversation();
        updateAssistantProfileStatus(data.profileContext);
        saveAssistantConversation().then(saved => {
            if (!saved && activeUserId === userId && appData === accountData && getActivePetKey() === petId) {
                addAssistantBubble("assistant", "Ответ сохранён на этом устройстве, но пока не синхронизирован с аккаунтом. Проверьте подключение.")?.classList.add("assistant-error");
            }
        });
    } catch (error) {
        request.phase = "done";
        request.typingBubble?.remove();
        typingBubble?.remove();
        if (!isCurrent()) return;
        const message = await getAssistantErrorMessage(error);
        if (isCurrent()) addAssistantBubble("assistant", message)?.classList.add("assistant-error");
    } finally {
        window.clearTimeout(request.timeoutId);
        if (activeAssistantRequest === request) {
            activeAssistantRequest = null;
            if (sendButton) sendButton.disabled = false;
        }
    }
}

document.getElementById("assistantForm")?.addEventListener("submit", sendAssistantMessage);

// ==============================
// УСТАНОВКА ВЕБ-ПРИЛОЖЕНИЯ
// ==============================

// Keep event behavior in this file so the page can use a strict script CSP.
const petCareClickActions = {
    "documents-open": element => window.PetCareDocuments?.open(element.dataset.recordId || ""),
    "clinics-open": () => showClinics(),
    "nav-vethelp": showVetHelp,
    "nav-shops": () => showShops(),
    "shops-back": () => shopsFromStock ? window.PetCareExtras.open('supplies') : showHome(),
    "shops-map": element => showClinics(element.closest('[data-shop]')?.dataset.shop || ''),
    "shops-catalog": () => showShops({ shop: document.getElementById('clinicShopChain').value, fromStock: clinicsReturnPage === 'shopsPage' && shopsFromStock }),
    "clinics-close": () => closeClinics(),
    "guides-open": () => showGuides(),
    "guides-close": () => closeGuides(),
    "home": () => showHome(),
    "pet": () => showPet(),
    "task-feeding": element => completeTask(element, "feeding"),
    "task-walk": element => completeTask(element, "walk"),
    "task-vitamins": element => completeTask(element, "vitamins"),
    "reminders": () => showReminders(),
    "pet-add": () => openPetForm(true),
    "pet-edit": () => openPetForm(),
    "pet-delete": () => deletePet(),
    "pet-edit-health": () => openPetForm(false, "healthPage"),
    "pet-close": () => closePetForm(),
    "pet-photo-remove": () => removePetPhoto(),
    "pet-save": () => savePet(),
    "health-close": () => closeHealthForm(),
    "health-export": () => openHealthExportDialog(),
    "health-export-print": () => exportPetHealthPdf(),
    "health-export-close": () => closeHealthExportDialog(),
    "health-export-select-all": element => setHealthExportGroup(element.dataset.exportGroup, true),
    "health-export-clear": element => setHealthExportGroup(element.dataset.exportGroup, false),
    "pet-weight-save": () => savePetWeight(),
    "health-add": () => openHealthForm(),
    "health-save": button => submitPetEntry(button, "health", saveHealthRecord),
    "appointment-add": () => openAppointmentForm(),
    "appointment-edit": element => openAppointmentForm(element.dataset.entryId),
    "appointment-close": () => closeAppointmentForm(),
    "appointment-save": () => saveAppointment(),
    "health-delete": element => deleteHealthRecord(element.dataset.entryId, element.dataset.petId),
    "weight-delete": element => deleteWeightEntry(element.dataset.entryId, element.dataset.petId),
    "activity-delete": element => deleteActivityEntry(element.dataset.entryId, element.dataset.petId),
    "history-filter": () => renderEventHistory(),
    "history-open": element => openEntryHistory(element),
    "history-close": () => closeEntryHistory(),
    "history-reset": () => resetEntryHistoryFilters(),
    "calendar-previous": () => changeCalendarMonth(-1),
    "calendar-next": () => changeCalendarMonth(1),
    "calendar-today": () => selectCalendarDay(new Date(), true),
    "calendar-open": () => {
        setCalendarDate(new Date());
        showReminders();
        const section = document.getElementById("calendarSection");
        section.focus({preventScroll:true});
        section.scrollIntoView({block:"start",behavior:"instant"});
    },
    "reminder-add": button => openReminderForm(button.hasAttribute("data-calendar-add") ? selectedCalendarDate : undefined),
    "reminder-close": () => closeReminderForm(),
    "reminder-save": button => submitPetEntry(button, "reminder", saveReminder),
    "reminder-delete": element => deleteReminder(element.dataset.entryId, element.dataset.petId),
    "logout": () => logoutUser(),
    "nav-home": () => showHome(),
    "nav-pet": () => showPet(),
    "health": () => showHealth(),
    "nav-health": () => showHealth(),
    "nav-reminders": () => showReminders(),
    "nav-stories": () => showStories(),
    "push-enable": () => enablePushNotifications(),
    "push-disable": () => disablePushNotifications(),
    "push-test": () => testPushNotification(),
    "story-add": () => openStorySetup(),
    "story-close": () => document.getElementById("storySetupDialog")?.close(),
    "story-create": () => createStoryPlan(),
    "story-take-photo": element => requestStoryPhoto(element),
    "story-camera": element => requestStoryPhoto(element, true),
    "story-upload-many": element => requestStoryPhoto(element, false, true),
    "story-generate": element => withStoryOperation(element.dataset.storyId, () => generatePetStoryCollage(element)),
    "story-delete": element => deleteStory(element.dataset.entryId, element.dataset.petId),
    "story-save-collage": element => withStoryOperation(element.dataset.storyId, () => saveStoryCollage(element)),
    "story-memory-preview": toggleStoryMusicPreview,
    "story-memory-generate": element => withStoryOperation(element.dataset.storyId, () => generateStoryMemory(element)),
    "story-memory-save": element => withStoryOperation(element.dataset.storyId, () => saveStoryMemory(element)),
    "story-memory-cancel": element => {
        if (activeStoryMovie?.userId === activeUserId && activeStoryMovie.storyId === element.dataset.storyId) activeStoryMovie.controller.abort();
    },
    "nav-profile": () => showProfile(),
    "nav-assistant": () => showAssistant()
};

const screenActions = new Set([
    'home','pet','health','reminders','pet-add','pet-edit','pet-edit-health','pet-close',
    'health-add','health-close','calendar-open','reminder-add','reminder-close','appointment-add','appointment-edit',
    'appointment-close','history-open','history-close','documents-open','guides-open','guides-close',
    'clinics-open','clinics-close','shops-map','shops-back','shops-catalog'
]);
function bindPetCareActions() {
    // Always stop native submission, including before the optional clinic UI loads.
    document.addEventListener('submit', event => {
        if (event.target instanceof HTMLFormElement && event.target.id === 'clinicSearchForm') {
            event.preventDefault();
            if (!window.PetCareClinics) {
                const status = document.getElementById('clinicStatus');
                if (status && status.dataset.kind !== 'error') status.textContent = 'Поиск ещё загружается. Попробуйте через несколько секунд.';
            }
        }
    }, true);
    document.addEventListener("click", event => {
        const element = event.target instanceof Element
            ? event.target.closest("[data-pc-click]")
            : null;
        if (!element) return;

        const action = petCareClickActions[element.dataset.pcClick];
        if (!action) return;
        if (element instanceof HTMLAnchorElement) event.preventDefault();
        const key = element.dataset.pcClick;
        if (key.startsWith('nav-') || screenActions.has(key)) {
            window.PetCareExperience.navigate(event, () => action(element, event));
        } else action(element, event);
    });

    document.addEventListener("change", event => {
        const element = event.target;
        if (!(element instanceof Element)) return;

        if (element.dataset.pcChange === "pet-switch") {
            switchPet(element.value);
        } else if (element.dataset.pcChange === "history-filter") {
            renderEventHistory();
        } else if (element.dataset.pcChange === "health-export-selection") {
            updateHealthExportSelection();
        } else if (element.id === "recordType") {
            updateHealthRecordFields();
        } else if (element.id === "storyPhotoInput" || element.id === "storyCameraInput") {
            withStoryOperation(element.dataset.storyId, () => handleStoryPhotoSelection(element));
        } else if (["story-photo-date", "story-layout", "story-memory-music", "story-memory-format"].includes(element.dataset.pcChange)) {
            withStoryOperation(element.dataset.storyId, () => updateStoryCollageSetting(element));
        } else if (element.id === "storyRemindersEnabled") {
            document.getElementById("storyReminderTimeInput").disabled = !element.checked;
            document.getElementById("storyReminderStartField").hidden = !element.checked;
            document.getElementById("storyStartDateInput").disabled = !element.checked;
            if (element.checked && !document.getElementById("storyStartDateInput").value) document.getElementById("storyStartDateInput").value = getLocalDateInputValue();
        }
    });

    document.addEventListener("input", event => {
        const element = event.target;
        if (element instanceof Element && element.dataset.pcInput === "history-filter") {
            renderEventHistory();
        }
    });
}

function bindAuthControls() {
    document.getElementById("loginTab")?.addEventListener("click", showLoginForm);
    document.getElementById("registerTab")?.addEventListener("click", showRegisterForm);
    document.getElementById("loginButton")?.addEventListener("click", loginUser);
    document.getElementById("registerButton")?.addEventListener("click", registerUser);
    for (const mode of ["login", "register"]) {
        document.getElementById(mode + "Form")?.addEventListener("keydown", event => {
            if (event.key !== "Enter" || event.isComposing || !(event.target instanceof HTMLInputElement)) return;
            event.preventDefault();
            submitAuth(mode === "register");
        });
    }
}

bindAuthControls();
bindPetCareActions();
window.PetCareNative?.attach({
    getState: () => ({ userId: activeUserId, reminders: appData.reminders || [], pets: appData.pets || [], completedTasks: appData.completedTasks || [] }),
    showHome,
    showReminders,
    startAutoRefresh: () => supabaseClient.auth.startAutoRefresh(),
    stopAutoRefresh: () => supabaseClient.auth.stopAutoRefresh()
});

window.addEventListener('petcare:snapshot', event => {
    if (!activeUserId || event.detail.userId !== activeUserId) return;
    const selected = getActivePetKey(), previous = appData;
    applyAccountData(event.detail.data);
    const kept = appData.pets.find(p => getPetKey(p) === selected);
    if (kept) {
        appData.pet = kept;
        appData.activePetId = selected;
    }
    // Keep references held by an in-flight chat request, including when a field was deleted remotely.
    for (const key of Object.keys(previous)) {
        if (!Object.prototype.hasOwnProperty.call(appData, key)) delete previous[key];
    }
    Object.assign(previous, appData);
    appData = previous;
    window.PetCareNative?.syncReminders();
    updatePetOnScreen();
    renderReminders();
    renderHomeReminders();
    restoreTasks();
    if (getActivePetKey() !== selected) {
        cancelAssistantRequest();
        stopAssistantProfileLive();
        startAssistantProfileLive();
    } else if (assistantLive.userId === activeUserId && !profilePendingWrites.has(activeUserId)) {
        const key = getAssistantLocalProfileKey();
        if (key !== assistantLive.localKey) {
            assistantLive.localKey = key;
            assistantLive.answerContext = null;
            if (navigator.onLine && key !== assistantLive.cloudKey) scheduleAssistantProfileRefresh();
        }
    }
    if (!activeAssistantRequest && document.getElementById('assistantPage').style.display === 'block') renderAssistantConversation();
    window.dispatchEvent(new Event('petcare:data-changed'));
});
