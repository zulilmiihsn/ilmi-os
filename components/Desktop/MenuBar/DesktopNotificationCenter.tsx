'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Bell } from 'lucide-react';
import { useNotificationsStore } from '@/stores/notifications';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';

interface DesktopNotificationCenterProps {
	isOpen: boolean;
	onClose: () => void;
	batteryLevel: number;
	batteryCharging: boolean;
}

const RING_RADIUS = 19;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatToday(now: Date) {
	return {
		weekday: now.toLocaleDateString('en-US', { weekday: 'long' }),
		month: now.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
		day: String(now.getDate()),
	};
}

function isSafeIconPath(src: string | undefined): src is string {
	return typeof src === 'string' && src.startsWith('/') && !src.startsWith('//');
}

export default function DesktopNotificationCenter({
	isOpen,
	onClose,
	batteryLevel,
	batteryCharging,
}: DesktopNotificationCenterProps) {
	const notifications = useNotificationsStore(state => state.notifications);
	const hydrateNotifications = useNotificationsStore(state => state.hydrateNotifications);
	const dismissNotification = useNotificationsStore(state => state.dismissNotification);
	const clearAllNotifications = useNotificationsStore(state => state.clearAllNotifications);
	const panelRef = useRef<HTMLElement>(null);
	const [today, setToday] = useState(() => formatToday(new Date()));
	const [dismissingIds, setDismissingIds] = useState<Set<string>>(() => new Set());
	const [clearingAll, setClearingAll] = useState(false);
	const [dragState, setDragState] = useState<{ id: string; dx: number } | null>(null);
	const dragStartRef = useRef<{
		id: string;
		x: number;
		y: number;
		locked: 'x' | 'y' | null;
	} | null>(null);
	const suppressClickIdRef = useRef<string | null>(null);
	const timersRef = useRef<Set<number>>(new Set());

	useEffect(() => {
		const timers = timersRef.current;
		return () => {
			for (const timer of timers) window.clearTimeout(timer);
			timers.clear();
		};
	}, []);

	const handleDismissOne = (id: string) => {
		if (clearingAll || dismissingIds.has(id)) return;
		setDismissingIds(prev => {
			const next = new Set(prev);
			next.add(id);
			return next;
		});
		const timer = window.setTimeout(() => {
			timersRef.current.delete(timer);
			dismissNotification(id);
			setDismissingIds(prev => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
		}, 280);
		timersRef.current.add(timer);
	};

	const handleClearAll = () => {
		if (clearingAll || notifications.length === 0) return;
		setClearingAll(true);
		const staggerSteps = Math.min(notifications.length, 6);
		const totalMs = 260 + staggerSteps * 45;
		const timer = window.setTimeout(() => {
			timersRef.current.delete(timer);
			clearAllNotifications();
			setDismissingIds(new Set());
			setClearingAll(false);
		}, totalMs);
		timersRef.current.add(timer);
	};

	useFocusTrap(isOpen, panelRef);
	useRestoreFocus(isOpen, panelRef);

	useEffect(() => {
		hydrateNotifications();
	}, [hydrateNotifications]);

	useEffect(() => {
		if (!isOpen) return;
		setToday(formatToday(new Date()));
		const rafId = requestAnimationFrame(() => {
			panelRef.current?.focus({ preventScroll: true });
		});
		return () => cancelAnimationFrame(rafId);
	}, [isOpen]);

	useEffect(() => {
		if (!isOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose();
		};
		const onMouseDown = (e: MouseEvent) => {
			const target = e.target as HTMLElement | null;
			if (target?.closest('.macos-menubar')) return;
			if (panelRef.current && (target === panelRef.current || !panelRef.current.contains(target))) {
				onClose();
			}
		};
		window.addEventListener('keydown', onKey);
		document.addEventListener('mousedown', onMouseDown);
		return () => {
			window.removeEventListener('keydown', onKey);
			document.removeEventListener('mousedown', onMouseDown);
		};
	}, [isOpen, onClose]);

	const clampedBattery = Math.max(0, Math.min(100, Math.round(batteryLevel)));
	const strokeOffset = RING_CIRCUMFERENCE * (1 - clampedBattery / 100);
	const ringColor = batteryCharging ? '#34c759' : clampedBattery <= 20 ? '#ff3b30' : '#34c759';

	const openApp = (appId: string, id?: string) => {
		if (id && suppressClickIdRef.current === id) {
			suppressClickIdRef.current = null;
			return;
		}
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: appId }));
		onClose();
	};

	return (
		<aside
			ref={panelRef}
			tabIndex={isOpen ? -1 : undefined}
			role={isOpen ? 'dialog' : undefined}
			aria-modal={isOpen ? true : undefined}
			aria-label="Notification Center"
			aria-hidden={!isOpen}
			className="fixed top-[28px] right-0 bottom-0 w-[392px] max-w-[100vw] pl-[36px] pr-[16px] pt-[10px] pb-[44px] z-[9990] flex flex-col gap-3 overflow-y-auto overflow-x-hidden select-none focus:outline-none"
			style={{
				transform: isOpen ? 'translate3d(0, 0, 0)' : 'translate3d(420px, 0, 0)',
				opacity: isOpen ? 1 : 0,
				pointerEvents: isOpen ? 'auto' : 'none',
				visibility: isOpen ? 'visible' : 'hidden',
				contentVisibility: isOpen ? 'visible' : 'hidden',
				transition:
					'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease, visibility 0s linear ' +
					(isOpen ? '0s' : '0.34s') +
					', content-visibility 0s linear ' +
					(isOpen ? '0s' : '0.34s'),
			}}
		>
			{/* Notifications Header + Cards */}
			<div>
				<div className="flex items-center justify-between px-1 mb-2">
					<span className="text-[12px] font-semibold text-white/95 drop-shadow">Notifications</span>
					{notifications.length > 0 && (
						<button
							type="button"
							tabIndex={isOpen ? 0 : -1}
							disabled={clearingAll}
							onClick={handleClearAll}
							className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/25 hover:bg-white/35 active:scale-95 disabled:opacity-60 text-white backdrop-blur-md transition-all border border-white/20"
						>
							Clear All
						</button>
					)}
				</div>

				{notifications.length === 0 ? (
					<div className="rounded-2xl bg-white/70 dark:bg-[#1e1e20]/72 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 p-5 text-center text-gray-600 dark:text-gray-300 text-xs shadow-[0_8px_24px_rgba(0,0,0,0.14),0_1px_3px_rgba(0,0,0,0.08)] animate-in fade-in zoom-in-95 duration-200">
						No New Notifications
					</div>
				) : (
					<div>
						{notifications.map((item, idx) => {
							const isExiting = clearingAll || dismissingIds.has(item.id);
							const isDraggingThis = dragState?.id === item.id;
							const dragDx = isDraggingThis ? dragState.dx : 0;
							const staggerDelayMs = clearingAll ? Math.min(idx, 6) * 45 : 0;

							return (
								<div
									key={item.id}
									style={{
										display: 'grid',
										gridTemplateRows: isExiting ? '0fr' : '1fr',
										marginBottom: isExiting ? 0 : idx === notifications.length - 1 ? 0 : 8,
										transition:
											'grid-template-rows 300ms cubic-bezier(0.22, 1, 0.36, 1), margin-bottom 300ms cubic-bezier(0.22, 1, 0.36, 1)',
										transitionDelay: `${staggerDelayMs}ms`,
									}}
								>
									<div
										className={isExiting ? 'overflow-hidden min-h-0' : 'overflow-visible min-h-0'}
									>
										<div
											data-notification-card={item.title}
											onDragStart={e => e.preventDefault()}
											onPointerDown={e => {
												if (isExiting) return;
												dragStartRef.current = {
													id: item.id,
													x: e.clientX,
													y: e.clientY,
													locked: null,
												};
												e.currentTarget.setPointerCapture(e.pointerId);
											}}
											onPointerMove={e => {
												const start = dragStartRef.current;
												if (!start || start.id !== item.id) return;
												const dx = e.clientX - start.x;
												const dy = e.clientY - start.y;
												if (!start.locked && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
													start.locked = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
												}
												if (start.locked === 'x') {
													suppressClickIdRef.current = item.id;
													// macOS Notification Center swipes smoothly to the right (subtle elastic resist left)
													setDragState({ id: item.id, dx: dx > 0 ? dx : dx * 0.25 });
												}
											}}
											onPointerUp={e => {
												const start = dragStartRef.current;
												if (!start || start.id !== item.id) return;
												dragStartRef.current = null;
												const dx = e.clientX - start.x;
												setDragState(null);
												if (start.locked === 'x' && dx >= 56) {
													handleDismissOne(item.id);
												}
											}}
											onPointerCancel={() => {
												dragStartRef.current = null;
												setDragState(null);
											}}
											style={{
												transform: isDraggingThis
													? `translate3d(${dragDx}px, 0, 0)`
													: isExiting
														? 'translate3d(160px, 0, 0) scale(0.95)'
														: 'translate3d(0, 0, 0) scale(1)',
												opacity: isDraggingThis
													? Math.max(0.25, 1 - Math.abs(dragDx) / 210)
													: isExiting
														? 0
														: 1,
												pointerEvents: isExiting ? 'none' : 'auto',
												transition: isDraggingThis
													? 'none'
													: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)',
												transitionDelay: isDraggingThis ? '0ms' : `${staggerDelayMs}ms`,
											}}
											className="relative rounded-2xl bg-white/70 dark:bg-[#1e1e20]/72 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 text-gray-900 dark:text-white shadow-[0_8px_24px_rgba(0,0,0,0.14),0_1px_3px_rgba(0,0,0,0.08)] hover:bg-white/82 dark:hover:bg-[#2a2a2e]/82 transition-colors touch-pan-y cursor-grab active:cursor-grabbing"
										>
											<button
												type="button"
												tabIndex={isOpen && !isExiting ? 0 : -1}
												aria-label={`Open ${item.appName}: ${item.title}`}
												onClick={() => openApp(item.appId, item.id)}
												onKeyDown={e => {
													if (e.key === 'Delete' || e.key === 'Backspace') {
														e.preventDefault();
														handleDismissOne(item.id);
													}
												}}
												className="w-full text-left px-3 py-2.5 rounded-2xl cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
											>
												<div className="flex items-center gap-2.5">
													<div className="w-9 h-9 rounded-[10px] overflow-hidden shrink-0 bg-black/5 dark:bg-white/10 flex items-center justify-center">
														{isSafeIconPath(item.appIcon) ? (
															<Image
																src={item.appIcon}
																alt={item.appName}
																width={36}
																height={36}
																draggable={false}
																className="w-full h-full object-cover pointer-events-none"
																unoptimized
															/>
														) : (
															<Bell aria-hidden="true" size={16} />
														)}
													</div>
													<div className="min-w-0 flex-1">
														<div className="flex items-baseline justify-between gap-2">
															<span className="text-[13px] font-semibold truncate">
																{item.title}
															</span>
															<span className="text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
																{item.time}
															</span>
														</div>
														<p className="text-[12px] text-gray-700 dark:text-gray-300 line-clamp-2 leading-snug mt-0.5">
															{item.message}
														</p>
													</div>
												</div>
											</button>
										</div>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>

			{/* macOS Desktop Widgets Row */}
			<div className="grid grid-cols-2 gap-3 pt-1">
				{/* Calendar Widget */}
				<button
					type="button"
					tabIndex={isOpen ? 0 : -1}
					onClick={() => openApp('calendar')}
					className="text-left rounded-2xl bg-white/70 dark:bg-[#1e1e20]/72 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.14),0_1px_3px_rgba(0,0,0,0.08)] flex flex-col justify-between h-[132px] hover:scale-[1.01] transition-transform"
				>
					<div>
						<div className="text-[11px] font-bold tracking-wider text-ios-red">{today.month}</div>
						<div className="text-[36px] font-light leading-none text-gray-900 dark:text-white tabular-nums mt-0.5">
							{today.day}
						</div>
					</div>
					<div className="text-[12px] font-medium text-gray-500 dark:text-gray-400">
						{today.weekday}
					</div>
				</button>

				{/* Battery Widget */}
				<button
					type="button"
					tabIndex={isOpen ? 0 : -1}
					onClick={() => openApp('settings')}
					className="text-left rounded-2xl bg-white/70 dark:bg-[#1e1e20]/72 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 p-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.14),0_1px_3px_rgba(0,0,0,0.08)] flex flex-col justify-between h-[132px] hover:scale-[1.01] transition-transform"
				>
					<div className="flex items-center justify-between">
						<div className="relative w-12 h-12 flex items-center justify-center">
							<svg aria-hidden="true" viewBox="0 0 48 48" className="w-12 h-12 -rotate-90">
								<circle
									cx="24"
									cy="24"
									r={RING_RADIUS}
									fill="none"
									className="stroke-black/10 dark:stroke-white/15"
									strokeWidth="4.5"
								/>
								<circle
									cx="24"
									cy="24"
									r={RING_RADIUS}
									fill="none"
									stroke={ringColor}
									strokeWidth="4.5"
									strokeLinecap="round"
									strokeDasharray={RING_CIRCUMFERENCE}
									strokeDashoffset={strokeOffset}
								/>
							</svg>
							<span className="absolute text-[11px] font-semibold text-gray-900 dark:text-white tabular-nums">
								{clampedBattery}%
							</span>
						</div>
					</div>
					<div>
						<div className="text-[12.5px] font-semibold text-gray-900 dark:text-white">
							This Mac
						</div>
						<div className="text-[11px] text-gray-500 dark:text-gray-400">
							{batteryCharging ? 'Charging' : 'On Battery'}
						</div>
					</div>
				</button>
			</div>
		</aside>
	);
}
