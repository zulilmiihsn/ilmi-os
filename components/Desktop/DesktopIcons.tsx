'use client';

import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type React from 'react';
import Image from 'next/image';
import {
	getItemsInFolder,
	moveToTrash,
	subscribeFileSystemChanged,
	type FileItem,
} from '@/utils/fileSystem';
import {
	DESKTOP_POSITIONS_CHANGED_EVENT,
	DESKTOP_POSITIONS_STORAGE_KEY,
	clampDesktopIconPosition,
	computeDefaultDesktopPosition,
	loadDesktopPositionsResult,
	saveDesktopPositions,
	snapDesktopIconToGrid,
	type DesktopIconPoint,
} from '@/utils/desktopIconPositions';
import { isEditableTextFile, requestOpenFileInTextEdit } from '../Apps/TextEdit/textEditBridge';
import { LiveCalendarIcon, LiveClockIcon } from '../Mobile/LiveAppIcon';

const DRAG_THRESHOLD_PX = 5;

interface DesktopIconsProps {
	selectedId?: string | null;
	onSelectId?: (id: string | null) => void;
}

interface IconMenuState {
	item: FileItem;
	x: number;
	y: number;
}

function isSafeIconPath(value: string | undefined): value is string {
	return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
}

function getFileExtension(name: string): string | null {
	const dotIndex = name.lastIndexOf('.');
	if (dotIndex <= 0 || dotIndex === name.length - 1) return null;
	return name.slice(dotIndex + 1, dotIndex + 5).toUpperCase();
}

function MacFolderIcon() {
	const uid = useId();
	const backId = `${uid}-back`;
	const frontId = `${uid}-front`;

	return (
		<svg
			viewBox="0 0 64 56"
			fill="none"
			aria-hidden="true"
			className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.38)]"
		>
			<defs>
				<linearGradient id={backId} x1="32" y1="4" x2="32" y2="52" gradientUnits="userSpaceOnUse">
					<stop offset="0%" stopColor="#5EB9FF" />
					<stop offset="100%" stopColor="#2B86E8" />
				</linearGradient>
				<linearGradient id={frontId} x1="32" y1="14" x2="32" y2="52" gradientUnits="userSpaceOnUse">
					<stop offset="0%" stopColor="#8AD4FF" stopOpacity="0.96" />
					<stop offset="55%" stopColor="#52B2FA" stopOpacity="0.94" />
					<stop offset="100%" stopColor="#2D90F0" stopOpacity="0.96" />
				</linearGradient>
			</defs>
			{/* Folder tab & backplate */}
			<path
				d="M6 10C6 6.68629 8.68629 4 12 4H22.4C24.2 4 25.9 4.85 27 6.3L29.2 9.2C29.8 10 30.7 10.5 31.7 10.5H52C55.3137 10.5 58 13.1863 58 16.5V46C58 49.3137 55.3137 52 52 52H12C8.68629 52 6 49.3137 6 46V10Z"
				fill={`url(#${backId})`}
			/>
			{/* Translucent macOS front pocket */}
			<rect
				x="4"
				y="14"
				width="56"
				height="38"
				rx="6.5"
				fill={`url(#${frontId})`}
				stroke="rgba(255,255,255,0.35)"
				strokeWidth="1"
			/>
			{/* Subtle top specular ridge */}
			<path d="M9 17.5H55" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeLinecap="round" />
		</svg>
	);
}

function MacFileIcon({ name }: { name: string }) {
	const uid = useId();
	const sheetId = `${uid}-sheet`;
	const foldId = `${uid}-fold`;
	const ext = getFileExtension(name);

	return (
		<svg
			viewBox="0 0 56 64"
			fill="none"
			aria-hidden="true"
			className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.38)]"
		>
			<defs>
				<linearGradient id={sheetId} x1="28" y1="4" x2="28" y2="60" gradientUnits="userSpaceOnUse">
					<stop offset="0%" stopColor="#FFFFFF" />
					<stop offset="100%" stopColor="#EEF2F7" />
				</linearGradient>
				<linearGradient id={foldId} x1="36" y1="4" x2="48" y2="16" gradientUnits="userSpaceOnUse">
					<stop offset="0%" stopColor="#E2E8F0" />
					<stop offset="100%" stopColor="#CBD5E1" />
				</linearGradient>
			</defs>
			<path
				d="M12 4H35.5L48 16.5V56C48 58.2091 46.2091 60 44 60H12C9.79086 60 8 58.2091 8 56V8C8 5.79086 9.79086 4 12 4Z"
				fill={`url(#${sheetId})`}
				stroke="rgba(15,23,42,0.16)"
				strokeWidth="1"
			/>
			<path
				d="M35.5 4V13.5C35.5 15.1569 36.8431 16.5 38.5 16.5H48L35.5 4Z"
				fill={`url(#${foldId})`}
			/>
			<rect x="14" y="23" width="22" height="2.4" rx="1.2" fill="#CBD5E1" />
			<rect x="14" y="29" width="28" height="2.4" rx="1.2" fill="#CBD5E1" />
			<rect x="14" y="35" width="24" height="2.4" rx="1.2" fill="#CBD5E1" />
			{ext && (
				<text
					x="28"
					y="52"
					textAnchor="middle"
					fill="#64748B"
					fontSize="9"
					fontWeight="700"
					fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
				>
					{ext}
				</text>
			)}
		</svg>
	);
}

