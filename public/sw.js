const C = "ofs-v13";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then((c) => c.addAll(["/", "/style.css", "/app.js", "/curriculum.js", "/scenes.js", "/oddscenes.js", "/sketches.js", "/parent.js", "/icon.svg", "/manifest.webmanifest", "/learning-plan.pdf"].concat([..."abcdeghinoprstu"].map((l) => "/sounds/letter-" + l + ".mp3")))));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.pathname.startsWith("/api/")) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok && r.status === 200) { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); }
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
