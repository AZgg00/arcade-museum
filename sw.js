// Offline Service Worker for iPad Standalone App (caches all games when served over HTTPS/localhost)
// Uses Network-First with Cache Fallback so updates apply immediately while offline play always works!
const CACHE_NAME = "arcade-museum-248-b500";

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/hub.css',
  './core/hub.js',
  './core/registry.js',
  './core/engine.js',
  './core/audio.js',
  './core/styles.js',
  './core/storage.js',
  './core/touch.js',
  './core/qrcode.js',
  './core/vendor/supabase.js',
  './core/online.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

const GAME_ASSETS = [
  "./games/g001.js",
  "./games/g002.js",
  "./games/g003.js",
  "./games/g004.js",
  "./games/g005.js",
  "./games/g006.js",
  "./games/g007.js",
  "./games/g008.js",
  "./games/g009.js",
  "./games/g010.js",
  "./games/g011.js",
  "./games/g012.js",
  "./games/g013.js",
  "./games/g014.js",
  "./games/g015.js",
  "./games/g016.js",
  "./games/g017.js",
  "./games/g018.js",
  "./games/g019.js",
  "./games/g020.js",
  "./games/g021.js",
  "./games/g022.js",
  "./games/g023.js",
  "./games/g024.js",
  "./games/g025.js",
  "./games/g026.js",
  "./games/g027.js",
  "./games/g028.js",
  "./games/g029.js",
  "./games/g030.js",
  "./games/g031.js",
  "./games/g032.js",
  "./games/g033.js",
  "./games/g034.js",
  "./games/g035.js",
  "./games/g036.js",
  "./games/g037.js",
  "./games/g038.js",
  "./games/g039.js",
  "./games/g040.js",
  "./games/g041.js",
  "./games/g042.js",
  "./games/g043.js",
  "./games/g044.js",
  "./games/g045.js",
  "./games/g046.js",
  "./games/g047.js",
  "./games/g048.js",
  "./games/g049.js",
  "./games/g050.js",
  "./games/g051.js",
  "./games/g052.js",
  "./games/g053.js",
  "./games/g054.js",
  "./games/g055.js",
  "./games/g056.js",
  "./games/g057.js",
  "./games/g058.js",
  "./games/g059.js",
  "./games/g060.js",
  "./games/g061.js",
  "./games/g062.js",
  "./games/g063.js",
  "./games/g064.js",
  "./games/g065.js",
  "./games/g066.js",
  "./games/g067.js",
  "./games/g068.js",
  "./games/g069.js",
  "./games/g070.js",
  "./games/g071.js",
  "./games/g072.js",
  "./games/g073.js",
  "./games/g074.js",
  "./games/g075.js",
  "./games/g076.js",
  "./games/g077.js",
  "./games/g078.js",
  "./games/g079.js",
  "./games/g080.js",
  "./games/g081.js",
  "./games/g082.js",
  "./games/g083.js",
  "./games/g084.js",
  "./games/g085.js",
  "./games/g086.js",
  "./games/g087.js",
  "./games/g088.js",
  "./games/g089.js",
  "./games/g090.js",
  "./games/g091.js",
  "./games/g092.js",
  "./games/g093.js",
  "./games/g094.js",
  "./games/g095.js",
  "./games/g096.js",
  "./games/g097.js",
  "./games/g098.js",
  "./games/g099.js",
  "./games/g100.js",
  "./games/g101.js",
  "./games/g102.js",
  "./games/g103.js",
  "./games/g104.js",
  "./games/g105.js",
  "./games/g106.js",
  "./games/g107.js",
  "./games/g108.js",
  "./games/p001.js",
  "./games/p002.js",
  "./games/p003.js",
  "./games/p004.js",
  "./games/p005.js",
  "./games/p006.js",
  "./games/p007.js",
  "./games/p008.js",
  "./games/p009.js",
  "./games/p010.js",
  "./games/p011.js",
  "./games/p012.js",
  "./games/p013.js",
  "./games/p014.js",
  "./games/p015.js",
  "./games/p016.js",
  "./games/p017.js",
  "./games/p018.js",
  "./games/p019.js",
  "./games/p020.js",
  "./games/p021.js",
  "./games/p022.js",
  "./games/p023.js",
  "./games/p024.js",
  "./games/p025.js",
  "./games/p026.js",
  "./games/p027.js",
  "./games/p028.js",
  "./games/p029.js",
  "./games/p030.js",
  "./games/p031.js",
  "./games/p032.js",
  "./games/p033.js",
  "./games/p034.js",
  "./games/p035.js",
  "./games/p036.js",
  "./games/p037.js",
  "./games/p038.js",
  "./games/p039.js",
  "./games/p040.js",
  "./games/p041.js",
  "./games/p042.js",
  "./games/p043.js",
  "./games/p044.js",
  "./games/p045.js",
  "./games/p046.js",
  "./games/p047.js",
  "./games/p048.js",
  "./games/p049.js",
  "./games/p050.js",
  "./games/p051.js",
  "./games/p052.js",
  "./games/p053.js",
  "./games/p054.js",
  "./games/p055.js",
  "./games/p056.js",
  "./games/p057.js",
  "./games/p058.js",
  "./games/p059.js",
  "./games/p060.js",
  "./games/p061.js",
  "./games/p062.js",
  "./games/p063.js",
  "./games/p064.js",
  "./games/p065.js",
  "./games/p066.js",
  "./games/p067.js",
  "./games/p068.js",
  "./games/p069.js",
  "./games/p070.js",
  "./games/p071.js",
  "./games/p072.js",
  "./games/p073.js",
  "./games/p074.js",
  "./games/p075.js",
  "./games/p076.js",
  "./games/p077.js",
  "./games/p078.js",
  "./games/p079.js",
  "./games/p080.js",
  "./games/p081.js",
  "./games/p082.js",
  "./games/p083.js",
  "./games/p084.js",
  "./games/p085.js",
  "./games/p086.js",
  "./games/p087.js",
  "./games/p088.js",
  "./games/p089.js",
  "./games/p090.js",
  "./games/p091.js",
  "./games/p092.js",
  "./games/p093.js",
  "./games/p094.js",
  "./games/p095.js",
  "./games/p096.js",
  "./games/p097.js",
  "./games/p098.js",
  "./games/p099.js",
  "./games/p100.js",
  "./games/p101.js",
  "./games/p102.js",
  "./games/p103.js",
  "./games/p104.js",
  "./games/p105.js",
  "./games/p106.js",
  "./games/p107.js",
  "./games/p108.js",
  "./games/p109.js",
  "./games/p110.js",
  "./games/p111.js",
  "./games/p112.js",
  "./games/p113.js",
  "./games/p114.js",
  "./games/p115.js",
  "./games/p116.js",
  "./games/p117.js",
  "./games/p118.js",
  "./games/p119.js",
  "./games/p120.js",
  "./games/p121.js",
  "./games/p122.js",
  "./games/p123.js",
  "./games/p124.js",
  "./games/p125.js",
  "./games/p126.js",
  "./games/p127.js",
  "./games/p128.js",
  "./games/p129.js",
  "./games/p130.js",
  "./games/p131.js",
  "./games/p132.js",
  "./games/p133.js",
  "./games/p134.js",
  "./games/p135.js",
  "./games/p136.js",
  "./games/p137.js",
  "./games/p138.js",
  "./games/p139.js",
  "./games/p140.js"
];

