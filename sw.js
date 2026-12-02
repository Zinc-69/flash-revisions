const CACHE_NAME = 'flash-pwa-v9.0.0';
const APP_FILES = [
  './',
  './index.html',
  './styles.css?v=9.0.0',
  './app.js?v=9.0.0',
  './math-delimiters.js?v=9.0.0',
  './anki-rng.js?v=9.0.0',
  './fsrs-optimizer.js?v=9.0.0',
  './anki-queue.js?v=9.0.0',
  './optimizer-worker.js?v=9.0.0',
  './fsrs6.js?v=9.0.0',
  './exam-campaign.js?v=9.0.0',
  './vendor/mathjax/tex-chtml-full.js?v=3.2.1',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_AMS-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Calligraphic-Bold.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Calligraphic-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Fraktur-Bold.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Fraktur-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Main-Bold.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Main-Italic.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Main-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Math-BoldItalic.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Math-Italic.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Math-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_SansSerif-Bold.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_SansSerif-Italic.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_SansSerif-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Script-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Size1-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Size2-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Size3-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Size4-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Typewriter-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Vector-Bold.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Vector-Regular.woff',
  './vendor/mathjax/output/chtml/fonts/woff-v2/MathJax_Zero.woff',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES.map((path) => new URL(path, self.registration.scope).toString()));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (request.mode === 'navigate') {
        const fallback = await caches.match(new URL('./index.html', self.registration.scope).toString());
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
