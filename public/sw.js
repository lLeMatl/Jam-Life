/* =========================================================
   جم لایف — سرویس‌ورکر (PWA)
   راهبرد:
   - منوی عمومی (/m/*): network-first؛ HTML پاسخ‌داده‌شده شامل
     دادهٔ واقعی API است و در کش «jam-menus» ذخیره می‌شود.
   - API عمومی منو (/api/public/menus/*): network-first با کش
     JSON؛ فقط همین API عمومی کش می‌شود.
   - دارایی‌های ثابت (/_next/static) و تصاویر (/media/*،
     /api/media-proxy/*): cache-first تا منو آفلاین بماند.
   - سایر مسیرهای عمومی: network-first؛ در نبود شبکه صفحهٔ /offline
     نمایش داده می‌شود.
   - HTML صفحات عمومی در کش نگه داشته نمی‌شود: HTML قدیمی به
     chunkهای هش‌دارِ حذف‌شدهٔ همان بیلد اشاره می‌کند و باعث
     صفحهٔ بدون CSS/JS پس از هر دیپلوی می‌شد.
   - هرگز کش نمی‌شوند: احراز هویت، پنل، سبد، سفارش، پرداخت،
     درآمد، تسویه و هر API خصوصی.
   - تغییر نسخهٔ کش: در فعال‌سازی، کش‌های قدیمی حذف می‌شوند.
   - هیچ درخواستی نباید به unhandled rejection منجر شود؛ شکست شبکه
     با پاسخ ۵۰۳ یا صفحهٔ offline پوشش داده می‌شود.
   ========================================================= */

const VERSION = "v4";
const MENUS_CACHE = `jam-menus-${VERSION}`;
const STATIC_CACHE = `jam-static-${VERSION}`;
const SHELL_CACHE = `jam-shell-${VERSION}`;

/* مسیر پایهٔ استقرار از scope همین ثبت سرویس‌ورکر خوانده می‌شود؛ روی ریشه
   خالی است و روی زیرمسیرهایی مثل /Jam-Life همان پیشوند را می‌دهد. این
   محاسبه در زمان اجرا انجام می‌شود تا فایل sw.js برای هر استقرار یکی بماند. */
