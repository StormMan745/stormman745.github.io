const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const current = source.match(/const CACHE_NAME = "([^"]+)";/)[1];
const older = 'petcare-shell-older-test';
const previous = 'petcare-shell-previous-test';
const next = 'petcare-shell-next-test';
const origin = 'https://petcare.example.test';
const oldScript = '/app.bundle.js?v=previous';
const newScript = source.match(/"([^"]+app\.bundle\.js\?v=[^"]+)"/)[1];
const handlers = new Map(), timers = new Map(), requests = [], opened = [], navigated = [];
const storage = new Map([
    ['other-app-cache', new Map()],
    [older, new Map()],
    [previous, new Map([[oldScript, 'previous script']])],
    [current, new Map([['/index.html', 'offline shell'], [newScript, 'current script'],
        ['/frameguard.js', 'guard'], ['/install.js', 'install'], ['/vet.html', 'vet']])],
    [next, new Map()]
]);
let fetchPage = async () => new Response('online');
let windows = [], claimed = false;
let timerId = 0;
const readCache = async (item, { cacheName } = {}) => {
    const url = new URL(typeof item === 'string' ? item : item.url, origin);
    const value = storage.get(cacheName)?.get(url.pathname + url.search);
    return value === undefined ? undefined : new Response(value);
};
vm.runInNewContext(source, {
    URL, Response, AbortController,
    setTimeout(run, delay) {
        const id = ++timerId;
        timers.set(id, { run, delay });
        return id;
    },
    clearTimeout(id) { timers.delete(id); },
    fetch(request, options) {
        requests.push(request.url);
        return fetchPage(request, options);
    },
    caches: {
        keys: async () => [...storage.keys()],
        match: readCache,
        open: async cacheName => ({ match: item => readCache(item, { cacheName }) }),
        delete: async key => storage.delete(key)
    },
    self: {
        location: { origin },
        addEventListener(name, callback) { handlers.set(name, callback); },
        clients: {
            claim: async () => { claimed = true; },
            matchAll: async () => windows,
            openWindow: async url => { opened.push(url); }
        }
    }
});

function responseFor(pathname, mode = 'navigate') {
    let response;
    handlers.get('fetch')({
        request: { url: origin + pathname, method: 'GET', mode, cache: 'default', headers: new Headers() },
        respondWith(result) { response = result; }
    });
    return response;
}

function completeEvent(name, event) {
    let completion;
    handlers.get(name)({ ...event, waitUntil(promise) { completion = promise; } });
    return completion;
}

(async () => {
    await completeEvent('activate');
    assert(claimed);
    assert.deepEqual([...storage.keys()], ['other-app-cache', previous, current, next]);

    fetchPage = async () => new Response('online');
    assert.equal(await (await responseFor('/')).text(), 'offline shell');
    assert.equal(await (await responseFor('/index.html')).text(), 'offline shell');
    assert.equal(await (await responseFor('/?page=reminders')).text(), 'offline shell');
    assert.equal(await (await responseFor('/frameguard.js', 'no-cors')).text(), 'guard');
    assert.equal(await (await responseFor('/install.js?v=20261217', 'no-cors')).text(), 'install');
    assert.deepEqual(requests, [], 'No startup request may block a cached app');
    assert.equal(responseFor('/dambabank/'), undefined);
    fetchPage = async () => new Response('temporary outage', { status: 503 });
    assert.equal(await (await responseFor('/vet.html')).text(), 'vet');
    fetchPage = async () => new Response('not allowed', { status: 403 });
    assert.equal((await responseFor('/vet.html')).status, 403);
    storage.get(current).delete('/index.html');
    assert.equal((await responseFor('/')).status, 403, 'A cache miss must still go to the server');
    storage.get(current).set('/index.html', 'offline shell');

    fetchPage = (request, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
    const slow = responseFor('/vet.html');
    assert.equal(timers.size, 1);
    const timer = [...timers.values()][0];
    assert.equal(timer.delay, 3500);
    timer.run();
    assert.equal(await (await slow).text(), 'vet');
    assert.equal(timers.size, 0);

    fetchPage = async () => { throw new Error('offline'); };
    const requestsBeforeCache = requests.length;
    assert.equal(await (await responseFor(oldScript, 'no-cors')).text(), 'previous script');
    assert.equal(await (await responseFor(newScript, 'no-cors')).text(), 'current script');
    assert.equal(requests.length, requestsBeforeCache);
    await assert.rejects(responseFor('/app.bundle.js?v=unknown', 'no-cors'), /offline/);

    const click = url => completeEvent('notificationclick', { notification: { data: { url }, close() {} } });
    windows = [{ url: origin + '/dambabank/', navigate: async url => navigated.push(url) }];
    await click('/dambabank/');
    assert.deepEqual(navigated, []);
    assert.deepEqual(opened, [origin + '/?page=reminders']);
    let focused = false;
    windows.push({ url: origin + '/index.html', navigate: async url => {
        navigated.push(url);
        return { async focus() { focused = true; } };
    } });
    await click('/?page=home');
    assert.deepEqual(navigated, [origin + '/?page=home']);
    assert(focused);
    console.log('PASS: offline navigation, network timeout, asset versions and notification window selection.');
})().catch(error => { console.error(error); process.exitCode = 1; });
