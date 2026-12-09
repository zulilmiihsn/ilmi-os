'use client';

import { useId } from 'react';
import Image from 'next/image';
import { Music } from 'lucide-react';
import {
	BackwardFillIcon,
	ForwardFillIcon,
	FullscreenGlyph,
	InstallAppGlyph,
	PauseFillIcon,
	PlayFillIcon,
} from '@/components/Mobile/ControlCenter/ControlCenterIcons';
import { DESKTOP_CC_CARD_CLASS } from './constants';

interface MediaBatterySectionProps {
	isPlaying: boolean;
	onTogglePlay: () => void;
	onPrevTrack: () => void;
	onNextTrack: () => void;
	trackTitle: string;
	trackArtist: string;
	artworkUrl?: string;
	batteryLevel: number | null;
	batteryCharging: boolean;
	lowPowerMode?: boolean;
	isFullscreen: boolean;
	onToggleFullscreen: () => void;
	isPwaInstalled: boolean;
	canPromptPwa: boolean;
	pwaHint: string | null;
	onInstallPwa: () => void;
}

export default function MediaBatterySection({
	isPlaying,
	onTogglePlay,
	onPrevTrack,
	onNextTrack,
	trackTitle,
	trackArtist,
	artworkUrl,
	batteryLevel,
	batteryCharging,
	lowPowerMode = false,
	isFullscreen,
	onToggleFullscreen,
	isPwaInstalled,
	canPromptPwa,
	pwaHint,
	onInstallPwa,
}: MediaBatterySectionProps) {
	const batteryMaskId = useId();
	const displayBattery = Math.max(0, Math.min(100, Math.round(batteryLevel ?? 100)));
	const batteryInnerWidth = (17.5 * displayBattery) / 100;
	const batteryFillColor = lowPowerMode
		? '#f5b800'
		: !batteryCharging && displayBattery <= 20
			? '#ff3b30'
			: 'currentColor';

	return (
		<div className="space-y-2.5">
			{/* Authentic macOS Compact Horizontal Now Playing Module */}
			<div className={`p-2.5 ${DESKTOP_CC_CARD_CLASS} flex items-center gap-2.5`}>
				{/* Album Artwork */}
				<div
					className="relative w-10 h-10 rounded-[10px] bg-linear-to-br from-[#fa2d48] to-[#c91c36] shrink-0 flex items-center justify-center shadow-inner ring-1 ring-black/10 dark:ring-white/15 overflow-hidden"
					aria-hidden="true"
				>
					{artworkUrl ? (
						<Image src={artworkUrl} alt="" fill className="object-cover" unoptimized />
					) : (
						<Music size={18} className="text-white/95" />
					)}
				</div>

				{/* Track Info */}
				<div className="flex-1 min-w-0 leading-tight">
					<div className="text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
						{trackTitle}
					</div>
					<div className="text-[10.5px] font-normal text-gray-600 dark:text-white/60 truncate mt-0.5">
						{trackArtist}
					</div>
				</div>

				{/* Solid Rounded SF Symbols Playback Controls */}
				<div className="flex items-center gap-0.5 shrink-0">
					<button
						type="button"
						className="w-7 h-7 flex items-center justify-center rounded-full text-gray-600 hover:text-gray-900 hover:bg-black/8 dark:text-white/75 dark:hover:text-white dark:hover:bg-white/15 active:scale-90 transition-all"
						onClick={onPrevTrack}
						aria-label="Previous track"
					>
						<BackwardFillIcon size={14} />
					</button>
					<button
						type="button"
						className="w-7 h-7 flex items-center justify-center rounded-full text-gray-900 hover:bg-black/8 dark:text-white dark:hover:bg-white/15 active:scale-90 transition-all"
						onClick={onTogglePlay}
						aria-label={isPlaying ? 'Pause' : 'Play'}
					>
						{isPlaying ? <PauseFillIcon size={16} /> : <PlayFillIcon size={16} />}
					</button>
					<button
						type="button"
						className="w-7 h-7 flex items-center justify-center rounded-full text-gray-600 hover:text-gray-900 hover:bg-black/8 dark:text-white/75 dark:hover:text-white dark:hover:bg-white/15 active:scale-90 transition-all"
						onClick={onNextTrack}
						aria-label="Next track"
					>
						<ForwardFillIcon size={14} />
					</button>
				</div>
			</div>

			{/* Quick Actions Bento Row: Full Screen + Install PWA */}
			<div className="grid grid-cols-2 gap-2.5">
				<button
					type="button"
					onClick={onToggleFullscreen}
					aria-label={`Full Screen ${isFullscreen ? 'On' : 'Off'}`}
					aria-pressed={isFullscreen}
					className={`px-2.5 py-2 ${DESKTOP_CC_CARD_CLASS} flex items-center gap-2 text-left transition-[transform,filter] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:brightness-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue`}
				>
					<span
						aria-hidden="true"
						className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center transition-colors duration-200 ${
							isFullscreen
								? 'bg-ios-blue text-white'
								: 'bg-black/8 text-gray-700 dark:bg-white/15 dark:text-white/65'
						}`}
					>
						<FullscreenGlyph size={14} active={isFullscreen} />
					</span>
					<span className="min-w-0 flex-1 leading-tight">
						<span className="block text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
							Full Screen
						</span>
						<span className="block text-[10.5px] font-normal text-gray-600 dark:text-white/60 truncate">
							{isFullscreen ? 'On' : 'Off'}
						</span>
					</span>
				</button>

				<button
					type="button"
					onClick={onInstallPwa}
					aria-label={isPwaInstalled ? 'Install App Installed' : 'Install App'}
					aria-pressed={isPwaInstalled}
					className={`px-2.5 py-2 ${DESKTOP_CC_CARD_CLASS} flex items-center gap-2 text-left transition-[transform,filter] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:brightness-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue`}
				>
					<span
						aria-hidden="true"
						className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center transition-colors duration-200 ${
							isPwaInstalled
								? 'bg-ios-green text-white'
								: canPromptPwa
									? 'bg-ios-blue text-white'
									: 'bg-black/8 text-gray-700 dark:bg-white/15 dark:text-white/65'
						}`}
					>
						<InstallAppGlyph size={15} installed={isPwaInstalled} />
					</span>
					<span className="min-w-0 flex-1 leading-tight">
						<span className="block text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
							Install App
						</span>
						<span className="block text-[10.5px] font-normal text-gray-600 dark:text-white/60 truncate">
							{isPwaInstalled ? 'Installed' : canPromptPwa ? 'Ready' : 'PWA'}
						</span>
					</span>
				</button>
			</div>

			{pwaHint && (
				<p
					role="status"
					className="motion-fast-enter px-3 py-1.5 rounded-xl bg-black/6 dark:bg-white/10 text-[11px] text-gray-700 dark:text-white/85 text-center"
				>
					{pwaHint}
				</p>
			)}

			{/* Compact Battery Module — matches macOS Menu Bar SVG battery */}
			<div
				className={`px-3 py-2 ${DESKTOP_CC_CARD_CLASS} flex items-center justify-between gap-1.5`}
			>
				<span className="text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
					Battery
				</span>
				<div className="flex items-center gap-2 text-gray-900 dark:text-white shrink-0">
					<svg
						aria-hidden="true"
						width="25"
						height="12"
						viewBox="0 0 25 12"
						fill="none"
						className="shrink-0"
					>
						{batteryCharging && (
							<defs>
								<mask
									id={batteryMaskId}
									maskUnits="userSpaceOnUse"
									x="0"
									y="0"
									width="25"
									height="12"
								>
									<rect x="0" y="0" width="25" height="12" fill="white" />
									<path
										d="M12.1 1.0L7.9 6.5h2.8L9.9 11.0l4.2-5.5h-2.8L12.1 1.0Z"
										fill="black"
										stroke="black"
										strokeWidth="2.2"
										strokeLinejoin="round"
										strokeLinecap="round"
									/>
								</mask>
							</defs>
						)}
						<g mask={batteryCharging ? `url(#${batteryMaskId})` : undefined}>
							<rect
								x="0.5"
								y="0.75"
								width="21"
								height="10.5"
								rx="3"
								ry="3"
								stroke="currentColor"
								strokeOpacity="0.45"
								strokeWidth="1"
							/>
							{batteryInnerWidth > 0 && (
								<rect
									x="2.25"
									y="2.5"
									width={batteryInnerWidth}
									height="7"
									rx="1.5"
									ry="1.5"
									fill={batteryFillColor}
									className="transition-[width] duration-300"
								/>
							)}
						</g>
						<path
							d="M22.75 4.25v3.5a1.65 1.65 0 0 0 1.4-1.75 1.65 1.65 0 0 0-1.4-1.75Z"
							fill="currentColor"
							fillOpacity="0.45"
						/>
						{batteryCharging && (
							<path d="M12.1 1.0L7.9 6.5h2.8L9.9 11.0l4.2-5.5h-2.8L12.1 1.0Z" fill="currentColor" />
						)}
					</svg>
					<span className="text-[11.5px] font-normal text-gray-700 dark:text-white/80 tabular-nums">
						{displayBattery}%
					</span>
				</div>
			</div>
		</div>
	);
}
