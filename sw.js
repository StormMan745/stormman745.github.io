const CACHE_NAME = "petcare-shell-52cdf8384a22f4d9";
const SHELL_FILES = [
    "/index.html",
    "/app.bundle.js?v=0d88fb885326",
    "/app.bundle.css?v=6fbad0ccff27",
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
    "/assets/wild-places.webp",
    "/assets/sunlit-trails.webp",
    "/assets/quiet-waters.webp",
    "/assets/afterglow.webp",
    "/assets/valley-hours.webp",
    "/assets/coast-and-summit.webp",
    "/assets/far-horizons.webp",
    "/assets/seasons-painted.webp",
    "/assets/worlds-at-dusk.webp",
    "/assets/routine-icons.svg?v=1",
    "/assets/dog-models.webp?v=3",
    "/assets/cat-models.webp?v=2",
    "/assets/small-pets.webp?v=2",
    "/assets/winter-companion.webp?v=3",
    "/assets/petcare-192.png",
    "/assets/petcare-512.png",
    "/assets/apple-touch-icon.png"
];
// Generated alongside the versioned app bundles by tools/build-app.cjs.
const BUNDLE_INTEGRITY = {"/index.html":"sha384-Lf0Une5Vnj6mjtL2825folf5VYKtCGgcFGV1j9sAPeiehJtP7Thqn99VnRfcuZvk","/app.bundle.js?v=0d88fb885326":"sha384-WP+0tXqbLJJvZxifFfSATOY032nTrBDFTKh2v4ObC/uEV70Sf2IEcijEFL0ZpHkz","/app.bundle.css?v=6fbad0ccff27":"sha384-IU2QdACn7LBXtR+5vskAdvHx4MT/HpVw4t7pVrb8RQZwQNoeU7wlJBA98cHfFWp1","/memories.bundle.js":"sha384-o4b5pfbK1ux9yYtp6+0HXgs/FFgZZO32s53Po7ekGp9DILD8u5dJp3Dom8KPFRvX","/vet.html":"sha384-VmkCTjvnussPBmPpnRf434MTFxufhH4d58FxrS4ZEOdu0eVXnHpd7Lagnq6mHDFF","/vet.js":"sha384-bHEx59Zn7E8Cef5+KrCqmeS8jLGMuWuv9tU79uYo7ZrguKS+JtKp7OF6JBk3lBJW","/vet.css":"sha384-hz/qU6ztlQY2CpZMyNf1wlASyejybfRIdOlMgRJuYs5Otf/bnah7TNcx7gUl24Om","/assets/vendor/supabase/supabase-2.118.0.min.js":"sha384-TcHRA3zBbn+Lexh5n+Oil4guNPOS3rjNDpGRAN46u/s/mB2IZ50ceC6TYDU2yvgK","/assets/vendor/three/three.runtime.min.js?v=20261218-companions":"sha384-rMT1pqrweGeHBHgMlR3wfkTFZuVT9Wl8VTf1bcqEn5P4PvGV4Af2Ghg3CmaukIcb","/document-print.html":"sha384-/zzZAUTdAWTpLRGdudPG3CM8sk6pPEjOPpLMoWOcL9p8woLFMjwz3oO+x4bHi9eU","/document-print.bundle.js":"sha384-4Oz8eAjSXDxT8oA5Hw3WSYK3VchoPrsj1ZIZTzKEvS6XuYOjgSbXIQuI1UGe5Hw9","/document-print.css":"sha384-HdsbZxx0Wu+RgmnwwYhtDD+k5CCvXR0S2+KxBYTvli0ZsBQ+MNrJQrua2LTJuEZg","/install.js":"sha384-enZj0UlKX3JgkGvD8m2gox42tKoS6Y7JiThZ3PKImQgXZlcYitU2H19WO9pkFryd","/clinics.bundle.js?v=20261212-location":"sha384-t0qFC2s3AgTmTOJX3NlV418ZGUeUQPoK0eEhwkUKiv7l7dAABZ+NQeuUNZQhbJJd","/frameguard.js":"sha384-FDEToVassnJQAkm5Z8WXc4gMF3Z5UTdM2iKkEs/rWoFa/HCpjXm24o2iPBYh00qc","/collar.html":"sha384-Qt499xRBm4w00EDeykVjHL4QMIhCZO89H1iIT1WeLpx/GzPrJxQSObdEe9sIdNnV","/collar.js":"sha384-u05cmKIRcfN5BksIVZEXM2FzuGse22YdMYHCcnK2UGo7pcvCFC6tPsGmc1cP4YrO","/collar.css":"sha384-iC7i/sWkWbRhRNZkkYwWVeLg94sJJ5UDezFyXOyufLgSyU5m1CnYMaZM+MYv9uDC","/assets/vendor/qrcode/qrcode-2.0.4.min.js":"sha384-wtqTda7CQ/5DAEm1aU6BVu0OAkC/gjIDzrdgNQ06BrCW9cJWvG7WJqohsaTlqWNt","/manifest.webmanifest":"sha384-UbwlN6yTdm9xSYhYiwgRVv8c4o2OfSVFRURTIehXb9cbVN0Fuz2Wdv/o6iaySY8X","/assets/onest/onest-cyrillic-wght-normal.woff2":"sha384-fYuGZb2gzoSP7kegVetkv/85SqUYRi1iJgkOMjZv3cgY5hxTCwkVcQRxeh8iLrml","/assets/onest/onest-latin-wght-normal.woff2":"sha384-eK/AAu5ejuTBWzZ9y0bAI6JHW9gA9KPGaWtZkXBV4ObhImcx0g4tUmJbA14iRflG","/assets/lora/lora-cyrillic-wght-normal.woff2":"sha384-zWktzZ/alvIBdQ93W1JsoxTxpHd5eMch7r+sHE6eTF7Gw0SIDKsfIIklkbWmIBXF","/assets/lora/lora-latin-wght-normal.woff2":"sha384-FOCjnXWkUOAiRZAXN3VtMYJy13iU79A1N0n3XQao1TDbgICvTnnZY3O/j4cTlq2b","/assets/petcare-friends.webp":"sha384-St2Ca2zxM/P8qZytLdbCVnNcpTi3OLb6mJ+Od1JslLa0B4/YXSRj7YBph5Smu+zc","/assets/park-lake.webp":"sha384-eoxj+qQo0Zl9jLjjMcHDm5I4UFr0bEOGWGtBS0YM6chcAgco839NH6JrzHYZ/Z88","/assets/wild-places.webp":"sha384-s7fu3/t9/yGJTd3zl3t8tMagYm+eKlHvwQnE1QbsxMPTRMxCj+fsyvc/NHpGIr0R","/assets/sunlit-trails.webp":"sha384-wWTFLz8qogXWBHJ1nPGD34KZZMpK17k7FpUKHQlvkYkOkRIEdYUrZahSNBUgKjrc","/assets/quiet-waters.webp":"sha384-MBU6ixxc1kx/gTeq6su3Jv5rUmY0VXoprhyNgt8BsmXHR5bsElnNj3UGdp5liRJj","/assets/afterglow.webp":"sha384-j4fdDszuwl+slsBOhZfLQwkihf06/TaaJZc9gbmTC/gTnnXJ2QRLAW/ins5HjfU9","/assets/valley-hours.webp":"sha384-qs6gEtig/3C5xpvjM+kzNM8etbo4dmueDoQHVEW8rCPIczd4gHNC5VlN+jA6Nvbs","/assets/coast-and-summit.webp":"sha384-HpzRxF+ejMr2dmsCYp8MsCMVoktiNV2w0TZAajYSCu66CPT1lbHScqDeFCfOpZeS","/assets/far-horizons.webp":"sha384-W3m0O5+9tFR9in1U7kCJBN7xpt90kaNJoI1rt2aFXGH9ec4DgyESloqD8tUeLOsk","/assets/seasons-painted.webp":"sha384-i8klvySunSGHFuMv+WETEF1KiuT0D0hNKP9RlHQK43g+0Q+vEuG2Zp22AEvgaD/M","/assets/worlds-at-dusk.webp":"sha384-CD5b9DbnYxI4BN6ibTrFacAWi4p5P7cNmANaPXrsyalcARE99KiDY9Wd53gtCQre","/assets/routine-icons.svg?v=1":"sha384-hPb8rNtjUYxoSwbsoReF/jBBSscQbnf5G8NOt+OSZ6Thre7cIp/gZcJq4B5g2NrK","/assets/dog-models.webp?v=3":"sha384-UmuvhM0ws/b43+ZUZKONRkbw9vpcrZ3328hDQGwty1kCmwYKPG3Ma8OonK64EjRS","/assets/cat-models.webp?v=2":"sha384-QAaNdKmg/EV+aFETAwk1s9iLKfZ0YiwwjGpCl6OPp+xQesExAw9nMdOzgVq/GyVd","/assets/small-pets.webp?v=2":"sha384-2LuiQrAvVuo8Rc5suQ5fa5Oxn0yb8hJbiQzBR2cebhlJlLpK9S1GzbF3SGZxWgGI","/assets/winter-companion.webp?v=3":"sha384-W8elGfRlsn1pONYfmrxcr4ipkVRf2G8wgz/FyKEb6yok1OXOQaLnWSEfUk1diyR2","/assets/petcare-192.png":"sha384-Y8uumM25hLJX8b8LGkRm7k2uRKVxBgPp20NarbuxAtSb8X/UXNPRhGNjOb2uFbVv","/assets/petcare-512.png":"sha384-5EL2I+8YFXcWlPTGuUCgOGu0Ih9iRuMfzfRqSNjgXx+LPHdZgkG7x41Q0hcV5t6T","/assets/apple-touch-icon.png":"sha384-CgZCdjS28vPoek0ShyIkOT15PNkUzYWTo0VBTYP992ENt1w8y0/QpLuCQc2UHCki"};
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

