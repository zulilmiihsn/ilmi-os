'use client';

import { useCallback, useRef } from 'react';
import {
	WAVEFORM_BAR_COUNT,
	clampPeak,
	formatMemoDuration,
	normalizePeaks,
} from './memosStorage';

export interface WaveformScrubberProps {
	peaks: readonly number[];
	durationSec: number;
	currentSec: number;
	onSeek: (sec: number) => void;
	darkMode: boolean;
	large?: boolean;
	memoTitle: string;
}

export function WaveformScrubber({
	peaks,
	durationSec,
	currentSec,
	onSeek,
	darkMode,
	large = false,
	memoTitle,
}: WaveformScrubberProps) {
	const safeDuration = Math.max(1, durationSec);
	const clampedCurrent = Math.min(safeDuration, Math.max(0, currentSec));
	const progressRatio = clampedCurrent / safeDuration;
	const remainingSec = Math.max(0, safeDuration - clampedCurrent);
	const bars = peaks.length > 0 ? peaks : normalizePeaks([], WAVEFORM_BAR_COUNT);
	const trackRef = useRef<HTMLDivElement | null>(null);
	const draggingRef = useRef(false);

	const seekFromClientX = useCallback(
		(clientX: number) => {
			const rect = trackRef.current?.getBoundingClientRect();
			if (!rect || rect.width <= 0) return;
			const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
			onSeek(ratio * safeDuration);
		},
		[onSeek, safeDuration]
	);

	const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
		draggingRef.current = true;
		e.currentTarget.setPointerCapture(e.pointerId);
		seekFromClientX(e.clientX);
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		if (!draggingRef.current) return;
		seekFromClientX(e.clientX);
	};

	const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
		draggingRef.current = false;
		if (e.currentTarget.hasPointerCapture(e.pointerId)) {
			e.currentTarget.releasePointerCapture(e.pointerId);
		}
	};

	const activeBarColor = darkMode ? '#ffffff' : '#1c1c1e';
	const inactiveBarColor = darkMode ? 'rgba(255,255,255,0.28)' : 'rgba(60,60,67,0.28)';
	const playheadColor = darkMode ? '#ff453a' : '#ff3b30';

	return (
		<div className="w-full">
			<div
				ref={trackRef}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
				className={`relative w-full flex items-center gap-[2px] cursor-pointer touch-none ${
					large ? 'h-32 px-1' : 'h-12'
				}`}
			>
				{/* Center acoustic baseline */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-black/8 dark:bg-white/10"
				/>

				{bars.map((peak, index) => {
					const barRatio = bars.length > 1 ? index / (bars.length - 1) : 0;
					const isPlayed = barRatio <= progressRatio && clampedCurrent > 0;
					const heightPercent = Math.round(clampPeak(peak) * 100);
					return (
						<div
							key={index}
							aria-hidden="true"
							className="flex-1 flex items-center justify-center h-full"
						>
							<span
								className="w-full max-w-[3.5px] rounded-full transition-colors duration-100"
								style={{
									height: `${Math.max(10, heightPercent)}%`,
									backgroundColor: isPlayed ? activeBarColor : inactiveBarColor,
								}}
							/>
						</div>
					);
				})}

				{/* Playhead needle */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute top-0 bottom-0 w-[2px] -translate-x-1/2 rounded-full"
					style={{
						left: `${progressRatio * 100}%`,
						backgroundColor: playheadColor,
					}}
				>
					<span
						className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full"
						style={{ backgroundColor: playheadColor }}
					/>
				</div>

				{/* Accessible range control overlaid for keyboard scrubbing */}
				<input
					type="range"
					min={0}
					max={safeDuration}
					step={0.1}
					value={Number(clampedCurrent.toFixed(2))}
					onChange={e => onSeek(Number(e.target.value))}
					aria-label={`Scrub ${memoTitle}`}
					aria-valuetext={`${formatMemoDuration(clampedCurrent)} of ${formatMemoDuration(safeDuration)}`}
					className="sr-only focus:not-sr-only focus:absolute focus:inset-x-0 focus:bottom-0 focus:z-10"
				/>
			</div>

			<div className="mt-1.5 flex items-center justify-between text-ios-caption1 tabular-nums text-[#8e8e93]">
				<span>{formatMemoDuration(clampedCurrent)}</span>
				<span>-{formatMemoDuration(remainingSec)}</span>
			</div>
		</div>
	);
}

export interface CompactScrubberProps {
	durationSec: number;
	currentSec: number;
	onSeek: (sec: number) => void;
	memoTitle: string;
}

export function CompactScrubber({
	durationSec,
	currentSec,
	onSeek,
	memoTitle,
}: CompactScrubberProps) {
	const safeDuration = Math.max(1, durationSec);
	const clampedCurrent = Math.min(safeDuration, Math.max(0, currentSec));
	const progressRatio = clampedCurrent / safeDuration;
	const remainingSec = Math.max(0, safeDuration - clampedCurrent);
	const trackRef = useRef<HTMLDivElement | null>(null);
	const draggingRef = useRef(false);

	const seekFromClientX = useCallback(
		(clientX: number) => {
			const rect = trackRef.current?.getBoundingClientRect();
			if (!rect || rect.width <= 0) return;
			const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
			onSeek(ratio * safeDuration);
		},
		[onSeek, safeDuration]
	);

	const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
		e.stopPropagation();
		draggingRef.current = true;
		e.currentTarget.setPointerCapture(e.pointerId);
		seekFromClientX(e.clientX);
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		if (!draggingRef.current) return;
		seekFromClientX(e.clientX);
	};

	const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
		draggingRef.current = false;
		if (e.currentTarget.hasPointerCapture(e.pointerId)) {
			e.currentTarget.releasePointerCapture(e.pointerId);
		}
	};

	return (
		<div className="w-full">
			<div
				ref={trackRef}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
				className="relative w-full py-2.5 cursor-pointer touch-none flex items-center"
			>
				<div className="relative w-full h-[3px] rounded-full bg-black/15 dark:bg-white/20">
					<div
						aria-hidden="true"
						className="h-full rounded-full bg-black dark:bg-white"
						style={{ width: `${progressRatio * 100}%` }}
					/>
					<span
						aria-hidden="true"
						className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-black dark:bg-white shadow-[0_0_2px_rgba(0,0,0,0.25)]"
						style={{ left: `${progressRatio * 100}%` }}
					/>
				</div>

				<input
					type="range"
					min={0}
					max={safeDuration}
					step={0.1}
					value={Number(clampedCurrent.toFixed(2))}
					onChange={e => onSeek(Number(e.target.value))}
					aria-label={`Scrub ${memoTitle}`}
					aria-valuetext={`${formatMemoDuration(clampedCurrent)} of ${formatMemoDuration(safeDuration)}`}
					className="sr-only focus:not-sr-only focus:absolute focus:inset-x-0 focus:bottom-0 focus:z-10"
				/>
			</div>

			<div className="mt-0.5 flex items-center justify-between text-[11px] tabular-nums text-[#8e8e93]">
				<span>{formatMemoDuration(clampedCurrent)}</span>
				<span>-{formatMemoDuration(remainingSec)}</span>
			</div>
		</div>
	);
}
