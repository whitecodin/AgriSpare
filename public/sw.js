const cache = "agrispare-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches.open(cache).then((c) => c.addAll(["/", "/logo.svg", "/repeat.svg"])),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api") ||
    u.search
  )
    return;
  if (!/^\/(?:$|_next\/static\/|[^/]+\.(webp|svg))/.test(u.pathname)) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) caches.open(cache).then((c) => c.put(e.request, r.clone()));
        return r;
      })
      .catch(() => caches.match(e.request)),
  );
});
