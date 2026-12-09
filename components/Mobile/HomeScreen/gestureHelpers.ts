import { triggerHaptic } from '@/utils/haptic';

const snapAppContainerTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

export function cancelSnapAppContainer(container: HTMLElement | null | undefined): void {
	if (!container) return;
	const timer = snapAppContainerTimers.get(container);
	if (timer !== undefined) {
		clearTimeout(timer);
		snapAppContainerTimers.delete(container);
	}
}

export function applyAppDragTransform(container: HTMLDivElement, swipeUpPx: number): void {
	cancelSnapAppContainer(container);
	const progress = Math.min(100, (swipeUpPx / window.innerHeight) * 100);
	const scale = Math.max(0.76, 1 - progress * 0.0045);
	container.style.transform = `translate3d(0, -${progress}%, 0) scale(${scale})`;
	if (!container.style.borderRadius) {
		container.style.borderRadius = '32px';
	}
	container.style.opacity = progress > 75 ? String(Math.max(0, 1 - (progress - 75) / 25)) : '1';
}

export function snapAppContainerOpen(
	container: HTMLDivElement,
	isAnimatingCloseRef: { current: boolean },
	transition = 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.3s ease'
): void {
	if (isAnimatingCloseRef.current) return;
	cancelSnapAppContainer(container);
	container.style.transition = transition;
	container.style.transform = 'translate3d(0, 0, 0) scale(1)';
	container.style.opacity = '1';
	container.style.borderRadius = '';

	const timer = setTimeout(() => {
		snapAppContainerTimers.delete(container);
		if (container && !isAnimatingCloseRef.current) {
			container.style.transition = '';
			container.style.transform = '';
			container.style.opacity = '';
			container.style.borderRadius = '';
		}
	}, 300);
	snapAppContainerTimers.set(container, timer);
}

const topPanelReleaseTimers = new WeakMap<HTMLDivElement, ReturnType<typeof setTimeout>>();

function getControlCenterBackdrop(panel: HTMLDivElement): HTMLElement | null {
	const prev = panel.previousElementSibling;
	return prev instanceof HTMLElement && prev.dataset.ccBackdrop === 'true' ? prev : null;
}

function setBackdropProgress(el: HTMLElement, progress: number): void {
	// Drive GPU-composited opacity over a constant blur radius (zero per-frame blur re-rasterization).
	const clamped = Math.max(0, Math.min(1, progress));
	const style = el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string };
	if (clamped > 0.01 && (!style.backdropFilter || style.backdropFilter === 'none')) {
		style.webkitBackdropFilter = 'blur(22px) saturate(200%)';
		style.backdropFilter = 'blur(22px) saturate(200%)';
	}
	style.opacity = clamped.toFixed(3);
}

function clearBackdropInline(el: HTMLElement): void {
	const style = el.style as CSSStyleDeclaration & { webkitBackdropFilter?: string };
	style.transition = '';
	style.opacity = '';
	style.visibility = '';
	style.pointerEvents = '';
	style.webkitBackdropFilter = '';
	style.backdropFilter = '';
	style.backgroundColor = '';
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
		const pullDistance = Math.min(280, Math.max(180, window.innerHeight * 0.36));
		const rawProgress = Math.max(0, Math.min(1, clientY / pullDistance));
		const progress = 1 - Math.pow(1 - rawProgress, 1.35);

		backdrop.style.visibility = 'visible';
		backdrop.style.transition = 'none';
		setBackdropProgress(backdrop, progress);
		backdrop.style.pointerEvents = 'auto';

		const offsetY = -32 * (1 - progress);
		const scale = 0.94 + 0.06 * progress;
		panel.style.visibility = 'visible';
		panel.style.transition = 'none';
		panel.style.transform = `translate3d(0, ${offsetY}px, 0) scale(${scale})`;
		panel.style.opacity = String(progress);
		panel.style.pointerEvents = 'auto';
		return;
	}

	const translateY = Math.min(0, clientY - window.innerHeight);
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
			backdrop.style.transition = 'opacity 0.26s cubic-bezier(0.22, 1, 0.36, 1)';
			setBackdropProgress(backdrop, 1);
			backdrop.style.pointerEvents = 'auto';
		}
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
		backdrop.style.transition = 'opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
		setBackdropProgress(backdrop, 0);
		backdrop.style.pointerEvents = 'none';
	}
	panel.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease';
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
	cancelSnapAppContainer(container);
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
	cancelSnapAppContainer(container);
	container.style.transition = '';
	container.style.transform = '';
	container.style.transformOrigin = '';
	container.style.opacity = '';
	container.style.visibility = '';
	container.style.pointerEvents = '';
	container.style.borderRadius = '';
	container.style.willChange = '';
}
