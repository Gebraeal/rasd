/* Service worker – بيتولّد من build.py. VERSION بيتغيّر لوحده مع كل تعديل */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = 'tagmee-' + VERSION;
self.addEventListener('install', e => {
  // reload: من غيرها ممكن ياخد ملفات قديمة من كاش المتصفح ويثبّتها على إنها النسخة الجديدة
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tagmee-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // أي حاجة بره الموقع تعدّي على طول
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(c => c.match('./index.html')).then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true })).then(r => r || fetch(req)));
});
