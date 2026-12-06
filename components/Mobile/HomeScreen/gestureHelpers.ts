import { triggerHaptic } from '../../../utils/haptic';

export function applyAppDragTransform(container: HTMLDivElement, swipeUpPx: number): void {
	const progress = Math.min(100, (swipeUpPx / window.innerHeight) * 100);
	const scale = Math.max(0.76, 1 - progress * 0.0045);
	container.style.transform = `translate3d(0, -${progress}%, 0) scale(${scale})`;
	container.style.borderRadius = `${Math.min(44, progress * 1.4)}px`;
	container.style.opacity = progress > 75 ? String(Math.max(0, 1 - (progress - 75) / 25)) : '1';
}

export function snapAppContainerOpen(
	container: HTMLDivElement,
	isAnimatingCloseRef: { current: boolean },
	transition = 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.3s ease'
): void {
	container.style.transition = transition;
	container.style.transform = 'translate3d(0, 0, 0) scale(1)';
	container.style.opacity = '1';
	container.style.borderRadius = '';

	setTimeout(() => {
		if (container && !isAnimatingCloseRef.current) {
			container.style.transition = '';
			container.style.transform = '';
			container.style.opacity = '';
			container.style.borderRadius = '';
		}
	}, 300);
}

const topPanelReleaseTimers = new WeakMap<HTMLDivElement, ReturnType<typeof setTimeout>>();

function getControlCenterBackdrop(panel: HTMLDivElement): HTMLElement | null {
	const prev = panel.previousElementSibling;
	return prev instanceof HTMLElement && prev.dataset.ccBackdrop === 'true' ? prev : null;
}

function setBackdropProgress(el: HTMLElement, progress: number): void {
	const clamped = Math.max(0, Math.min(1, progress));
	// Quantize to 2px blur steps so Chromium reuses cached blur passes instead of
	// recompiling a new Gaussian kernel every 0.1px during finger drag.
	const blurPx = clamped > 0.02 ? Math.max(2, Math.round(clamped * 16) * 2) : 0;
	const satPct = 100 + Math.round(clamped * 8) * 10;
	const value = blurPx > 0 ? `blur(${blurPx}px) saturate(${satPct}%)` : 'none';
	if (el.dataset.lastFilter !== value) {
		el.dataset.lastFilter = value;
		el.style.backdropFilter = value;
		(el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter =
			value;
	}
	const bg = `rgba(12, 12, 18, ${(0.34 * clamped).toFixed(2)})`;
	if (el.style.backgroundColor !== bg) {
		el.style.backgroundColor = bg;
	}
}

function clearBackdropInline(el: HTMLElement): void {
	delete el.dataset.lastFilter;
	el.style.transition = '';
	el.style.opacity = '';
	el.style.visibility = '';
	el.style.pointerEvents = '';
	el.style.backdropFilter = '';
	(el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string }).webkitBackdropFilter = '';
	el.style.backgroundColor = '';
}

export function findAppIconElement(appId: string): HTMLElement | null {
	const icons = document.querySelectorAll<HTMLElement>('[data-app-id]');
	for (const el of icons) {
		if (el.getAttribute('data-app-id') === appId) {
			return el;
		}
	}
	return null;
}

export function cancelTopPanelRelease(panel: HTMLDivElement | null | undefined): void {
	if (!panel) return;
	const timer = topPanelReleaseTimers.get(panel);
	if (timer !== undefined) {
		clearTimeout(timer);
		topPanelReleaseTimers.delete(panel);
	}
}

export function trackTopPanelPull(panel: HTMLDivElement | null | undefined, clientY: number): void {
	if (!panel) return;
	cancelTopPanelRelease(panel);
	const backdrop = getControlCenterBackdrop(panel);
	if (backdrop) {
		// Authentic iOS 18 Control Center: true progressive lens blur (0px -> 32px) synced to finger,
		// avoiding double-exposure ghosting from semi-transparent full-blur layers.
		const pullDistance = Math.min(280, Math.max(180, window.innerHeight * 0.36));
		const rawProgress = Math.max(0, Math.min(1, clientY / pullDistance));
		const progress = 1 - Math.pow(1 - rawProgress, 1.35);

		backdrop.style.visibility = 'visible';
		backdrop.style.transition = 'none';
		backdrop.style.opacity = '1';
		setBackdropProgress(backdrop, progress);
		backdrop.style.pointerEvents = 'auto';

		const offsetY = -32 * (1 - progress);
		const scale = 0.94 + 0.06 * progress;
		panel.style.contentVisibility = 'visible';
		panel.style.visibility = 'visible';
		panel.style.transition = 'none';
		panel.style.transform = `translate3d(0, ${offsetY}px, 0) scale(${scale})`;
		panel.style.opacity = String(progress);
		panel.style.pointerEvents = 'auto';
		return;
	}

	const translateY = Math.min(0, clientY - window.innerHeight);
	panel.style.contentVisibility = 'visible';
	panel.style.visibility = 'visible';
	panel.style.transition = 'none';
	panel.style.transform = `translate3d(0, ${translateY}px, 0)`;
	panel.style.opacity = '1';
	panel.style.pointerEvents = 'auto';
}

