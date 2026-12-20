const CACHE_NAME = "petcare-shell-b1de19e0f16f4ff1";
const SHELL_FILES = [
    "/index.html",
    "/app.bundle.js?v=5da19bb82877",
    "/app.bundle.css?v=f657e8127e9f",
    "/memories.bundle.js",
    "/vet.html",
    "/vet.js",
    "/vet.css",
    "/assets/vendor/supabase/supabase-2.118.0.min.js",
    "/assets/vendor/three/three.runtime.min.js?v=20261218-companions",
    "/document-print.html",
    "/document-print.bundle.js",
    "/document-print.css",
    "/install.js",
    "/clinics.bundle.js?v=20261212-location",
    "/frameguard.js",
    "/collar.html",
    "/collar.js",
    "/collar.css",
    "/assets/vendor/qrcode/qrcode-2.0.4.min.js",
    "/manifest.webmanifest",
    "/assets/onest/onest-cyrillic-wght-normal.woff2",
    "/assets/onest/onest-latin-wght-normal.woff2",
    "/assets/lora/lora-cyrillic-wght-normal.woff2",
    "/assets/lora/lora-latin-wght-normal.woff2",
    "/assets/petcare-friends.webp",
    "/assets/park-lake.webp",
    "/assets/routine-icons.svg?v=1",
    "/assets/dog-models.webp?v=2",
    "/assets/cat-models.webp?v=1",
    "/assets/small-pets.webp?v=1",
    "/assets/winter-companion.webp?v=2",
    "/assets/petcare-192.png",
    "/assets/petcare-512.png",
    "/assets/apple-touch-icon.png"
];
// Generated alongside the versioned app bundles by tools/build-app.cjs.
const BUNDLE_INTEGRITY = {"/app.bundle.js?v=5da19bb82877":"sha384-oUQLMy90kArkQYaIEpdJAZapJoxL7SUHOmdmLL4rToVUs5p/cPPEjpNKWrjBOaPN","/app.bundle.css?v=f657e8127e9f":"sha384-hMT3kcBdgZvHaLEgJF9F8cz+fpesO4/e8n9dzHBZsNniwrBprdEELSizos/L4QLd"};
const shellKeys = new Map(SHELL_FILES.map(key => [key.split("?")[0], key]));
const publicPages = new Set(["/", "/index.html", "/vet.html", "/collar.html", "/document-print.html"]);
const isAppUrl = url => url.origin === self.location.origin && (url.pathname === "/" || url.pathname === "/index.html");

function notificationPage(value) {
    // The scheduler only links to today's routine or the reminders page.
    return value === "/?page=home" ? "/?page=home" : "/?page=reminders";
}

function isOptionalAsset(path) {
    return /^\/assets\/install-(desktop|mobile)\.jpg$/.test(path) ||
        /^\/assets\/vendor\/ocr\/[\w.-]+\.(?:js|wasm|traineddata\.gz)$/.test(path) ||
        /^\/assets\/vendor\/pdfjs\/(?:pdf\.[\w.-]+\.js|cmaps\/[\w.-]+\.bcmap|standard_fonts\/[\w.-]+\.(?:ttf|pfb)|wasm\/[\w.-]+\.(?:wasm|js))$/.test(path);
}

async function olderShells() {
    const releases = (await caches.keys()).filter(key => key.startsWith("petcare-shell-"));
    const current = releases.indexOf(CACHE_NAME);
    return current > 0 ? releases.slice(0, current) : [];
}

