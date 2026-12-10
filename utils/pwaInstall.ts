'use client';

import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEventLike extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaInstallElementLike extends HTMLElement {
	showDialog: (forced?: boolean) => void;
	hideDialog?: () => void;
	externalPromptEvent?: BeforeInstallPromptEventLike | null;
	isInstallAvailable?: boolean;
	isUnderStandaloneMode?: boolean;
}

export const PWA_INSTALL_ELEMENT_ID = 'ilmi-pwa-install';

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

// Module-level capture so a prompt fired before Control Center or <pwa-install> mounts is never lost.
let deferredInstallPrompt: BeforeInstallPromptEventLike | null = null;
let listenersBound = false;
let elementModulePromise: Promise<void> | null = null;
const subscribers = new Set<() => void>();

function notifySubscribers() {
	subscribers.forEach(fn => fn());
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEventLike | null {
	return deferredInstallPrompt;
}

export function subscribePwaInstall(listener: () => void): () => void {
	subscribers.add(listener);
	return () => {
		subscribers.delete(listener);
	};
}

export function notifyPwaInstalled(): void {
	deferredInstallPrompt = null;
	notifySubscribers();
}

export function ensurePwaInstallElementLoaded(): Promise<void> {
	if (typeof window === 'undefined') return Promise.resolve();
	if (!elementModulePromise) {
		elementModulePromise = import('@khmyznikov/pwa-install')
			.then(() => undefined)
			.catch(() => {
				elementModulePromise = null;
			});
	}
	return elementModulePromise;
}

function isPwaInstallElement(el: unknown): el is PwaInstallElementLike {
	return Boolean(
		el &&
			typeof el === 'object' &&
			'showDialog' in el &&
			typeof (el as { showDialog?: unknown }).showDialog === 'function'
	);
}

export async function openPwaInstallDialog(
	root: { getElementById: (id: string) => unknown } | null = typeof document !== 'undefined'
		? document
		: null
): Promise<boolean> {
	if (!root) return false;
	await ensurePwaInstallElementLoaded();
	if (typeof customElements !== 'undefined' && typeof customElements.whenDefined === 'function') {
		try {
			await Promise.race([
				customElements.whenDefined('pwa-install'),
				new Promise<void>(resolve => {
					setTimeout(resolve, 1500);
				}),
			]);
		} catch {
			// Ignore customElements race errors in restricted environments.
		}
	}

	const el = root.getElementById(PWA_INSTALL_ELEMENT_ID);
	if (!isPwaInstallElement(el)) return false;
	if (deferredInstallPrompt) {
		el.externalPromptEvent = deferredInstallPrompt;
	}
	el.showDialog(true);
	return true;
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

export type PwaInstallOutcome = 'accepted' | 'dismissed' | 'installed' | 'dialog' | 'manual';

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

		const dialogOpened = await openPwaInstallDialog();
		if (dialogOpened) {
			return { outcome: 'dialog' };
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
