'use client';

import { useState, useEffect, useMemo, useCallback, useRef, memo, type ComponentType } from 'react';
import { useWindowsStore } from '@/stores/windows';
import { useAppsStore } from '@/stores/apps';
import type { WindowState } from '@/types';
import { getAppComponent } from '@/utils/appComponents';
import { TIMING, WINDOW } from '@/constants';
import { useWindowDragResize } from './Window/useWindowDragResize';
import WindowHeader from './Window/WindowHeader';
import SnapPreviewOverlay from './Window/SnapPreviewOverlay';
import type { ExposeTile } from '@/utils/exposeLayout';
import { computeTileRect, type TileAction } from '@/utils/windowSnap';

interface WindowProps {
	window: WindowState;
	/** Exposé tile geometry. When present the window renders scaled into the
	tile (even when minimized) and clicks select instead of dragging. */
	exposeTile?: ExposeTile | null;
	onExposeSelect?: (id: string) => void;
}

const WindowAppBody = memo(function WindowAppBody({
	Component,
	appName,
}: {
	Component: ComponentType | null;
	appName: string | undefined;
}) {
	return (
		<div className="absolute inset-0 overflow-hidden">
			{Component ? (
				<Component />
			) : (
				<div className="p-4 flex items-center justify-center h-full text-gray-400">
					<div className="text-center">
						<p className="font-medium">App: {appName}</p>
						<p className="text-sm">Under Development</p>
					</div>
				</div>
			)}
		</div>
	);
});

type ViewportSize = { width: number; height: number };
const viewportListeners = new Set<(size: ViewportSize) => void>();
let currentViewportSize: ViewportSize = { width: 1440, height: 900 };
let viewportResizeRaf = 0;

function readViewportSize(): ViewportSize {
	return typeof window !== 'undefined'
		? { width: window.innerWidth, height: window.innerHeight }
		: { width: 1440, height: 900 };
}

function handleSharedViewportResize() {
	if (viewportResizeRaf !== 0) return;
	viewportResizeRaf = requestAnimationFrame(() => {
		viewportResizeRaf = 0;
		const next = readViewportSize();
		if (next.width === currentViewportSize.width && next.height === currentViewportSize.height) {
			return;
		}
		currentViewportSize = next;
		viewportListeners.forEach(fn => fn(next));
	});
}

function subscribeViewportSize(listener: (size: ViewportSize) => void): () => void {
	if (viewportListeners.size === 0 && typeof window !== 'undefined') {
		currentViewportSize = readViewportSize();
		window.addEventListener('resize', handleSharedViewportResize, { passive: true });
	}
	viewportListeners.add(listener);
	listener(currentViewportSize);
	return () => {
		viewportListeners.delete(listener);
		if (viewportListeners.size === 0 && typeof window !== 'undefined') {
			window.removeEventListener('resize', handleSharedViewportResize);
			if (viewportResizeRaf !== 0) {
				cancelAnimationFrame(viewportResizeRaf);
				viewportResizeRaf = 0;
			}
		}
	};
}

