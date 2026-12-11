/* iLmi OS minimal PWA service worker (network-first HTML, cache-first immutable chunks) */
const CACHE_NAME = 'ilmi-os-v3';
const APP_SHELL = [
	'/',
	'/manifest.webmanifest',
	'/favicon.svg',
	'/icons/apple-touch-icon.png',
	'/media/Flappy.svg',
	'/media/flappy/menu_idle.svg',
	'/media/flappy/flap_up.svg',
	'/media/flappy/glide_mid.svg',
	'/media/flappy/flap_down.svg',
	'/media/flappy/ascending.svg',
	'/media/flappy/diving.svg',
	'/media/flappy/hit_collision.svg',
	'/media/flappy/game_over.svg',
	'/media/flappy/highscore_victory.svg',
];

self.addEventListener('install', event => {
	event.waitUntil(
		caches
			.open(CACHE_NAME)
			.then(cache => cache.addAll(APP_SHELL))
			.catch(() => undefined)
	);
	self.skipWaiting();
});

self.addEventListener('activate', event => {
	event.waitUntil(
		caches
			.keys()
			.then(keys =>
				Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
			)
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', event => {
	const { request } = event;
	if (request.method !== 'GET') return;

	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;

	// Network-first for HTML navigations so fresh deploys appear immediately, with offline fallback.
	if (request.mode === 'navigate') {
		event.respondWith(
			fetch(request)
				.then(response => {
					if (response.ok) {
						const copy = response.clone();
						void caches.open(CACHE_NAME).then(cache => cache.put('/', copy));
					}
					return response;
				})
				.catch(() => caches.match('/').then(cached => cached || Response.error()))
		);
		return;
	}

	// Cache-first for content-hashed Next chunks and static fonts.
	if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/fonts/')) {
		event.respondWith(
			caches.match(request).then(cached => {
				if (cached) return cached;
				return fetch(request).then(response => {
					if (response.ok) {
						const copy = response.clone();
						void caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
					}
					return response;
				});
			})
		);
		return;
	}

	// Stale-while-revalidate for icons and local media assets.
	if (url.pathname.startsWith('/media/') || url.pathname.startsWith('/icons/')) {
		event.respondWith(
			caches.match(request).then(cached => {
				const networkFetch = fetch(request)
					.then(response => {
						if (response.ok) {
							const copy = response.clone();
							void caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
						}
						return response;
					})
					.catch(() => cached || Response.error());
				return cached || networkFetch;
			})
		);
	}
});
