const CACHE_NAME = 'tracktech-shell-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : { title: 'Track Tech Alert', body: 'Journey update available' };
  event.waitUntil(
    self.registration.showNotification(data.title || 'Track Tech', {
      body: data.body || 'Check your upcoming journey status.',
      icon: '/icon.svg',
    })
  );
});
