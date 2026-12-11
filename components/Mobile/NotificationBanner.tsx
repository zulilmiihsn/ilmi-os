'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Bell } from 'lucide-react';
import { useNotificationsStore, type NotificationItem } from '@/stores/notifications';
import { triggerHaptic } from '@/utils/haptic';

interface NotificationBannerProps {
	onOpenApp?: (appId: string) => void;
	/** macOS banners enter/exit from the top-right; iOS banners drop down from the top edge. */
	variant?: 'ios' | 'macos';
}

export default function NotificationBanner({
	onOpenApp,
	variant = 'ios',
}: NotificationBannerProps) {
	const activeBanner = useNotificationsStore(state => state.activeBanner);
	const dismissBanner = useNotificationsStore(state => state.dismissBanner);
	const dismissNotification = useNotificationsStore(state => state.dismissNotification);
	const hydrateNotifications = useNotificationsStore(state => state.hydrateNotifications);

	const dragStartRef = useRef<{ x: number; y: number } | null>(null);
	const draggedRef = useRef(false);
	const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
	const [isDragging, setIsDragging] = useState(false);
	const defaultExitDir: 'up' | 'right' = variant === 'macos' ? 'right' : 'up';
	const [exitDir, setExitDir] = useState<'up' | 'right' | 'left'>(defaultExitDir);
	const [renderedBanner, setRenderedBanner] = useState<NotificationItem | null>(null);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		hydrateNotifications();
	}, [hydrateNotifications]);

	useEffect(() => {
		if (activeBanner) {
			setExitDir(defaultExitDir);
			setDragOffset({ x: 0, y: 0 });
			setIsDragging(false);
			setVisible(false);
			setRenderedBanner(activeBanner);
			// Double rAF guarantees the browser paints the off-screen hidden pose first
			// before transitioning in with Apple spring drop-down / slide-in physics.
			let raf2 = 0;
			const raf1 = requestAnimationFrame(() => {
				raf2 = requestAnimationFrame(() => setVisible(true));
			});
			return () => {
				cancelAnimationFrame(raf1);
				if (raf2) cancelAnimationFrame(raf2);
			};
		}
		if (!renderedBanner) return;
		setVisible(false);
		const timer = window.setTimeout(() => {
			setRenderedBanner(null);
			setDragOffset({ x: 0, y: 0 });
		}, 320);
		return () => window.clearTimeout(timer);
	}, [activeBanner, renderedBanner, defaultExitDir]);

	if (!renderedBanner) return null;

	const hasSafeAppIcon =
		typeof renderedBanner.appIcon === 'string' &&
		renderedBanner.appIcon.startsWith('/') &&
		!renderedBanner.appIcon.startsWith('//');

	const handleOpen = () => {
		if (draggedRef.current) {
			draggedRef.current = false;
			return;
		}
		const { id, appId } = renderedBanner;
		triggerHaptic('light');
		dismissBanner();
		dismissNotification(id);
		if (onOpenApp && appId) {
			onOpenApp(appId);
		} else if (appId) {
			window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: appId }));
		}
	};

	const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
		dragStartRef.current = { x: e.clientX, y: e.clientY };
		draggedRef.current = false;
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		const start = dragStartRef.current;
		if (!start) return;
		const dx = e.clientX - start.x;
		const dy = e.clientY - start.y;
		if (!draggedRef.current && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
			draggedRef.current = true;
			setIsDragging(true);
			try {
				e.currentTarget.setPointerCapture(e.pointerId);
			} catch {
				// Ignore capture errors from synthetic or cancelled pointers
			}
		}
		if (!draggedRef.current) return;
		// Allow smooth swipe up or horizontal swipe (dampen downward pull)
		const clampedY = dy < 0 ? dy : dy * 0.18;
		setDragOffset({ x: dx, y: clampedY });
	};

	const finishDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
		const start = dragStartRef.current;
		if (!start) return;
		dragStartRef.current = null;
		setIsDragging(false);

		const x = e ? e.clientX - start.x : dragOffset.x;
		const rawY = e ? e.clientY - start.y : dragOffset.y;
		const y = rawY < 0 ? rawY : rawY * 0.18;
		if (y < -28) {
			setExitDir('up');
			triggerHaptic('light');
			dismissBanner();
			return;
		}
		if (x > 64) {
			setExitDir('right');
			triggerHaptic('light');
			dismissBanner();
			return;
		}
		if (x < -64) {
			setExitDir('left');
			triggerHaptic('light');
			dismissBanner();
			return;
		}
		setDragOffset({ x: 0, y: 0 });
	};

	const isMac = variant === 'macos';
	const hiddenTransform = isMac
		? exitDir === 'up'
			? 'translate3d(0, calc(-100% - 48px), 0) scale(0.95)'
			: exitDir === 'left'
				? 'translate3d(calc(-100% - 28px), 0, 0) scale(0.95)'
				: 'translate3d(calc(100% + 28px), 0, 0) scale(0.95)'
		: exitDir === 'right'
			? 'translate3d(calc(-50% + 115vw), 0, 0) scale(0.94)'
			: exitDir === 'left'
				? 'translate3d(calc(-50% - 115vw), 0, 0) scale(0.94)'
				: 'translate3d(-50%, calc(-100% - 64px), 0) scale(0.92)';

	const activeTransform = isMac
		? isDragging
			? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) scale(1)`
			: 'translate3d(0, 0, 0) scale(1)'
		: isDragging
			? `translate3d(calc(-50% + ${dragOffset.x}px), ${dragOffset.y}px, 0) scale(1)`
			: 'translate3d(-50%, 0, 0) scale(1)';

	const dragFade = isDragging
		? Math.max(0.25, 1 - Math.max(Math.abs(dragOffset.x) / 220, Math.max(0, -dragOffset.y) / 110))
		: 1;

	return (
		<div
			role="status"
			aria-live="polite"
			style={{
				transform: visible ? activeTransform : hiddenTransform,
				opacity: visible ? dragFade : 0,
				pointerEvents: visible ? 'auto' : 'none',
				transition: isDragging
					? 'none'
					: visible
						? 'transform 420ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)'
						: 'transform 280ms cubic-bezier(0.4, 0, 1, 1), opacity 220ms ease-out',
			}}
			className={
				isMac
					? 'fixed top-10 right-4 w-[min(344px,calc(100vw-2rem))] z-[10050] touch-none select-none cursor-grab active:cursor-grabbing will-change-transform'
					: 'fixed top-[calc(env(safe-area-inset-top,0px)+48px)] left-1/2 w-[min(368px,calc(100vw-1.5rem))] z-[10050] touch-none select-none cursor-grab active:cursor-grabbing will-change-transform'
			}
			onDragStart={e => e.preventDefault()}
			onKeyDown={e => {
				if (e.key === 'Escape') dismissBanner();
			}}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={e => finishDrag(e)}
			onPointerCancel={() => finishDrag()}
		>
			<div className="ios-glass-notification flex flex-col items-center px-3.5 pt-3 pb-2 rounded-[24px]">
				<button
					type="button"
					onClick={handleOpen}
					aria-label={`Open ${renderedBanner.appName}: ${renderedBanner.title}`}
					className="w-full min-w-0 flex items-center gap-3 text-left bg-transparent border-0 p-0 cursor-pointer focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue rounded-[16px]"
				>
					<div className="w-[38px] h-[38px] relative rounded-[10px] overflow-hidden bg-black/10 dark:bg-white/12 ring-1 ring-black/5 dark:ring-white/15 flex items-center justify-center shrink-0">
						{hasSafeAppIcon ? (
							<Image
								src={renderedBanner.appIcon}
								alt={renderedBanner.appName}
								width={38}
								height={38}
								draggable={false}
								className="w-full h-full object-cover pointer-events-none"
								unoptimized
							/>
						) : (
							<Bell aria-hidden="true" size={18} className="text-gray-900 dark:text-white" />
						)}
					</div>
					<div className="flex-1 min-w-0">
						<div className="flex items-center justify-between gap-2">
							<span className="text-[14px] font-semibold text-gray-950 dark:text-white truncate">
								{renderedBanner.title}
							</span>
							<span className="text-[11px] font-medium text-black/50 dark:text-white/60 shrink-0">
								{renderedBanner.time}
							</span>
						</div>
						<p className="text-[13px] text-black/80 dark:text-white/88 leading-snug line-clamp-2">
							{renderedBanner.message}
						</p>
					</div>
				</button>
				{/* Subtle iOS Liquid Glass banner swipe grabber pill */}
				<span
					aria-hidden="true"
					className="mt-1.5 h-[3px] w-9 rounded-full bg-black/18 dark:bg-white/28"
				/>
			</div>
		</div>
	);
}
