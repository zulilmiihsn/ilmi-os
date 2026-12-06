'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Bell, X } from 'lucide-react';
import Image from 'next/image';
import type { NotificationItem } from '../../../stores/notifications';
import { triggerHaptic } from '../../../utils/haptic';

interface NotificationListProps {
	notifications: NotificationItem[];
	isOpen: boolean;
	onClose: () => void;
	onOpenApp?: (appId: string) => void;
	onDismiss: (id: string) => void;
	onClearAll: () => void;
}

const DISMISS_DURATION_MS = 230;
const CLEAR_ALL_STAGGER_MS = 40;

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
	const [dismissingIds, setDismissingIds] = useState<Set<string>>(() => new Set());
	const [isClearingAll, setIsClearingAll] = useState(false);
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
			setDismissingIds(new Set());
			setIsClearingAll(false);
		}
	}, [clearAllTimers, isOpen]);

	const handleAnimatedDismiss = useCallback(
		(id: string) => {
			if (dismissingIds.has(id) || isClearingAll) return;
			triggerHaptic('light');
			setDismissingIds(prev => {
				const next = new Set(prev);
				next.add(id);
				return next;
			});
			const timer = setTimeout(() => {
				timersRef.current.delete(timer);
				onDismiss(id);
				setDismissingIds(prev => {
					if (!prev.has(id)) return prev;
					const next = new Set(prev);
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
			DISMISS_DURATION_MS + Math.min(notifications.length - 1, 5) * CLEAR_ALL_STAGGER_MS;
		const timer = setTimeout(() => {
			timersRef.current.delete(timer);
			onClearAll();
			setIsClearingAll(false);
			setDismissingIds(new Set());
		}, totalWait);
		timersRef.current.add(timer);
	}, [isClearingAll, notifications.length, onClearAll]);

	if (notifications.length === 0) {
		return (
			<div className="flex-1 w-full max-w-md mx-auto px-4 pb-6 flex items-end justify-center">
				<p
					className="text-[15px] font-normal tracking-[0.015em] text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)] transition-opacity duration-300"
					style={{ opacity: isOpen ? 1 : 0 }}
				>
					No Older Notifications
				</p>
			</div>
		);
	}

	const openNotificationApp = (appId?: string) => {
		triggerHaptic('light');
		if (onOpenApp && appId) {
			onClose();
			onOpenApp(appId);
		}
	};

	return (
		<div className="flex-1 w-full max-w-md mx-auto px-4 py-3 overflow-y-auto">
			<div
				className="flex items-center justify-between px-1 pb-2.5"
				style={{
					transition: 'transform 0.36s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.28s ease',
					transform: isOpen && !isClearingAll ? 'translateY(0)' : 'translateY(-12px)',
					opacity: isOpen && !isClearingAll ? 1 : 0,
				}}
			>
				<span className="text-white/95 text-sm font-semibold tracking-tight drop-shadow-md">
					Notification Center
				</span>
				<button
					type="button"
					tabIndex={isOpen ? 0 : -1}
					onClick={handleAnimatedClearAll}
					className="ios-glass-pill-dark text-xs font-medium active:scale-95 text-white/95 px-3 py-1 rounded-full transition-all focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
				>
					Clear All
				</button>
			</div>

			<div>
				{notifications.map((item, idx) => {
					const isExiting = isClearingAll || dismissingIds.has(item.id);
					const exitDelayMs = isClearingAll ? Math.min(idx, 5) * CLEAR_ALL_STAGGER_MS : 0;
					const enterDelayMs = isOpen ? Math.min(180, 40 + idx * 35) : 0;

					return (
						<div
							key={item.id}
							style={{
								display: 'grid',
								gridTemplateRows: isExiting ? '0fr' : '1fr',
								marginBottom: isExiting ? 0 : 12,
								transition:
									'grid-template-rows 0.23s cubic-bezier(0.22, 1, 0.36, 1), margin-bottom 0.23s cubic-bezier(0.22, 1, 0.36, 1)',
								transitionDelay: isExiting ? `${exitDelayMs}ms` : '0ms',
							}}
						>
							<div className="overflow-hidden">
								<div
									className="relative group bg-white/80 dark:bg-[#242426]/82 backdrop-blur-md border border-white/40 dark:border-white/15 text-gray-900 dark:text-white rounded-[20px] shadow-[0_6px_20px_rgba(0,0,0,0.16)] active:scale-[0.98]"
									style={{
										transition:
											'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease',
										transitionDelay: isExiting ? `${exitDelayMs}ms` : `${enterDelayMs}ms`,
										transform: isExiting
											? 'translate3d(32px, 0, 0) scale(0.95)'
											: isOpen
												? 'translate3d(0, 0, 0) scale(1)'
												: 'translate3d(0, -18px, 0) scale(0.95)',
										opacity: isExiting ? 0 : isOpen ? 1 : 0,
									}}
								>
									<button
										type="button"
										tabIndex={isOpen ? 0 : -1}
										aria-label={`Open ${item.appName}: ${item.title}`}
										onClick={() => openNotificationApp(item.appId)}
										className="w-full flex items-center gap-3 px-3.5 py-3 text-left bg-transparent border-0 cursor-pointer rounded-[20px] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
									>
										{/* Modern iOS Left-Aligned Squircle App Icon */}
										<div className="w-[38px] h-[38px] relative rounded-[9px] overflow-hidden bg-black/10 dark:bg-white/15 flex items-center justify-center shrink-0 shadow-xs">
											{isSafeLocalIcon(item.appIcon) ? (
												<Image
													src={item.appIcon}
													alt={item.appName}
													width={38}
													height={38}
													className="w-full h-full object-cover"
													unoptimized
												/>
											) : (
												<Bell aria-hidden="true" size={18} className="text-gray-800 dark:text-white" />
											)}
										</div>

										<div className="flex-1 min-w-0">
											<div className="flex items-center justify-between gap-2 mb-0.5 pr-7">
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
									<button
										type="button"
										tabIndex={isOpen ? 0 : -1}
										onClick={() => handleAnimatedDismiss(item.id)}
										className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/10 dark:bg-white/15 text-black/65 dark:text-white/75 hover:bg-black/20 dark:hover:bg-white/25 active:scale-90 flex items-center justify-center transition-all focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
										aria-label={`Dismiss notification: ${item.title}`}
									>
										<X aria-hidden="true" size={12} strokeWidth={2.4} />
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
