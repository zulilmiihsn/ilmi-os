'use client';

import React, { useState, useEffect, useRef, useCallback, forwardRef, memo } from 'react';
import Image from 'next/image';
import { useNotificationsStore } from '@/stores/notifications';
import { useControlCenterStore } from '@/stores/controlCenter';
import { useSettingsStore, isImageWallpaper } from '@/stores/settings';
import { triggerHaptic } from '@/utils/haptic';
import { useFocusTrap, useRestoreFocus } from '@/utils/hooks';
import NotificationList from './NotificationList';

interface NotificationCenterProps {
	isOpen: boolean;
	onClose: () => void;
	onOpenApp?: (appId: string) => void;
}

const NotificationCenter = forwardRef<HTMLDivElement, NotificationCenterProps>(
	function NotificationCenter({ isOpen, onClose, onOpenApp }, ref) {
		const internalRef = useRef<HTMLDivElement | null>(null);
		const setPanelRef = useCallback(
			(node: HTMLDivElement | null) => {
				internalRef.current = node;
				if (typeof ref === 'function') {
					ref(node);
				} else if (ref) {
					ref.current = node;
				}
			},
			[ref]
		);
		useRestoreFocus(isOpen, internalRef);
		useFocusTrap(isOpen, internalRef);

		const [isTransitioning, setIsTransitioning] = useState(false);
		const prevIsOpenRef = useRef(isOpen);

		useEffect(() => {
			if (prevIsOpenRef.current === isOpen) return;
			prevIsOpenRef.current = isOpen;
			setIsTransitioning(true);
			const timer = setTimeout(() => setIsTransitioning(false), 420);
			return () => clearTimeout(timer);
		}, [isOpen]);

		useEffect(() => {
			if (!isOpen) return;
			internalRef.current?.focus({ preventScroll: true });
		}, [isOpen]);

		const notifications = useNotificationsStore(state => state.notifications);
		const dismissNotification = useNotificationsStore(state => state.dismissNotification);
		const clearAllNotifications = useNotificationsStore(state => state.clearAllNotifications);

		const flashlight = useControlCenterStore(state => state.flashlight);
		const toggleFlashlight = useControlCenterStore(state => state.toggleFlashlight);
		const wallpaper = useSettingsStore(state => state.wallpaper);

		const [timeString, setTimeString] = useState('');
		const [dateString, setDateString] = useState('');

		// Swipe-up dismiss tracking
		const touchStartRef = useRef<{ y: number; startTime: number; active: boolean } | null>(null);

		useEffect(() => {
			if (!isOpen) return;
			const updateTime = () => {
				const now = new Date();
				setTimeString(
					`${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
				);
				setDateString(
					now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
				);
			};
			updateTime();
			const timer = setInterval(updateTime, 1000);
			return () => clearInterval(timer);
		}, [isOpen]);

		// Escape to close when open
		useEffect(() => {
			if (!isOpen) return;
			const handleKeyDown = (e: KeyboardEvent) => {
				if (e.key === 'Escape') {
					triggerHaptic('light');
					onClose();
				}
			};
			window.addEventListener('keydown', handleKeyDown);
			return () => window.removeEventListener('keydown', handleKeyDown);
		}, [isOpen, onClose]);

		// Swipe up to dismiss handlers (RAF-batched + gentle downward elastic rubber-band)
		const dismissRafRef = useRef<number | null>(null);
		const pendingYRef = useRef<number | null>(null);

		useEffect(() => {
			return () => {
				if (dismissRafRef.current !== null) cancelAnimationFrame(dismissRafRef.current);
			};
		}, []);

		const cancelDismissRaf = () => {
			if (dismissRafRef.current !== null) {
				cancelAnimationFrame(dismissRafRef.current);
				dismissRafRef.current = null;
			}
			pendingYRef.current = null;
		};

		const scheduleSheetDrag = (clientY: number) => {
			pendingYRef.current = clientY;
			if (dismissRafRef.current !== null) return;
			dismissRafRef.current = requestAnimationFrame(() => {
				dismissRafRef.current = null;
				const latestY = pendingYRef.current;
				pendingYRef.current = null;
				if (latestY === null || !touchStartRef.current?.active || !internalRef.current) return;
				const deltaY = touchStartRef.current.y - latestY;
				internalRef.current.style.willChange = 'transform';
				internalRef.current.style.transition = 'none';
				if (deltaY > 0) {
					const translateY = Math.min(deltaY, window.innerHeight);
					internalRef.current.style.transform = `translate3d(0, -${translateY}px, 0)`;
				} else {
					const pullDown = Math.min(20, Math.abs(deltaY) * 0.14);
					internalRef.current.style.transform = `translate3d(0, ${pullDown}px, 0)`;
				}
			});
		};

		const handleTouchStart = (e: React.TouchEvent) => {
			if (!isOpen) return;
			const touch = e.touches[0];
			if (!touch) return;
			touchStartRef.current = { y: touch.clientY, startTime: Date.now(), active: true };
		};

		const handleTouchMove = (e: React.TouchEvent) => {
			if (!touchStartRef.current?.active || !internalRef.current || !isOpen) return;
			const touch = e.touches[0];
			if (!touch) return;
			scheduleSheetDrag(touch.clientY);
		};

		const handleTouchEnd = (e: React.TouchEvent) => {
			cancelDismissRaf();
			if (!touchStartRef.current?.active || !internalRef.current || !isOpen) return;
			const touch = e.changedTouches[0];
			const start = touchStartRef.current;
			touchStartRef.current = null;

			// Reset inline transform override
			internalRef.current.style.transition = '';
			internalRef.current.style.transform = '';
			internalRef.current.style.willChange = '';
			if (!touch) return;

			const deltaY = start.y - touch.clientY;
			const elapsed = Math.max(1, Date.now() - start.startTime);
			const velocity = deltaY / elapsed;

			if (deltaY > 80 || (deltaY > 40 && velocity > 0.35)) {
				triggerHaptic('medium');
				onClose();
			}
		};

		const handleTouchCancel = () => {
			cancelDismissRaf();
			touchStartRef.current = null;
			if (internalRef.current) {
				internalRef.current.style.transition = '';
				internalRef.current.style.transform = '';
				internalRef.current.style.willChange = '';
			}
		};

		const handlePointerDown = (e: React.PointerEvent) => {
			if (e.pointerType === 'touch' || !isOpen) return;
			const target = e.target as HTMLElement | null;
			if (target?.closest('button') && !target.closest('[data-nc-dismiss]')) return;
			touchStartRef.current = { y: e.clientY, startTime: Date.now(), active: true };
		};

		const handlePointerMove = (e: React.PointerEvent) => {
			if (
				e.pointerType === 'touch' ||
				!touchStartRef.current?.active ||
				!internalRef.current ||
				!isOpen
			)
				return;
			scheduleSheetDrag(e.clientY);
		};

		const handlePointerUp = (e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			cancelDismissRaf();
			if (!touchStartRef.current?.active || !internalRef.current || !isOpen) return;
			const start = touchStartRef.current;
			touchStartRef.current = null;
			internalRef.current.style.transition = '';
			internalRef.current.style.transform = '';
			internalRef.current.style.willChange = '';
			const deltaY = start.y - e.clientY;
			const velocity = deltaY / Math.max(1, Date.now() - start.startTime);
			if (deltaY > 60 || (deltaY > 30 && velocity > 0.3)) {
				triggerHaptic('medium');
				onClose();
			}
		};

		const handlePointerCancel = (e: React.PointerEvent) => {
			if (e.pointerType === 'touch') return;
			handleTouchCancel();
		};

		return (
			<div
				ref={setPanelRef}
				tabIndex={-1}
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label="Notification Center"
				aria-hidden={!isOpen}
				className="ios-cover-sheet fixed inset-0 z-80 flex flex-col justify-between select-none overflow-hidden focus:outline-none"
				style={{
					transform: isOpen ? 'translate3d(0, 0%, 0)' : 'translate3d(0, -100%, 0)',
					opacity: isOpen ? 1 : 0,
					pointerEvents: isOpen ? 'auto' : 'none',
					// Keep the exit animation, then remove the closed panel from
					// keyboard focus and assistive tech via delayed visibility.
					visibility: isOpen ? 'visible' : 'hidden',
					transition:
						'transform 0.38s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.12s ease, visibility 0s linear ' +
						(isOpen ? '0s' : '0.38s'),
					willChange: isTransitioning ? 'transform, opacity' : 'auto',
				}}
				onTransitionEnd={e => {
					if (e.target === e.currentTarget && e.propertyName === 'transform') {
						setIsTransitioning(false);
					}
				}}
				onTouchStart={handleTouchStart}
				onTouchMove={handleTouchMove}
				onTouchEnd={handleTouchEnd}
				onTouchCancel={handleTouchCancel}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
			>
				{/* Authentic iOS Lockscreen Wallpaper Background */}
				<div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
					{isImageWallpaper(wallpaper || '/media/Wallpaper-desktop-1.webp') ? (
						<Image
							src={wallpaper || '/media/Wallpaper-desktop-1.webp'}
							alt="Lockscreen Wallpaper"
							fill
							className="object-cover"
							unoptimized
						/>
					) : (
						<div className="w-full h-full" style={{ background: wallpaper }} />
					)}
					{/* Subtle iOS Depth Vignette */}
					<div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/45" />
				</div>

				{/* Top Status Bar & Clock Header */}
				<div
					className="w-full pt-[calc(env(safe-area-inset-top,0px)+56px)] pb-2 flex flex-col items-center justify-center shrink-0"
					style={{
						transform: isOpen
							? 'translate3d(0, 0, 0) scale(1)'
							: 'translate3d(0, -10px, 0) scale(0.96)',
						transition: 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
					}}
				>
					{/* Date */}
					<div
						style={{
							color: 'rgba(255, 255, 255, 0.88)',
							textShadow: '0 1px 10px rgba(0, 0, 0, 0.14)',
						}}
						className="text-[19px] font-semibold tracking-[-0.015em] mb-1"
					>
						{dateString}
					</div>

					{/* Time - iOS vibrancy display clock with circular colon */}
					<div
						className="font-bold text-[92px] tracking-[-0.04em] leading-none tabular-nums flex items-center justify-center"
						style={{
							fontFamily:
								"-apple-system, 'SF Pro Display', 'SF Pro Rounded', var(--font-geist-sans), BlinkMacSystemFont, sans-serif",
							fontFeatureSettings: '"case" 1, "tnum" 1',
							color: 'rgba(255, 255, 255, 0.84)',
							textShadow: '0 2px 18px rgba(0, 0, 0, 0.14)',
							transform: 'scale(0.92, 1.04)',
						}}
					>
						{timeString.includes(':') ? (
							<>
								<span>{timeString.split(':')[0]}</span>
								<span
									aria-hidden="true"
									style={{ margin: '0 0.07em', gap: '0.19em' }}
									className="inline-flex flex-col items-center justify-center"
								>
									<span
										style={{ width: '0.115em', height: '0.115em' }}
										className="block rounded-full bg-current"
									/>
									<span
										style={{ width: '0.115em', height: '0.115em' }}
										className="block rounded-full bg-current"
									/>
								</span>
								<span>{timeString.split(':')[1]}</span>
							</>
						) : (
							timeString
						)}
					</div>
				</div>

				{/* Middle Notification Stack */}
				<NotificationList
					notifications={notifications}
					isOpen={isOpen}
					onClose={onClose}
					onOpenApp={onOpenApp}
					onDismiss={dismissNotification}
					onClearAll={clearAllNotifications}
				/>

				{/* Bottom Controls Area (Pinned to corners like authentic iPhone Lock Screen) */}
				<div className="w-full relative pb-[max(env(safe-area-inset-bottom),2rem)] pt-4 px-8 flex flex-col items-center">
					<div className="w-full flex items-center justify-between mb-3 px-2">
						{/* Flashlight Shortcut Pod */}
						<button
							type="button"
							tabIndex={isOpen ? 0 : -1}
							onClick={() => {
								triggerHaptic('medium');
								toggleFlashlight();
							}}
							className={`w-14 h-14 rounded-full flex items-center justify-center active:scale-90 transition-all duration-150 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
								flashlight
									? 'bg-white text-black border border-white shadow-[0_0_25px_rgba(255,255,255,0.85)]'
									: 'ios-glass-wallpaper text-white hover:brightness-110'
							}`}
							aria-label="Toggle Flashlight"
							aria-pressed={flashlight}
						>
							<svg
								aria-hidden="true"
								width="24"
								height="24"
								viewBox="0 0 24 24"
								fill="currentColor"
								className="w-6 h-6"
							>
								<path d="M7 2v3l2 3v14h6V8l2-3V2H7zm5 11c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z" />
							</svg>
						</button>

						{/* Camera Shortcut Pod */}
						<button
							type="button"
							tabIndex={isOpen ? 0 : -1}
							onClick={() => {
								triggerHaptic('medium');
								onClose();
								if (onOpenApp) onOpenApp('camera');
							}}
							className="ios-glass-wallpaper w-14 h-14 rounded-full text-white flex items-center justify-center hover:brightness-110 active:scale-90 transition-all duration-150 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
							aria-label="Open Camera"
						>
							<svg
								aria-hidden="true"
								width="24"
								height="24"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
								className="w-6 h-6"
							>
								<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
								<circle cx="12" cy="13" r="3" />
							</svg>
						</button>
					</div>

					{/* Home Indicator Pill */}
					<button
						type="button"
						data-nc-dismiss="true"
						tabIndex={isOpen ? 0 : -1}
						aria-label="Close Notification Center"
						onClick={() => {
							triggerHaptic('light');
							onClose();
						}}
						className="py-2 px-4 bg-transparent border-0 cursor-pointer touch-none group focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue rounded-full"
					>
						<span
							aria-hidden="true"
							className="block w-36 h-1.5 bg-white/70 rounded-full group-hover:bg-white group-active:scale-95 transition-all"
						/>
					</button>
				</div>
			</div>
		);
	}
);

export default memo(NotificationCenter);
