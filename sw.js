const CACHE_NAME = 'alibaba-game-v1';
const ASSETS = [
  './',
  './index.html',
  './game.js',
  './manifest.json',
  './assets/title.png',
  './assets/bg1.png',
  './assets/bg2.png',
  './assets/bg3.png',
  './assets/bg4.png',
  './assets/hero.png',
  './assets/enemies.png',
  './assets/items.png',
  './assets/ui.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((response) => response || fetch(e.request))
  );
});
