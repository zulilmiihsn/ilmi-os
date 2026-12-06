'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { WindowState } from '../../../types';
import type { TileAction } from '../../../utils/windowSnap';

const TILE_POPOVER_OPEN_DELAY_MS = 350;
const TILE_POPOVER_CLOSE_DELAY_MS = 180;
const TILE_POPOVER_WIDTH = 196;

interface WindowHeaderProps {
	windowState: WindowState;
	isDragging: boolean;
	isResizing: boolean;
	onClose: () => void;
	onMinimize: () => void;
	onMaximize: () => void;
	onTile?: (action: TileAction) => void;
}

function TrafficButton({
	activeColor,
	unfocusedColor,
	glyphColor,
	focused,
	label,
	onClick,
	onMouseEnter,
	onMouseLeave,
	buttonRef,
	path,
}: {
	activeColor: string;
	unfocusedColor: string;
	glyphColor: string;
	focused: boolean;
	label: string;
	onClick: (e: React.MouseEvent) => void;
	onMouseEnter?: () => void;
	onMouseLeave?: () => void;
	buttonRef?: React.RefObject<HTMLButtonElement>;
	path: React.ReactNode;
}) {
	return (
		<button
			ref={buttonRef}
			type="button"
			className={`w-[12px] h-[12px] rounded-full ${focused ? activeColor : unfocusedColor} flex items-center justify-center text-transparent ${glyphColor} active:brightness-90 transition-colors p-0 border-none leading-none focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue`}
			onClick={onClick}
			onMouseEnter={onMouseEnter}
			onMouseLeave={onMouseLeave}
			onMouseDown={e => e.stopPropagation()}
			onDoubleClick={e => e.stopPropagation()}
			aria-label={label}
		>
			<svg
				className="w-[12px] h-[12px] opacity-0 group-hover/controls:opacity-100 block transition-opacity"
				viewBox="0 0 12 12"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.25"
				strokeLinecap="round"
				strokeLinejoin="round"
				shapeRendering="geometricPrecision"
				aria-hidden="true"
			>
				{path}
			</svg>
		</button>
	);
}

const TILE_OPTIONS: ReadonlyArray<{
	action: TileAction;
	label: string;
	shortLabel: string;
	fillRect: { x: number; y: number; width: number; height: number };
}> = [
	{
		action: 'left',
		label: 'Tile Window to Left of Screen',
		shortLabel: 'Left',
		fillRect: { x: 2.5, y: 2.5, width: 10, height: 15 },
	},
	{
		action: 'right',
		label: 'Tile Window to Right of Screen',
		shortLabel: 'Right',
		fillRect: { x: 13.5, y: 2.5, width: 10, height: 15 },
	},
	{
		action: 'fill',
		label: 'Fill Screen',
		shortLabel: 'Fill',
		fillRect: { x: 2.5, y: 2.5, width: 21, height: 15 },
	},
	{
		action: 'center',
		label: 'Center Window',
		shortLabel: 'Center',
		fillRect: { x: 6.5, y: 4.5, width: 13, height: 11 },
	},
];

