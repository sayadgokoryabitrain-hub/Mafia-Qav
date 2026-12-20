// Service worker: установка приложения на телефон + быстрый повторный запуск.
// Файлы с ?v=… (app.js, style.css…) неизменны — берём из кэша сразу; остальное — сначала сеть, кэш без интернета.
const CACHE = 'mafiacup-v8';
const FILES = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
const SKIP = /\.(apk|mobileconfig)$|^\/(ws|api|ua)\//;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });

// старые версии файлов (прошлые ?v=) удаляем, чтобы кэш не разрастался
async function putClean(req, res) {
  const c = await caches.open(CACHE);
  const u = new URL(req.url);
  if (u.searchParams.has('v')) {
    for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k); }
  }
  await c.put(req, res);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin || SKIP.test(u.pathname)) return;   // чужие сайты, APK, сокеты — без кэша
  if (u.searchParams.has('v')) {   // неизменный файл версии — из кэша, иначе из сети
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); e.waitUntil(putClean(req, cp)); } return r; })));
    return;
  }
  e.respondWith(fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); e.waitUntil(putClean(req, cp)); } return r; }).catch(() => caches.match(req)));
});