async function loadNavigation(request, pathname) {
    // The local HTML and its versioned assets are installed as one release.
    // Auth redirects and notification links keep their URL in the browser only.
    if (pathname === "/" || pathname === "/index.html") {
        const shell = await caches.match("/index.html", { cacheName: CACHE_NAME }).catch(() => undefined);
        if (shell) return shell;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    let response;
    try {
        response = await fetch(request, { signal: controller.signal });
        if (response.status < 500) return response;
    } catch { /* The installed shell can serve known pages during a failed connection. */ }
    finally { clearTimeout(timer); }

    // Use only the static page and keep account-specific URL parameters out of the cache.
    const key = pathname === "/" ? "/index.html" : pathname;
    const offline = await caches.match(key, { cacheName: CACHE_NAME }).catch(() => undefined);
    return offline || response ||
        new Response("Нет связи. Откройте PetCare один раз при наличии интернета.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(SHELL_FILES.map(path => new Request(path, {
                cache: "reload", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
                integrity: BUNDLE_INTEGRITY[path] || ""
            }))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        olderShells()
            .then(keys => Promise.all(keys.slice(0, -1).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== self.location.origin ||
        request.headers.has("Authorization") || request.headers.has("Range") || request.cache === "no-store") return;

    if (request.mode === "navigate") {
        if (!publicPages.has(url.pathname)) return;
        event.respondWith(loadNavigation(request, url.pathname));
        return;
    }

    const shellKey = shellKeys.get(url.pathname);
    const asset = isOptionalAsset(url.pathname);
    if ((!shellKey && !asset) || (url.search && !/^\?v=[\w.-]+$/.test(url.search))) return;
    const versioned = shellKey?.includes("?v=");
    const requested = url.pathname + url.search;
    const useCached = asset || (shellKey && (!versioned || shellKey === requested));
    event.respondWith((async () => {
        // A tab can still use the previous shell after the worker has updated.
        if (versioned && url.search && requested !== shellKey) {
            const previous = (await olderShells().catch(() => [])).pop();
            const exact = previous && await caches.match(request, { cacheName: previous }).catch(() => undefined);
            return exact || fetch(request);
        }
        const cache = await caches.open(CACHE_NAME).catch(() => null);
        if (!cache) return fetch(request);
        const key = shellKey || url.pathname;
        if (useCached && (shellKey || request.cache !== "reload")) {
            const hit = await cache.match(key);
            if (hit) return hit;
        }
        try {
            const response = await fetch(request);
            if (asset && response.status === 200 && response.type === "basic" && !response.redirected &&
                !/\b(?:private|no-store|no-cache)\b/i.test(response.headers.get("Cache-Control") || "") &&
                !/\b(?:cookie|authorization)\b|\*/i.test(response.headers.get("Vary") || "") &&
                !/text\/html/i.test(response.headers.get("Content-Type") || "")) {
                const copy = response.clone();
                event.waitUntil(cache.put(key, copy).catch(() => {}));
            }
            return response;
        } catch {
            return await cache.match(key) || Response.error();
        }
    })());
});

self.addEventListener("push", event => {
    let payload = {};
    try {
        payload = event.data ? event.data.json() : {};
    } catch {
        payload = { body: event.data?.text() || "У вас есть напоминание." };
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) payload = {};

    const title = typeof payload.title === "string" && payload.title.trim()
        ? payload.title.trim().slice(0, 100)
        : "Напоминание PetCare";
    const body = typeof payload.body === "string" && payload.body.trim()
        ? payload.body.trim().slice(0, 240)
        : "Проверьте напоминания о питомце.";

    event.waitUntil(self.registration.showNotification(title, {
        body,
        icon: "/assets/petcare-192.png",
        badge: "/assets/petcare-192.png",
        tag: String(payload.tag || "petcare-reminder").slice(0, 80),
        timestamp: Number(payload.timestamp) || Date.now(),
        data: { url: notificationPage(payload.url) },
        renotify: false,
        silent: false,
        vibrate: [180, 100, 180]
    }));
});

self.addEventListener("notificationclick", event => {
    event.notification.close();
    event.waitUntil((async () => {
        const targetUrl = new URL(notificationPage(event.notification.data?.url), self.location.origin);

        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        const existing = windows.find(client => isAppUrl(new URL(client.url)));
        if (existing) {
            try {
                const appWindow = await existing.navigate(targetUrl.href);
                if (appWindow) return await appWindow.focus();
            } catch { /* The tab may have closed while the notification was opening. */ }
        }
        return self.clients.openWindow(targetUrl.href);
    })());
});
