const CACHE = "petshop-citas-v5";
const ASSETS = ['./', 'index.html', 'styles.css', 'db.js', 'crypto.js', 'app.js', 'manifest.json', 'sw.js', 'icon-512.png', 'icon-192.png', 'apple-touch-icon.png'];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => { if (e.request.method !== "GET") return; e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(() => caches.match("./index.html")))); });