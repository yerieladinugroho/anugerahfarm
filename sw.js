/**
 * Service Worker PWA — Anugerah Farm (Toko Bibit Tanaman, Pati)
 * Mendukung akses cepat, penyimpanan cache aset aplikasi, dan penggunaan saat offline.
 */

const CACHE_NAME = 'anugerah-farm-pwa-v1';

// Daftar aset lokal utama (mendukung baik nama file index.html maupun anugerah_farm.html di GitHub)
const CORE_ASSETS = [
  './',
  './anugerah_farm.html',
  './index.html',
  './manifest.json'
];

// 1. Tahap Instalasi: Menyimpan berkas inti ke dalam cache secara aman
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Menggunakan Promise.allSettled agar instalasi tetap berhasil meskipun salah satu nama file HTML tidak ada
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      );
    })
  );
  self.skipWaiting();
});

// 2. Tahap Aktivasi: Membersihkan cache versi lama agar penyimpanan tetap bersih
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((oldName) => caches.delete(oldName))
      )
    )
  );
  self.clients.claim();
});

// 3. Tahap Pengambilan Data (Fetch): Network-First untuk halaman & Cache-First/Revalidate untuk aset
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Hanya tangani permintaan GET
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Strategi Navigasi Halaman (HTML): Utamakan jaringan terbaru, gunakan cache jika offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedExact = await caches.match(request);
          if (cachedExact) return cachedExact;
          return (
            (await caches.match('./anugerah_farm.html')) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./'))
          );
        })
    );
    return;
  }

  // Strategi Aset Pendukung (Manifest, Tailwind CDN, Google Fonts): Cache dengan pembaruan latar belakang
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

// Mendukung pembaruan instan saat versi baru Service Worker tersedia
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
