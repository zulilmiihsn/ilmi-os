'use client';

import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEventLike extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface NavigatorWithStandalone extends Navigator {
	standalone?: boolean;
}

export function isStandaloneDisplay(
	win?: Pick<Window, 'matchMedia' | 'navigator'> | null
): boolean {
	const target = win === undefined ? (typeof window !== 'undefined' ? window : null) : win;
	if (!target) return false;
	const nav = target.navigator as NavigatorWithStandalone | undefined;
	if (nav?.standalone === true) return true;
	if (typeof target.matchMedia !== 'function') return false;
	return (
		target.matchMedia('(display-mode: standalone)').matches ||
		target.matchMedia('(display-mode: fullscreen)').matches
	);
}

export function isIosDevice(userAgent?: string): boolean {
	const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
	return /iPad|iPhone|iPod/i.test(ua);
}

export function getManualInstallHint(userAgent?: string): string {
	return isIosDevice(userAgent)
		? 'Tap Share, then "Add to Home Screen".'
		: 'Open browser menu, then select "Install app".';
}

// Module-level capture so a prompt fired before Control Center mounts is never lost.
let deferredInstallPrompt: BeforeInstallPromptEventLike | null = null;
let listenersBound = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
	subscribers.forEach(fn => fn());
}

function bindGlobalListeners() {
	if (listenersBound || typeof window === 'undefined') return;
	listenersBound = true;

	window.addEventListener('beforeinstallprompt', event => {
		const promptEvent = event as BeforeInstallPromptEventLike;
		if (typeof promptEvent.prompt !== 'function') return;
		event.preventDefault();
		deferredInstallPrompt = promptEvent;
		notifySubscribers();
	});

	window.addEventListener('appinstalled', () => {
		deferredInstallPrompt = null;
		notifySubscribers();
	});
}

export function initPwaInstallListener(): void {
	bindGlobalListeners();
}

export type PwaInstallOutcome = 'accepted' | 'dismissed' | 'installed' | 'manual';

export function usePwaInstall() {
	const [isInstalled, setIsInstalled] = useState(false);
	const [canPrompt, setCanPrompt] = useState(false);

	useEffect(() => {
		bindGlobalListeners();
		const sync = () => {
			setIsInstalled(isStandaloneDisplay());
			setCanPrompt(deferredInstallPrompt !== null);
		};
		sync();
		subscribers.add(sync);

		const mql =
			typeof window !== 'undefined' && typeof window.matchMedia === 'function'
				? window.matchMedia('(display-mode: standalone)')
				: null;
		mql?.addEventListener?.('change', sync);

		return () => {
			subscribers.delete(sync);
			mql?.removeEventListener?.('change', sync);
		};
	}, []);

	const installApp = useCallback(async (): Promise<{
		outcome: PwaInstallOutcome;
		hint?: string;
	}> => {
		if (isStandaloneDisplay()) {
			setIsInstalled(true);
			return { outcome: 'installed' };
		}

		const promptEvent = deferredInstallPrompt;
		if (!promptEvent) {
			return { outcome: 'manual', hint: getManualInstallHint() };
		}

		try {
			await promptEvent.prompt();
			const choice = await promptEvent.userChoice;
			deferredInstallPrompt = null;
			notifySubscribers();
			if (choice.outcome === 'accepted') {
				setIsInstalled(true);
				return { outcome: 'accepted' };
			}
			return { outcome: 'dismissed' };
		} catch {
			deferredInstallPrompt = null;
			notifySubscribers();
			return { outcome: 'manual', hint: getManualInstallHint() };
		}
	}, []);

	return { isInstalled, canPrompt, installApp };
}
