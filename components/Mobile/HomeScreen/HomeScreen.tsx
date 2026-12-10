'use client';

import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { DndContext, DragOverlay, MeasuringStrategy } from '@dnd-kit/core';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import LockScreen, { consumeBootAutoLock } from '@/components/Desktop/LockScreen';
import { useAppsStore } from '@/stores/apps';
import { isIosApp } from '@/types';
import { useSettingsStore } from '@/stores/settings';
import {
	getAppComponent,
	IOS_IDLE_PRELOAD_ORDER,
	scheduleIdleAppPreload,
} from '@/utils/appComponents';
import { triggerHaptic } from '@/utils/haptic';
import HomeScreenDock from './HomeScreenDock';
import HomeScreenPagination from './HomeScreenPagination';
import HomeScreenPages, { DragOverlayAppIcon } from './HomeScreenPages';
import HomeScreenOverlays from './HomeScreenOverlays';
import HomeScreenHeader from './HomeScreenHeader';
import { DragAutoScroller } from './DragAutoScroller';
import { useHomeScreenGestures } from './useHomeScreenGestures';
import { useEmptyBackgroundPress } from './useEmptyBackgroundPress';
import { useAppLauncher } from './useAppLauncher';
import { useHomeScreenDnd } from './useHomeScreenDnd';
import { computeDockItems, computePageItems, getStatusBarColors } from './homeScreenLayout';
import { pushRecentApp, removeRecentApp } from './appSwitcherState';
import { resetAppContainerStyles } from './gestureHelpers';

