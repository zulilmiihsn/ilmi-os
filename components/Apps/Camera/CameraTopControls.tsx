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
	showMobileDrawer: boolean;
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
	showMobileDrawer,
	toggleFilter,
	rotateCamera,
}) => {
	return (
		<div className="@xl:hidden absolute top-0 inset-x-0 bg-gradient-to-b from-black/60 via-black/25 to-transparent pt-[max(env(safe-area-inset-top),48px)] @xl:pt-4 pb-3 px-4 z-25 flex justify-center pointer-events-none">
			<div className="ios-glass-pill-dark pointer-events-auto inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full">
				{/* Flash Toggle */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						toggleFlash();
					}}
					className={`w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-all ${
						flashEnabled ? 'bg-[#ffd60a]/20 text-[#ffd60a]' : 'text-white/90 hover:text-white'
					}`}
					aria-label={flashEnabled ? 'Disable flash' : 'Enable flash'}
					aria-pressed={flashEnabled}
				>
					<Zap aria-hidden="true" size={17} />
				</button>

				{/* HDR Toggle */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						toggleHdr();
					}}
					className={`h-9 px-2.5 rounded-full flex items-center justify-center text-[12px] font-semibold tracking-wide active:scale-90 transition-all ${
						hdrEnabled ? 'bg-[#ffd60a]/20 text-[#ffd60a]' : 'text-white/90 hover:text-white'
					}`}
					aria-label={hdrEnabled ? 'Disable HDR' : 'Enable HDR'}
					aria-pressed={hdrEnabled}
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
					className={`w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-all relative ${
						timerSeconds > 0 ? 'bg-[#ffd60a]/20 text-[#ffd60a]' : 'text-white/90 hover:text-white'
					}`}
					aria-label="Toggle camera timer"
					aria-pressed={timerSeconds > 0}
				>
					<Clock aria-hidden="true" size={17} />
					{timerSeconds > 0 && (
						<span className="absolute -bottom-0.5 text-[9px] font-bold text-[#ffd60a] tabular-nums">
							{timerSeconds}s
						</span>
					)}
				</button>

				{/* Filter & Frame Drawer Toggle */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						toggleFilter();
					}}
					className={`w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-all ${
						showMobileDrawer || currentFilter !== 'none'
							? 'bg-[#ffd60a]/20 text-[#ffd60a]'
							: 'text-white/90 hover:text-white'
					}`}
					aria-label="Toggle camera filters and frames"
					aria-expanded={showMobileDrawer}
				>
					<CameraFiltersIcon size={17} />
				</button>

				{/* Rotate Orientation Toggle (desktop webcam only) */}
				{rotateCamera && (
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							rotateCamera();
						}}
						className="hidden @xl:flex w-9 h-9 rounded-full items-center justify-center active:scale-90 transition-transform"
						aria-label="Rotate camera orientation"
					>
						<RotateCw aria-hidden="true" size={15} className="text-white/90 hover:text-white" />
					</button>
				)}
			</div>
		</div>
	);
};
