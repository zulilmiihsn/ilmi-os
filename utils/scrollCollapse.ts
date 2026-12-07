/**
 * Pure scroll-direction hysteresis for iOS 26/27 Liquid Glass morphing tab bars.
 * Collapses smoothly when scrolling down past the top buffer and expands immediately
 * on upward scroll or near the top of the scroll container.
 */
export function nextTabBarCollapsed(
	prevCollapsed: boolean,
	scrollTop: number,
	lastScrollTop: number
): boolean {
	if (!Number.isFinite(scrollTop) || scrollTop <= 16) return false;
	const delta = scrollTop - (Number.isFinite(lastScrollTop) ? lastScrollTop : 0);
	if (delta > 10 && scrollTop > 36) return true;
	if (delta < -8) return false;
	return prevCollapsed;
}