function HomeScreen() {
	const allApps = useAppsStore(state => state.apps);
	const wallpaper = useSettingsStore(state => state.wallpaper);
	const darkMode = useSettingsStore(state => state.darkMode);

	const iosAppPositions = useAppsStore(state => state.iosAppPositions);
	const launchApp = useAppsStore(state => state.launchApp);
	const closeApp = useAppsStore(state => state.closeApp);
	const reorderIosApps = useAppsStore(state => state.reorderIosApps);

	const apps = useMemo(() => allApps.filter(isIosApp), [allApps]);

	// O(1) lookup map for render functions only (doesn't affect state sync)
	const appsMap = useMemo(() => new Map(apps.map(app => [app.id, app])), [apps]);

	useEffect(() => scheduleIdleAppPreload(IOS_IDLE_PRELOAD_ORDER), []);

	// iOS-style edit (jiggle) mode: entered on drag start, left via Done,
	// home indicator, app launch, or Escape.
	const [isEditing, setIsEditing] = useState(false);

	// Derive the committed order in the drop's render. Syncing a second copy
	// in an effect lets dnd-kit clear its transforms against the old order,
	// making neighbours jump back before the new order is rendered.
	const page0Items = useMemo(
		() => computePageItems(0, iosAppPositions, apps),
		[iosAppPositions, apps]
	);
	const page1Items = useMemo(
		() => computePageItems(1, iosAppPositions, apps),
		[iosAppPositions, apps]
	);
	const dockItemIds = useMemo(() => computeDockItems(iosAppPositions), [iosAppPositions]);

	const appContainerRef = useRef<HTMLDivElement>(null);
	const pagesSliderRef = useRef<HTMLDivElement>(null);
	const wallpaperRef = useRef<HTMLDivElement>(null);
	const [currentPage, setCurrentPage] = useState(0);

	const {
		activeId,
		isDragging,
		dragActiveRef,
		sensors,
		pageAwareCollisionDetection,
		handleDragStart,
		handleDragOver,
		handleDragEnd,
		handleDragCancel,
	} = useHomeScreenDnd({
		iosAppPositions,
		page0Items,
		page1Items,
		dockItemIds,
		currentPage,
		isEditing,
		sliderRef: pagesSliderRef,
		reorderIosApps,
		setIsEditing,
	});

	// Notification Center, Control Center, App Switcher, and Lock Screen overlays
	const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
	const [isControlCenterOpen, setIsControlCenterOpen] = useState(false);
	const [isAppSwitcherOpen, setIsAppSwitcherOpen] = useState(false);
	const [recentAppIds, setRecentAppIds] = useState<string[]>([]);
	const [isLocked, setIsLocked] = useState<boolean>(() => consumeBootAutoLock());
	const notificationCenterRef = useRef<HTMLDivElement>(null);
	const controlCenterRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const checkBootLock = () => {
			if (consumeBootAutoLock()) setIsLocked(true);
		};
		checkBootLock();
		const unsubscribeHydration = useSettingsStore.persist.onFinishHydration(checkBootLock);
		const onLockScreen = () => {
			setIsNotificationCenterOpen(false);
			setIsControlCenterOpen(false);
			setIsAppSwitcherOpen(false);
			setIsLocked(true);
		};
		window.addEventListener('ilmi:lock-screen', onLockScreen);
		return () => {
			unsubscribeHydration();
			window.removeEventListener('ilmi:lock-screen', onLockScreen);
		};
	}, []);

	const handleOpenNotificationCenter = useCallback(() => {
		triggerHaptic('light');
		setIsNotificationCenterOpen(true);
		setIsControlCenterOpen(false);
		setIsAppSwitcherOpen(false);
	}, []);

	const handleOpenControlCenter = useCallback(() => {
		triggerHaptic('light');
		setIsControlCenterOpen(true);
		setIsNotificationCenterOpen(false);
		setIsAppSwitcherOpen(false);
	}, []);

	const handleCloseNotificationCenter = useCallback(() => {
		setIsNotificationCenterOpen(false);
	}, []);

	const handleCloseControlCenter = useCallback(() => {
		setIsControlCenterOpen(false);
	}, []);

	const handleAutoScrollPage = useCallback((dir: 'next' | 'prev') => {
		setCurrentPage(prev => {
			if (dir === 'next' && prev < 1) return 1;
			if (dir === 'prev' && prev > 0) return 0;
			return prev;
		});
	}, []);

	const handlePreventDrag = useCallback((e: React.DragEvent) => {
		e.preventDefault();
	}, []);

	const cancelPendingCloseRef = useRef<() => void>(() => {});
	const { currentApp, clearAppLaunch, appToOpen, isOpening, appOpenOrigin, handleAppClick } =
		useAppLauncher({
			isDragging,
			launchApp,
			setIsEditing,
			cancelPendingCloseRef,
		});

	const activeLaunchedApp = currentApp || appToOpen;
	useEffect(() => {
		if (!activeLaunchedApp) return;
		setRecentAppIds(prev => pushRecentApp(prev, activeLaunchedApp));
	}, [activeLaunchedApp]);

	const handleOpenAppSwitcher = useCallback(() => {
		triggerHaptic('medium');
		setIsNotificationCenterOpen(false);
		setIsControlCenterOpen(false);
		setIsEditing(false);
		const active = currentApp || appToOpen;
		if (active) {
			setRecentAppIds(prev => pushRecentApp(prev, active));
			clearAppLaunch();
			if (appContainerRef.current) {
				resetAppContainerStyles(appContainerRef.current);
			}
		}
		setIsAppSwitcherOpen(true);
	}, [currentApp, appToOpen, clearAppLaunch]);

	const handleCloseAppSwitcher = useCallback(() => {
		setIsAppSwitcherOpen(false);
	}, []);

	const handleSelectSwitcherApp = useCallback(
		(appId: string) => {
			setIsAppSwitcherOpen(false);
			handleAppClick(appId);
		},
		[handleAppClick]
	);

	const handleQuitSwitcherApp = useCallback(
		(appId: string) => {
			setRecentAppIds(prev => {
				const next = removeRecentApp(prev, appId);
				if (next.length === 0) {
					setIsAppSwitcherOpen(false);
				}
				return next;
			});
			closeApp(appId);
			if (appId === currentApp || appId === appToOpen) {
				clearAppLaunch();
			}
		},
		[closeApp, currentApp, appToOpen, clearAppLaunch]
	);

	const handleQuitAllSwitcherApps = useCallback(() => {
		recentAppIds.forEach(id => closeApp(id));
		setRecentAppIds([]);
		clearAppLaunch();
		setIsAppSwitcherOpen(false);
	}, [recentAppIds, closeApp, clearAppLaunch]);

	const switcherApps = useMemo(
		() =>
			recentAppIds.map(id => appsMap.get(id)).filter((a): a is NonNullable<typeof a> => Boolean(a)),
		[recentAppIds, appsMap]
	);

	const handleCloseApp = useCallback(() => {
		const active = currentApp || appToOpen;
		if (active) closeApp(active);
	}, [closeApp, currentApp, appToOpen]);

	const {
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
	} = useHomeScreenGestures({
		isDragging,
		isDraggingRef: dragActiveRef,
		isEditing,
		isOpening,
		currentApp,
		appToOpen,
		currentPage,
		setCurrentPage,
		closeApp: handleCloseApp,
		clearAppLaunch,
		appContainerRef,
		pagesSliderRef,
		wallpaperRef,
		notificationCenterRef,
		controlCenterRef,
		isNotificationCenterOpen,
		isControlCenterOpen,
		isAppSwitcherOpen,
		setIsNotificationCenterOpen,
		setIsControlCenterOpen,
		onOpenNotificationCenter: handleOpenNotificationCenter,
		onOpenControlCenter: handleOpenControlCenter,
		onOpenAppSwitcher: handleOpenAppSwitcher,
	});
	cancelPendingCloseRef.current = cancelPendingClose;

	const exitEditing = useCallback(() => setIsEditing(false), []);

	const { handleEmptyPressStart, handleEmptyPressMove, handleEmptyPressEnd } =
		useEmptyBackgroundPress({
			isEditing,
			setIsEditing,
			isDisabled: Boolean(
				currentApp ||
					appToOpen ||
					isNotificationCenterOpen ||
					isControlCenterOpen ||
					isAppSwitcherOpen
			),
			dragActiveRef,
		});

	// Home indicator: closes the open app, or leaves edit mode when idle.
	const handleHomeIndicator = useCallback(() => {
		if (currentApp || appToOpen) {
			triggerCloseApp();
		} else {
			setIsEditing(false);
		}
	}, [currentApp, appToOpen, triggerCloseApp]);

	// Escape leaves edit mode (dnd-kit already cancels an active drag).
	useEffect(() => {
		if (!isEditing) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') setIsEditing(false);
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [isEditing]);

	const statusBarColors = useMemo(
		() => getStatusBarColors(currentApp || appToOpen, darkMode),
		[currentApp, appToOpen, darkMode]
	);

	const Component = useMemo(() => {
		const appId = currentApp || appToOpen;
		if (!appId) return null;
		const app = useAppsStore.getState().getAppById(appId);
		if (!app?.component) return null;
		return getAppComponent(app.component);
	}, [currentApp, appToOpen]);

	const dockApps = useMemo(() => {
		return dockItemIds
			.map(id => appsMap.get(id))
			.filter((a): a is NonNullable<typeof a> => Boolean(a));
	}, [appsMap, dockItemIds]);

	const handleUnlock = useCallback(() => {
		setIsLocked(false);
	}, []);

	const activeApp = activeId ? appsMap.get(activeId) : undefined;

	return (
		<ErrorBoundary>
			<div
				className="ios-homescreen w-screen h-[100dvh] bg-[#1c1c1e] overflow-hidden relative touch-pan-x select-none"
				onDragStart={handlePreventDrag}
				onTouchStart={handleTouchStart}
				onTouchMove={handleTouchMove}
				onTouchEnd={handleTouchEnd}
				onTouchCancel={handleTouchCancel}
				onPointerDown={handleHomePointerDown}
				onPointerMove={handleHomePointerMove}
				onPointerUp={handleHomePointerUp}
				onPointerCancel={handleHomePointerCancel}
				onClickCapture={handleHomeClickCapture}
			>
				<HomeScreenHeader
					wallpaper={wallpaper}
					wallpaperRef={wallpaperRef}
					currentPage={currentPage}
					isAppOpen={Boolean(currentApp || appToOpen)}
					isEditing={isEditing}
					onExitEditing={exitEditing}
					onOpenNotificationCenter={handleOpenNotificationCenter}
					onOpenControlCenter={handleOpenControlCenter}
				/>

				{/* Keep HomeScreen free of contain:layout / opacity / scale backdrop roots so Dock & widgets blur live wallpaper */}
				<div className="relative z-10 w-full h-full">
					<DndContext
						sensors={sensors}
						collisionDetection={pageAwareCollisionDetection}
						onDragStart={handleDragStart}
						onDragOver={handleDragOver}
						onDragEnd={handleDragEnd}
						onDragCancel={handleDragCancel}
						measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging } }}
					>
						<DragAutoScroller onChangePage={handleAutoScrollPage} />

						<HomeScreenPages
							isEditing={isEditing}
							currentPage={currentPage}
							page0Items={page0Items}
							page1Items={page1Items}
							appsMap={appsMap}
							sliderRef={pagesSliderRef}
							onAppClick={handleAppClick}
							onEmptyPressStart={handleEmptyPressStart}
							onEmptyPressMove={handleEmptyPressMove}
							onEmptyPressEnd={handleEmptyPressEnd}
						/>

						<HomeScreenPagination
							currentPage={currentPage}
							totalPages={2}
							visible={!currentApp && !appToOpen}
							onPageChange={setCurrentPage}
						/>

						<DragOverlay>{activeApp ? <DragOverlayAppIcon app={activeApp} /> : null}</DragOverlay>

						<HomeScreenDock apps={dockApps} onAppClick={handleAppClick} isEditing={isEditing} />
					</DndContext>
				</div>
			</div>

			<HomeScreenOverlays
				Component={Component}
				appName={
					currentApp || appToOpen
						? (appsMap.get(currentApp || appToOpen || '')?.name ?? undefined)
						: undefined
				}
				appContainerRef={appContainerRef}
				isOpening={isOpening}
				currentApp={currentApp}
				appToOpen={appToOpen}
				appOpenOrigin={appOpenOrigin}
				statusBarColors={statusBarColors}
				notificationCenterRef={notificationCenterRef}
				controlCenterRef={controlCenterRef}
				isNotificationCenterOpen={isNotificationCenterOpen}
				isControlCenterOpen={isControlCenterOpen}
				isAppSwitcherOpen={isAppSwitcherOpen}
				switcherApps={switcherApps}
				activeSwitcherAppId={currentApp ?? recentAppIds[0] ?? null}
				onSelectSwitcherApp={handleSelectSwitcherApp}
				onQuitSwitcherApp={handleQuitSwitcherApp}
				onQuitAllSwitcherApps={handleQuitAllSwitcherApps}
				onCloseAppSwitcher={handleCloseAppSwitcher}
				onCloseNotificationCenter={handleCloseNotificationCenter}
				onCloseControlCenter={handleCloseControlCenter}
				onTouchStart={handleTouchStart}
				onTouchMove={handleTouchMove}
				onTouchEnd={handleTouchEnd}
				onTouchCancel={handleTouchCancel}
				onBottomPointerDown={handleBottomPointerDown}
				onBottomPointerMove={handleBottomPointerMove}
				onBottomPointerUp={handleBottomPointerUp}
				onBottomPointerCancel={handleBottomPointerCancel}
				onCloseApp={handleHomeIndicator}
				onOpenNotificationCenter={handleOpenNotificationCenter}
				onOpenControlCenter={handleOpenControlCenter}
				onOpenApp={handleAppClick}
			/>

			<LockScreen isOpen={isLocked} wallpaper={wallpaper} variant="ios" onUnlock={handleUnlock} />
		</ErrorBoundary>
	);
}

export default HomeScreen;
