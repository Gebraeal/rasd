/* Service worker – بيتولّد من build.py. VERSION بيتغيّر لوحده مع كل تعديل */
const VERSION = 'a82e00a46cd7';
const FILES = ["./", "./apple-touch-icon.png", "./cairo-ttf.js", "./cert-assets.js", "./fonts.css", "./fonts/plex-arabic-400.woff2", "./fonts/plex-arabic-500.woff2", "./fonts/plex-arabic-600.woff2", "./fonts/plex-arabic-700.woff2", "./fonts/plex-latin-400.woff2", "./fonts/plex-latin-500.woff2", "./fonts/plex-latin-600.woff2", "./fonts/plex-latin-700.woff2", "./html-to-image.js", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./index.html", "./intro1.jpg", "./intro2.jpg", "./jspdf.umd.min.js", "./manifest.webmanifest", "./pwa.js"];
const CACHE = 'rasd-' + VERSION;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('rasd-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // التزامن مع جوجل يعدّي على طول
  if (url.pathname.startsWith(new URL('./tagmee/', self.location).pathname)) return; // تطبيق التجميع ليه service worker لوحده
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(c => c.match('./index.html')).then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true })).then(r => r || fetch(req)));
});
