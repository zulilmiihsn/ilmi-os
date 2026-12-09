'use client';

import { useCallback, useEffect, useState } from 'react';

export interface FullscreenElementLike {
	requestFullscreen?: () => Promise<void> | void;
	webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenDocLike {
	fullscreenElement?: unknown;
	webkitFullscreenElement?: unknown;
	documentElement?: FullscreenElementLike | null;
	exitFullscreen?: () => Promise<void> | void;
	webkitExitFullscreen?: () => Promise<void> | void;
}

function getDefaultDoc(): FullscreenDocLike | null {
	return typeof document !== 'undefined' ? (document as FullscreenDocLike) : null;
}

export function isDocumentFullscreen(doc?: FullscreenDocLike | null): boolean {
	const target = doc === undefined ? getDefaultDoc() : doc;
	if (!target) return false;
	return Boolean(target.fullscreenElement ?? target.webkitFullscreenElement);
}

export async function toggleDocumentFullscreen(doc?: FullscreenDocLike | null): Promise<boolean> {
	const target = doc === undefined ? getDefaultDoc() : doc;
	if (!target) return false;
	const root = target.documentElement;

	try {
		if (isDocumentFullscreen(target)) {
			if (typeof target.exitFullscreen === 'function') {
				await target.exitFullscreen();
				return false;
			}
			if (typeof target.webkitExitFullscreen === 'function') {
				await target.webkitExitFullscreen();
				return false;
			}
			return true;
		}

		if (root && typeof root.requestFullscreen === 'function') {
			await root.requestFullscreen();
			return true;
		}
		if (root && typeof root.webkitRequestFullscreen === 'function') {
			await root.webkitRequestFullscreen();
			return true;
		}
		return false;
	} catch {
		return isDocumentFullscreen(target);
	}
}

export function useFullscreen() {
	const [isFullscreen, setIsFullscreen] = useState(false);

	useEffect(() => {
		if (typeof document === 'undefined') return;
		const sync = () => setIsFullscreen(isDocumentFullscreen(document));
		sync();
		document.addEventListener('fullscreenchange', sync);
		document.addEventListener('webkitfullscreenchange', sync);
		return () => {
			document.removeEventListener('fullscreenchange', sync);
			document.removeEventListener('webkitfullscreenchange', sync);
		};
	}, []);

	const toggleFullscreen = useCallback(async () => {
		const next = await toggleDocumentFullscreen();
		setIsFullscreen(next);
	}, []);

	return { isFullscreen, toggleFullscreen };
}
