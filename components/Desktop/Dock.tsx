'use client';

import { memo, useCallback, useMemo, useRef, useEffect, useState } from 'react';
import Image from 'next/image';
import { AppWindow } from 'lucide-react';
import { useAppsStore } from '../../stores/apps';
import { isMacosApp } from '../../types';
import { useWindowsStore } from '../../stores/windows';
import { useControlCenterStore } from '../../stores/controlCenter';
import type { AppMetadata, WindowState } from '../../types';
import { WINDOW } from '../../constants';
import {
	TRASH_FOLDER_ID,
	emptyTrash,
	getTrashItems,
	subscribeFileSystemChanged,
} from '../../utils/fileSystem';
import { requestFinderNavigation } from '../Apps/Finder/finderNavigation';
import { LiveCalendarIcon, LiveClockIcon } from '../Mobile/LiveAppIcon';
import LaunchpadOverlay, { getMacosDisplayName } from './LaunchpadOverlay';

// Configuration for dock physics (GPU transform-only magnification — zero layout reflow)
const BASE_SIZE = 48; // Base size of icons in px
const MAX_SCALE = 1.48; // Maximum scale factor (pure GPU transform)
const INFLUENCE_RADIUS = 140; // Distance of effect in px

type DockContextMenuState =
	| {
			kind: 'app';
			app: AppMetadata;
			anchorX: number;
			bottomOffset: number;
	  }
	| {
			kind: 'trash';
			anchorX: number;
			bottomOffset: number;
	  };

function LaunchpadIconSvg() {
	return (
		<svg
			viewBox="0 0 64 64"
			aria-hidden="true"
			className="w-full h-full p-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)]"
		>
			<defs>
				<linearGradient id="launchpad-bg" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="#f5f7fa" stopOpacity="0.96" />
					<stop offset="100%" stopColor="#d6dce6" stopOpacity="0.92" />
				</linearGradient>
			</defs>
			<rect
				x="4"
				y="4"
				width="56"
				height="56"
				rx="14"
				fill="url(#launchpad-bg)"
				stroke="rgba(255,255,255,0.65)"
				strokeWidth="1.5"
			/>
			{/* Row 1 */}
			<rect x="13" y="13" width="10.5" height="10.5" rx="3" fill="#ff5f57" />
			<rect x="26.75" y="13" width="10.5" height="10.5" rx="3" fill="#ff9f0a" />
			<rect x="40.5" y="13" width="10.5" height="10.5" rx="3" fill="#ffd60a" />
			{/* Row 2 */}
			<rect x="13" y="26.75" width="10.5" height="10.5" rx="3" fill="#34c759" />
			<rect x="26.75" y="26.75" width="10.5" height="10.5" rx="3" fill="#32ade6" />
			<rect x="40.5" y="26.75" width="10.5" height="10.5" rx="3" fill="#007aff" />
			{/* Row 3 */}
			<rect x="13" y="40.5" width="10.5" height="10.5" rx="3" fill="#5e5ce6" />
			<rect x="26.75" y="40.5" width="10.5" height="10.5" rx="3" fill="#ff375f" />
			<rect x="40.5" y="40.5" width="10.5" height="10.5" rx="3" fill="#8e8e93" />
		</svg>
	);
}

