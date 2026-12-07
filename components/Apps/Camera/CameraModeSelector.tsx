'use client';

import React from 'react';
import { triggerHaptic } from '../../../utils/haptic';
import { CameraMode, CAMERA_MODES } from './types';

interface CameraModeSelectorProps {
	mode: CameraMode;
	setMode: (mode: CameraMode) => void;
}

export const CameraModeSelector: React.FC<CameraModeSelectorProps> = ({ mode, setMode }) => {
	return (
		<div className="@xl:hidden shrink-0 bg-black pt-3 pb-1 px-4 z-20 flex justify-center">
			<div
				role="tablist"
				aria-label="Camera modes"
				className="flex items-center justify-center gap-5"
			>
				{CAMERA_MODES.map(m => (
					<button
						key={m}
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setMode(m);
						}}
						className={`text-[11px] uppercase tracking-[0.08em] transition-[color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
							mode === m
								? 'text-[#ffd60a] font-semibold scale-105'
								: 'text-white/75 font-medium hover:text-white scale-100'
						}`}
						aria-label={`Switch to ${m} mode`}
						role="tab"
						aria-selected={mode === m}
					>
						{m}
					</button>
				))}
			</div>
		</div>
	);
};
