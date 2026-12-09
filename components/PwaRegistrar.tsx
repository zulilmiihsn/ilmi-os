'use client';

import { useEffect } from 'react';
import { initPwaInstallListener } from '@/utils/pwaInstall';

function isLocalhost(hostname: string): boolean {
	return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export default function PwaRegistrar() {
	useEffect(() => {
		initPwaInstallListener();
		if (process.env.NODE_ENV !== 'production') return;
		if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
		if (isLocalhost(window.location.hostname)) return;

		const register = () => {
			navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
				// Ignore SW registration failures in restricted/private browsing contexts.
			});
		};

		if (document.readyState === 'complete') {
			register();
			return;
		}
		window.addEventListener('load', register, { once: true });
		return () => window.removeEventListener('load', register);
	}, []);

	return null;
}