async function precacheUrl(cache, url) {
  try {
    const req = new Request(url, { cache: 'reload' });
    const resp = await fetch(req);
    if (resp && resp.status === 200 && resp.type === 'basic') {
      await cache.put(url, resp);
    }
  } catch {
    // Ignore transient failures; runtime Network-First fetch will populate cache when visited
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(CORE_ASSETS.map((url) => precacheUrl(cache, url)));
      for (let i = 0; i < GAME_ASSETS.length; i += 12) {
        const slice = GAME_ASSETS.slice(i, i + 12);
        await Promise.all(slice.map((url) => precacheUrl(cache, url)));
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (event.request.method !== 'GET') return;

  const isCoreShell =
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.includes('/core/') ||
    url.pathname.includes('/styles/');
  const netReq = isCoreShell ? new Request(event.request, { cache: 'no-cache' }) : event.request;

  event.respondWith(
    fetch(netReq).then((resp) => {
      if (resp && resp.status === 200 && resp.type === 'basic') {
        const clone = resp.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
      }
      return resp;
    }).catch(async () => {
      const cached = await caches.match(event.request, { ignoreSearch: true });
      if (cached) return cached;
      if (event.request.mode === 'navigate') {
        const shell = await caches.match('./index.html') || await caches.match('./');
        if (shell) return shell;
      }
      return new Response('Offline', { status: 503 });
    })
  );
});
