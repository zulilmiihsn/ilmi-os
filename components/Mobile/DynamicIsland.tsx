'use client';

import { useState, useEffect, useRef, memo } from 'react';
import Image from 'next/image';
import {
	Bell,
	BellOff,
	Moon,
	Music,
	Pause,
	Plane,
	Play,
	SkipBack,
	SkipForward,
	Zap,
} from 'lucide-react';
import { useNowPlayingStore } from '@/stores/nowPlaying';
import { useControlCenterStore } from '@/stores/controlCenter';
import { triggerHaptic } from '@/utils/haptic';
import { useFocusTrap, useRestoreFocus } from '@/utils/hooks';

interface IslandToast {
	label: string;
	accent: string;
	icon: 'silent' | 'ring' | 'focus' | 'airplane' | 'battery';
}

function DynamicIsland() {
	const currentTrack = useNowPlayingStore(state => state.currentTrack);
	const isPlaying = useNowPlayingStore(state => state.isPlaying);
	const dispatchControl = useNowPlayingStore(state => state.dispatchControl);

	const silentMode = useControlCenterStore(state => state.silentMode);
	const activeFocus = useControlCenterStore(state => state.activeFocus);
	const airplaneMode = useControlCenterStore(state => state.airplaneMode);
	const lowPowerMode = useControlCenterStore(state => state.lowPowerMode);

	const [expanded, setExpanded] = useState(false);
	const [toast, setToast] = useState<IslandToast | null>(null);
	const dialogRef = useRef<HTMLDivElement>(null);
	const mountedRef = useRef(false);
	const prevRef = useRef({ silentMode, activeFocus, airplaneMode, lowPowerMode });
	const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		if (!mountedRef.current) {
			mountedRef.current = true;
			prevRef.current = { silentMode, activeFocus, airplaneMode, lowPowerMode };
			return;
		}
		const prev = prevRef.current;
		prevRef.current = { silentMode, activeFocus, airplaneMode, lowPowerMode };

		let nextToast: IslandToast | null = null;
		if (prev.silentMode !== silentMode) {
			nextToast = silentMode
				? { label: 'Silent', accent: 'text-[#ff453a]', icon: 'silent' }
				: { label: 'Ring', accent: 'text-white', icon: 'ring' };
		} else if (prev.activeFocus !== activeFocus) {
			nextToast = {
				label: activeFocus ? activeFocus : 'Focus Off',
				accent: activeFocus ? 'text-[#bf5af2]' : 'text-white/75',
				icon: 'focus',
			};
		} else if (prev.airplaneMode !== airplaneMode) {
			nextToast = {
				label: airplaneMode ? 'Airplane On' : 'Airplane Off',
				accent: airplaneMode ? 'text-[#ff9f0a]' : 'text-white/75',
				icon: 'airplane',
			};
		} else if (prev.lowPowerMode !== lowPowerMode) {
			nextToast = {
				label: lowPowerMode ? 'Low Power' : 'Low Power Off',
				accent: lowPowerMode ? 'text-[#ffcc00]' : 'text-white/75',
				icon: 'battery',
			};
		}

		if (nextToast) {
			setToast(nextToast);
			if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
			toastTimerRef.current = setTimeout(() => {
				setToast(null);
				toastTimerRef.current = null;
			}, 2000);
		}
	}, [silentMode, activeFocus, airplaneMode, lowPowerMode]);

	useEffect(() => {
		return () => {
			if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
		};
	}, []);

	useEffect(() => {
		if (!expanded) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') setExpanded(false);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [expanded]);

	useEffect(() => {
		if (!currentTrack && expanded) setExpanded(false);
	}, [currentTrack, expanded]);

	const hasMusic = Boolean(currentTrack);
	const isDialogOpen = expanded && hasMusic;
	useFocusTrap(isDialogOpen, dialogRef);
	useRestoreFocus(isDialogOpen, dialogRef);

	const hueBg = currentTrack?.hue
		? `linear-gradient(135deg, ${currentTrack.hue[0]}, ${currentTrack.hue[1]})`
		: 'linear-gradient(135deg, #fa2d48, #ff6482)';

	return (
		<>
			{expanded && (
				<div
					className="fixed inset-0 z-[75] bg-black/20 backdrop-blur-[2px]"
					onClick={() => setExpanded(false)}
					aria-hidden="true"
				/>
			)}
			<div className="pointer-events-none fixed top-[calc(env(safe-area-inset-top,0px)+9px)] left-1/2 -translate-x-1/2 z-[85] flex justify-center">
				{expanded && currentTrack ? (
					<div
						ref={dialogRef}
						role="dialog"
						aria-modal="true"
						aria-label="Now Playing Dynamic Island"
						className="pointer-events-auto w-[min(344px,calc(100vw-20px))] rounded-[32px] bg-[#0b0b0d]/96 backdrop-blur-2xl border border-white/15 text-white p-4 shadow-[0_20px_50px_rgba(0,0,0,0.55)] transition-all duration-300 ease-[cubic-bezier(0.34,1.35,0.64,1)] animate-in fade-in zoom-in-95"
					>
						<div className="flex items-center gap-3 mb-3.5">
							<div
								className="relative w-12 h-12 rounded-[14px] overflow-hidden shrink-0 flex items-center justify-center ring-1 ring-white/15"
								style={{ background: hueBg }}
							>
								{currentTrack.artworkUrl ? (
									<Image
										src={currentTrack.artworkUrl}
										alt={currentTrack.title}
										fill
										className="object-cover"
										unoptimized
									/>
								) : (
									<Music aria-hidden="true" size={20} className="text-white" />
								)}
							</div>
							<div className="flex-1 min-w-0">
								<div className="text-[15px] font-semibold truncate leading-tight">
									{currentTrack.title}
								</div>
								<div className="text-xs text-white/60 truncate">{currentTrack.artist}</div>
							</div>
							<div aria-hidden="true" className="flex items-end gap-[2.5px] h-4 px-1">
								{[0, 1, 2, 3].map(i => (
									<span
										key={i}
										className={`w-[2.5px] rounded-full bg-[#fa2d48] ${
											isPlaying ? 'ios-eq-bar' : 'h-1 opacity-50'
										}`}
										style={isPlaying ? { animationDelay: `${i * 140}ms` } : undefined}
									/>
								))}
							</div>
						</div>
						<div className="flex items-center justify-center gap-7">
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									dispatchControl('prev');
								}}
								aria-label="Previous track"
								className="w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-transform"
							>
								<SkipBack aria-hidden="true" size={20} className="fill-current" />
							</button>
							<button
								type="button"
								onClick={() => {
									triggerHaptic('medium');
									dispatchControl('toggle');
								}}
								aria-label={isPlaying ? 'Pause' : 'Play'}
								className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white active:scale-90 transition-transform"
							>
								{isPlaying ? (
									<Pause aria-hidden="true" size={22} className="fill-current" />
								) : (
									<Play aria-hidden="true" size={22} className="fill-current translate-x-[1px]" />
								)}
							</button>
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									dispatchControl('next');
								}}
								aria-label="Next track"
								className="w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-transform"
							>
								<SkipForward aria-hidden="true" size={20} className="fill-current" />
							</button>
						</div>
					</div>
				) : (
					<button
						type="button"
						onClick={() => {
							if (hasMusic) {
								triggerHaptic('light');
								setExpanded(true);
							}
						}}
						aria-label={hasMusic ? 'Expand Dynamic Island media controls' : 'Dynamic Island'}
						tabIndex={hasMusic ? 0 : -1}
						className={`pointer-events-auto flex items-center justify-between rounded-full bg-[#09090b] shadow-[0_2px_10px_rgba(0,0,0,0.35)] border border-white/5 text-white transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/75 ${
							toast
								? 'w-[164px] h-[28px] px-3'
								: hasMusic
									? 'w-[154px] h-[27px] px-2 cursor-pointer active:scale-95'
									: 'w-[96px] h-[25px] px-0 cursor-default pointer-events-none'
						}`}
					>
						{toast ? (
							<>
								<span className={`shrink-0 ${toast.accent}`} aria-hidden="true">
									{toast.icon === 'silent' && <BellOff size={13} />}
									{toast.icon === 'ring' && <Bell size={13} />}
									{toast.icon === 'focus' && <Moon size={13} />}
									{toast.icon === 'airplane' && <Plane size={13} />}
									{toast.icon === 'battery' && <Zap size={13} />}
								</span>
								<span className="text-[11px] font-semibold tracking-tight truncate ml-1.5">
									{toast.label}
								</span>
							</>
						) : hasMusic && currentTrack ? (
							<>
								<span
									className="relative w-[17px] h-[17px] rounded-[5px] overflow-hidden shrink-0 flex items-center justify-center"
									style={{ background: hueBg }}
									aria-hidden="true"
								>
									{currentTrack.artworkUrl ? (
										<Image
											src={currentTrack.artworkUrl}
											alt=""
											fill
											className="object-cover"
											unoptimized
										/>
									) : (
										<Music size={10} className="text-white" />
									)}
								</span>
								<span aria-hidden="true" className="flex items-end gap-[2px] h-3 pr-0.5">
									{[0, 1, 2].map(i => (
										<span
											key={i}
											className={`w-[2px] rounded-full bg-[#fa2d48] ${
												isPlaying ? 'ios-eq-bar' : 'h-1 opacity-55'
											}`}
											style={isPlaying ? { animationDelay: `${i * 150}ms` } : undefined}
										/>
									))}
								</span>
							</>
						) : (
							<span className="sr-only">Dynamic Island</span>
						)}
					</button>
				)}
			</div>
		</>
	);
}

export default memo(DynamicIsland);
