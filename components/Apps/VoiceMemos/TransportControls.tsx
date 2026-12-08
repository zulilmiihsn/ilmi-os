'use client';

import { Pause, Play, RotateCcw, RotateCw, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { VoiceMemo } from './memosStorage';

export const SKIP_SECONDS = 15;
export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

export interface TransportControlsProps {
	memo: VoiceMemo;
	size: 'compact' | 'large';
	isThisPlaying: boolean;
	isRecordingActive: boolean;
	showSpeedOptions: boolean;
	playbackRate: number;
	onToggleOptions: (memoId: string) => void;
	onSkip: (memo: VoiceMemo, deltaSec: number) => void;
	onTogglePlay: (memo: VoiceMemo) => void;
	onDelete: (memoId: string) => void;
	onChangePlaybackRate: (rate: number) => void;
}

export function TransportControls({
	memo,
	size,
	isThisPlaying,
	isRecordingActive,
	showSpeedOptions,
	playbackRate,
	onToggleOptions,
	onSkip,
	onTogglePlay,
	onDelete,
	onChangePlaybackRate,
}: TransportControlsProps) {
	const playBtnSize = size === 'large' ? 'w-12 h-12' : 'w-11 h-11';

	return (
		<div className="pt-1.5">
			<div className="flex items-center justify-between">
				<div className="w-10 flex justify-start">
					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							onToggleOptions(memo.id);
						}}
						aria-label={`Playback options for ${memo.title}`}
						aria-expanded={showSpeedOptions}
						className={`w-8 h-8 rounded-full flex items-center justify-center text-ios-blue active:scale-[0.94] transition ${
							showSpeedOptions || playbackRate !== 1
								? 'bg-ios-blue/14'
								: 'hover:bg-black/5 dark:hover:bg-white/10'
						}`}
					>
						<SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
					</button>
				</div>

				<div className="flex items-center gap-6">
					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							onSkip(memo, -SKIP_SECONDS);
						}}
						aria-label="Skip back 15 seconds"
						className="relative w-10 h-10 rounded-full flex items-center justify-center text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.94] transition"
					>
						<RotateCcw className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
						<span
							aria-hidden="true"
							className="absolute text-[8px] font-bold tracking-tighter mt-[1px]"
						>
							15
						</span>
					</button>

					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							onTogglePlay(memo);
						}}
						disabled={isRecordingActive}
						aria-label={isThisPlaying ? `Pause ${memo.title}` : `Play ${memo.title}`}
						className={`${playBtnSize} rounded-full flex items-center justify-center text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.94] transition disabled:opacity-40`}
					>
						{isThisPlaying ? (
							<Pause size={26} className="fill-current" aria-hidden="true" />
						) : (
							<Play size={26} className="fill-current ml-0.5" aria-hidden="true" />
						)}
					</button>

					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							onSkip(memo, SKIP_SECONDS);
						}}
						aria-label="Skip forward 15 seconds"
						className="relative w-10 h-10 rounded-full flex items-center justify-center text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.94] transition"
					>
						<RotateCw className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
						<span
							aria-hidden="true"
							className="absolute text-[8px] font-bold tracking-tighter mt-[1px]"
						>
							15
						</span>
					</button>
				</div>

				<div className="w-10 flex justify-end">
					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							onDelete(memo.id);
						}}
						aria-label={`Delete ${memo.title}`}
						className="w-9 h-9 rounded-full flex items-center justify-center text-ios-red hover:bg-ios-red/10 active:scale-[0.94] transition"
					>
						<Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
					</button>
				</div>
			</div>

			{showSpeedOptions && (
				<div
					role="group"
					aria-label="Playback speed"
					className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] px-2.5 py-1.5"
				>
					<span className="text-[11px] font-medium text-[#8e8e93]">Speed</span>
					<div className="flex items-center gap-1">
						{PLAYBACK_SPEEDS.map(speed => {
							const isActive = playbackRate === speed;
							return (
								<button
									key={speed}
									type="button"
									onClick={e => {
										e.stopPropagation();
										onChangePlaybackRate(speed);
									}}
									aria-pressed={isActive}
									className={`px-2 py-0.5 rounded-full text-[11px] tabular-nums font-medium active:scale-[0.96] transition ${
										isActive
											? 'bg-ios-blue text-white'
											: 'text-black/75 dark:text-white/75 hover:bg-black/6 dark:hover:bg-white/10'
									}`}
								>
									{speed}x
								</button>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}