function TrashIconSvg({ full }: { full: boolean }) {
	return (
		<svg
			viewBox="0 0 64 64"
			aria-hidden="true"
			className="w-full h-full p-1 drop-shadow-[0_3px_6px_rgba(0,0,0,0.28)]"
		>
			<defs>
				<linearGradient id="trash-body" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0%" stopColor="#d8dee8" stopOpacity="0.88" />
					<stop offset="35%" stopColor="#f5f7fb" stopOpacity="0.92" />
					<stop offset="70%" stopColor="#cfd6e2" stopOpacity="0.86" />
					<stop offset="100%" stopColor="#aab3c2" stopOpacity="0.9" />
				</linearGradient>
				<linearGradient id="trash-rim" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
					<stop offset="100%" stopColor="#bcc5d4" stopOpacity="0.92" />
				</linearGradient>
				<linearGradient id="trash-inner" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="#6f7887" stopOpacity="0.72" />
					<stop offset="100%" stopColor="#9aa3b2" stopOpacity="0.45" />
				</linearGradient>
			</defs>
			{/* Base shadow */}
			<ellipse cx="32" cy="56" rx="16" ry="3.2" fill="rgba(0,0,0,0.18)" />
			{/* Tapered translucent mesh bin body */}
			<path
				d="M15 15 L49 15 L45 53 C44.7 55.6 39 57.5 32 57.5 C25 57.5 19.3 55.6 19 53 Z"
				fill="url(#trash-body)"
				stroke="rgba(255,255,255,0.6)"
				strokeWidth="1.2"
			/>
			{/* Subtle vertical mesh ribs */}
			<g stroke="rgba(110,120,136,0.34)" strokeWidth="1.2" strokeLinecap="round">
				<line x1="22.5" y1="19" x2="24.2" y2="53.5" />
				<line x1="27.2" y1="19.5" x2="28.1" y2="54.2" />
				<line x1="32" y1="19.8" x2="32" y2="54.5" />
				<line x1="36.8" y1="19.5" x2="35.9" y2="54.2" />
				<line x1="41.5" y1="19" x2="39.8" y2="53.5" />
			</g>
			{/* Subtle horizontal mesh rings */}
			<g stroke="rgba(255,255,255,0.42)" strokeWidth="0.9" fill="none">
				<path d="M16.5 27 Q32 30 47.5 27" />
				<path d="M17.6 38 Q32 41 46.4 38" />
				<path d="M18.6 48 Q32 51 45.4 48" />
			</g>
			{/* Inner hollow opening */}
			<ellipse cx="32" cy="14.5" rx="17" ry="4.5" fill="url(#trash-inner)" />
			{/* Crumpled paper when Trash contains items */}
			{full && (
				<g>
					<path
						d="M19 15 C19.5 10.5 24 8.5 27.5 10.5 C30 8 36 8.2 38.5 11 C42 9.5 45.5 11.5 45 15.2 C41 17.5 23 17.5 19 15 Z"
						fill="#f8fafc"
						stroke="#cbd5e1"
						strokeWidth="0.9"
					/>
					<path
						d="M24 14.2 L28.5 10.8 L33 14.5 L37.5 11.2 L41.5 14.6"
						fill="none"
						stroke="#94a3b8"
						strokeWidth="0.9"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</g>
			)}
			{/* Top metallic rim */}
			<ellipse
				cx="32"
				cy="14.5"
				rx="17.5"
				ry="4.8"
				fill="none"
				stroke="url(#trash-rim)"
				strokeWidth="2.4"
			/>
		</svg>
	);
}

