'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
	AudioLines,
	ChevronDown,
	ListMusic,
	Music as MusicIcon,
	Repeat,
	Repeat1,
	Shuffle,
	Star,
	Volume1,
	Volume2,
} from 'lucide-react';
import { TrackArt } from './TrackArt';
import {
	BackwardFillIcon,
	ForwardFillIcon,
	PauseFillIcon,
	PlayFillIcon,
} from '@/components/Mobile/ControlCenter/ControlCenterIcons';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useDarkStatusBar } from '@/utils/hooks/useDarkStatusBar';
import { formatPlayerTime, type DemoTrack, type RepeatMode } from './library';

interface NowPlayingModalProps {
	current: DemoTrack;
	isPlaying: boolean;
	isLiked: boolean;
	position: number;
	duration: number;
	volume: number;
	shuffle: boolean;
	repeat: RepeatMode;
	upNextTracks?: DemoTrack[];
	onSelectQueueTrack?: (id: string) => void;
	onClose: () => void;
	onToggleLike: (id: string) => void;
	onSeek: (value: number) => void;
	onPrev: () => void;
	onTogglePlay: () => void;
	onNext: () => void;
	onChangeVolume: (value: number) => void;
	onToggleShuffle: () => void;
	onCycleRepeat: () => void;
}

