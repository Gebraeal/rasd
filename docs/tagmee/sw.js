/* Service worker – بيتولّد من build.py. VERSION بيتغيّر لوحده مع كل تعديل */
const VERSION = '1380eb3a48bd';
const FILES = ["./", "./app.js", "./calc.js", "./icon-192.png", "./icon-512.png", "./index.html", "./manifest.webmanifest", "./names.js", "./pdf.js", "./pwa.js", "./xlsx.LICENSE.txt", "./xlsx.core.min.js", "./xlsx.worker.js", "../fonts.css", "../jspdf.umd.min.js", "../cairo-ttf.js", "../fonts/plex-arabic-400.woff2", "../fonts/plex-arabic-500.woff2", "../fonts/plex-arabic-600.woff2", "../fonts/plex-arabic-700.woff2", "../fonts/plex-latin-400.woff2", "../fonts/plex-latin-500.woff2", "../fonts/plex-latin-600.woff2", "../fonts/plex-latin-700.woff2"];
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
