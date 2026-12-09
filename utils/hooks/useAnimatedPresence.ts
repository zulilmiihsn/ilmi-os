'use client';

import { useEffect, useState } from 'react';

function prefersReducedMotion(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Keeps a modal, sheet, or alert mounted long enough to play its exit animation
 * before unmounting. Drops straight to unmount when reduced motion is preferred.
 */
export function useAnimatedPresence(open: boolean, exitMs = 190) {
	const [mounted, setMounted] = useState(open);

	useEffect(() => {
		if (open) {
			setMounted(true);
			return;
		}
		if (!mounted) return;
		if (exitMs <= 0 || prefersReducedMotion()) {
			setMounted(false);
			return;
		}
		const timer = window.setTimeout(() => setMounted(false), exitMs);
		return () => window.clearTimeout(timer);
	}, [open, mounted, exitMs]);

	return {
		mounted: open || mounted,
		exiting: !open && mounted,
	};
}