const DOCK_TOOLTIP_CLASS =
	'dock-tooltip pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md bg-white/90 dark:bg-[#1e1e20]/90 text-gray-900 dark:text-white border border-black/10 dark:border-white/15 backdrop-blur-md px-2.5 py-1 text-xs font-medium opacity-0 shadow-lg transition-[opacity,translate] duration-200 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:delay-150';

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
		return dockPinnedIds
			.map(id => byId.get(id))
			.filter((app): app is AppMetadata => Boolean(app));
	}, [allApps, dockPinnedIds]);

	const openWindowAppIds = useMemo(() => new Set(windows.map(w => w.appId)), [windows]);

	const dynamicRunningApps = useMemo(
		() =>
			allApps.filter(app => isMacosApp(app) && !pinnedSet.has(app.id) && openWindowAppIds.has(app.id)),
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
	const launchpadTriggerRef = useRef<HTMLButtonElement | null>(null);
	const contextMenuRef = useRef<HTMLDivElement>(null);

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

	// Close Dock context menu on Escape or click outside.
	useEffect(() => {
		if (!contextMenu) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				setContextMenu(null);
			}
		};

		const handlePointerDown = (event: MouseEvent) => {
			const target = event.target;
			if (
				contextMenuRef.current &&
				target instanceof Node &&
				contextMenuRef.current.contains(target)
			) {
				return;
			}
			setContextMenu(null);
		};

		document.addEventListener('keydown', handleKeyDown);
		document.addEventListener('mousedown', handlePointerDown);
		return () => {
			document.removeEventListener('keydown', handleKeyDown);
			document.removeEventListener('mousedown', handlePointerDown);
		};
	}, [contextMenu]);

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
					bouncingAppId === app.id ? 'dock-bounce' : forceRunningDot ? 'animate-in zoom-in-95 duration-200' : ''
				}`}
				style={{ width: `${BASE_SIZE}px`, height: `${BASE_SIZE}px` }}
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
					<Image
						src={app.icon}
						alt={app.name}
						fill
						className="object-contain p-1"
						unoptimized
						sizes="96px"
					/>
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
	const contextAppPinned =
		contextMenu?.kind === 'app' ? pinnedSet.has(contextMenu.app.id) : false;
	const canPinContextApp = contextMenu?.kind === 'app' && !contextAppPinned;
	const canUnpinContextApp =
		contextMenu?.kind === 'app' && contextAppPinned && contextMenu.app.id !== 'finder';

	return (
		<>
			<div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50">
				<div
					ref={dockRef}
					style={{ contain: 'layout style' }}
					className="macos-dock macos-glass-dock h-[68px] flex items-end justify-center gap-3 px-4 py-3 rounded-[22px]"
				>
					{beforeLaunchpad.map(app => renderAppButton(app))}

					{/* macOS Launchpad / Apps button */}
					<button
						type="button"
						ref={el => {
							launchpadTriggerRef.current = el;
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
				<div
					ref={contextMenuRef}
					role="menu"
					aria-label={
						contextMenu.kind === 'trash'
							? 'Trash options'
							: `${getMacosDisplayName(contextMenu.app)} options`
					}
					className="fixed z-[9999] min-w-[168px] -translate-x-1/2 py-1.5 rounded-xl bg-white/72 dark:bg-[#1e1e20]/74 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.24)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] text-[13px] select-none animate-in fade-in zoom-in-95 duration-150"
					style={{
						left: `${contextMenu.anchorX}px`,
						bottom: `${contextMenu.bottomOffset}px`,
					}}
					onClick={e => e.stopPropagation()}
					onContextMenu={e => {
						e.preventDefault();
						e.stopPropagation();
					}}
				>
					{contextMenu.kind === 'trash' ? (
						<>
							<button
								type="button"
								role="menuitem"
								className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
								onClick={() => {
									dispatchOpenTrash();
									setContextMenu(null);
								}}
							>
								Open Trash
							</button>
							<div className="h-px my-1 mx-2.5 bg-black/10 dark:bg-white/12" />
							<button
								type="button"
								role="menuitem"
								disabled={trashCount === 0}
								className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors duration-75"
								onClick={() => {
									emptyTrash();
									setContextMenu(null);
								}}
							>
								Empty Trash
							</button>
						</>
					) : contextAppRunning ? (
						<>
							<button
								type="button"
								role="menuitem"
								className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
								onClick={() => {
									const iconEl = iconRefs.current.get(`app:${contextMenu.app.id}`) ?? null;
									launchOrFocusApp(contextMenu.app, iconEl, false);
									setContextMenu(null);
								}}
							>
								Show
							</button>
							<button
								type="button"
								role="menuitem"
								className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
								onClick={() => {
									handleHideApp(contextMenu.app.id);
									setContextMenu(null);
								}}
							>
								Hide
							</button>
							{(canPinContextApp || canUnpinContextApp) && (
								<>
									<div className="h-px my-1 mx-2.5 bg-black/10 dark:bg-white/12" />
									{canPinContextApp ? (
										<button
											type="button"
											role="menuitem"
											className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
											onClick={() => {
												pinAppToDock(contextMenu.app.id);
												setContextMenu(null);
											}}
										>
											Keep in Dock
										</button>
									) : (
										<button
											type="button"
											role="menuitem"
											className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
											onClick={() => {
												unpinAppFromDock(contextMenu.app.id);
												setContextMenu(null);
											}}
										>
											Remove from Dock
										</button>
									)}
								</>
							)}
							<div className="h-px my-1 mx-2.5 bg-black/10 dark:bg-white/12" />
							<button
								type="button"
								role="menuitem"
								className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
								onClick={() => {
									handleQuitApp(contextMenu.app.id);
									setContextMenu(null);
								}}
							>
								Quit
							</button>
						</>
					) : (
						<>
							<button
								type="button"
								role="menuitem"
								className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
								onClick={() => {
									const iconEl = iconRefs.current.get(`app:${contextMenu.app.id}`) ?? null;
									launchOrFocusApp(contextMenu.app, iconEl, true);
									setContextMenu(null);
								}}
							>
								Open
							</button>
							{canUnpinContextApp && (
								<>
									<div className="h-px my-1 mx-2.5 bg-black/10 dark:bg-white/12" />
									<button
										type="button"
										role="menuitem"
										className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75"
										onClick={() => {
											unpinAppFromDock(contextMenu.app.id);
											setContextMenu(null);
										}}
									>
										Remove from Dock
									</button>
								</>
							)}
						</>
					)}
				</div>
			)}

			<LaunchpadOverlay
				isOpen={launchpadOpen}
				onClose={() => setLaunchpadOpen(false)}
				onLaunchApp={(app, originEl) => launchOrFocusApp(app, originEl, true)}
				returnFocusRef={launchpadTriggerRef}
			/>
		</>
	);
}

export default memo(Dock);