export function releaseTopPanel(
	panel: HTMLDivElement | null | undefined,
	open: boolean,
	isPanelCurrentlyOpen?: () => boolean
): void {
	cancelTopPanelRelease(panel);
	if (!panel) return;
	const backdrop = getControlCenterBackdrop(panel);

	if (open) {
		triggerHaptic('light');
		if (backdrop) {
			backdrop.style.visibility = 'visible';
			backdrop.style.opacity = '1';
			backdrop.style.transition =
				'backdrop-filter 0.3s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.28s ease';
			setBackdropProgress(backdrop, 1);
			backdrop.style.pointerEvents = 'auto';
		}
		panel.style.contentVisibility = 'visible';
		panel.style.visibility = 'visible';
		panel.style.transition =
			'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
		panel.style.transform = backdrop ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, 0%, 0)';
		panel.style.opacity = '1';
		panel.style.pointerEvents = 'auto';
		const timer = setTimeout(() => {
			topPanelReleaseTimers.delete(panel);
			const stillOpen = isPanelCurrentlyOpen
				? isPanelCurrentlyOpen()
				: panel.getAttribute('aria-hidden') !== 'true';
			if (!stillOpen) return;
			panel.style.contentVisibility = '';
			panel.style.transition = '';
			panel.style.transform = '';
			panel.style.opacity = '';
			panel.style.visibility = '';
			panel.style.pointerEvents = '';
			if (backdrop) clearBackdropInline(backdrop);
		}, 350);
		topPanelReleaseTimers.set(panel, timer);
		return;
	}

	if (backdrop) {
		backdrop.style.transition =
			'backdrop-filter 0.28s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.26s ease, opacity 0.26s ease';
		setBackdropProgress(backdrop, 0);
		backdrop.style.opacity = '0';
		backdrop.style.pointerEvents = 'none';
	}
	panel.style.transition =
		'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease';
	panel.style.transform = backdrop
		? 'translate3d(0, -32px, 0) scale(0.94)'
		: 'translate3d(0, -100%, 0)';
	panel.style.opacity = '0';
	panel.style.pointerEvents = 'none';
	const timer = setTimeout(() => {
		topPanelReleaseTimers.delete(panel);
		const stillClosed = isPanelCurrentlyOpen
			? !isPanelCurrentlyOpen()
			: panel.getAttribute('aria-hidden') === 'true';
		if (!stillClosed) return;
		panel.style.contentVisibility = '';
		panel.style.transition = '';
		panel.style.transform = backdrop ? '' : 'translate3d(0, -100%, 0)';
		panel.style.opacity = backdrop ? '' : '0';
		panel.style.visibility = backdrop ? '' : 'hidden';
		panel.style.pointerEvents = backdrop ? '' : 'none';
		if (backdrop) {
			clearBackdropInline(backdrop);
		}
	}, 300);
	topPanelReleaseTimers.set(panel, timer);
}

export function animateAppCloseToIcon(container: HTMLDivElement, activeApp: string | null): void {
	container.style.pointerEvents = 'none';
	container.style.willChange = 'transform, opacity';
	container.style.transition =
		'transform 0.34s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.28s cubic-bezier(0.7, 0, 1, 1)';
	// iOS zooms the app back into its icon. Fall back to the generic
	// shrink-and-fade when the icon rect is unavailable.
	const icon = activeApp ? findAppIconElement(activeApp) : null;
	if (icon) {
		const rect = icon.getBoundingClientRect();
		const scale = rect.width / window.innerWidth;
		container.style.transformOrigin = '0 0';
		container.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0) scale(${scale})`;
		container.style.borderRadius = '110px';
	} else {
		container.style.transform = 'translate3d(0, 80%, 0) scale(0.7)';
	}
	container.style.opacity = '0';
}

export function resetAppContainerStyles(container: HTMLDivElement): void {
	container.style.transition = '';
	container.style.transform = '';
	container.style.transformOrigin = '';
	container.style.opacity = '';
	container.style.pointerEvents = '';
	container.style.borderRadius = '';
	container.style.willChange = '';
}
