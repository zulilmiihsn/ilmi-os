'use client';

import { useRef, useCallback, useEffect } from 'react';
import { triggerHaptic } from '@/utils/haptic';
import { shouldOpenAppSwitcherOnBottomSwipe } from './appSwitcherState';
import {
	animateAppCloseToIcon,
	applyAppDragTransform,
	cancelSnapAppContainer,
	cancelTopPanelRelease,
	releaseTopPanel,
	resetAppContainerStyles,
	snapAppContainerOpen,
	trackTopPanelPull,
} from './gestureHelpers';

interface UseHomeScreenGesturesProps {
	isDragging: boolean;
	/** Synchronous drag mirror: guards touch handlers against stale React state. */
	isDraggingRef?: { current: boolean };
	isEditing?: boolean;
	isOpening?: boolean;
	currentApp: string | null;
	appToOpen: string | null;
	currentPage: number;
	setCurrentPage: (page: number) => void;
	closeApp: () => void;
	clearAppLaunch: () => void;
	appContainerRef: React.RefObject<HTMLDivElement | null>;
	pagesSliderRef?: React.RefObject<HTMLDivElement | null>;
	notificationCenterRef?: React.RefObject<HTMLDivElement | null>;
	controlCenterRef?: React.RefObject<HTMLDivElement | null>;
	isNotificationCenterOpen?: boolean;
	isControlCenterOpen?: boolean;
	isAppSwitcherOpen?: boolean;
	setIsNotificationCenterOpen?: (open: boolean) => void;
	setIsControlCenterOpen?: (open: boolean) => void;
	onOpenNotificationCenter?: () => void;
	onOpenControlCenter?: () => void;
	onOpenAppSwitcher?: () => void;
}