export default function NowPlayingModal({
	current,
	isPlaying,
	isLiked,
	position,
	duration,
	volume,
	shuffle,
	repeat,
	upNextTracks = [],
	onSelectQueueTrack,
	onClose,
	onToggleLike,
	onSeek,
	onPrev,
	onTogglePlay,
	onNext,
	onChangeVolume,
	onToggleShuffle,
	onCycleRepeat,
}: NowPlayingModalProps) {
	const modalRef = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState(true);
	const [showQueue, setShowQueue] = useState(false);
	const { mounted, exiting } = useAnimatedPresence(open, 190);
	const queuePresence = useAnimatedPresence(showQueue, 180);
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;
	const closedRef = useRef(false);
	useRestoreFocus(open, modalRef);
	useFocusTrap(open, modalRef);
	useDarkStatusBar(open);

	useEffect(() => {
		if (!open && !mounted && !closedRef.current) {
			closedRef.current = true;
			onCloseRef.current();
		}
	}, [open, mounted]);

	const requestClose = useCallback(() => {
		setOpen(false);
	}, []);

	useEffect(() => {
		if (!open) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				requestClose();
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [open, requestClose]);

	if (!mounted) return null;

	return (
		<div
			ref={modalRef}
			role="dialog"
			aria-modal="true"
			aria-label={`Now playing: ${current.title}`}
			aria-hidden={exiting || undefined}
			className={`${exiting ? 'motion-smooth-sheet-exit pointer-events-none' : 'motion-smooth-sheet'} absolute inset-0 z-50 flex flex-col overflow-hidden text-white bg-[#121216]`}
		>
			{/* Dynamic blurred artwork / gradient mesh backdrop */}
			<div
				key={current.id}
				aria-hidden="true"
				className="motion-smooth-fade absolute inset-0 pointer-events-none overflow-hidden"
			>
				{current.artworkUrl ? (
					<Image
						src={current.artworkUrl}
						alt=""
						fill
						sizes="400px"
						unoptimized
						className="object-cover scale-125 blur-3xl opacity-65"
					/>
				) : (
					<div
						className="w-full h-full scale-110 blur-2xl opacity-85"
						style={{
							background: `radial-gradient(circle at 25% 20%, ${current.hue[0]} 0%, transparent 60%), radial-gradient(circle at 80% 75%, ${current.hue[1]} 0%, #111115 70%)`,
						}}
					/>
				)}
				<div className="absolute inset-0 bg-black/45 backdrop-blur-xl" />
			</div>

			{/* Top drag pill */}
			<div
				aria-hidden="true"
				className="relative z-10 w-9 h-1 rounded-full bg-white/40 mx-auto mt-3 shrink-0"
			/>

			{/* Header */}
			<div className="relative z-10 pt-2 px-5 shrink-0 flex items-center justify-between">
				<button
					type="button"
					onClick={requestClose}
					aria-label="Close player"
					autoFocus
					className="ios-glass-circle-dark w-9 h-9 rounded-full flex items-center justify-center text-white/90 active:scale-90 transition-transform"
				>
					<ChevronDown aria-hidden="true" size={20} />
				</button>
			</div>

			<div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden px-7 pt-3 pb-[max(env(safe-area-inset-bottom),2rem)] flex flex-col max-w-md w-full mx-auto">
				{queuePresence.mounted ? (
					<div
						aria-hidden={queuePresence.exiting || undefined}
						className={`${queuePresence.exiting ? 'motion-smooth-sheet-exit pointer-events-none' : 'motion-smooth-sheet'} flex-1 min-h-0 flex flex-col`}
					>
						<div className="flex items-center gap-3 pb-4 border-b border-white/12 shrink-0">
							<TrackArt track={current} className="w-12 h-12 rounded-[10px]" />
							<div className="min-w-0 flex-1">
								<p className="text-[15px] font-semibold truncate">{current.title}</p>
								<p className="text-[13px] text-white/70 truncate">{current.artist}</p>
							</div>
							<AudioLines
								aria-hidden="true"
								size={16}
								className={`text-[#fa2d48] shrink-0 ${isPlaying ? 'animate-pulse' : 'opacity-60'}`}
							/>
						</div>

						<div className="pt-3 pb-2 flex items-center justify-between shrink-0">
							<span className="text-[13px] font-semibold tracking-tight text-white/90">
								Playing Next
							</span>
							<span className="text-[11px] text-white/55 tabular-nums">
								{upNextTracks.length} {upNextTracks.length === 1 ? 'song' : 'songs'}
							</span>
						</div>

						<div className="flex-1 min-h-0 overflow-y-auto -mx-2 px-2 space-y-1">
							{upNextTracks.length === 0 ? (
								<p className="py-10 text-center text-xs text-white/55">
									End of queue — pick a song from Library or Search.
								</p>
							) : (
								upNextTracks.map(item => (
									<button
										key={item.id}
										type="button"
										onClick={() => {
											onSelectQueueTrack?.(item.id);
											setShowQueue(false);
										}}
										className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/10 active:bg-white/15 text-left transition-colors"
									>
										<TrackArt track={item} className="w-10 h-10 rounded-[8px]" />
										<span className="min-w-0 flex-1">
											<span className="block text-[14px] font-medium text-white truncate">
												{item.title}
											</span>
											<span className="block text-[12px] text-white/65 truncate">
												{item.artist}
											</span>
										</span>
										<span className="text-[11px] text-white/50 tabular-nums shrink-0">
											{formatPlayerTime(item.durationSec)}
										</span>
									</button>
								))
							)}
						</div>
					</div>
				) : (
					<div className="motion-pane-fade flex-1 flex flex-col">
						<span
							aria-hidden="true"
							className={`relative overflow-hidden w-full max-w-[270px] mx-auto shrink-0 aspect-square rounded-[20px] text-white flex items-center justify-center shadow-2xl transition-transform duration-500 ${
								isPlaying ? '' : 'scale-[0.94]'
							}`}
							style={{
								background: `linear-gradient(135deg, ${current.hue[0]}, ${current.hue[1]})`,
							}}
						>
							{current.artworkUrl ? (
								<Image
									src={current.artworkUrl}
									alt=""
									fill
									sizes="280px"
									unoptimized
									className="object-cover"
								/>
							) : (
								<MusicIcon size={64} strokeWidth={1.5} />
							)}
						</span>
						<div className="mt-6 flex items-center justify-between gap-3 shrink-0">
							<div className="min-w-0 flex-1">
								<p className="text-[20px] font-semibold tracking-tight truncate">{current.title}</p>
								<p className="text-[16px] text-white/75 truncate">
									{current.album ? `${current.artist} — ${current.album}` : current.artist}
								</p>
							</div>
							<button
								type="button"
								onClick={() => onToggleLike(current.id)}
								aria-label={isLiked ? `Unlike ${current.title}` : `Like ${current.title}`}
								aria-pressed={isLiked}
								className="ios-glass-circle-dark w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform shrink-0"
							>
								<Star
									aria-hidden="true"
									size={18}
									className={isLiked ? 'text-[#fa2d48]' : 'text-white/80'}
									fill={isLiked ? 'currentColor' : 'none'}
								/>
							</button>
						</div>

						<div className="mt-4">
							<input
								type="range"
								min={0}
								max={Math.max(1, duration)}
								step={0.1}
								value={Math.min(position, Math.max(1, duration))}
								onChange={e => onSeek(Number(e.target.value))}
								aria-label="Seek"
								className="w-full accent-white cursor-pointer"
							/>
							<div className="flex items-center justify-between text-xs text-white/70 tabular-nums mt-1">
								<span>{formatPlayerTime(position)}</span>
								<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-white/12 text-[10px] font-semibold tracking-wide text-white/85">
									<AudioLines aria-hidden="true" size={10} />
									Lossless
								</span>
								<span>-{formatPlayerTime(Math.max(0, duration - position))}</span>
							</div>
						</div>

						<div className="flex items-center justify-between mt-3 px-4">
							<button
								type="button"
								onClick={onPrev}
								aria-label="Previous track"
								className="w-14 h-14 flex items-center justify-center active:scale-90 transition-transform"
							>
								<BackwardFillIcon size={32} />
							</button>
							<button
								type="button"
								onClick={onTogglePlay}
								aria-label={isPlaying ? 'Pause' : 'Play'}
								className="w-16 h-16 flex items-center justify-center active:scale-90 transition-transform"
							>
								{isPlaying ? <PauseFillIcon size={40} /> : <PlayFillIcon size={40} />}
							</button>
							<button
								type="button"
								onClick={onNext}
								aria-label="Next track"
								className="w-14 h-14 flex items-center justify-center active:scale-90 transition-transform"
							>
								<ForwardFillIcon size={32} />
							</button>
						</div>

						<div className="flex items-center gap-3 mt-5">
							<Volume1 aria-hidden="true" size={14} className="text-white/70 shrink-0" />
							<input
								type="range"
								min={0}
								max={1}
								step={0.01}
								value={volume}
								onChange={e => onChangeVolume(Number(e.target.value))}
								aria-label="Volume"
								className="flex-1 accent-white cursor-pointer"
							/>
							<Volume2 aria-hidden="true" size={16} className="text-white/70 shrink-0" />
						</div>
					</div>
				)}

				<div className="flex items-center justify-between mt-5 px-6 shrink-0">
					<button
						type="button"
						onClick={onToggleShuffle}
						aria-label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
						aria-pressed={shuffle}
						className={`w-11 h-11 rounded-xl flex items-center justify-center active:opacity-50 transition-all ${
							shuffle ? 'text-[#fa2d48] bg-white/15' : 'text-white/65'
						}`}
					>
						<Shuffle aria-hidden="true" size={20} />
					</button>
					<button
						type="button"
						onClick={() => setShowQueue(prev => !prev)}
						aria-label={showQueue ? 'Hide Playing Next queue' : 'Show Playing Next queue'}
						aria-pressed={showQueue}
						className={`w-11 h-11 rounded-xl flex items-center justify-center active:opacity-50 transition-all ${
							showQueue ? 'text-[#fa2d48] bg-white/15' : 'text-white/65'
						}`}
					>
						<ListMusic aria-hidden="true" size={20} />
					</button>
					<button
						type="button"
						onClick={onCycleRepeat}
						aria-label={
							repeat === 'one' ? 'Repeat one on' : repeat === 'all' ? 'Repeat all on' : 'Repeat off'
						}
						aria-pressed={repeat !== 'off'}
						className={`w-11 h-11 rounded-xl flex items-center justify-center active:opacity-50 transition-all ${
							repeat !== 'off' ? 'text-[#fa2d48] bg-white/15' : 'text-white/65'
						}`}
					>
						{repeat === 'one' ? (
							<Repeat1 aria-hidden="true" size={20} />
						) : (
							<Repeat aria-hidden="true" size={20} />
						)}
					</button>
				</div>
			</div>
		</div>
	);
}
