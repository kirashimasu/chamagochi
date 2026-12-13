/*
  sw.js — service worker : permet au jeu de marcher HORS LIGNE.

  Stratégie « réseau d'abord » :
  - en ligne : on télécharge toujours la version fraîche (et on la met en cache).
    Avantage : pendant le dev, on voit tout de suite les changements, et quand
    Kilian dépose un nouveau sprite, il apparaît sans manipulation.
  - hors ligne : on sert la copie en cache.

  Changer VERSION force le nettoyage des vieux caches.
*/

const VERSION = 'v8';
const CACHE = 'petitchat-' + VERSION;

// Fichiers mis en cache dès l'installation (le reste est mis en cache au fil de l'eau)
const ESSENTIELS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/main.js',
  './js/config.js',
  './js/ecran.js',
  './js/entrees.js',
  './js/horloge.js',
  './js/plateforme.js',
  './js/police.js',
  './js/placeholders.js',
  './js/sprites.js',
  './js/state.js',
  './js/debug.js',
  './js/simulation.js',
  './js/cat.js',
  './js/ui.js',
  './js/audio.js',
  './js/progression.js',
  './js/panneaux.js',
  './js/evenements.js',
  './js/contenu.js',
  './js/visuels.js',
  './js/placeholders-decor.js',
  './js/scenes/socle.js',
  './js/scenes/titre.js',
  './js/scenes/accueil.js',
  './js/scenes/race.js',
  './js/scenes/nom.js',
  './js/scenes/jeu.js',
  './js/scenes/laser.js',
  './js/scenes/album.js',
  './assets/sprites/chat.json',
  './content/messages.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Un par un : un fichier manquant ne doit pas faire échouer toute l'installation
    await Promise.all(ESSENTIELS.map((url) => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nom of await caches.keys()) {
      if (nom !== CACHE) await caches.delete(nom);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // cache: 'no-cache' → on redemande toujours au serveur si le fichier a changé
      // (sinon GitHub Pages peut servir une vieille version pendant 10 min)
      const rep = await fetch(req.url, { cache: 'no-cache' });
      if (rep.ok) cache.put(req, rep.clone());
      return rep;
    } catch {
      // Hors ligne : copie en cache (en ignorant ?debug & co)
      const copie = await cache.match(req, { ignoreSearch: true });
      if (copie) return copie;
      if (req.mode === 'navigate') {
        const accueil = await cache.match('./');
        if (accueil) return accueil;
      }
      return Response.error();
    }
  })());
});