function DesktopIcons({ selectedId: controlledSelectedId, onSelectId }: DesktopIconsProps = {}) {
	const [items, setItems] = useState<FileItem[]>([]);
	const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
	const [iconMenu, setIconMenu] = useState<IconMenuState | null>(null);
	const [viewport, setViewport] = useState({ width: 1440, height: 900 });
	const [savedPositions, setSavedPositions] = useState<Record<string, DesktopIconPoint>>({});
	const [dragState, setDragState] = useState<{ id: string; x: number; y: number } | null>(null);
	const writeLockedRef = useRef(false);
	const suppressNextClickRef = useRef(false);
	const iconRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
	const dragCleanupRef = useRef<(() => void) | null>(null);
	const dragSessionRef = useRef<{
		id: string;
		startX: number;
		startY: number;
		originX: number;
		originY: number;
		moved: boolean;
		currentX: number;
		currentY: number;
	} | null>(null);
	const selectedId = controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;
	const setSelectedId = onSelectId ?? setInternalSelectedId;

	const syncPositionsFromStorage = useCallback(() => {
		const loaded = loadDesktopPositionsResult();
		writeLockedRef.current = loaded.status === 'invalid';
		setSavedPositions(loaded.positions);
	}, []);

	useEffect(() => {
		const updateViewport = () => {
			setViewport({ width: window.innerWidth, height: window.innerHeight });
		};
		updateViewport();
		window.addEventListener('resize', updateViewport);
		return () => window.removeEventListener('resize', updateViewport);
	}, []);

	useEffect(() => {
		const refresh = () => setItems(getItemsInFolder('folder-desktop'));
		refresh();
		return subscribeFileSystemChanged(refresh);
	}, []);

	useEffect(() => {
		syncPositionsFromStorage();
		const handleStorage = (event: StorageEvent) => {
			if (event.key !== null && event.key !== DESKTOP_POSITIONS_STORAGE_KEY) return;
			syncPositionsFromStorage();
		};
		window.addEventListener('storage', handleStorage);
		window.addEventListener(DESKTOP_POSITIONS_CHANGED_EVENT, syncPositionsFromStorage);
		return () => {
			window.removeEventListener('storage', handleStorage);
			window.removeEventListener(DESKTOP_POSITIONS_CHANGED_EVENT, syncPositionsFromStorage);
		};
	}, [syncPositionsFromStorage]);

	useEffect(() => {
		if (!iconMenu) return;
		const close = () => setIconMenu(null);
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') setIconMenu(null);
		};
		window.addEventListener('click', close);
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('click', close);
			window.removeEventListener('keydown', onKey);
		};
	}, [iconMenu]);

	const resolvedPositions = useMemo(() => {
		const map = new Map<string, DesktopIconPoint>();
		const occupied: DesktopIconPoint[] = [];

		// First place icons that already have explicit user-dragged coordinates
		for (const item of items) {
			const saved = savedPositions[item.id];
			if (saved) {
				const clamped = clampDesktopIconPosition(saved.x, saved.y, viewport);
				map.set(item.id, clamped);
				occupied.push(clamped);
			}
		}

		// Place remaining icons neatly in the default macOS top-right column without colliding
		let defaultSlot = 0;
		for (const item of items) {
			if (map.has(item.id)) continue;
			const rawDefault = computeDefaultDesktopPosition(defaultSlot, viewport);
			defaultSlot += 1;
			const snapped = snapDesktopIconToGrid(rawDefault.x, rawDefault.y, viewport, occupied);
			map.set(item.id, snapped);
			occupied.push(snapped);
		}

		return map;
	}, [items, savedPositions, viewport]);

	const resolvedPositionsRef = useRef(resolvedPositions);
	resolvedPositionsRef.current = resolvedPositions;
	const savedPositionsRef = useRef(savedPositions);
	savedPositionsRef.current = savedPositions;
	const viewportRef = useRef(viewport);
	viewportRef.current = viewport;

	useEffect(() => {
		return () => {
			dragCleanupRef.current?.();
			dragCleanupRef.current = null;
		};
	}, []);

	const startIconDrag = useCallback(
		(item: FileItem, e: React.PointerEvent<HTMLButtonElement>) => {
			if (e.button !== 0) return;
			const origin = resolvedPositionsRef.current.get(item.id);
			if (!origin) return;

			dragCleanupRef.current?.();
			dragCleanupRef.current = null;

			dragSessionRef.current = {
				id: item.id,
				startX: e.clientX,
				startY: e.clientY,
				originX: origin.x,
				originY: origin.y,
				moved: false,
				currentX: origin.x,
				currentY: origin.y,
			};

			const handlePointerMove = (moveEvent: PointerEvent) => {
				const session = dragSessionRef.current;
				if (!session) return;
				const dx = moveEvent.clientX - session.startX;
				const dy = moveEvent.clientY - session.startY;
				if (!session.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

				if (!session.moved) {
					session.moved = true;
					setIconMenu(null);
					setSelectedId(session.id);
				}

				const clamped = clampDesktopIconPosition(
					session.originX + dx,
					session.originY + dy,
					viewportRef.current
				);
				session.currentX = clamped.x;
				session.currentY = clamped.y;
				setDragState({ id: session.id, x: clamped.x, y: clamped.y });
			};

			const cleanupListeners = () => {
				window.removeEventListener('pointermove', handlePointerMove);
				window.removeEventListener('pointerup', handlePointerUp);
				window.removeEventListener('pointercancel', handlePointerUp);
				if (dragCleanupRef.current === cleanupListeners) {
					dragCleanupRef.current = null;
				}
			};

			const handlePointerUp = () => {
				cleanupListeners();

				const session = dragSessionRef.current;
				dragSessionRef.current = null;
				setDragState(null);
				if (!session || !session.moved) return;

				suppressNextClickRef.current = true;
				const occupied: DesktopIconPoint[] = [];
				for (const [id, point] of resolvedPositionsRef.current.entries()) {
					if (id !== session.id) occupied.push(point);
				}
				const snapped = snapDesktopIconToGrid(
					session.currentX,
					session.currentY,
					viewportRef.current,
					occupied
				);
				const el = iconRefs.current.get(session.id);
				if (el) {
					// Re-enable smooth glide transition and flush layout at the dropped position
					// before applying the snapped grid coordinates so the icon visibly slides into place.
					el.style.transition =
						'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease';
					void el.offsetWidth;
				}
				const nextPositions: Record<string, DesktopIconPoint> = {
					...savedPositionsRef.current,
					[session.id]: snapped,
				};
				setSavedPositions(nextPositions);
				saveDesktopPositions(nextPositions, { writeLocked: writeLockedRef.current });
			};

			window.addEventListener('pointermove', handlePointerMove);
			window.addEventListener('pointerup', handlePointerUp);
			window.addEventListener('pointercancel', handlePointerUp);
			dragCleanupRef.current = cleanupListeners;
		},
		[setSelectedId]
	);

	function handleOpenItem(item: FileItem) {
		if (!item.aliasAppId && isEditableTextFile(item)) {
			requestOpenFileInTextEdit(item.id);
		} else {
			const targetAppId = item.aliasAppId ?? 'finder';
			window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: targetAppId }));
		}
		setSelectedId(null);
		setIconMenu(null);
	}

	if (items.length === 0) return null;

	return (
		<>
			<div className="absolute inset-0 pointer-events-none z-0">
				{items.map(item => {
					const isSelected = selectedId === item.id;
					const hasAppAliasIcon = Boolean(item.aliasAppId && isSafeIconPath(item.icon));
					const isDraggingThis = dragState?.id === item.id;
					const pos = isDraggingThis
						? { x: dragState.x, y: dragState.y }
						: (resolvedPositions.get(item.id) ?? { x: 16, y: 40 });

					return (
						<button
							key={item.id}
							ref={el => {
								if (el) iconRefs.current.set(item.id, el);
								else iconRefs.current.delete(item.id);
							}}
							type="button"
							data-desktop-icon-id={item.id}
							aria-label={`Open ${item.name}`}
							style={{
								transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
								transition: isDraggingThis
									? 'none'
									: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
							}}
							className={`pointer-events-auto absolute top-0 left-0 w-[84px] min-h-[88px] flex flex-col items-center justify-start gap-1 group cursor-default rounded-md select-none touch-none focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/80 ${
								isDraggingThis ? 'z-20 opacity-85 will-change-transform' : 'z-0'
							}`}
							onPointerDown={e => startIconDrag(item, e)}
							onClick={e => {
								e.stopPropagation();
								if (suppressNextClickRef.current) {
									suppressNextClickRef.current = false;
									return;
								}
								setIconMenu(null);
								setSelectedId(item.id);
							}}
							onContextMenu={e => {
								e.preventDefault();
								e.stopPropagation();
								setSelectedId(item.id);
								const x = Math.min(e.clientX, window.innerWidth - 170);
								const y = Math.min(e.clientY, window.innerHeight - 96);
								setIconMenu({ item, x, y });
							}}
							onDoubleClick={e => {
								e.stopPropagation();
								handleOpenItem(item);
							}}
							onKeyDown={e => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									e.stopPropagation();
									handleOpenItem(item);
								}
							}}
						>
							<div
								style={{ width: 62, height: 62, borderRadius: 7 }}
								className={`relative w-16 h-16 rounded-lg border transition-colors duration-100 flex items-center justify-center ${
									isSelected ? 'bg-black/20 border-white/35' : 'border-transparent'
								}`}
							>
								{hasAppAliasIcon && item.icon ? (
									<div className="relative w-12 h-12 flex items-center justify-center">
										{item.aliasAppId === 'calendar' ? (
											<LiveCalendarIcon
												size="compact"
												className="w-12 h-12 rounded-[11px] overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.3)]"
											/>
										) : item.aliasAppId === 'clock' ? (
											<LiveClockIcon className="w-12 h-12 rounded-[11px] overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.3)]" />
										) : (
											<div className="relative w-12 h-12 rounded-[22.5%] overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.3)]">
												<Image
													src={item.icon}
													alt=""
													fill
													sizes="48px"
													className="object-cover pointer-events-none"
													unoptimized
												/>
											</div>
										)}
										{/* Authentic macOS Alias curved arrow badge tucked cleanly inside bottom-left of icon */}
										<span
											aria-hidden="true"
											style={{ bottom: 1, left: 1 }}
											className="absolute bottom-0 left-0 w-[15px] h-[15px] rounded-[3.5px] bg-white/95 shadow-[0_1px_3px_rgba(0,0,0,0.3)] border border-black/15 flex items-center justify-center"
										>
											<svg
												viewBox="0 0 12 12"
												fill="none"
												stroke="#111827"
												strokeWidth="1.9"
												strokeLinecap="round"
												strokeLinejoin="round"
												className="w-2.5 h-2.5"
											>
												<path d="M2.5 9.5C2.8 6.5 4.8 4.8 8.5 4.8H9.5" />
												<polyline points="7 2.5 9.5 4.8 7 7.1" />
											</svg>
										</span>
									</div>
								) : item.type === 'folder' ? (
									<div className="w-[50px] h-[44px]">
										<MacFolderIcon />
									</div>
								) : (
									<div className="w-[42px] h-[48px]">
										<MacFileIcon name={item.name} />
									</div>
								)}
							</div>
							<span
								className={`max-w-[84px] text-[12px] font-medium text-white text-center leading-tight px-1.5 py-0.5 rounded-[4px] break-words line-clamp-2 transition-colors ${
									isSelected ? 'bg-[#007aff] text-white' : ''
								}`}
								style={
									isSelected
										? undefined
										: {
												textShadow: '0 1px 3px rgba(0,0,0,0.85), 0 0 8px rgba(0,0,0,0.45)',
											}
								}
							>
								{item.name}
							</span>
						</button>
					);
				})}
			</div>

			{iconMenu && (
				<div
					role="menu"
					aria-label={`${iconMenu.item.name} actions`}
					style={{ top: iconMenu.y, left: iconMenu.x }}
					className="fixed z-[9998] min-w-[160px] py-1 rounded-xl bg-white/72 dark:bg-[#1e1e20]/74 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.24)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] text-[13px] select-none animate-in fade-in zoom-in-95 duration-150"
					onClick={e => e.stopPropagation()}
					onContextMenu={e => {
						e.preventDefault();
						e.stopPropagation();
					}}
				>
					<button
						type="button"
						role="menuitem"
						onClick={() => handleOpenItem(iconMenu.item)}
						className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors"
					>
						Open
					</button>
					<div className="h-px my-1 mx-2.5 bg-black/10 dark:bg-white/12" />
					<button
						type="button"
						role="menuitem"
						onClick={() => {
							moveToTrash(iconMenu.item.id);
							if (selectedId === iconMenu.item.id) setSelectedId(null);
							setIconMenu(null);
						}}
						className="w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-ios-red hover:bg-ios-red hover:text-white transition-colors"
					>
						Move to Trash
					</button>
				</div>
			)}
		</>
	);
}

export default memo(DesktopIcons);