export default function WindowHeader({
	windowState,
	isDragging,
	isResizing,
	onClose,
	onMinimize,
	onMaximize,
	onTile,
}: WindowHeaderProps) {
	const greenBtnRef = useRef<HTMLButtonElement>(null);
	const popoverRef = useRef<HTMLDivElement>(null);
	const openTimerRef = useRef<number | null>(null);
	const closeTimerRef = useRef<number | null>(null);
	const [tileMenuPos, setTileMenuPos] = useState<{ left: number; top: number } | null>(null);

	const clearTimers = useCallback(() => {
		if (openTimerRef.current !== null) {
			window.clearTimeout(openTimerRef.current);
			openTimerRef.current = null;
		}
		if (closeTimerRef.current !== null) {
			window.clearTimeout(closeTimerRef.current);
			closeTimerRef.current = null;
		}
	}, []);

	const closeTileMenu = useCallback(() => {
		clearTimers();
		setTileMenuPos(null);
	}, [clearTimers]);

	const scheduleOpenTileMenu = useCallback(() => {
		if (!onTile || isDragging || isResizing) return;
		if (closeTimerRef.current !== null) {
			window.clearTimeout(closeTimerRef.current);
			closeTimerRef.current = null;
		}
		if (tileMenuPos) return;
		if (openTimerRef.current !== null) return;
		openTimerRef.current = window.setTimeout(() => {
			openTimerRef.current = null;
			const rect = greenBtnRef.current?.getBoundingClientRect();
			if (!rect) return;
			const maxLeft = Math.max(8, window.innerWidth - TILE_POPOVER_WIDTH - 8);
			const left = Math.max(8, Math.min(Math.round(rect.left - 12), maxLeft));
			const top = Math.round(rect.bottom + 8);
			setTileMenuPos({ left, top });
		}, TILE_POPOVER_OPEN_DELAY_MS);
	}, [onTile, isDragging, isResizing, tileMenuPos]);

	const scheduleCloseTileMenu = useCallback(() => {
		if (openTimerRef.current !== null) {
			window.clearTimeout(openTimerRef.current);
			openTimerRef.current = null;
		}
		if (closeTimerRef.current !== null) return;
		closeTimerRef.current = window.setTimeout(() => {
			closeTimerRef.current = null;
			setTileMenuPos(null);
		}, TILE_POPOVER_CLOSE_DELAY_MS);
	}, []);

	useEffect(() => {
		if (isDragging || isResizing || windowState.isMinimized) {
			closeTileMenu();
		}
	}, [isDragging, isResizing, windowState.isMinimized, closeTileMenu]);

	useEffect(() => {
		return () => clearTimers();
	}, [clearTimers]);

	useEffect(() => {
		if (!tileMenuPos) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				closeTileMenu();
			}
		};
		const onPointerDown = (e: MouseEvent) => {
			const target = e.target as Node | null;
			if (
				target &&
				!popoverRef.current?.contains(target) &&
				!greenBtnRef.current?.contains(target)
			) {
				closeTileMenu();
			}
		};
		window.addEventListener('keydown', onKeyDown);
		window.addEventListener('mousedown', onPointerDown);
		return () => {
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('mousedown', onPointerDown);
		};
	}, [tileMenuPos, closeTileMenu]);

	const stop = (fn: () => void) => (e: React.MouseEvent) => {
		e.stopPropagation();
		closeTileMenu();
		fn();
	};
	const isActive = isDragging || isResizing || windowState.isFocused;
	const surfaceClasses = windowState.isMaximized
		? isActive
			? 'bg-[#f2f2f4] dark:bg-[#262628] border-b border-black/10 dark:border-black/40'
			: 'bg-[#f4f4f4] dark:bg-[#222224] border-b border-black/5 dark:border-white/5'
		: isActive
			? 'backdrop-blur-md bg-[#ececec]/92 dark:bg-[#2a2a2c]/92 border-b border-black/10 dark:border-black/40'
			: 'backdrop-blur-md bg-[#f4f4f4]/90 dark:bg-[#222224]/90 border-b border-black/5 dark:border-white/5';

	return (
		<div
			className={`window-header h-[37px] flex items-center justify-between px-[12px] shrink-0 select-none transition-colors duration-200 ${surfaceClasses}`}
		>
			<div className="flex items-center gap-[8px] group/controls">
				<TrafficButton
					activeColor="bg-[#ff5f57] ring-[0.5px] ring-black/20 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.35)]"
					unfocusedColor="bg-black/15 dark:bg-white/20 ring-[0.5px] ring-black/10 dark:ring-white/10 group-hover/controls:bg-[#ff5f57] group-hover/controls:ring-black/20"
					glyphColor="group-hover/controls:text-[#4d0000]/85"
					focused={windowState.isFocused}
					label="Close"
					onClick={stop(onClose)}
					path={<path d="M3.5 3.5L8.5 8.5M8.5 3.5L3.5 8.5" />}
				/>
				<TrafficButton
					activeColor="bg-[#febc2e] ring-[0.5px] ring-black/20 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.35)]"
					unfocusedColor="bg-black/15 dark:bg-white/20 ring-[0.5px] ring-black/10 dark:ring-white/10 group-hover/controls:bg-[#febc2e] group-hover/controls:ring-black/20"
					glyphColor="group-hover/controls:text-[#995700]/90"
					focused={windowState.isFocused}
					label="Minimize"
					onClick={stop(onMinimize)}
					path={<path d="M2.75 6H9.25" />}
				/>
				<TrafficButton
					buttonRef={greenBtnRef}
					activeColor="bg-[#28c840] ring-[0.5px] ring-black/20 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.35)]"
					unfocusedColor="bg-black/15 dark:bg-white/20 ring-[0.5px] ring-black/10 dark:ring-white/10 group-hover/controls:bg-[#28c840] group-hover/controls:ring-black/20"
					glyphColor="group-hover/controls:text-[#006500]/90"
					focused={windowState.isFocused}
					label="Maximize"
					onClick={stop(onMaximize)}
					onMouseEnter={scheduleOpenTileMenu}
					onMouseLeave={scheduleCloseTileMenu}
					path={
						<g fill="currentColor" stroke="none">
							<path d="M3.25 8.75V4.75L7.25 8.75H3.25Z" />
							<path d="M8.75 3.25V7.25L4.75 3.25H8.75Z" />
						</g>
					}
				/>
			</div>
			<div
				className={`text-[13px] font-semibold tracking-tight transition-colors ${
					windowState.isFocused
						? 'text-gray-800 dark:text-gray-100'
						: 'text-gray-500 dark:text-gray-400'
				}`}
			>
				{windowState.title}
			</div>
			<div className="w-14" />

			{/* macOS Sequoia Green Button Hover Window Tiling Popover */}
			{tileMenuPos &&
				onTile &&
				typeof document !== 'undefined' &&
				createPortal(
					<div
						ref={popoverRef}
						role="menu"
						aria-label="Move and Resize"
						style={{ left: tileMenuPos.left, top: tileMenuPos.top, width: TILE_POPOVER_WIDTH }}
						onMouseEnter={() => {
							if (closeTimerRef.current !== null) {
								window.clearTimeout(closeTimerRef.current);
								closeTimerRef.current = null;
							}
						}}
						onMouseLeave={scheduleCloseTileMenu}
						onMouseDown={e => e.stopPropagation()}
						className="fixed z-[9995] rounded-xl bg-white/75 dark:bg-[#1e1e20]/80 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.22)] p-2 select-none animate-in fade-in zoom-in-95 duration-150"
					>
						<div className="px-1.5 pb-1.5 text-[10.5px] font-semibold tracking-tight text-gray-500 dark:text-gray-400">
							Move &amp; Resize
						</div>
						<div className="grid grid-cols-4 gap-1 px-0.5 pb-1.5">
							{TILE_OPTIONS.map(option => (
								<button
									key={option.action}
									type="button"
									role="menuitem"
									aria-label={option.label}
									title={option.label}
									onClick={e => {
										e.stopPropagation();
										closeTileMenu();
										onTile(option.action);
									}}
									className="group/tile flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg hover:bg-ios-blue hover:text-white text-gray-700 dark:text-gray-200 transition-colors active:scale-95 focus:outline-none focus-visible:outline-2 focus-visible:outline-ios-blue"
								>
									<svg
										aria-hidden="true"
										width="26"
										height="20"
										viewBox="0 0 26 20"
										fill="none"
										className="shrink-0"
									>
										<rect
											x="0.75"
											y="0.75"
											width="24.5"
											height="18.5"
											rx="3"
											stroke="currentColor"
											strokeOpacity="0.45"
											strokeWidth="1.2"
										/>
										<rect
											x={option.fillRect.x}
											y={option.fillRect.y}
											width={option.fillRect.width}
											height={option.fillRect.height}
											rx="1.5"
											fill="currentColor"
											fillOpacity="0.85"
										/>
									</svg>
									<span className="text-[9.5px] font-medium leading-none">{option.shortLabel}</span>
								</button>
							))}
						</div>
						<div className="h-px bg-black/10 dark:bg-white/10 my-1" />
						<button
							type="button"
							role="menuitem"
							onClick={stop(onMaximize)}
							className="w-full text-left px-2 py-1.5 rounded-lg text-[12px] font-medium text-gray-800 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors active:scale-[0.99] focus:outline-none focus-visible:outline-2 focus-visible:outline-ios-blue"
						>
							{windowState.isMaximized ? 'Exit Full Screen' : 'Enter Full Screen'}
						</button>
					</div>,
					document.body
				)}
		</div>
	);
}
