const prefix = "growth-planet-" + self.registration.scope + "-";
const key = prefix + version;
self.addEventListener("install", (ev) =>
  ev.waitUntil(caches.open(key).then((c) => c.addAll(files))),
);
self.addEventListener("activate", (ev) =>
  ev.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== key) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (ev) => {
  if (
    ev.request.method !== "GET" ||
    !ev.request.url.startsWith(self.registration.scope)
  )
    return;
  const target = ev.request.mode === "navigate" ? "./index.html" : ev.request;
  ev.respondWith(
    caches
      .open(key)
      .then(
        async (c) =>
          (await c.match(target, { ignoreVary: true })) || fetch(ev.request),
      ),
  );
});
self.addEventListener("message", (ev) => {
  if (ev.data !== "check") return;
  ev.waitUntil(
    (async () => {
      const c = await caches.open(key);
      const cached = (await Promise.all(files.map((f) => c.match(f)))).every(
        Boolean,
      );
      ev.source.postMessage({ app: "growth-planet", cached });
    })(),
  );
});