export function useHomeScreenGestures({
	isDragging,
	isDraggingRef,
	isEditing = false,
	isOpening = false,
	currentApp,
	appToOpen,
	currentPage,
	setCurrentPage,
	closeApp,
	clearAppLaunch,
	appContainerRef,
	pagesSliderRef,
	notificationCenterRef,
	controlCenterRef,
	isNotificationCenterOpen,
	isControlCenterOpen,
	isAppSwitcherOpen,
	setIsNotificationCenterOpen,
	setIsControlCenterOpen,
	onOpenNotificationCenter,
	onOpenControlCenter,
	onOpenAppSwitcher,
}: UseHomeScreenGesturesProps) {
	const isAnimatingCloseRef = useRef(false);
	const bottomPointerStartRef = useRef<{ y: number; time: number } | null>(null);
	const closeAnimationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const suppressClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const lastSnappedContainerRef = useRef<HTMLDivElement | null>(null);
	const pageDragRafRef = useRef<number | null>(null);
	const pendingPagePctRef = useRef<number | null>(null);
	const topPanelRafRef = useRef<number | null>(null);
	const pendingTopPanelRef = useRef<{
		panel: HTMLDivElement | null | undefined;
		cy: number;
	} | null>(null);
	const appDragRafRef = useRef<number | null>(null);
	const pendingAppDragRef = useRef<number | null>(null);
	const isNotificationCenterOpenRef = useRef(Boolean(isNotificationCenterOpen));
	const isControlCenterOpenRef = useRef(Boolean(isControlCenterOpen));
	isNotificationCenterOpenRef.current = Boolean(isNotificationCenterOpen);
	isControlCenterOpenRef.current = Boolean(isControlCenterOpen);

	const latestRef = useRef({
		isDragging,
		isEditing,
		isOpening,
		currentApp,
		appToOpen,
		currentPage,
		setCurrentPage,
		setIsNotificationCenterOpen,
		setIsControlCenterOpen,
		onOpenNotificationCenter,
		onOpenControlCenter,
		isAppSwitcherOpen,
		onOpenAppSwitcher,
	});
	latestRef.current = {
		isDragging,
		isEditing,
		isOpening,
		currentApp,
		appToOpen,
		currentPage,
		setCurrentPage,
		setIsNotificationCenterOpen,
		setIsControlCenterOpen,
		onOpenNotificationCenter,
		onOpenControlCenter,
		isAppSwitcherOpen,
		onOpenAppSwitcher,
	};

	const schedulePageTransform = useCallback(
		(targetPct: number) => {
			pendingPagePctRef.current = targetPct;
			if (pageDragRafRef.current !== null) return;
			pageDragRafRef.current = requestAnimationFrame(() => {
				pageDragRafRef.current = null;
				const pct = pendingPagePctRef.current;
				pendingPagePctRef.current = null;
				if (pct !== null && pagesSliderRef?.current) {
					const el = pagesSliderRef.current;
					el.style.willChange = 'transform';
					el.style.transition = 'none';
					el.style.transform = `translate3d(${pct}%, 0, 0)`;
				}
			});
		},
		[pagesSliderRef]
	);

	const scheduleTopPanelPull = useCallback(
		(panel: HTMLDivElement | null | undefined, cy: number) => {
			pendingTopPanelRef.current = { panel, cy };
			if (topPanelRafRef.current !== null) return;
			topPanelRafRef.current = requestAnimationFrame(() => {
				topPanelRafRef.current = null;
				const next = pendingTopPanelRef.current;
				pendingTopPanelRef.current = null;
				if (next) {
					trackTopPanelPull(next.panel, next.cy);
				}
			});
		},
		[]
	);

	const scheduleAppDrag = useCallback(
		(swipeUpY: number) => {
			pendingAppDragRef.current = swipeUpY;
			if (appDragRafRef.current !== null) return;
			appDragRafRef.current = requestAnimationFrame(() => {
				appDragRafRef.current = null;
				const y = pendingAppDragRef.current;
				pendingAppDragRef.current = null;
				if (y !== null && appContainerRef.current) {
					appContainerRef.current.style.transition = 'none';
					applyAppDragTransform(appContainerRef.current, y);
				}
			});
		},
		[appContainerRef]
	);

	const cancelDragRafs = useCallback(() => {
		if (pageDragRafRef.current !== null) {
			cancelAnimationFrame(pageDragRafRef.current);
			pageDragRafRef.current = null;
		}
		if (topPanelRafRef.current !== null) {
			cancelAnimationFrame(topPanelRafRef.current);
			topPanelRafRef.current = null;
		}
		if (appDragRafRef.current !== null) {
			cancelAnimationFrame(appDragRafRef.current);
			appDragRafRef.current = null;
		}
		pendingPagePctRef.current = null;
		pendingTopPanelRef.current = null;
		pendingAppDragRef.current = null;
	}, []);

	useEffect(() => {
		const nc = notificationCenterRef?.current;
		const cc = controlCenterRef?.current;
		return () => {
			if (pageDragRafRef.current !== null) cancelAnimationFrame(pageDragRafRef.current);
			if (topPanelRafRef.current !== null) cancelAnimationFrame(topPanelRafRef.current);
			if (appDragRafRef.current !== null) cancelAnimationFrame(appDragRafRef.current);
			if (closeAnimationTimeoutRef.current) {
				clearTimeout(closeAnimationTimeoutRef.current);
				closeAnimationTimeoutRef.current = null;
			}
			if (suppressClickTimerRef.current) {
				clearTimeout(suppressClickTimerRef.current);
				suppressClickTimerRef.current = null;
			}
			cancelTopPanelRelease(nc);
			cancelTopPanelRelease(cc);
			cancelSnapAppContainer(lastSnappedContainerRef.current);
			lastSnappedContainerRef.current = null;
		};
	}, [notificationCenterRef, controlCenterRef]);

	const cancelPendingClose = useCallback(() => {
		const hadPendingClose = Boolean(
			closeAnimationTimeoutRef.current || isAnimatingCloseRef.current
		);
		if (closeAnimationTimeoutRef.current) {
			clearTimeout(closeAnimationTimeoutRef.current);
			closeAnimationTimeoutRef.current = null;
		}
		isAnimatingCloseRef.current = false;
		if (hadPendingClose && appContainerRef.current) {
			resetAppContainerStyles(appContainerRef.current);
		}
	}, [appContainerRef]);

	// Direct Close Animation Function with local state reset
	const triggerCloseApp = useCallback(() => {
		if (isAnimatingCloseRef.current) return;
		const container = appContainerRef.current;
		if (!container) {
			closeApp();
			clearAppLaunch();
			return;
		}

		cancelPendingClose();
		isAnimatingCloseRef.current = true;
		triggerHaptic('medium');
		animateAppCloseToIcon(container, currentApp || appToOpen);

		closeAnimationTimeoutRef.current = setTimeout(() => {
			closeAnimationTimeoutRef.current = null;
			// Keep the closing node hidden until React unmounts it; clearing inline
			// transform/opacity synchronously before commit causes a 1-frame flash.
			container.style.visibility = 'hidden';
			closeApp();
			clearAppLaunch();
			isAnimatingCloseRef.current = false;
		}, 350);
	}, [closeApp, clearAppLaunch, cancelPendingClose, appContainerRef, currentApp, appToOpen]);

	const triggerCloseAppRef = useRef(triggerCloseApp);
	triggerCloseAppRef.current = triggerCloseApp;

	// Bottom pointer handlers for Home Indicator (touch uses touch handlers below)
	const handleBottomPointerDown = useCallback(
		(e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			if (isAnimatingCloseRef.current) return;
			if (!(currentApp || appToOpen)) return;

			try {
				(e.target as HTMLElement)?.setPointerCapture?.(e.pointerId);
			} catch {}

			bottomPointerStartRef.current = { y: e.clientY, time: Date.now() };
			if (appContainerRef.current) {
				cancelSnapAppContainer(appContainerRef.current);
				appContainerRef.current.style.transition = 'none';
			}
		},
		[currentApp, appToOpen, appContainerRef]
	);

	const handleBottomPointerMove = useCallback(
		(e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			if (!bottomPointerStartRef.current || isAnimatingCloseRef.current) return;
			if (!(currentApp || appToOpen) || !appContainerRef.current) return;

			const deltaY = bottomPointerStartRef.current.y - e.clientY;
			if (deltaY > 0) {
				applyAppDragTransform(appContainerRef.current, deltaY);
			}
		},
		[currentApp, appToOpen, appContainerRef]
	);

	const handleBottomPointerUp = useCallback(
		(e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			if (!bottomPointerStartRef.current || isAnimatingCloseRef.current) {
				bottomPointerStartRef.current = null;
				return;
			}

			try {
				(e.target as HTMLElement)?.releasePointerCapture?.(e.pointerId);
			} catch {}

			const start = bottomPointerStartRef.current;
			bottomPointerStartRef.current = null;
			const deltaY = start.y - e.clientY;
			const elapsedMs = Math.max(1, Date.now() - start.time);
			const openSwitcher = latestRef.current.onOpenAppSwitcher;

			// Deliberate swipe-up & pause opens App Switcher; quick flick > 25px closes back to icon.
			if (openSwitcher && shouldOpenAppSwitcherOnBottomSwipe({ swipeUpPx: deltaY, elapsedMs })) {
				if (appContainerRef.current) {
					resetAppContainerStyles(appContainerRef.current);
				}
				openSwitcher();
			} else if (deltaY > 25) {
				triggerCloseApp();
			} else if (deltaY > 0 && appContainerRef.current) {
				lastSnappedContainerRef.current = appContainerRef.current;
				snapAppContainerOpen(appContainerRef.current, isAnimatingCloseRef);
			} else if (appContainerRef.current) {
				appContainerRef.current.style.transition = '';
			}
		},
		[triggerCloseApp, appContainerRef]
	);

	const handleBottomPointerCancel = useCallback(
		(e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			bottomPointerStartRef.current = null;
			if (appContainerRef.current && !isAnimatingCloseRef.current) {
				lastSnappedContainerRef.current = appContainerRef.current;
				snapAppContainerOpen(appContainerRef.current, isAnimatingCloseRef, 'transform 0.3s ease');
			}
		},
		[appContainerRef]
	);

	// Touch event refs
	const touchStartRef = useRef<{
		x: number;
		y: number;
		viewportW: number;
		startTime: number;
		isTopSwipe: boolean;
		isTopRight: boolean;
		didTrackTopPanel: boolean;
		isBottomSwipe: boolean;
		isHomeBottomSwipe: boolean;
		isPageSwipe: boolean;
	} | null>(null);
	// A touch that begins on an app icon is an icon interaction
	// (tap, hold, or drag) — never a page swipe — even before the dnd-kit
	// sensor delay elapses and activates the drag guards.
	const iconTouchRef = useRef(false);

	const isDraggingActive = useCallback(
		() => Boolean(isDraggingRef?.current || latestRef.current.isDragging),
		[isDraggingRef]
	);

	const handleTouchStart = useCallback(
		(e: React.TouchEvent) => {
			if (isAnimatingCloseRef.current || latestRef.current.isAppSwitcherOpen) return;
			const touch = e.touches[0];
			if (!touch) return;
			const target = e.target as HTMLElement | null;
			iconTouchRef.current = Boolean(target?.closest?.('[data-app-id]'));
			const isBottomTarget = Boolean(target?.closest?.('.ios-bottom-bar'));
			const isBottom = touch.clientY >= window.innerHeight - 36 || isBottomTarget;
			const isStatusBarTouch = Boolean(target?.closest?.('.ios-statusbar'));
			const isInteractiveButton = Boolean(target?.closest?.('button, [data-app-id]'));
			const isTopSwipe = isStatusBarTouch || (touch.clientY <= 90 && !isInteractiveButton);
			const isTopRight = touch.clientX > window.innerWidth * 0.58;
			const {
				currentApp: activeCurrentApp,
				appToOpen: activeAppToOpen,
				isOpening: activeOpening,
				isEditing: activeEditing,
			} = latestRef.current;
			const isBottomSwipe = Boolean(
				(activeCurrentApp || activeAppToOpen) && !activeOpening && isBottom
			);
			const isHomeBottomSwipe = Boolean(
				!activeCurrentApp &&
					!activeAppToOpen &&
					!activeEditing &&
					!isNotificationCenterOpenRef.current &&
					!isControlCenterOpenRef.current &&
					touch.clientY >= window.innerHeight - 36
			);

			if (isTopSwipe) {
				cancelTopPanelRelease(
					isTopRight ? controlCenterRef?.current : notificationCenterRef?.current
				);
			}

			if (isBottomSwipe && appContainerRef.current) {
				cancelSnapAppContainer(appContainerRef.current);
			}

			touchStartRef.current = {
				x: touch.clientX,
				y: touch.clientY,
				viewportW: Math.max(1, window.innerWidth),
				startTime: Date.now(),
				isBottomSwipe,
				isHomeBottomSwipe,
				isTopSwipe,
				isTopRight,
				didTrackTopPanel: false,
				isPageSwipe: false,
			};
		},
		[appContainerRef, controlCenterRef, notificationCenterRef]
	);

	const handleTouchMove = useCallback(
		(e: React.TouchEvent) => {
			if (isAnimatingCloseRef.current || isDraggingActive() || !touchStartRef.current) return;

			const touch = touchStartRef.current;
			const moveTouch = e.touches[0];
			if (!moveTouch) return;
			const cx = moveTouch.clientX;
			const cy = moveTouch.clientY;
			const deltaX = cx - touch.x;
			const deltaY = cy - touch.y; // Positive when pulled DOWN

			// Top Swipe Down Real-Time Panel Tracking (VSync-coalesced)
			if (touch.isTopSwipe && deltaY > 0) {
				touch.didTrackTopPanel = true;
				scheduleTopPanelPull(
					touch.isTopRight ? controlCenterRef?.current : notificationCenterRef?.current,
					cy
				);
				return;
			}

			// Close App Swipe Logic (VSync-coalesced)
			if (touch.isBottomSwipe && appContainerRef.current) {
				const swipeUpY = touch.y - cy;
				if (swipeUpY > 0) {
					scheduleAppDrag(swipeUpY);
				}
				return;
			}

			if (touch.isHomeBottomSwipe && touch.y - cy > Math.abs(deltaX)) {
				return;
			}

			const {
				currentApp: activeCurrentApp,
				appToOpen: activeAppToOpen,
				isEditing: activeEditing,
				currentPage: activePage,
			} = latestRef.current;

			// Home Screen Horizontal Page Tracking with Edge Rubber-Banding.
			// Outside edit mode, swiping horizontally from anywhere (including over icons)
			// smoothly slides pages like real iOS. Inside edit mode, icon touches drag icons.
			if (
				!activeCurrentApp &&
				!activeAppToOpen &&
				(!activeEditing || !iconTouchRef.current) &&
				!touch.isTopSwipe &&
				!isNotificationCenterOpenRef.current &&
				!isControlCenterOpenRef.current &&
				pagesSliderRef?.current
			) {
				if (!touch.isPageSwipe && Math.abs(deltaX) > 6 && Math.abs(deltaX) > Math.abs(deltaY)) {
					touch.isPageSwipe = true;
				}
				if (touch.isPageSwipe) {
					const atStartEdge = activePage === 0 && deltaX > 0;
					const atEndEdge = activePage === 1 && deltaX < 0;
					const effectiveDx = atStartEdge || atEndEdge ? deltaX * 0.28 : deltaX;
					// Slider width is 200vw (2 * viewportW), so 1 page = 50%.
					const targetPct = -activePage * 50 + (effectiveDx / touch.viewportW) * 50;
					schedulePageTransform(targetPct);
				}
			}
		},
		[
			appContainerRef,
			controlCenterRef,
			isDraggingActive,
			notificationCenterRef,
			pagesSliderRef,
			scheduleAppDrag,
			schedulePageTransform,
			scheduleTopPanelPull,
		]
	);

	const handleTouchEnd = useCallback(
		(e: React.TouchEvent) => {
			cancelDragRafs();
			const startedOnIcon = iconTouchRef.current;
			iconTouchRef.current = false;
			const {
				currentApp: activeCurrentApp,
				appToOpen: activeAppToOpen,
				isEditing: activeEditing,
				currentPage: activePage,
				setCurrentPage: setPage,
				setIsControlCenterOpen: setControlCenterOpen,
				setIsNotificationCenterOpen: setNotificationCenterOpen,
				onOpenControlCenter: openControlCenter,
				onOpenNotificationCenter: openNotificationCenter,
			} = latestRef.current;

			if (isDraggingActive() || !touchStartRef.current || isAnimatingCloseRef.current) {
				if (pagesSliderRef?.current) {
					pagesSliderRef.current.style.transition = '';
					pagesSliderRef.current.style.transform = `translate3d(-${activePage * 50}%, 0, 0)`;
				}
				touchStartRef.current = null;
				return;
			}

			const touch = touchStartRef.current;
			touchStartRef.current = null;

			const endTouch = e.changedTouches[0];
			if (!endTouch) return;
			const deltaX = endTouch.clientX - touch.x;
			const deltaY = endTouch.clientY - touch.y; // Positive when pulled down
			const elapsed = Math.max(1, Date.now() - touch.startTime);

			// Top Swipe Down Release (Snaps Open or Snaps Back)
			if (touch.isTopSwipe) {
				const verticalVelocity = deltaY / elapsed;
				const isDeliberateSwipe =
					(deltaY >= 50 || (deltaY >= 30 && verticalVelocity > 0.25)) && deltaY > Math.abs(deltaX);
				if (isDeliberateSwipe || touch.didTrackTopPanel) {
					if (touch.isTopRight) {
						if (isDeliberateSwipe) {
							isControlCenterOpenRef.current = true;
							isNotificationCenterOpenRef.current = false;
							setControlCenterOpen?.(true);
							setNotificationCenterOpen?.(false);
							openControlCenter?.();
						} else {
							isControlCenterOpenRef.current = false;
							setControlCenterOpen?.(false);
						}
						releaseTopPanel(
							controlCenterRef?.current,
							isDeliberateSwipe,
							() => isControlCenterOpenRef.current
						);
					} else {
						if (isDeliberateSwipe) {
							isNotificationCenterOpenRef.current = true;
							isControlCenterOpenRef.current = false;
							setNotificationCenterOpen?.(true);
							setControlCenterOpen?.(false);
							openNotificationCenter?.();
						} else {
							isNotificationCenterOpenRef.current = false;
							setNotificationCenterOpen?.(false);
						}
						releaseTopPanel(
							notificationCenterRef?.current,
							isDeliberateSwipe,
							() => isNotificationCenterOpenRef.current
						);
					}
				}
				return;
			}

			// Home Screen Bottom-Edge Upward Swipe opens App Switcher
			if (touch.isHomeBottomSwipe) {
				const swipeUpDistance = touch.y - endTouch.clientY;
				if (swipeUpDistance >= 48 && Math.abs(deltaX) < 40) {
					latestRef.current.onOpenAppSwitcher?.();
					return;
				}
			}

			// Page Swipe Logic (when on home screen). Outside edit mode, horizontal
			// swipes work from anywhere; inside edit mode, icon touches belong to drag.
			if (!activeCurrentApp && !activeAppToOpen && (!activeEditing || !startedOnIcon)) {
				const horizontalVelocity = Math.abs(deltaX) / elapsed;
				const SWIPE_THRESHOLD = touch.viewportW * 0.25;
				const isFastFlick = Math.abs(deltaX) > 25 && horizontalVelocity > 0.25;
				let nextPage = activePage;
				if ((deltaX < -SWIPE_THRESHOLD || (deltaX < 0 && isFastFlick)) && activePage < 1) {
					nextPage = 1;
				} else if ((deltaX > SWIPE_THRESHOLD || (deltaX > 0 && isFastFlick)) && activePage > 0) {
					nextPage = 0;
				}
				if (pagesSliderRef?.current && touch.isPageSwipe) {
					const durationMs = isFastFlick ? 260 : 340;
					pagesSliderRef.current.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
					pagesSliderRef.current.style.transform = `translate3d(-${nextPage * 50}%, 0, 0)`;
				}
				if (nextPage !== activePage) {
					setPage(nextPage);
				}
			}

			// Close App / App Switcher Swipe Logic (Swiping UP from bottom)
			const activeApp = activeCurrentApp || activeAppToOpen;
			if (
				!isAnimatingCloseRef.current &&
				touch.isBottomSwipe &&
				activeApp &&
				appContainerRef.current
			) {
				const swipeUpDistance = touch.y - endTouch.clientY; // Positive when swiped UP
				const openSwitcher = latestRef.current.onOpenAppSwitcher;
				if (
					openSwitcher &&
					shouldOpenAppSwitcherOnBottomSwipe({ swipeUpPx: swipeUpDistance, elapsedMs: elapsed })
				) {
					resetAppContainerStyles(appContainerRef.current);
					openSwitcher();
				} else if (swipeUpDistance > 25) {
					triggerCloseAppRef.current();
				} else {
					lastSnappedContainerRef.current = appContainerRef.current;
					snapAppContainerOpen(appContainerRef.current, isAnimatingCloseRef);
				}
			}
		},
		[
			appContainerRef,
			cancelDragRafs,
			controlCenterRef,
			isDraggingActive,
			notificationCenterRef,
			pagesSliderRef,
		]
	);

	// Mouse-drag page swiping (outside edit mode) so sliding pages on desktop
	// browsers works fluidly without accidentally triggering icon jiggle mode.
	const mouseSwipeRef = useRef<{
		x: number;
		y: number;
		viewportW: number;
		startTime: number;
		isSwiping: boolean;
	} | null>(null);
	const suppressClickRef = useRef(false);

	const handleHomePointerDown = (e: React.PointerEvent) => {
		if (e.pointerType !== 'mouse' || e.button !== 0) return;
		if (isEditing || isDraggingActive() || currentApp || appToOpen) return;
		if (isNotificationCenterOpen || isControlCenterOpen || isAppSwitcherOpen) return;
		const target = e.target as HTMLElement | null;
		if (target?.closest?.('.ios-statusbar, .ios-dock')) return;
		mouseSwipeRef.current = {
			x: e.clientX,
			y: e.clientY,
			viewportW: Math.max(1, window.innerWidth),
			startTime: Date.now(),
			isSwiping: false,
		};
	};

	const handleHomePointerMove = (e: React.PointerEvent) => {
		if (e.pointerType !== 'mouse' || !mouseSwipeRef.current) return;
		if (isEditing || isDraggingActive()) {
			mouseSwipeRef.current = null;
			return;
		}
		const rec = mouseSwipeRef.current;
		const dx = e.clientX - rec.x;
		const dy = e.clientY - rec.y;
		if (!rec.isSwiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
			rec.isSwiping = true;
			suppressClickRef.current = true;
		}
		if (rec.isSwiping && pagesSliderRef?.current) {
			const atStartEdge = currentPage === 0 && dx > 0;
			const atEndEdge = currentPage === 1 && dx < 0;
			const effectiveDx = atStartEdge || atEndEdge ? dx * 0.28 : dx;
			schedulePageTransform(-currentPage * 50 + (effectiveDx / rec.viewportW) * 50);
		}
	};

	const finishMouseSwipe = (clientX: number | null) => {
		cancelDragRafs();
		const rec = mouseSwipeRef.current;
		mouseSwipeRef.current = null;
		if (!rec || !rec.isSwiping) return;
		const dx = clientX !== null ? clientX - rec.x : 0;
		const elapsed = Math.max(1, Date.now() - rec.startTime);
		const velocity = Math.abs(dx) / elapsed;
		const threshold = rec.viewportW * 0.22;
		const isFlick = Math.abs(dx) > 25 && velocity > 0.25;
		let nextPage = currentPage;
		if ((dx < -threshold || (dx < 0 && isFlick)) && currentPage < 1) nextPage = 1;
		else if ((dx > threshold || (dx > 0 && isFlick)) && currentPage > 0) nextPage = 0;

		if (pagesSliderRef?.current) {
			const durationMs = isFlick ? 260 : 340;
			pagesSliderRef.current.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
			pagesSliderRef.current.style.transform = `translate3d(-${nextPage * 50}%, 0, 0)`;
		}
		if (nextPage !== currentPage) setCurrentPage(nextPage);
		if (suppressClickTimerRef.current) {
			clearTimeout(suppressClickTimerRef.current);
		}
		suppressClickTimerRef.current = setTimeout(() => {
			suppressClickTimerRef.current = null;
			suppressClickRef.current = false;
		}, 60);
	};

	const handleHomePointerUp = (e: React.PointerEvent) => {
		if (e.pointerType !== 'mouse') return;
		finishMouseSwipe(e.clientX);
	};

	const handleHomePointerCancel = (e: React.PointerEvent) => {
		if (e.pointerType !== 'mouse') return;
		finishMouseSwipe(null);
	};

	const handleHomeClickCapture = (e: React.MouseEvent) => {
		if (suppressClickRef.current) {
			suppressClickRef.current = false;
			e.preventDefault();
			e.stopPropagation();
		}
	};

	// A cancelled touch carries no usable coordinates: drop the gesture
	// start so a later touch cannot reuse stale tracking state.
	const handleTouchCancel = useCallback(() => {
		cancelDragRafs();
		const prevTouch = touchStartRef.current;
		touchStartRef.current = null;
		iconTouchRef.current = false;
		if (prevTouch?.isTopSwipe && prevTouch.didTrackTopPanel) {
			if (prevTouch.isTopRight) {
				const isOpen = isControlCenterOpenRef.current;
				releaseTopPanel(controlCenterRef?.current, isOpen, () => isControlCenterOpenRef.current);
			} else {
				const isOpen = isNotificationCenterOpenRef.current;
				releaseTopPanel(
					notificationCenterRef?.current,
					isOpen,
					() => isNotificationCenterOpenRef.current
				);
			}
		}
		if (prevTouch?.isBottomSwipe && appContainerRef.current && !isAnimatingCloseRef.current) {
			lastSnappedContainerRef.current = appContainerRef.current;
			snapAppContainerOpen(appContainerRef.current, isAnimatingCloseRef, 'transform 0.3s ease');
		}
		if (pagesSliderRef?.current) {
			pagesSliderRef.current.style.transition = '';
			pagesSliderRef.current.style.transform = `translate3d(-${currentPage * 50}%, 0, 0)`;
		}
	}, [
		appContainerRef,
		cancelDragRafs,
		controlCenterRef,
		currentPage,
		notificationCenterRef,
		pagesSliderRef,
	]);

	return {
		handleTouchStart,
		handleTouchMove,
		handleTouchEnd,
		handleTouchCancel,
		handleHomePointerDown,
		handleHomePointerMove,
		handleHomePointerUp,
		handleHomePointerCancel,
		handleHomeClickCapture,
		handleBottomPointerDown,
		handleBottomPointerMove,
		handleBottomPointerUp,
		handleBottomPointerCancel,
		triggerCloseApp,
		cancelPendingClose,
	};
}
