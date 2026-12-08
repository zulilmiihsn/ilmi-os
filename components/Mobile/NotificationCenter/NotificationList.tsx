'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Bell } from 'lucide-react';
import Image from 'next/image';
import type { NotificationItem } from '@/stores/notifications';
import { triggerHaptic } from '@/utils/haptic';

interface NotificationListProps {
	notifications: NotificationItem[];
	isOpen: boolean;
	onClose: () => void;
	onOpenApp?: (appId: string) => void;
	onDismiss: (id: string) => void;
	onClearAll: () => void;
}

const DISMISS_DURATION_MS = 280;
const CLEAR_ALL_SLIDE_MS = 340;
const CLEAR_ALL_STAGGER_MS = 65;
const SWIPE_DISMISS_PX = 68;

const isSafeLocalIcon = (icon: unknown): icon is string =>
	typeof icon === 'string' && icon.startsWith('/') && !icon.startsWith('//');

export default function NotificationList({
	notifications,
	isOpen,
	onClose,
	onOpenApp,
	onDismiss,
	onClearAll,
}: NotificationListProps) {
	const [dismissingIds, setDismissingIds] = useState<Map<string, 'left' | 'right'>>(
		() => new Map()
	);
	const [isClearingAll, setIsClearingAll] = useState(false);
	const [dragState, setDragState] = useState<{ id: string; dx: number } | null>(null);
	const pointerStartRef = useRef<{
		id: string;
		x: number;
		y: number;
		locked: 'x' | 'y' | null;
	} | null>(null);
	const suppressClickIdRef = useRef<string | null>(null);
	const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

	const clearAllTimers = useCallback(() => {
		timersRef.current.forEach(timer => clearTimeout(timer));
		timersRef.current.clear();
	}, []);

	useEffect(() => {
		return () => clearAllTimers();
	}, [clearAllTimers]);

	useEffect(() => {
		if (!isOpen) {
			clearAllTimers();
			setDismissingIds(new Map());
			setIsClearingAll(false);
			setDragState(null);
			pointerStartRef.current = null;
		}
	}, [clearAllTimers, isOpen]);

	const handleAnimatedDismiss = useCallback(
		(id: string, dir: 'left' | 'right' = 'left') => {
			if (dismissingIds.has(id) || isClearingAll) return;
			triggerHaptic('light');
			setDismissingIds(prev => {
				const next = new Map(prev);
				next.set(id, dir);
				return next;
			});
			const timer = setTimeout(() => {
				timersRef.current.delete(timer);
				onDismiss(id);
				setDismissingIds(prev => {
					if (!prev.has(id)) return prev;
					const next = new Map(prev);
					next.delete(id);
					return next;
				});
			}, DISMISS_DURATION_MS);
			timersRef.current.add(timer);
		},
		[dismissingIds, isClearingAll, onDismiss]
	);

	const handleAnimatedClearAll = useCallback(() => {
		if (notifications.length === 0 || isClearingAll) return;
		triggerHaptic('light');
		setIsClearingAll(true);
		const totalWait =
			CLEAR_ALL_SLIDE_MS + Math.min(notifications.length - 1, 6) * CLEAR_ALL_STAGGER_MS + 40;
		const timer = setTimeout(() => {
			timersRef.current.delete(timer);
			onClearAll();
			setIsClearingAll(false);
			setDismissingIds(new Map());
		}, totalWait);
		timersRef.current.add(timer);
	}, [isClearingAll, notifications.length, onClearAll]);

	if (notifications.length === 0) {
		return (
			<div className="flex-1 w-full max-w-md mx-auto px-4 pb-6 flex items-end justify-center">
				<p
					className="text-[15px] font-normal tracking-[0.015em] text-white/75 [text-shadow:0_1px_4px_rgba(0,0,0,0.45)] transition-opacity duration-300"
					style={{ opacity: isOpen ? 1 : 0 }}
				>
					No Older Notifications
				</p>
			</div>
		);
	}

	const openNotificationApp = (id: string, appId?: string) => {
		if (suppressClickIdRef.current === id) {
			suppressClickIdRef.current = null;
			return;
		}
		triggerHaptic('light');
		if (onOpenApp && appId) {
			onClose();
			onOpenApp(appId);
		}
	};

	return (
		<div className="flex-1 w-full max-w-md mx-auto px-4 py-3 overflow-y-auto overflow-x-hidden">
			<div
				className="flex items-center justify-between px-1 pt-1 pb-3"
				style={{
					transition: 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease',
					transform: isOpen && !isClearingAll ? 'translateY(0)' : 'translateY(-12px)',
					opacity: isOpen && !isClearingAll ? 1 : 0,
				}}
			>
				<span className="text-white/95 text-[21px] font-normal tracking-[-0.015em] leading-tight [text-shadow:0_1px_8px_rgba(0,0,0,0.32)]">
					Notification Center
				</span>
				<button
					type="button"
					tabIndex={isOpen ? 0 : -1}
					aria-label="Clear All"
					onClick={handleAnimatedClearAll}
					className="bg-white/72 hover:bg-white/84 active:bg-white/90 text-gray-900 border-white/55 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.65),0_2px_10px_rgba(0,0,0,0.12)] dark:bg-[#1e1e20]/58 dark:hover:bg-[#1e1e20]/72 dark:active:bg-[#1e1e20]/80 dark:text-white/95 dark:border-white/18 dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.22),0_2px_10px_rgba(0,0,0,0.24)] backdrop-blur-xl backdrop-saturate-150 border text-[13px] font-medium active:scale-[0.96] px-3.5 py-1.5 rounded-full transition-[transform,background-color] duration-150 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
				>
					Clear
				</button>
			</div>

			<div>
				{notifications.map((item, idx) => {
					const exitDir = dismissingIds.get(item.id);
					const isSingleDismissing = Boolean(exitDir) && !isClearingAll;
					const isExiting = isClearingAll || isSingleDismissing;
					const isDraggingThis = dragState?.id === item.id;
					const dragDx = isDraggingThis ? dragState.dx : 0;
					const exitDelayMs = isClearingAll ? Math.min(idx, 6) * CLEAR_ALL_STAGGER_MS : 0;
					const enterDelayMs = isOpen ? Math.min(180, 40 + idx * 35) : 0;

					const exitTranslateX = exitDir === 'right' || isClearingAll ? '115%' : '-115%';
					const cardTransform = isDraggingThis
						? `translate3d(${dragDx}px, 0, 0)`
						: isExiting
							? `translate3d(${exitTranslateX}, 0, 0)`
							: isOpen
								? 'translate3d(0, 0, 0) scale(1)'
								: 'translate3d(0, -16px, 0) scale(0.96)';

					const cardOpacity = isDraggingThis
						? Math.max(0.25, 1 - Math.abs(dragDx) / 220)
						: isExiting
							? 0
							: isOpen
								? 1
								: 0;

					const cardTransition = isDraggingThis
						? 'none'
						: isClearingAll
							? `transform ${CLEAR_ALL_SLIDE_MS}ms cubic-bezier(0.32, 0.72, 0, 1) ${exitDelayMs}ms, opacity 220ms ease-in ${exitDelayMs + 100}ms`
							: isSingleDismissing
								? `transform ${DISMISS_DURATION_MS}ms cubic-bezier(0.32, 0.72, 0, 1), opacity 200ms ease-in 60ms`
								: `transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) ${enterDelayMs}ms, opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1) ${enterDelayMs}ms`;

					return (
						<div
							key={item.id}
							style={{
								display: 'grid',
								gridTemplateRows: isSingleDismissing ? '0fr' : '1fr',
								marginBottom: isSingleDismissing ? 0 : 12,
								transition: isSingleDismissing
									? 'grid-template-rows 0.22s cubic-bezier(0.22, 1, 0.36, 1) 0.08s, margin-bottom 0.22s cubic-bezier(0.22, 1, 0.36, 1) 0.08s'
									: 'none',
							}}
						>
							<div className={isSingleDismissing ? 'overflow-hidden' : 'overflow-visible'}>
								<div
									data-notification-id={item.id}
									onDragStart={e => e.preventDefault()}
									onPointerDown={e => {
										if (isExiting) return;
										pointerStartRef.current = {
											id: item.id,
											x: e.clientX,
											y: e.clientY,
											locked: null,
										};
										e.currentTarget.setPointerCapture(e.pointerId);
									}}
									onPointerMove={e => {
										const start = pointerStartRef.current;
										if (!start || start.id !== item.id) return;
										const dx = e.clientX - start.x;
										const dy = e.clientY - start.y;
										if (!start.locked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
											start.locked = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
										}
										if (start.locked === 'x') {
											e.stopPropagation();
											suppressClickIdRef.current = item.id;
											setDragState({ id: item.id, dx });
										}
									}}
									onPointerUp={e => {
										const start = pointerStartRef.current;
										if (!start || start.id !== item.id) return;
										pointerStartRef.current = null;
										const dx = e.clientX - start.x;
										setDragState(null);
										if (start.locked === 'x' && Math.abs(dx) >= SWIPE_DISMISS_PX) {
											handleAnimatedDismiss(item.id, dx > 0 ? 'right' : 'left');
										}
									}}
									onPointerCancel={() => {
										pointerStartRef.current = null;
										setDragState(null);
									}}
									className="relative bg-white/70 dark:bg-[#1e1e20]/62 backdrop-blur-xl backdrop-saturate-150 border border-white/45 dark:border-white/16 text-gray-900 dark:text-white rounded-[22px] shadow-[0_6px_22px_rgba(0,0,0,0.16)] touch-pan-y select-none"
									style={{
										transition: cardTransition,
										transform: cardTransform,
										opacity: cardOpacity,
									}}
								>
									<button
										type="button"
										tabIndex={isOpen ? 0 : -1}
										aria-label={`Open ${item.appName}: ${item.title}`}
										onClick={() => openNotificationApp(item.id, item.appId)}
										onKeyDown={e => {
											if (e.key === 'Delete' || e.key === 'Backspace') {
												e.preventDefault();
												handleAnimatedDismiss(item.id, 'left');
											}
										}}
										className="w-full flex items-center gap-3 px-3.5 py-3 text-left bg-transparent border-0 cursor-pointer rounded-[22px] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
									>
										{/* Modern iOS Left-Aligned Squircle App Icon */}
										<div className="w-[38px] h-[38px] relative rounded-[9px] overflow-hidden bg-black/10 dark:bg-white/15 flex items-center justify-center shrink-0 shadow-xs">
											{isSafeLocalIcon(item.appIcon) ? (
												<Image
													src={item.appIcon}
													alt={item.appName}
													width={38}
													height={38}
													draggable={false}
													className="w-full h-full object-cover pointer-events-none"
													unoptimized
												/>
											) : (
												<Bell
													aria-hidden="true"
													size={18}
													className="text-gray-800 dark:text-white"
												/>
											)}
										</div>

										<div className="flex-1 min-w-0">
											<div className="flex items-center justify-between gap-2 mb-0.5">
												<div className="text-[14px] font-semibold text-gray-900 dark:text-white leading-tight truncate">
													{item.title}
												</div>
												<span className="text-[12px] text-black/50 dark:text-white/50 font-normal shrink-0">
													{item.time}
												</span>
											</div>
											<div className="text-[13px] text-black/80 dark:text-white/85 leading-snug line-clamp-2">
												{item.message}
											</div>
										</div>
									</button>
								</div>
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
}
