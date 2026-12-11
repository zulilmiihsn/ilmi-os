'use client';

import { memo, useCallback, useMemo, useRef, useEffect, useState } from 'react';
import Image from 'next/image';
import { AppWindow } from 'lucide-react';
import { useAppsStore } from '@/stores/apps';
import { isMacosApp, type AppMetadata, type WindowState } from '@/types';
import { useWindowsStore } from '@/stores/windows';
import { useControlCenterStore } from '@/stores/controlCenter';
import { WINDOW } from '@/constants';
import {
	TRASH_FOLDER_ID,
	emptyTrash,
	getTrashItems,
	subscribeFileSystemChanged,
} from '@/utils/fileSystem';
import { requestFinderNavigation } from '@/components/Apps/Finder/finderNavigation';
import { LiveCalendarIcon, LiveClockIcon } from '@/components/Mobile/LiveAppIcon';
import { preloadAppComponent } from '@/utils/appComponents';
import LaunchpadOverlay, { getMacosDisplayName } from './LaunchpadOverlay';
import { LaunchpadIconSvg, TrashIconSvg } from './DockIcons';
import DockContextMenu, { type DockContextMenuState } from './DockContextMenu';

// Configuration for dock physics (GPU transform-only magnification — zero layout reflow)
const BASE_SIZE = 48; // Base size of icons in px
const MAX_SCALE = 1.48; // Maximum scale factor (pure GPU transform)
const INFLUENCE_RADIUS = 140; // Distance of effect in px

const DOCK_TOOLTIP_CLASS =
	'dock-tooltip pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md bg-white/92 dark:bg-[#232326]/94 text-gray-900 dark:text-white border border-black/10 dark:border-white/15 px-2.5 py-1 text-xs font-medium opacity-0 shadow-lg transition-[opacity,translate] duration-200 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:delay-150';

const DOCK_DIVIDER_CLASS = 'w-[1px] h-9 bg-white/25 mx-0.5 self-center shrink-0';

function dispatchOpenTrash(): void {
	requestFinderNavigation(TRASH_FOLDER_ID);
	window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'finder' }));
}

