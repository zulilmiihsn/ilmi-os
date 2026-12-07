'use client';

import React from 'react';
import { Clock, RotateCw, Zap } from 'lucide-react';
import { triggerHaptic } from '../../../utils/haptic';
import { CameraFiltersIcon } from './CameraFiltersIcon';
import { FilterType } from './types';

interface CameraTopControlsProps {
	flashEnabled: boolean;
	toggleFlash: () => void;
	hdrEnabled: boolean;
	toggleHdr: () => void;
	timerSeconds: 0 | 3 | 10;
	toggleTimer: () => void;
	currentFilter: FilterType;
	toggleFilter: () => void;
	rotateCamera?: () => void;
}

export const CameraTopControls: React.FC<CameraTopControlsProps> = ({
	flashEnabled,
	toggleFlash,
	hdrEnabled,
	toggleHdr,
	timerSeconds,
	toggleTimer,
	currentFilter,
	toggleFilter,
	rotateCamera,
}) => {
	return (
		<div className="@xl:hidden shrink-0 bg-black pt-2.5 md:pt-4 pb-2.5 px-6 z-20 flex justify-center">
			<div className="w-full max-w-[340px] flex items-center justify-between">
				{/* Flash Toggle */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						toggleFlash();
					}}
					className="relative w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform after:absolute after:-inset-1 after:content-['']"
					aria-label={flashEnabled ? 'Disable flash' : 'Enable flash'}
				>
					<Zap
						aria-hidden="true"
						size={17}
						className={flashEnabled ? 'text-[#ffd60a]' : 'text-white/90 hover:text-white'}
					/>
				</button>

				{/* HDR Toggle */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						toggleHdr();
					}}
					className={`relative text-[12px] font-semibold tracking-wide active:scale-90 transition-transform after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] ${
						hdrEnabled ? 'text-[#ffd60a]' : 'text-white/90 hover:text-white'
					}`}
					aria-label={hdrEnabled ? 'Disable HDR' : 'Enable HDR'}
				>
					HDR
				</button>

				{/* Timer Toggle */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						toggleTimer();
					}}
					className="w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform relative after:absolute after:-inset-1 after:content-['']"
					aria-label="Toggle camera timer"
				>
					<Clock
						aria-hidden="true"
						size={17}
						className={timerSeconds > 0 ? 'text-[#ffd60a]' : 'text-white/90 hover:text-white'}
					/>
					{timerSeconds > 0 && (
						<span className="absolute -bottom-0.5 text-[9px] font-semibold text-[#ffd60a]">
							{timerSeconds}s
						</span>
					)}
				</button>

				{/* Filter Toggle */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						toggleFilter();
					}}
					className="relative w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform after:absolute after:-inset-1 after:content-['']"
					aria-label="Cycle camera filter"
					aria-pressed={currentFilter !== 'none'}
				>
					<CameraFiltersIcon
						size={17}
						className={currentFilter !== 'none' ? 'text-[#ffd60a]' : 'text-white/90 hover:text-white'}
					/>
				</button>

				{/* Rotate Orientation Toggle */}
				{rotateCamera && (
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							rotateCamera();
						}}
						className="relative w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform after:absolute after:-inset-1 after:content-['']"
						aria-label="Rotate camera orientation"
					>
						<RotateCw aria-hidden="true" size={15} className="text-white/90 hover:text-white" />
					</button>
				)}
			</div>
		</div>
	);
};
