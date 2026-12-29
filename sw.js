/* GymMate service worker: offline support, live updates and reminder taps. */
const SHELL = 'gymmate-shell-5';
const IMAGES = 'gymmate-img';
const FILES = ['./', './index.html', './app.css', './data.js', './demos.js', './store.js', './ui.js', './reminders.js', './workout.js', './screens.js', './pro.js', './setup.js', './app.js', './manifest.webmanifest', './icon.png', './icon512.png', './icon-180.png', './shoulders-700.woff2', './shoulders-800.woff2', './shoulders-900.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('gymmate-') && k !== SHELL && k !== IMAGES).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const announce = async message => (await self.clients.matchAll({ type: 'window' })).forEach(c => c.postMessage(message));

/* Fresh from the network when possible so new versions appear at once;
   the saved copy is used offline or when the network is very slow. */
async function fresh(event) {
  const { request } = event;
  const cache = await caches.open(SHELL);
  const saved = await cache.match(request, { ignoreSearch: true });
  let usedSaved = false;
  const network = fetch(request, { cache: 'no-cache' }).then(async r => {
    if (r.ok) {
      const before = saved && saved.headers.get('etag'), after = r.headers.get('etag');
      await cache.put(request, r.clone());
      /* Only worth a prompt if the page is still running the older copy. */
      if (usedSaved && before && after && before !== after) await announce({ type: 'updated' });
    }
    return r;
  });
  if (!saved) return network;
  event.waitUntil(network.catch(() => {}));
  const first = await Promise.race([network.catch(() => null), new Promise(resolve => setTimeout(resolve, 2500, null))]);
  if (first && first.ok) return first;
  usedSaved = true;
  return saved.clone();
}

async function photo(request) {
  const cache = await caches.open(IMAGES);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request.url, response.clone());
  return response;
}

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === 'https://images.unsplash.com' || url.origin === 'https://i.ytimg.com') e.respondWith(photo(request));
  else if (url.origin === self.location.origin && !url.pathname.includes('/api/')) e.respondWith(fresh(e));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const route = e.notification.data?.route || 'today';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (list.length) { list[0].postMessage({ type: 'open', route }); return list[0].focus(); }
    return self.clients.openWindow('./#/' + route);
  }));
});