function Dock() {
	const allApps = useAppsStore(state => state.apps);
	const runningApps = useAppsStore(state => state.runningApps);
	const dockPinnedIds = useAppsStore(state => state.dockPinnedIds);
	const launchApp = useAppsStore(state => state.launchApp);
	const closeApp = useAppsStore(state => state.closeApp);
	const pinAppToDock = useAppsStore(state => state.pinAppToDock);
	const unpinAppFromDock = useAppsStore(state => state.unpinAppFromDock);
	const hydrateAppsLayout = useAppsStore(state => state.hydrateAppsLayout);

	const windows = useWindowsStore(state => state.windows) as WindowState[];
	const openWindow = useWindowsStore(state => state.openWindow);
	const closeWindow = useWindowsStore(state => state.closeWindow);
	const focusWindow = useWindowsStore(state => state.focusWindow);
	const minimizeWindow = useWindowsStore(state => state.minimizeWindow);
	const updateWindow = useWindowsStore(state => state.updateWindow);
	const hydrateWindowsSession = useWindowsStore(state => state.hydrateWindowsSession);

	const hydrateControlCenter = useControlCenterStore(state => state.hydrateControlCenter);

	const pinnedSet = useMemo(() => new Set(dockPinnedIds), [dockPinnedIds]);

	const pinnedApps = useMemo(() => {
		const byId = new Map(allApps.filter(isMacosApp).map(app => [app.id, app]));
		return dockPinnedIds.map(id => byId.get(id)).filter((app): app is AppMetadata => Boolean(app));
	}, [allApps, dockPinnedIds]);

	const openWindowAppIds = useMemo(() => new Set(windows.map(w => w.appId)), [windows]);

	const dynamicRunningApps = useMemo(
		() =>
			allApps.filter(
				app => isMacosApp(app) && !pinnedSet.has(app.id) && openWindowAppIds.has(app.id)
			),
		[allApps, pinnedSet, openWindowAppIds]
	);

	// Split pinned apps so Launchpad sits immediately after Finder (standard macOS placement).
	const { beforeLaunchpad, afterLaunchpad } = useMemo(() => {
		const finderIdx = pinnedApps.findIndex(app => app.id === 'finder');
		if (finderIdx === -1) {
			return { beforeLaunchpad: [] as AppMetadata[], afterLaunchpad: pinnedApps };
		}
		return {
			beforeLaunchpad: pinnedApps.slice(0, finderIdx + 1),
			afterLaunchpad: pinnedApps.slice(finderIdx + 1),
		};
	}, [pinnedApps]);

	const dockRef = useRef<HTMLDivElement>(null);
	const iconRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

	const [bouncingAppId, setBouncingAppId] = useState<string | null>(null);
	const [launchpadOpen, setLaunchpadOpen] = useState(false);
	const [contextMenu, setContextMenu] = useState<DockContextMenuState | null>(null);
	const [trashCount, setTrashCount] = useState(0);
	const bounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		hydrateAppsLayout();
		hydrateControlCenter();
		hydrateWindowsSession();
	}, [hydrateAppsLayout, hydrateControlCenter, hydrateWindowsSession]);

	useEffect(() => {
		const refreshTrash = () => setTrashCount(getTrashItems().length);
		refreshTrash();
		return subscribeFileSystemChanged(refreshTrash);
	}, []);

	const bouncingAppIdRef = useRef<string | null>(null);
	bouncingAppIdRef.current = bouncingAppId;

	const triggerDockBounce = useCallback((appId: string) => {
		if (bouncingAppIdRef.current === appId) {
			setBouncingAppId(null);
			requestAnimationFrame(() => {
				setBouncingAppId(appId);
			});
		} else {
			setBouncingAppId(appId);
		}
		if (bounceTimerRef.current) clearTimeout(bounceTimerRef.current);
		bounceTimerRef.current = setTimeout(() => setBouncingAppId(null), 720);
	}, []);

	useEffect(() => {
		const onOpenApp = (event: Event) => {
			const appId = (event as CustomEvent<string>).detail;
			if (typeof appId === 'string' && appId.length > 0) {
				triggerDockBounce(appId);
			}
		};
		window.addEventListener('ilmi:open-app', onOpenApp);
		return () => {
			window.removeEventListener('ilmi:open-app', onOpenApp);
			if (bounceTimerRef.current) clearTimeout(bounceTimerRef.current);
		};
	}, [triggerDockBounce]);

	const isAppActiveInDock = useCallback(
		(appId: string) => runningApps.includes(appId) || openWindowAppIds.has(appId),
		[runningApps, openWindowAppIds]
	);

	const launchOrFocusApp = useCallback(
		(app: AppMetadata, originEl?: HTMLElement | null, bounce = true) => {
			launchApp(app.id);
			const currentWindows = useWindowsStore.getState().windows;
			const existingWindow =
				currentWindows.find(w => w.appId === app.id && !w.isMinimized) ??
				currentWindows.find(w => w.appId === app.id);

			// Bounce the Dock icon when launching a new window or restoring a minimized one.
			if ((!existingWindow || existingWindow.isMinimized) && bounce) {
				triggerDockBounce(app.id);
			}

			// Get icon position for animation
			let originRect;
			if (originEl) {
				const rect = originEl.getBoundingClientRect();
				originRect = {
					x: rect.left,
					y: rect.top,
					width: rect.width,
					height: rect.height,
				};
			}

			if (existingWindow) {
				if (existingWindow.isMinimized) {
					updateWindow(existingWindow.id, { isMinimized: false });
				}
				focusWindow(existingWindow.id);
			} else {
				openWindow({
					title: getMacosDisplayName(app),
					appId: app.id,
					x: Math.round(WINDOW.DEFAULT_X + Math.random() * 40),
					y: Math.round(WINDOW.DEFAULT_Y + Math.random() * 40),
					width: app.defaultSize?.width ?? WINDOW.DEFAULT_WIDTH,
					height: app.defaultSize?.height ?? WINDOW.DEFAULT_HEIGHT,
					isMaximized: false,
					isMinimized: false,
					originRect,
				});
			}
		},
		[focusWindow, launchApp, openWindow, triggerDockBounce, updateWindow]
	);

	const handleCloseLaunchpad = useCallback(() => {
		setLaunchpadOpen(false);
	}, []);

	const handleCloseContextMenu = useCallback(() => {
		setContextMenu(null);
	}, []);

	const handleLaunchpadApp = useCallback(
		(app: AppMetadata, originEl?: HTMLElement | null) => {
			launchOrFocusApp(app, originEl, true);
		},
		[launchOrFocusApp]
	);

	const handleContextShowApp = useCallback(
		(app: AppMetadata) => {
			const iconEl = iconRefs.current.get(`app:${app.id}`) ?? null;
			launchOrFocusApp(app, iconEl, false);
		},
		[launchOrFocusApp]
	);

	const handleContextOpenApp = useCallback(
		(app: AppMetadata) => {
			const iconEl = iconRefs.current.get(`app:${app.id}`) ?? null;
			launchOrFocusApp(app, iconEl, true);
		},
		[launchOrFocusApp]
	);

	const handleHideApp = useCallback(
		(appId: string) => {
			const matchingWindows = useWindowsStore
				.getState()
				.windows.filter(w => w.appId === appId && !w.isMinimized);
			for (const win of matchingWindows) {
				minimizeWindow(win.id);
			}
		},
		[minimizeWindow]
	);

	const handleQuitApp = useCallback(
		(appId: string) => {
			const matchingWindows = useWindowsStore.getState().windows.filter(w => w.appId === appId);
			for (const win of matchingWindows) {
				closeWindow(win.id);
			}
			closeApp(appId);
		},
		[closeApp, closeWindow]
	);

	const openAppContextMenu = useCallback(
		(event: React.MouseEvent<HTMLButtonElement>, app: AppMetadata) => {
			event.preventDefault();
			event.stopPropagation();
			setLaunchpadOpen(false);
			const rect = event.currentTarget.getBoundingClientRect();
			const centerX = rect.left + rect.width / 2;
			const clampedX = Math.min(Math.max(centerX, 96), window.innerWidth - 96);
			const bottomOffset = window.innerHeight - rect.top + 12;
			setContextMenu({
				kind: 'app',
				app,
				anchorX: Math.round(clampedX),
				bottomOffset: Math.round(bottomOffset),
			});
		},
		[]
	);

	const openTrashContextMenu = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
		event.preventDefault();
		event.stopPropagation();
		setLaunchpadOpen(false);
		const rect = event.currentTarget.getBoundingClientRect();
		const centerX = rect.left + rect.width / 2;
		const clampedX = Math.min(Math.max(centerX, 96), window.innerWidth - 96);
		const bottomOffset = window.innerHeight - rect.top + 12;
		setContextMenu({
			kind: 'trash',
			anchorX: Math.round(clampedX),
			bottomOffset: Math.round(bottomOffset),
		});
	}, []);

	// Pure GPU-composited Dock magnification: keeps fixed 48x48 layout boxes (0 layout
	// reflows per frame) and applies translate3d + scale on the compositor thread.
	useEffect(() => {
		const dock = dockRef.current;
		if (!dock) return;

		let rafId = 0;
		let cachedCenters: Array<{ icon: HTMLElement; centerX: number }> | null = null;

		const refreshCenters = () => {
			const next: Array<{ icon: HTMLElement; centerX: number }> = [];
			iconRefs.current.forEach(icon => {
				const rect = icon.getBoundingClientRect();
				next.push({ icon, centerX: rect.left + rect.width / 2 });
			});
			next.sort((a, b) => a.centerX - b.centerX);
			cachedCenters = next;
		};

		const handleMouseEnter = () => {
			refreshCenters();
			iconRefs.current.forEach(icon => {
				icon.style.willChange = 'transform';
			});
		};

		const handleMouseMove = (e: MouseEvent) => {
			if (!cachedCenters) refreshCenters();
			const mouseX = e.clientX;
			if (rafId) cancelAnimationFrame(rafId);

			rafId = requestAnimationFrame(() => {
				rafId = 0;
				const list = cachedCenters;
				if (!list || list.length === 0) return;

				const scales = new Array<number>(list.length);
				let totalExtra = 0;
				for (let i = 0; i < list.length; i++) {
					const entry = list[i];
					if (!entry) {
						scales[i] = 1;
						continue;
					}
					const distance = Math.abs(mouseX - entry.centerX);
					let scale = 1;
					if (distance < INFLUENCE_RADIUS) {
						const closeness = 1 - distance / INFLUENCE_RADIUS;
						const eased = Math.sin((closeness * Math.PI) / 2);
						scale = 1 + (MAX_SCALE - 1) * eased;
					}
					scales[i] = scale;
					totalExtra += (scale - 1) * BASE_SIZE * 0.45;
				}

				let accExtra = 0;
				const halfTotal = totalExtra / 2;
				for (let i = 0; i < list.length; i++) {
					const entry = list[i];
					const scale = scales[i] ?? 1;
					if (!entry) continue;
					const extra = (scale - 1) * BASE_SIZE * 0.45;
					const shiftX = Math.round((accExtra + extra / 2 - halfTotal) * 10) / 10;
					const liftY = Math.round(-(scale - 1) * 14 * 10) / 10;
					accExtra += extra;

					const nextTransform =
						scale > 1.005 || Math.abs(shiftX) > 0.2
							? `translate3d(${shiftX}px, ${liftY}px, 0) scale(${scale.toFixed(3)})`
							: 'translate3d(0, 0, 0) scale(1)';
					if (entry.icon.style.transform !== nextTransform) {
						entry.icon.style.transform = nextTransform;
						entry.icon.style.zIndex = scale > 1.05 ? String(Math.round(scale * 10)) : '';
					}
				}
			});
		};

		const handleMouseLeave = () => {
			if (rafId) {
				cancelAnimationFrame(rafId);
				rafId = 0;
			}
			cachedCenters = null;

			// Smooth GPU return via .macos-dock:not(:hover) .dock-item
			iconRefs.current.forEach(icon => {
				icon.style.transform = '';
				icon.style.zIndex = '';
				icon.style.willChange = '';
			});
		};

		const handleResize = () => {
			cachedCenters = null;
		};

		dock.addEventListener('mouseenter', handleMouseEnter);
		dock.addEventListener('mousemove', handleMouseMove, { passive: true });
		dock.addEventListener('mouseleave', handleMouseLeave);
		window.addEventListener('resize', handleResize);

		return () => {
			dock.removeEventListener('mouseenter', handleMouseEnter);
			dock.removeEventListener('mousemove', handleMouseMove);
			dock.removeEventListener('mouseleave', handleMouseLeave);
			window.removeEventListener('resize', handleResize);
			if (rafId) cancelAnimationFrame(rafId);
		};
	}, []);

	const renderAppButton = (app: AppMetadata, forceRunningDot = false) => {
		const isImageIcon = app.icon.startsWith('/');
		const running = forceRunningDot || isAppActiveInDock(app.id);
		const displayName = getMacosDisplayName(app);

		return (
			<button
				key={app.id}
				type="button"
				data-app-id={app.id}
				ref={el => {
					if (el) iconRefs.current.set(`app:${app.id}`, el);
					else iconRefs.current.delete(`app:${app.id}`);
				}}
				className={`dock-item group relative rounded-2xl flex items-center justify-center active:scale-90 ${
					bouncingAppId === app.id
						? 'dock-bounce'
						: forceRunningDot
							? 'animate-in zoom-in-95 duration-200'
							: ''
				}`}
				style={{ width: `${BASE_SIZE}px`, height: `${BASE_SIZE}px` }}
				onPointerEnter={() => preloadAppComponent(app.component)}
				onFocus={() => preloadAppComponent(app.component)}
				onClick={e => {
					setContextMenu(null);
					launchOrFocusApp(app, e.currentTarget, true);
				}}
				onContextMenu={e => openAppContextMenu(e, app)}
				data-running={running ? 'true' : 'false'}
				aria-label={`Launch ${app.name}`}
			>
				{/* Name tooltip like macOS: CSS-only so magnification stays re-render free. */}
				<span aria-hidden="true" className={DOCK_TOOLTIP_CLASS}>
					{displayName}
				</span>
				{app.id === 'calendar' ? (
					<div className="w-full h-full p-1">
						<LiveCalendarIcon
							size="compact"
							className="w-full h-full rounded-[22.5%] overflow-hidden"
						/>
					</div>
				) : app.id === 'clock' ? (
					<div className="w-full h-full p-1">
						<LiveClockIcon className="w-full h-full rounded-[22.5%] overflow-hidden" />
					</div>
				) : isImageIcon ? (
					<div className="w-full h-full p-1">
						<Image
							src={app.icon}
							alt={app.name}
							width={64}
							height={64}
							className="w-full h-full rounded-[22.5%] object-cover select-none pointer-events-none"
							unoptimized
						/>
					</div>
				) : (
					<div className="w-full h-full flex items-center justify-center bg-gray-800 rounded-xl text-white">
						<AppWindow aria-hidden="true" size={24} />
					</div>
				)}

				{/* Running indicator dot */}
				{running && (
					<div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-black/70 dark:bg-white/85 rounded-full shadow-sm" />
				)}
			</button>
		);
	};

	const contextAppRunning =
		contextMenu?.kind === 'app' ? isAppActiveInDock(contextMenu.app.id) : false;
	const contextAppPinned = contextMenu?.kind === 'app' ? pinnedSet.has(contextMenu.app.id) : false;
	const canPinContextApp = contextMenu?.kind === 'app' && !contextAppPinned;
	const canUnpinContextApp =
		contextMenu?.kind === 'app' && contextAppPinned && contextMenu.app.id !== 'finder';

	return (
		<>
			<div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50">
				<div
					ref={dockRef}
					className="macos-dock macos-glass-dock h-[68px] flex items-end justify-center gap-3 px-4 py-3 rounded-[22px]"
				>
					{beforeLaunchpad.map(app => renderAppButton(app))}

					{/* macOS Launchpad / Apps button */}
					<button
						type="button"
						ref={el => {
							if (el) iconRefs.current.set('special:launchpad', el);
							else iconRefs.current.delete('special:launchpad');
						}}
						className="dock-item group relative rounded-2xl flex items-center justify-center active:scale-90"
						style={{ width: `${BASE_SIZE}px`, height: `${BASE_SIZE}px` }}
						onClick={() => {
							setContextMenu(null);
							setLaunchpadOpen(prev => !prev);
						}}
						onContextMenu={e => {
							e.preventDefault();
							e.stopPropagation();
						}}
						aria-label="Launch Applications"
						aria-expanded={launchpadOpen}
						aria-haspopup="dialog"
					>
						<span aria-hidden="true" className={DOCK_TOOLTIP_CLASS}>
							Apps
						</span>
						<LaunchpadIconSvg />
					</button>

					{afterLaunchpad.map(app => renderAppButton(app))}

					{/* Dynamic running non-dock macOS apps */}
					{dynamicRunningApps.length > 0 && (
						<>
							<div aria-hidden="true" className={DOCK_DIVIDER_CLASS} />
							{dynamicRunningApps.map(app => renderAppButton(app, true))}
						</>
					)}

					{/* Trash section */}
					<div aria-hidden="true" className={DOCK_DIVIDER_CLASS} />
					<button
						type="button"
						ref={el => {
							if (el) iconRefs.current.set('special:trash', el);
							else iconRefs.current.delete('special:trash');
						}}
						data-trash-full={trashCount > 0 ? 'true' : 'false'}
						className="dock-item group relative rounded-2xl flex items-center justify-center active:scale-90"
						style={{ width: `${BASE_SIZE}px`, height: `${BASE_SIZE}px` }}
						onClick={() => {
							setContextMenu(null);
							dispatchOpenTrash();
						}}
						onContextMenu={openTrashContextMenu}
						aria-label="Trash"
					>
						<span aria-hidden="true" className={DOCK_TOOLTIP_CLASS}>
							{trashCount > 0 ? `Trash (${trashCount})` : 'Trash'}
						</span>
						<TrashIconSvg full={trashCount > 0} />
					</button>
				</div>
				{/* Invisible hover area below dock */}
				<div className="absolute top-full left-0 w-full h-4" />
			</div>

			{/* Right-click context menu positioned cleanly above the target Dock icon */}
			{contextMenu && (
				<DockContextMenu
					contextMenu={contextMenu}
					trashCount={trashCount}
					isRunning={contextAppRunning}
					canPin={canPinContextApp}
					canUnpin={canUnpinContextApp}
					onClose={handleCloseContextMenu}
					onOpenTrash={dispatchOpenTrash}
					onEmptyTrash={emptyTrash}
					onShowApp={handleContextShowApp}
					onOpenApp={handleContextOpenApp}
					onHideApp={handleHideApp}
					onPinApp={pinAppToDock}
					onUnpinApp={unpinAppFromDock}
					onQuitApp={handleQuitApp}
				/>
			)}

			<LaunchpadOverlay
				isOpen={launchpadOpen}
				onClose={handleCloseLaunchpad}
				onLaunchApp={handleLaunchpadApp}
			/>
		</>
	);
}

export default memo(Dock);