async function installFile(cache, previous, path) {
    const integrity = BUNDLE_INTEGRITY[path];
    if (!integrity) throw new Error("Missing offline file digest");
    // Reuse only an exact, public copy from the preceding PetCare release.
    if (previous && self.crypto?.subtle) {
        try {
            const hit = await caches.match(path, { cacheName: previous });
            if (hit?.status === 200 && hit.type === "basic" && !hit.redirected) {
                const bytes = await hit.clone().arrayBuffer();
                const hash = new Uint8Array(await self.crypto.subtle.digest("SHA-384", bytes));
                if ("sha384-" + btoa(String.fromCharCode(...hash)) === integrity) {
                    await cache.put(path, hit);
                    return;
                }
            }
        } catch { /* An unreadable cached file can be downloaded again. */ }
    }

    // The browser may already have the bytes from the first page load. If
    // they are stale, incomplete or missing, retry that file from the network.
    for (const mode of ["force-cache", "reload"]) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 25000);
        try {
            await cache.add(new Request(path, {
                cache: mode, credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
                integrity, signal: controller.signal
            }));
            return;
        } catch (error) {
            if (mode === "reload") throw error;
        } finally { clearTimeout(timeout); }
    }
}

async function installShell() {
    const existing = (await caches.keys()).includes(CACHE_NAME);
    const cache = await caches.open(CACHE_NAME);
    const previous = (await olderShells()).pop();
    const results = await Promise.allSettled(SHELL_FILES.map(path => installFile(cache, previous, path)));
    const failure = results.find(result => result.status === "rejected");
    if (failure) {
        // Never take control with an incomplete shell or discard a working release.
        if (!existing) await caches.delete(CACHE_NAME);
        throw failure.reason;
    }
    await self.skipWaiting();
}

self.addEventListener("install", event => event.waitUntil(installShell()));

// Cache Storage may be pruned while the worker is still registered. Registering
// the same worker again does not run its install handler. Repair this release
// without switching versions, using only the signed-off list of public files.
let repairing;
async function repairShell() {
    const cache = await caches.open(CACHE_NAME);
    const present = new Set((await cache.keys()).map(request => request.url));
    const missing = SHELL_FILES.filter(path => !present.has(new URL(path, self.location.origin).href));
    if (!missing.length) return;
    const previous = (await olderShells()).pop();
    // Keep successful repairs even if a different file is still unavailable.
    await Promise.allSettled(missing.map(path => installFile(cache, previous, path)));
}

self.addEventListener("message", event => {
    if (event.data !== "petcare:repair-shell" || !event.source?.url ||
        !isAppUrl(new URL(event.source.url)) || self.registration.installing) return;
    repairing ??= repairShell().catch(() => {}).finally(() => { repairing = null; });
    event.waitUntil(repairing);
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
