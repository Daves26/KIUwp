// La misma URL permite retirar el service worker de instalaciones anteriores.
async function retirarServiceWorker() {
  try {
    const claves = await caches.keys();
    const cachesKIU = claves.filter((clave) => /^kiuwp-v\d+$/.test(clave));
    await Promise.allSettled(cachesKIU.map((clave) => caches.delete(clave)));
  } finally {
    await self.registration.unregister();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(retirarServiceWorker());
});
