const prefix = "growth-planet-" + self.registration.scope + "-";
const key = prefix + version;
// Pages redirects index.html to the directory. A redirected response cannot
// be reused for a navigation that requires manual redirect handling.
const resources = files.map((path) => path === "./index.html" ? "./" : path);
self.addEventListener("install", (ev) =>
  ev.waitUntil(caches.open(key).then((c) => c.addAll(resources))),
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
  const target = ev.request.mode === "navigate" ? "./" : ev.request;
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
      const cached = (await Promise.all(resources.map((f) => c.match(f)))).every(
        Boolean,
      );
      ev.source.postMessage({ app: "growth-planet", cached });
    })(),
  );
});