const BASE_PATH = (() => {
  try {
    const scope = self.registration && self.registration.scope;
    const base = self.location && self.location.origin ? self.location.origin : undefined;
    if (!scope || !base) return "";
    const pathname = new URL(scope, base).pathname;
    return pathname === "/" ? "" : pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
})();
/** مسیر ریشه‌ای (‎/foo‎) را به مسیر پایهٔ استقرار می‌چسباند. */
const base = (pathname) => `${BASE_PATH}${pathname}`;

/* بدون اسلش انتهایی ذخیره می‌شود؛ در بیلد استاتیک Next این آدرس به
   /offline/ هدایت می‌شود و fetch خودش redirect را دنبال می‌کند. هر دو شکل
   آدرس در کش نگه داشته می‌شود تا fallback در هر حالتی برخورد کند. */
const OFFLINE_URL = base("/offline");
const OFFLINE_URLS = [...new Set([OFFLINE_URL, `${OFFLINE_URL}/`])];
const MENU_MAX_AGE_MS = 24 * 60 * 60 * 1000;
/* سقف تقریبی کش دارایی‌ها؛ هر بیلد فایل‌های هش‌دار تازه می‌سازد. */
const STATIC_MAX_ENTRIES = 200;

const SHELL_ASSETS = [
  OFFLINE_URL,
  base("/manifest.json"),
  base("/icon-192.png"),
  base("/icon-512.png"),
  base("/favicon.svg"),
];
const STATIC_ASSET_RE = /\/_next\/static\/[^"'\s>]+?\.(?:js|css)/g;

const offlineText = () =>
  new Response("آفلاین", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });

const offlineFallback = async () => {
  for (const candidate of OFFLINE_URLS) {
    try {
      const hit = await caches.match(candidate);
      if (hit) return hit;
    } catch {
      /* کش در دسترس نیست؛ سراغ گزینهٔ بعدی می‌رویم */
    }
  }
  return offlineText();
};

const networkError = () => new Response("", { status: 503, statusText: "Offline" });

/* صفحهٔ آفلاین بدون chunkهای خودش فقط خطای Next را نشان می‌دهد؛ پس
   HTML آن و دارایی‌های همان بیلد در زمان نصب کش می‌شوند. */
async function precacheOfflinePage(shellCache) {
  try {
    const res = await fetch(OFFLINE_URL, { cache: "no-store" });
    if (!res.ok) return;
    const html = await res.clone().text();
    /* هر دو شکل آدرس ذخیره می‌شود تا fallback در هر دو حالت برخورد کند. */
    for (const candidate of OFFLINE_URLS) {
      await shellCache.put(new URL(candidate, self.location.origin).href, withCachedAt(res));
    }
    const staticCache = await caches.open(STATIC_CACHE);
    const paths = [...new Set(html.match(STATIC_ASSET_RE) || [])];
    await Promise.all(
      paths.map(async (path) => {
        try {
          const url = new URL(path, self.location.origin).href;
          const asset = await fetch(url);
          if (asset.ok) await staticCache.put(url, asset);
        } catch {
          /* best effort */
        }
      }),
    );
  } catch {
    /* صفحهٔ آفلاین در زمان نصب در دسترس نبود */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      /* یک دارایی گمشده نباید نصب کل ورکر را متوقف کند. */
      await Promise.all(
        SHELL_ASSETS.filter((asset) => asset !== OFFLINE_URL).map((asset) => cache.add(asset).catch(() => undefined)),
      );
      await precacheOfflinePage(cache);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("jam-") && ![MENUS_CACHE, STATIC_CACHE, SHELL_CACHE].includes(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function withCachedAt(response) {
  const headers = new Headers(response.headers);
  headers.set("x-jam-cached-at", String(Date.now()));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function putWithTimestamp(cache, request, response) {
  const url = typeof request === "string" ? new URL(request, self.location.origin).href : request.url;
  await cache.put(url, withCachedAt(response.clone()));
}

function cacheIsFresh(response) {
  if (!response) return false;
  const at = Number(response.headers.get("x-jam-cached-at") || 0);
  return at > 0 && Date.now() - at <= MENU_MAX_AGE_MS;
}

async function dropCached(cacheName, request) {
  try {
    const cache = await caches.open(cacheName);
    await cache.delete(request);
  } catch {
    /* best effort */
  }
}

/* کش دارایی‌ها نامحدود رشد نکند؛ قدیمی‌ترین‌ها اول حذف می‌شوند. */
async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    await Promise.all(keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)));
  } catch {
    /* best effort */
  }
}

/* آدرس را بدون پیشوند استقرار برمی‌گرداند تا قواعد مسیر در هر دو حالت
   (ریشه و زیرمسیر) یکسان کار کنند. */
const routePath = (url) => {
  const pathname = url.pathname;
  if (BASE_PATH && (pathname === BASE_PATH || pathname.startsWith(`${BASE_PATH}/`))) {
    return pathname.slice(BASE_PATH.length) || "/";
  }
  return pathname;
};
const isStaticAsset = (url) => {
  const path = routePath(url);
  return (
    path.startsWith("/_next/static/") ||
    path === "/favicon.svg" ||
    path === "/favicon.ico" ||
    path.startsWith("/icon-")
  );
};
const isMedia = (url) => {
  const path = routePath(url);
  return path.startsWith("/media/") || path.startsWith("/api/media-proxy/");
};
const isMenuPage = (url) => routePath(url).startsWith("/m/");
/* فقط منوی عمومی؛ هیچ API خصوصی مجاز به کش نیست */
const isPublicMenuApi = (url) => routePath(url).startsWith("/api/public/menus/");
const isPrivate = (url) => {
  const path = routePath(url);
  return (
    (path.startsWith("/api/") && !path.startsWith("/api/media-proxy/")) ||
    path.startsWith("/panel") ||
    path.startsWith("/login") ||
    path.startsWith("/checkout") ||
    path.startsWith("/order") ||
    path.startsWith("/cart") ||
    path.startsWith("/orders") ||
    path.startsWith("/revenue") ||
    path.startsWith("/visit") ||
    path.startsWith("/club")
  );
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* دادهٔ عمومی منو: network-first + کش JSON */
  if (isPublicMenuApi(url)) {
    event.respondWith(
      fetch(request)
        .then(async (res) => {
          if (res.ok) {
            try {
              const cache = await caches.open(MENUS_CACHE);
              await putWithTimestamp(cache, request, res.clone());
            } catch {
              /* خطای کش نباید پاسخ را خراب کند */
            }
          } else if (res.status === 404 || res.status === 410) {
            await dropCached(MENUS_CACHE, request);
          }
          return res;
        })
        .catch(async () => {
          try {
            const cache = await caches.open(MENUS_CACHE);
            const hit = await cache.match(request);
            if (cacheIsFresh(hit)) return hit;
          } catch {
            /* کش در دسترس نیست؛ پاسخ ۵۰۳ */
          }
          return new Response(JSON.stringify({ detail: "Offline and no fresh cached menu data." }), {
            status: 503,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          });
        }),
    );
    return;
  }

  /* دارایی‌های تصویری عمومی پیش از قاعدهٔ خصوصی بررسی می‌شوند */
  if (isMedia(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(MENUS_CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const res = await fetch(request);
          if (res.ok) cache.put(request.url, res.clone()).catch(() => undefined);
          return res;
        } catch {
          return networkError();
        }
      })(),
    );
    return;
  }

  /* درخواست‌های خصوصی/تراکنشی: هیچ‌گاه کش نمی‌شوند. صفحات خصوصی
     آفلاین به صفحهٔ offline می‌رسند، نه به HTML قدیمی. */
  if (isPrivate(url)) {
    if (request.mode === "navigate") {
      event.respondWith(fetch(request).catch(() => offlineFallback()));
    }
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const hit = await cache.match(request);
        if (hit) return hit;
        try {
          const res = await fetch(request);
          if (res.ok) {
            cache
              .put(request, res.clone())
              .then(() => trimCache(STATIC_CACHE, STATIC_MAX_ENTRIES))
              .catch(() => undefined);
          }
          return res;
        } catch {
          /* شکست شبکه برای یک chunk نباید به unhandled rejection
             تبدیل شود؛ پاسخ ۵۰۳ یک خطای شبکهٔ معمولی است. */
          return networkError();
        }
      })(),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(async (res) => {
          if (isMenuPage(url) && res.ok) {
            try {
              const cache = await caches.open(MENUS_CACHE);
              await putWithTimestamp(cache, request, res);
              self.clients.matchAll().then((clients) =>
                clients.forEach((client) => client.postMessage({ type: "JAM_MENU_CACHED", url: url.pathname })),
              );
            } catch {
              /* خطای کش نباید پاسخ صفحه را خراب کند */
            }
          } else if (isMenuPage(url) && (res.status === 404 || res.status === 410)) {
            await dropCached(MENUS_CACHE, request);
          }
          return res;
        })
        .catch(async () => {
          if (isMenuPage(url)) {
            try {
              const cache = await caches.open(MENUS_CACHE);
              const hit = (await cache.match(request)) || (await cache.match(request, { ignoreSearch: true }));
              if (cacheIsFresh(hit)) return hit;
            } catch {
              /* کش در دسترس نیست */
            }
          }
          return offlineFallback();
        }),
    );
  }
});

self.addEventListener("unhandledrejection", (event) => {
  self.clients.matchAll().then((clients) => clients.forEach((c) => c.postMessage({ type: "JAM_SW_ERROR", error: String(event.reason) })));
});

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "JAM_REFRESH_MENU" && typeof msg.url === "string") {
    event.waitUntil(
      (async () => {
        try {
          const res = await fetch(msg.url, { cache: "no-store" });
          if (res.ok) {
            const cache = await caches.open(MENUS_CACHE);
            await putWithTimestamp(cache, msg.url, res.clone());
            const clients = await self.clients.matchAll();
            clients.forEach((client) => client.postMessage({ type: "JAM_MENU_CACHED", url: msg.url }));
          }
        } catch {
          /* همچنان آفلاین */
        }
      })(),
    );
  }
  if (msg.type === "JAM_SKIP_WAITING") self.skipWaiting();
});
