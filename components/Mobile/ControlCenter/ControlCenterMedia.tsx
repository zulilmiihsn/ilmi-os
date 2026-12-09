'use client';

import React from 'react';
import Image from 'next/image';
import { Music } from 'lucide-react';
import { triggerHaptic } from '@/utils/haptic';
import { useNowPlayingStore } from '@/stores/nowPlaying';
import {
	AirPlayAudioIcon,
	BackwardFillIcon,
	ForwardFillIcon,
	PauseFillIcon,
	PlayFillIcon,
} from './ControlCenterIcons';

export default function ControlCenterMedia() {
	const currentTrack = useNowPlayingStore(state => state.currentTrack);
	const isPlaying = useNowPlayingStore(state => state.isPlaying);
	const dispatchControl = useNowPlayingStore(state => state.dispatchControl);

	const hueGradient = currentTrack?.hue
		? `linear-gradient(135deg, ${currentTrack.hue[0]}, ${currentTrack.hue[1]})`
		: undefined;

	return (
		<div className="ios-glass-wallpaper p-3.5 rounded-[36px] flex flex-col justify-between aspect-square">
			{/* Top header row: Glass Artwork Squircle & AirPlay Icon */}
			<div className="flex items-start justify-between">
				{/* Album Artwork or Frosted Placeholder */}
				<div
					className="relative w-14 h-14 rounded-[18px] bg-white/18 dark:bg-white/12 border border-white/28 dark:border-white/18 overflow-hidden flex items-center justify-center shrink-0"
					style={hueGradient ? { background: hueGradient } : undefined}
				>
					{currentTrack?.artworkUrl ? (
						<Image
							src={currentTrack.artworkUrl}
							alt={currentTrack.title}
							fill
							className="object-cover"
							unoptimized
						/>
					) : (
						<Music
							aria-hidden="true"
							className={currentTrack ? 'w-6 h-6 text-white/90' : 'w-6 h-6 text-white/60'}
						/>
					)}
				</div>

				{/* AirPlay Audio Circular Disc */}
				<button
					type="button"
					onClick={() => triggerHaptic('light')}
					className="w-10 h-10 rounded-full bg-white/18 dark:bg-white/12 border border-white/28 dark:border-white/18 flex items-center justify-center text-white active:scale-90 transition-transform"
					aria-label="AirPlay"
				>
					<AirPlayAudioIcon size={20} />
				</button>
			</div>

			{/* Track Title & Artist */}
			<div className="px-1 min-w-0 [text-shadow:0_1px_2px_rgba(0,0,0,0.22)]">
				<div className="text-[13px] font-semibold text-white tracking-tight truncate">
					{currentTrack ? currentTrack.title : 'Not Playing'}
				</div>
				{currentTrack && (
					<div className="text-[11px] text-white/75 truncate">{currentTrack.artist}</div>
				)}
			</div>

			{/* Player controls: Fixed Bounding Boxes (Zero Layout Shift) & Rounded SF Glyphs */}
			<div className="flex items-center justify-center gap-4 text-white pb-1 select-none">
				{/* Previous Track */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						dispatchControl('prev');
					}}
					className="w-10 h-10 flex items-center justify-center text-white/75 hover:text-white active:scale-90 transition-transform"
					aria-label="Previous Track"
				>
					<BackwardFillIcon size={22} />
				</button>

				{/* Play / Pause Standalone Glyph (Fixed 44x44 Box to Guarantee Zero Shift) */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('medium');
						dispatchControl('toggle');
					}}
					className="w-11 h-11 flex items-center justify-center text-white hover:text-white/90 active:scale-90 transition-transform"
					aria-label={isPlaying ? 'Pause' : 'Play'}
				>
					{isPlaying ? <PauseFillIcon size={26} /> : <PlayFillIcon size={26} />}
				</button>

				{/* Next Track */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						dispatchControl('next');
					}}
					className="w-10 h-10 flex items-center justify-center text-white/75 hover:text-white active:scale-90 transition-transform"
					aria-label="Next Track"
				>
					<ForwardFillIcon size={22} />
				</button>
			</div>
		</div>
	);
}