function Window({ window: windowProp, exposeTile, onExposeSelect }: WindowProps) {
	const [isClosing, setIsClosing] = useState(false);
	const [isMinimizing, setIsMinimizing] = useState(false);
	const [isOpening, setIsOpening] = useState(true);
	const [isSettling, setIsSettling] = useState(true);
	const [viewport, setViewport] = useState<ViewportSize>(() => readViewportSize());
	// Restore replays the minimize trip in reverse (macOS behavior). It starts
	// during render — not in an effect — so the first paint is already at the
	// dock icon instead of flashing full-size for a frame.
	const [isRestoring, setIsRestoring] = useState(false);
	const [prevMinimized, setPrevMinimized] = useState(windowProp.isMinimized);

	useEffect(() => subscribeViewportSize(setViewport), []);

	const windowState = useWindowsStore(
		state => state.windows.find(w => w.id === windowProp.id) || windowProp
	) as WindowState;

	const app = useAppsStore(state => state.apps.find(a => a.id === windowState.appId));
	const minWidth = Math.min(WINDOW.MIN_WIDTH, app?.defaultSize?.width ?? WINDOW.MIN_WIDTH);

	const {
		isDragging,
		isResizing,
		snapZone,
		windowRef,
		interactionRef,
		handleMouseDown,
		handleResizeStart,
	} = useWindowDragResize(windowState, minWidth);

	const Component = useMemo(() => {
		if (!app?.component) return null;
		return getAppComponent(app.component);
	}, [app?.component]);

	useEffect(() => {
		if (!isOpening) return;
		// Double rAF guarantees the browser paints at least one frame in the initial
		// opening state (dock rect or 0.94 scale) before transitioning to full size.
		let raf2 = 0;
		const raf1 = requestAnimationFrame(() => {
			raf2 = requestAnimationFrame(() => {
				setIsOpening(false);
			});
		});
		return () => {
			cancelAnimationFrame(raf1);
			if (raf2) cancelAnimationFrame(raf2);
		};
	}, [isOpening]);

	useEffect(() => {
		if (!isSettling || isOpening || isRestoring) return;
		const timer = setTimeout(() => setIsSettling(false), 320);
		return () => clearTimeout(timer);
	}, [isSettling, isOpening, isRestoring]);

	const handleClose = useCallback(() => {
		setIsClosing(true);
		const id = windowState.id;
		setTimeout(() => useWindowsStore.getState().closeWindow(id), 200);
	}, [windowState.id]);

	// A restore (Show All) flips isMinimized back while the stale minimizing
	// animation state is still set; drop it so the window does not render at
	// Dock size with zero opacity. The reverse trip itself starts during render
	// below; this effect only refreshes the dock target (the dock may have
	// moved) and finishes the trip after paint.
	const prevMinimizedRef = useRef(false);
	useEffect(() => {
		if (prevMinimizedRef.current && !windowState.isMinimized) {
			if (typeof document !== 'undefined') {
				const dockIcon = document.querySelector(`[data-app-id="${windowState.appId}"]`);
				if (dockIcon) {
					const rect = dockIcon.getBoundingClientRect();
					interactionRef.current.minimizeTarget = {
						x: rect.left,
						y: rect.top,
						width: rect.width,
						height: rect.height,
					};
				}
			}
		}
		prevMinimizedRef.current = windowState.isMinimized;
	}, [windowState.isMinimized, windowState.appId, interactionRef]);

	useEffect(() => {
		if (!isRestoring) return;
		// Double rAF: let the small frame paint before growing to full size.
		// Keyed on the state itself (not the restore edge) so a StrictMode
		// remount reschedules instead of stranding the window at dock size.
		let raf2 = 0;
		const raf1 = requestAnimationFrame(() => {
			raf2 = requestAnimationFrame(() => {
				setIsRestoring(false);
				interactionRef.current.minimizeTarget = null;
			});
		});
		return () => {
			cancelAnimationFrame(raf1);
			if (raf2) cancelAnimationFrame(raf2);
		};
	}, [isRestoring, interactionRef]);

	const handleMinimize = useCallback(() => {
		if (typeof document !== 'undefined') {
			const dockIcon = document.querySelector(`[data-app-id="${windowState.appId}"]`);
			if (dockIcon) {
				const rect = dockIcon.getBoundingClientRect();
				interactionRef.current.minimizeTarget = {
					x: rect.left,
					y: rect.top,
					width: rect.width,
					height: rect.height,
				};
			}
		}
		setIsMinimizing(true);
		const id = windowState.id;
		setTimeout(
			() => useWindowsStore.getState().minimizeWindow(id),
			TIMING.WINDOW_MINIMIZE_DURATION
		);
	}, [windowState.id, windowState.appId, interactionRef]);

	const handleMaximize = useCallback(() => {
		useWindowsStore.getState().maximizeWindow(windowState.id);
	}, [windowState.id]);

	const handleTile = useCallback(
		(action: TileAction) => {
			if (typeof window === 'undefined') return;
			const rect = computeTileRect(action, windowState.width, windowState.height, {
				width: window.innerWidth,
				height: window.innerHeight,
			});
			const store = useWindowsStore.getState();
			store.updateWindow(windowState.id, {
				x: rect.x,
				y: rect.y,
				width: rect.width,
				height: rect.height,
				isMaximized: false,
			});
			store.focusWindow(windowState.id);
		},
		[windowState.id, windowState.width, windowState.height]
	);

	const handleActivate = useCallback(() => {
		if (!windowState.isFocused) {
			useWindowsStore.getState().focusWindow(windowState.id);
		}
	}, [windowState.id, windowState.isFocused]);

	const handleDoubleClick = useCallback(
		(e: React.MouseEvent) => {
			const target = e.target as HTMLElement;
			// Maximize only from non-interactive header space so that
			// double-clicking app content never changes window geometry.
			if (target.closest('.window-header') && !target.closest('button')) {
				handleMaximize();
			}
		},
		[handleMaximize]
	);

	// Minimize/restore edge handled during render — so the commit that flips
	// isMinimized paints at the dock icon immediately (no full-size flash),
	// then the effect above grows the window back after paint.
	if (prevMinimized !== windowState.isMinimized) {
		setPrevMinimized(windowState.isMinimized);
		if (windowState.isMinimized) {
			setIsMinimizing(false);
		} else if (prevMinimized) {
			setIsMinimizing(false);
			if (interactionRef.current.minimizeTarget) {
				setIsRestoring(true);
				setIsSettling(true);
			}
		}
	}

	// Keep minimized windows mounted so in-memory app state (tabs, unsaved drafts,
	// scroll position, split widths, running audio) survives minimize/restore like macOS.
	const isHiddenMinimized = windowState.isMinimized && !exposeTile;

	useEffect(() => {
		const el = windowRef.current;
		if (!el) return;
		el.inert = isHiddenMinimized;
		if (
			isHiddenMinimized &&
			document.activeElement instanceof HTMLElement &&
			el.contains(document.activeElement)
		) {
			document.activeElement.blur();
		}
	}, [isHiddenMinimized, windowRef]);

	const windowStyle: React.CSSProperties = { zIndex: windowState.zIndex, top: 0, left: 0 };
	const fullPxWidth = Math.max(WINDOW.MIN_WIDTH, viewport.width);
	const fullPxHeight = Math.max(WINDOW.MIN_HEIGHT, viewport.height - 28);
	const restingPxWidth = windowState.isMaximized ? fullPxWidth : windowState.width;
	const restingPxHeight = windowState.isMaximized ? fullPxHeight : windowState.height;
	const restingWidth = `${restingPxWidth}px`;
	const restingHeight = `${restingPxHeight}px`;
	const restingTransform = windowState.isMaximized
		? 'translate3d(0, 28px, 0)'
		: `translate3d(${windowState.x}px, ${windowState.y}px, 0)`;

	if (isHiddenMinimized) {
		// Preserve laid-out dimensions & React state while skipping GPU paint/rasterization.
		windowStyle.width = restingWidth;
		windowStyle.height = restingHeight;
		windowStyle.transform = restingTransform;
		windowStyle.visibility = 'hidden';
		windowStyle.contentVisibility = 'hidden';
		windowStyle.opacity = 0;
		windowStyle.pointerEvents = 'none';
		windowStyle.transition = 'none';
	} else if (exposeTile) {
		// Exposé overrides geometry: scale the stored size into the tile.
		windowStyle.width = `${windowState.width}px`;
		windowStyle.height = `${windowState.height}px`;
		windowStyle.transform = `translate3d(${exposeTile.x}px, ${exposeTile.y}px, 0) scale(${exposeTile.scale})`;
		windowStyle.transformOrigin = 'top left';
		windowStyle.opacity = 1;
		windowStyle.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease';
	} else if ((isMinimizing || isRestoring) && interactionRef.current.minimizeTarget) {
		// Pure GPU scale+translate from resting box to Dock rect — zero width/height layout reflow.
		const target = interactionRef.current.minimizeTarget;
		const sx = Math.max(0.05, target.width / Math.max(1, restingPxWidth));
		const sy = Math.max(0.05, target.height / Math.max(1, restingPxHeight));
		windowStyle.width = restingWidth;
		windowStyle.height = restingHeight;
		windowStyle.transformOrigin = 'top left';
		windowStyle.transform = `translate3d(${target.x}px, ${target.y}px, 0) scale(${sx}, ${sy})`;
		windowStyle.opacity = 0;
		windowStyle.transition = isRestoring
			? 'none'
			: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease';
	} else if (isOpening && windowState.originRect) {
		// Pure GPU scale+translate from Dock icon to resting window — avoids 60fps reflow & @container thrashing.
		const sx = Math.max(0.05, windowState.originRect.width / Math.max(1, restingPxWidth));
		const sy = Math.max(0.05, windowState.originRect.height / Math.max(1, restingPxHeight));
		windowStyle.width = restingWidth;
		windowStyle.height = restingHeight;
		windowStyle.transformOrigin = 'top left';
		windowStyle.transform = `translate3d(${windowState.originRect.x}px, ${windowState.originRect.y}px, 0) scale(${sx}, ${sy})`;
		windowStyle.opacity = 0;
		windowStyle.transition = 'none';
	} else if (isOpening) {
		windowStyle.width = restingWidth;
		windowStyle.height = restingHeight;
		windowStyle.transformOrigin = 'center center';
		windowStyle.transform = `${restingTransform} scale(0.94)`;
		windowStyle.opacity = 0;
		windowStyle.transition = 'none';
	} else {
		windowStyle.width = restingWidth;
		windowStyle.height = restingHeight;
		windowStyle.transformOrigin = isClosing ? 'center center' : 'top left';
		windowStyle.transform = isClosing ? `${restingTransform} scale(0.95)` : restingTransform;
		windowStyle.opacity = isClosing ? 0 : 1;
		windowStyle.transition =
			isDragging || isResizing
				? 'none'
				: isClosing
					? 'transform 180ms cubic-bezier(0.32, 0, 0.67, 0), opacity 160ms ease'
					: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, border-radius 220ms ease';
	}

	const isMaximizedFull = windowState.isMaximized && !exposeTile && !isMinimizing && !isRestoring;

	const isAnimatingTransform =
		isDragging ||
		isResizing ||
		isOpening ||
		isSettling ||
		isMinimizing ||
		isRestoring ||
		isClosing ||
		Boolean(exposeTile);

	const containerClasses = [
		'fixed flex flex-col',
		isMaximizedFull
			? 'rounded-none border-0 shadow-none bg-white dark:bg-[#1e1e20]'
			: 'rounded-xl border border-black/10 dark:border-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.1)]',
		'overflow-hidden',
		isAnimatingTransform ? 'will-change-transform' : '',
		exposeTile ? 'expose-tile cursor-pointer' : '',
		isMaximizedFull
			? windowState.isFocused
				? 'z-50'
				: 'z-10'
			: windowState.isFocused
				? 'shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5),0_0_1px_0_rgba(0,0,0,0.5)] dark:shadow-[0_30px_80px_-10px_rgba(0,0,0,0.6)] z-50'
				: 'shadow-[0_10px_30px_-5px_rgba(0,0,0,0.2)] opacity-95 z-10',
		isClosing ? 'pointer-events-none' : '',
	]
		.filter(Boolean)
		.join(' ');

	return (
		<>
			{!exposeTile && !isHiddenMinimized && (
				<SnapPreviewOverlay zone={snapZone} zIndex={windowState.zIndex} />
			)}
			<div
				ref={windowRef}
				className={containerClasses}
				style={windowStyle}
				aria-hidden={isHiddenMinimized || undefined}
				onMouseDownCapture={exposeTile ? undefined : handleActivate}
				onMouseDown={exposeTile ? undefined : e => handleMouseDown(e, windowState)}
				onDoubleClick={exposeTile ? undefined : handleDoubleClick}
				onClick={exposeTile ? () => onExposeSelect?.(windowState.id) : undefined}
				onKeyDown={
					exposeTile
						? e => {
								if (e.key !== 'Enter' && e.key !== ' ') return;
								e.preventDefault();
								onExposeSelect?.(windowState.id);
							}
						: undefined
				}
				role={exposeTile ? 'button' : undefined}
				tabIndex={exposeTile ? 0 : undefined}
				aria-label={exposeTile ? `Exposé: focus ${windowState.title}` : undefined}
			>
				<WindowHeader
					windowState={windowState}
					isDragging={isDragging}
					isResizing={isResizing}
					onClose={handleClose}
					onMinimize={handleMinimize}
					onMaximize={handleMaximize}
					onTile={exposeTile ? undefined : handleTile}
				/>

				<div
					style={{ contain: 'layout style' }}
					className={`window-content flex-1 bg-white dark:bg-[#1E1E1E] text-black dark:text-white overflow-hidden relative ${
						!windowState.isFocused ? 'pointer-events-none opacity-95' : ''
					}`}
				>
					<WindowAppBody Component={Component} appName={app?.name} />
					{!windowState.isFocused && <div className="absolute inset-0 z-10" />}
				</div>

				{!windowState.isMaximized && !exposeTile && (
					<>
						<div
							aria-hidden="true"
							className="absolute top-0 right-0 bottom-6 w-1.5 cursor-ew-resize z-40"
							onMouseDown={e => handleResizeStart(e, windowState, 'e')}
						/>
						<div
							aria-hidden="true"
							className="absolute top-0 left-0 bottom-4 w-1.5 cursor-ew-resize z-40"
							onMouseDown={e => handleResizeStart(e, windowState, 'w')}
						/>
						<div
							aria-hidden="true"
							className="absolute bottom-0 left-4 right-6 h-1.5 cursor-ns-resize z-40"
							onMouseDown={e => handleResizeStart(e, windowState, 's')}
						/>
						<div
							aria-hidden="true"
							className="absolute bottom-0 left-0 w-4 h-4 cursor-nesw-resize z-50"
							onMouseDown={e => handleResizeStart(e, windowState, 'sw')}
						/>
						<button
							className="absolute bottom-0 right-0 w-6 h-6 cursor-nwse-resize z-50 opacity-0 focus-visible:opacity-100 focus-visible:bg-ios-blue/40 focus-visible:rounded-tl-lg focus:outline-none"
							onMouseDown={e => handleResizeStart(e, windowState)}
							onKeyDown={e => {
								if (e.key !== 'Enter' && e.key !== ' ') return;
								e.preventDefault();
								// Keyboard alternative: toggle a 100px step so keyboard
								// users are not limited to pointer resizing.
								useWindowsStore.getState().updateWindow(windowState.id, {
									width: Math.max(320, windowState.width + (e.shiftKey ? -100 : 100)),
									height: Math.max(200, windowState.height + (e.shiftKey ? -100 : 100)),
								});
							}}
							aria-label="Resize"
							tabIndex={0}
						/>
					</>
				)}
			</div>
		</>
	);
}

export default memo(Window);
