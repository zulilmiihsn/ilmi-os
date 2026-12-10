'use client';

import { useEffect, useRef } from 'react';
import {
	PWA_INSTALL_ELEMENT_ID,
	ensurePwaInstallElementLoaded,
	getDeferredInstallPrompt,
	initPwaInstallListener,
	notifyPwaInstalled,
	subscribePwaInstall,
	type PwaInstallElementLike,
} from '@/utils/pwaInstall';

function isLocalhost(hostname: string): boolean {
	return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export default function PwaRegistrar() {
	const hostRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		initPwaInstallListener();
		void ensurePwaInstallElementLoaded();

		const host = hostRef.current;
		let element: PwaInstallElementLike | null = null;
		let unsubscribePrompt: (() => void) | null = null;
		const onInstallSuccess = () => {
			notifyPwaInstalled();
		};

		if (host) {
			const el = document.createElement('pwa-install') as PwaInstallElementLike;
			el.id = PWA_INSTALL_ELEMENT_ID;
			el.setAttribute('manifest-url', '/manifest.webmanifest');
			el.setAttribute('name', 'iLmi OS');
			el.setAttribute('description', 'Interactive macOS and iOS simulator portfolio');
			el.setAttribute('icon', '/icons/icon-512.png');
			el.setAttribute('manual-apple', '');
			el.setAttribute('manual-chrome', '');
			el.setAttribute('styles', JSON.stringify({ '--tint-color': '#007aff' }));
			const syncPrompt = () => {
				const pending = getDeferredInstallPrompt();
				if (pending) {
					el.externalPromptEvent = pending;
				}
			};
			syncPrompt();
			el.addEventListener('pwa-install-success-event', onInstallSuccess);
			host.appendChild(el);
			element = el;
			unsubscribePrompt = subscribePwaInstall(syncPrompt);
		}

		const canRegisterSw =
			process.env.NODE_ENV === 'production' &&
			typeof window !== 'undefined' &&
			'serviceWorker' in navigator &&
			!isLocalhost(window.location.hostname);

		const register = () => {
			navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
				// Ignore SW registration failures in restricted/private browsing contexts.
			});
		};

		let boundLoad = false;
		if (canRegisterSw) {
			if (document.readyState === 'complete') {
				register();
			} else {
				boundLoad = true;
				window.addEventListener('load', register, { once: true });
			}
		}

		return () => {
			if (boundLoad) {
				window.removeEventListener('load', register);
			}
			unsubscribePrompt?.();
			if (element) {
				element.removeEventListener('pwa-install-success-event', onInstallSuccess);
				element.remove();
			}
		};
	}, []);

	return <div ref={hostRef} className="contents" />;
}
