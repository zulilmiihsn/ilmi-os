'use client';

import React, { memo, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';
import type { AppMetadata } from '@/types';
import { triggerHaptic } from '@/utils/haptic';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { LiveCalendarIcon, LiveClockIcon } from '../LiveAppIcon';

interface IosAppSwitcherProps {
	isOpen: boolean;
	apps: AppMetadata[];
	activeAppId: string | null;
	onSelectApp: (appId: string) => void;
	onQuitApp: (appId: string) => void;
	onQuitAll: () => void;
	onClose: () => void;
}

interface SwitcherCardProps {
	app: AppMetadata;
	isActive: boolean;
	onSelect: () => void;
	onQuit: () => void;
}

const APP_ACCENTS: Record<string, string> = {
	music: 'from-[#fa2d48]/30 via-[#1c1c1e] to-[#0f0f12]',
	safari: 'from-[#0a84ff]/28 via-[#1c1c1e] to-[#0f0f12]',
	messages: 'from-[#34c759]/28 via-[#1c1c1e] to-[#0f0f12]',
	phone: 'from-[#30d158]/28 via-[#1c1c1e] to-[#0f0f12]',
	photos: 'from-[#ff9f0a]/26 via-[#1c1c1e] to-[#0f0f12]',
	notes: 'from-[#ffd60a]/24 via-[#1c1c1e] to-[#0f0f12]',
	reminders: 'from-[#0a84ff]/24 via-[#1c1c1e] to-[#0f0f12]',
	settings: 'from-[#8e8e93]/30 via-[#1c1c1e] to-[#0f0f12]',
	weather: 'from-[#38bdf8]/30 via-[#162840] to-[#0d1524]',
	flappy: 'from-[#38bdf8]/32 via-[#183044] to-[#0e1b26]',
	maps: 'from-[#34c759]/24 via-[#192822] to-[#0f1412]',
	camera: 'from-[#636366]/32 via-[#18181a] to-[#0b0b0d]',
};

function renderMiniIcon(app: AppMetadata, size: number) {
	if (app.id === 'calendar') {
		return <LiveCalendarIcon className="w-full h-full" size={size <= 32 ? 'compact' : 'default'} />;
	}
	if (app.id === 'clock') return <LiveClockIcon className="w-full h-full" />;
	if (app.icon.startsWith('/')) {
		return (
			<Image
				src={app.icon}
				alt=""
				width={size}
				height={size}
				draggable={false}
				className="w-full h-full object-cover pointer-events-none"
				unoptimized
			/>
		);
	}
	return <span className="text-xs font-bold text-white">{app.name.charAt(0)}</span>;
}

function SwitcherCard({ app, isActive, onSelect, onQuit }: SwitcherCardProps) {
	const dragRef = useRef<{ x: number; y: number; locked: 'v' | 'h' | null } | null>(null);
	const movedRef = useRef(false);
	const quitTimerRef = useRef<number | null>(null);
	const [offsetY, setOffsetY] = useState(0);
	const [quitting, setQuitting] = useState(false);

	useEffect(() => {
		return () => {
			if (quitTimerRef.current !== null) window.clearTimeout(quitTimerRef.current);
		};
	}, []);

	const triggerQuit = () => {
		if (quitting) return;
		setQuitting(true);
		triggerHaptic('medium');
		quitTimerRef.current = window.setTimeout(() => {
			quitTimerRef.current = null;
			onQuit();
		}, 210);
	};

	const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
		if (quitting) return;
		dragRef.current = { x: e.clientX, y: e.clientY, locked: null };
		movedRef.current = false;
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		const rec = dragRef.current;
		if (!rec || quitting) return;
		const dx = e.clientX - rec.x;
		const dy = e.clientY - rec.y;
		if (!rec.locked && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
			rec.locked = Math.abs(dy) > Math.abs(dx) ? 'v' : 'h';
		}
		if (rec.locked === 'v' && dy < 0) {
			movedRef.current = true;
			setOffsetY(dy);
		}
	};

	const finishPointer = () => {
		const rec = dragRef.current;
		dragRef.current = null;
		if (!rec || quitting) return;
		if (offsetY < -85) {
			triggerQuit();
		} else {
			setOffsetY(0);
		}
	};

	const gradient = APP_ACCENTS[app.id] ?? 'from-white/15 via-[#1c1c1e] to-[#0f0f12]';
	const dragOpacity = quitting ? 0 : Math.max(0.25, 1 + offsetY / 260);
	const cardTransform = quitting
		? 'translate3d(0, -120%, 0) scale(0.86)'
		: `translate3d(0, ${offsetY}px, 0) scale(${offsetY < 0 ? Math.max(0.92, 1 + offsetY / 900) : 1})`;

	return (
		<div
			className="snap-center shrink-0 w-[68vw] max-w-[268px] flex flex-col gap-2.5 select-none"
			style={{
				transform: cardTransform,
				opacity: dragOpacity,
				transition:
					dragRef.current && offsetY !== 0
						? 'none'
						: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
			}}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={finishPointer}
			onPointerCancel={finishPointer}
		>
			{/* App Header Row */}
			<div className="flex items-center justify-between gap-2 px-1">
				<div className="flex items-center gap-2 min-w-0">
					<div className="w-7 h-7 rounded-[7px] overflow-hidden shrink-0 bg-white/10 shadow-xs">
						{renderMiniIcon(app, 28)}
					</div>
					<span className="text-[14px] font-semibold text-white truncate drop-shadow-xs">
						{app.name}
					</span>
				</div>
				<button
					type="button"
					aria-label={`Close ${app.name}`}
					onClick={e => {
						e.stopPropagation();
						triggerQuit();
					}}
					className="ios-glass-wallpaper w-7 h-7 rounded-full flex items-center justify-center text-white/90 hover:text-white active:scale-90 transition-transform shrink-0"
				>
					<X aria-hidden="true" size={14} strokeWidth={2.4} />
				</button>
			</div>

			{/* Interactive Card Preview */}
			<button
				type="button"
				aria-label={`Switch to ${app.name}`}
				onClick={e => {
					e.stopPropagation();
					if (movedRef.current) {
						movedRef.current = false;
						return;
					}
					triggerHaptic('light');
					onSelect();
				}}
				className={`relative w-full h-[54dvh] max-h-[456px] rounded-[30px] overflow-hidden bg-gradient-to-b ${gradient} border ${
					isActive ? 'border-white/35 ring-1 ring-white/20' : 'border-white/18'
				} shadow-[0_24px_48px_rgba(0,0,0,0.45)] flex flex-col justify-between p-5 text-left active:scale-[0.98] transition-transform`}
			>
				{/* Mini iOS Status Bar Silhouette */}
				<div className="flex items-center justify-between opacity-55" aria-hidden="true">
					<span className="w-9 h-2 rounded-full bg-white/50" />
					<span className="w-16 h-3.5 rounded-full bg-black/75" />
					<span className="w-10 h-2 rounded-full bg-white/50" />
				</div>

				{/* Centered App Identity Preview */}
				<div className="flex flex-col items-center justify-center gap-3 my-auto">
					<div className="w-16 h-16 rounded-[16px] overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.35)] bg-white/10">
						{renderMiniIcon(app, 64)}
					</div>
					<div className="text-center">
						<p className="text-[16px] font-semibold text-white tracking-tight">{app.name}</p>
						<p className="text-[11.5px] text-white/60 mt-0.5">
							{isActive ? 'Currently open' : 'Tap to resume'}
						</p>
					</div>
				</div>

				{/* Subtle Footer Cue */}
				<div className="flex flex-col items-center gap-2" aria-hidden="true">
					<span className="text-[10.5px] font-medium text-white/45">Swipe up to close</span>
					<span className="w-20 h-1 rounded-full bg-white/35" />
				</div>
			</button>
		</div>
	);
}

