const CACHE_VERSION = "lifeos-command-v4.5.1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;

const PRECACHE_URLS = [
  "/",
  "/dashboard",
  "/focus",
  "/inbox",
  "/tasks",
  "/kanban",
  "/matrix",
  "/calendar",
  "/finance",
  "/projects",
  "/agents",
  "/approvals",
  "/reviews",
  "/knowledge",
  "/activity",
  "/data",
  "/settings",
  "/manifest.json",
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGE_CACHE);
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: "reload" });
            if (response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Skip individual precache failures so install never blocks offline resilience
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("lifeos-command-") && !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;

  // Navigation requests: Network-first with instant cache fallback when offline
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const pageCache = await caches.open(PAGE_CACHE);
        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            pageCache.put(request, networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch {
          const exact = await pageCache.match(request);
          if (exact) return exact;
          const pathnameOnly = await pageCache.match(url.pathname);
          if (pathnameOnly) return pathnameOnly;
          const fallbackDashboard = await pageCache.match("/dashboard");
          if (fallbackDashboard) return fallbackDashboard;
          return new Response(
            "<!doctype html><html><body style='font-family:-apple-system,sans-serif;padding:2rem;text-align:center'><h2>LifeOS Command — Offline</h2><p>Please open the app once while online to cache the workspace shell.</p></body></html>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        }
      })(),
    );
    return;
  }

  // Immutable Next.js build assets & app icons: Cache-first with background refresh
  const isStaticAsset =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.json";

  if (isStaticAsset) {
    event.respondWith(
      (async () => {
        const staticCache = await caches.open(STATIC_CACHE);
        const cached = await staticCache.match(request);
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              staticCache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(fetchPromise);
          return cached;
        }
        const networkResponse = await fetchPromise;
        return networkResponse || new Response("", { status: 504 });
      })(),
    );
    return;
  }

  // Other same-origin GET requests (e.g. RSC payloads): Stale-while-revalidate
  event.respondWith(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok) {
          staticCache.put(request, networkResponse.clone()).catch(() => {});
        }
        return networkResponse;
      } catch {
        const cached = await staticCache.match(request);
        return cached || new Response("", { status: 504 });
      }
    })(),
  );
});
