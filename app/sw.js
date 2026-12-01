// Service worker: the whole app is cached at install, then served cache-first (works offline).
const VERSION = '1.0.0';
const CACHE = `mes-finances-${VERSION}`;
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/app.js',
  'js/version.js',
  'js/logic/money.js',
  'js/logic/dates.js',
  'js/logic/ids.js',
  'js/logic/validate.js',
  'js/logic/balances.js',
  'js/logic/budgets.js',
  'js/logic/recurring.js',
  'js/logic/goals.js',
  'js/logic/debts.js',
  'js/logic/stats.js',
  'js/data/schema.js',
  'js/data/defaults.js',
  'js/data/memdb.js',
  'js/data/db.js',
  'js/data/store.js',
  'js/io/backup.js',
  'js/io/zip.js',
  'js/io/xlsx.js',
  'js/io/export.js',
  'js/ui/dom.js',
  'js/ui/toast.js',
  'js/ui/sheet.js',
  'js/ui/common.js',
  'js/ui/keypad.js',
  'js/ui/views/onboarding.js',
  'js/ui/views/entry.js',
  'js/ui/views/home.js',
  'js/ui/views/operations.js',
  'js/ui/views/more.js',
  'js/ui/views/accounts.js',
  'js/ui/views/categories.js',
  'js/ui/views/budgets.js',
  'js/ui/views/recurring.js',
  'js/ui/views/goals.js',
  'js/ui/views/debts.js',
  'js/ui/charts.js',
  'js/ui/views/stats.js',
  'js/ui/views/backup.js',
  'js/ui/views/reminder.js',
  'js/ui/views/settings.js',
];

self.addEventListener('install', (event) => {
  // { cache: 'reload' } skips the HTTP cache: a new version must never store the previous files.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mes-finances-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request)),
  );
});
