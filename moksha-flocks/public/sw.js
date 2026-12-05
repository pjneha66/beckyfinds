const CACHE = "moksha-BUILD_ID";
const INDEX = "/offline-index.json";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch(INDEX, { cache: "reload" });
    if (!response.ok) throw new Error("Offline index unavailable");
    const files = await response.json();
    const cache = await caches.open(CACHE);
    await cache.addAll(files);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("moksha-") && key !== CACHE && key !== "moksha-chapters-v1") await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const path = event.request.mode === "navigate" && !url.pathname.endsWith("/") && !url.pathname.split("/").pop().includes(".")
      ? `${url.pathname}/` : url.pathname;
    try {
      return await fetch(event.request);
    } catch (error) {
      if (path.startsWith("/content/")) {
        return (await (await caches.open("moksha-chapters-v1")).match(path)) ?? Response.error();
      }
      const rsc = event.request.headers.get("RSC") === "1";
      const cached = await cache.match(rsc && path.endsWith("/") ? `${path}index.txt` : path);
      if (cached) return cached;
      if (event.request.mode === "navigate") return cache.match("/offline.html");
      return Response.error();
    }
  })());
});
