'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Bell, X } from 'lucide-react';
import { useNotificationsStore, type NotificationItem } from '../../stores/notifications';
import { triggerHaptic } from '../../utils/haptic';

interface NotificationBannerProps {
	onOpenApp?: (appId: string) => void;
}

export default function NotificationBanner({ onOpenApp }: NotificationBannerProps) {
	const activeBanner = useNotificationsStore(state => state.activeBanner);
	const dismissBanner = useNotificationsStore(state => state.dismissBanner);
	const hydrateNotifications = useNotificationsStore(state => state.hydrateNotifications);
	const startYRef = useRef<number | null>(null);
	const [renderedBanner, setRenderedBanner] = useState<NotificationItem | null>(null);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		hydrateNotifications();
	}, [hydrateNotifications]);

	useEffect(() => {
		if (activeBanner) {
			setRenderedBanner(activeBanner);
			const raf = requestAnimationFrame(() => setVisible(true));
			return () => cancelAnimationFrame(raf);
		}
		if (!renderedBanner) return;
		setVisible(false);
		const timer = window.setTimeout(() => {
			setRenderedBanner(null);
		}, 240);
		return () => window.clearTimeout(timer);
	}, [activeBanner, renderedBanner]);

	if (!renderedBanner) return null;

	const hasSafeAppIcon =
		typeof renderedBanner.appIcon === 'string' &&
		renderedBanner.appIcon.startsWith('/') &&
		!renderedBanner.appIcon.startsWith('//');

	const handleOpen = () => {
		const appId = renderedBanner.appId;
		triggerHaptic('light');
		dismissBanner();
		if (onOpenApp && appId) {
			onOpenApp(appId);
		} else if (appId) {
			window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: appId }));
		}
	};

	return (
		<div
			role="status"
			aria-live="polite"
			style={{
				transform: visible
					? 'translate3d(-50%, 0, 0) scale(1)'
					: 'translate3d(-50%, -22px, 0) scale(0.95)',
				opacity: visible ? 1 : 0,
				pointerEvents: visible ? 'auto' : 'none',
				transition:
					'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
			}}
			className="fixed top-[max(env(safe-area-inset-top),2.9rem)] left-1/2 w-[min(368px,calc(100vw-1.5rem))] z-[10050]"
			onKeyDown={e => {
				if (e.key === 'Escape') dismissBanner();
			}}
			onTouchStart={e => {
				startYRef.current = e.touches[0]?.clientY ?? null;
			}}
			onTouchEnd={e => {
				const endY = e.changedTouches[0]?.clientY ?? null;
				if (startYRef.current !== null && endY !== null && startYRef.current - endY > 24) {
					dismissBanner();
				}
				startYRef.current = null;
			}}
		>
			<div className="flex items-center gap-2 px-3.5 py-3 rounded-[22px] bg-white/95 dark:bg-[#242426]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.22)] active:scale-[0.98] transition-transform">
				<button
					type="button"
					onClick={handleOpen}
					aria-label={`Open ${renderedBanner.appName}: ${renderedBanner.title}`}
					className="flex-1 min-w-0 flex items-center gap-3 text-left bg-transparent border-0 p-0 cursor-pointer focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue rounded-[14px]"
				>
					<div className="w-[38px] h-[38px] relative rounded-[9px] overflow-hidden bg-black/10 dark:bg-white/15 flex items-center justify-center shrink-0">
						{hasSafeAppIcon ? (
							<Image
								src={renderedBanner.appIcon}
								alt={renderedBanner.appName}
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
						<div className="flex items-center justify-between gap-2">
							<span className="text-[14px] font-semibold text-gray-900 dark:text-white truncate">
								{renderedBanner.title}
							</span>
							<span className="text-[11px] text-black/45 dark:text-white/50 shrink-0">
								{renderedBanner.time}
							</span>
						</div>
						<p className="text-[13px] text-black/80 dark:text-white/85 leading-snug line-clamp-2">
							{renderedBanner.message}
						</p>
					</div>
				</button>
				<button
					type="button"
					onClick={dismissBanner}
					aria-label="Dismiss notification banner"
					className="w-6 h-6 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 flex items-center justify-center text-black/55 dark:text-white/70 shrink-0 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
				>
					<X aria-hidden="true" size={12} />
				</button>
			</div>
		</div>
	);
}