function IosAppSwitcher({
	isOpen,
	apps,
	activeAppId,
	onSelectApp,
	onQuitApp,
	onQuitAll,
	onClose,
}: IosAppSwitcherProps) {
	const dialogRef = useRef<HTMLDivElement>(null);
	const presence = useAnimatedPresence(isOpen, 200);

	useRestoreFocus(isOpen, dialogRef);
	useFocusTrap(isOpen, dialogRef);

	useEffect(() => {
		if (!isOpen) return;
		const frame = window.requestAnimationFrame(() => {
			dialogRef.current?.focus({ preventScroll: true });
		});
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				onClose();
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => {
			window.cancelAnimationFrame(frame);
			document.removeEventListener('keydown', onKeyDown);
		};
	}, [isOpen, onClose]);

	if (!presence.mounted) return null;

	return (
		<div
			ref={dialogRef}
			tabIndex={-1}
			role="dialog"
			aria-modal="true"
			aria-label="App Switcher"
			onClick={e => {
				if (e.target === e.currentTarget) {
					triggerHaptic('light');
					onClose();
				}
			}}
			className={`${
				presence.exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'
			} fixed inset-0 z-[85] flex flex-col focus:outline-none select-none`}
		>
			{/* Sibling blur backdrop avoids nesting backdrop-filter buttons inside a Backdrop Root */}
			<div
				aria-hidden="true"
				className="absolute inset-0 bg-black/45 backdrop-blur-2xl pointer-events-none"
			/>

			<div
				onClick={e => {
					if (e.target === e.currentTarget) {
						triggerHaptic('light');
						onClose();
					}
				}}
				className="relative z-10 flex-1 flex flex-col justify-between pt-[max(env(safe-area-inset-top),3rem)] pb-[max(env(safe-area-inset-bottom),1rem)]"
			>
				{/* Top Bar */}
				<div className="px-5 flex items-center justify-between shrink-0">
					<span className="text-[13px] font-semibold tracking-tight text-white/75">
						{apps.length > 0
							? `${apps.length} Recent ${apps.length === 1 ? 'App' : 'Apps'}`
							: 'App Switcher'}
					</span>
					{apps.length >= 2 && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('medium');
								onQuitAll();
							}}
							className="ios-glass-wallpaper px-3.5 h-8 rounded-full text-[12.5px] font-semibold text-white active:scale-95 transition-transform"
						>
							Close All
						</button>
					)}
				</div>

				{/* Horizontal Snap Deck */}
				{apps.length > 0 ? (
					<div
						onClick={e => {
							if (e.target === e.currentTarget) {
								triggerHaptic('light');
								onClose();
							}
						}}
						className={`${
							presence.exiting ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'
						} flex-1 flex items-center gap-5 overflow-x-auto snap-x snap-mandatory px-[16vw] no-scrollbar`}
					>
						{apps.map(app => (
							<SwitcherCard
								key={app.id}
								app={app}
								isActive={app.id === activeAppId}
								onSelect={() => onSelectApp(app.id)}
								onQuit={() => onQuitApp(app.id)}
							/>
						))}
					</div>
				) : (
					<div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
						<p className="text-[18px] font-semibold text-white">No Open Apps</p>
						<p className="text-[13px] text-white/60 mt-1">
							Open any app and swipe up &amp; pause to switch quickly.
						</p>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								onClose();
							}}
							className="ios-glass-wallpaper mt-5 px-5 h-10 rounded-full text-[14px] font-semibold text-white active:scale-95 transition-transform"
						>
							Home Screen
						</button>
					</div>
				)}

				{/* Bottom Return-to-Home Bar */}
				<div className="flex justify-center pt-2 shrink-0">
					<button
						type="button"
						aria-label="Return to Home Screen"
						onClick={() => {
							triggerHaptic('light');
							onClose();
						}}
						className="py-2 px-6 bg-transparent border-0 cursor-pointer active:scale-95 transition-transform"
					>
						<span aria-hidden="true" className="block w-[134px] h-[5px] rounded-full bg-white/70" />
					</button>
				</div>
			</div>
		</div>
	);
}

export default memo(IosAppSwitcher);
