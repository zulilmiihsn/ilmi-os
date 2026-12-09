'use client';

import React, { useEffect, useRef } from 'react';
import { triggerHaptic } from '@/utils/haptic';
import { CameraMode, CAMERA_MODES } from './types';

interface CameraModeSelectorProps {
	mode: CameraMode;
	setMode: (mode: CameraMode) => void;
}

export const CameraModeSelector: React.FC<CameraModeSelectorProps> = ({ mode, setMode }) => {
	const tabRefs = useRef<Partial<Record<CameraMode, HTMLButtonElement | null>>>({});

	useEffect(() => {
		const activeEl = tabRefs.current[mode];
		if (activeEl && typeof activeEl.scrollIntoView === 'function') {
			activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
		}
	}, [mode]);

	return (
		<div className="@xl:hidden shrink-0 bg-black pt-2.5 pb-1 px-3 z-20 flex justify-center">
			<div
				role="tablist"
				aria-label="Camera modes"
				className="ios-glass-pill-dark max-w-full overflow-x-auto no-scrollbar snap-x snap-mandatory h-[38px] rounded-full p-1 flex items-center gap-0.5"
			>
				{CAMERA_MODES.map(m => (
					<button
						key={m}
						ref={el => {
							tabRefs.current[m] = el;
						}}
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setMode(m);
						}}
						className={`shrink-0 snap-center whitespace-nowrap h-full px-3 inline-flex items-center justify-center rounded-full text-[11px] leading-none uppercase tracking-[0.06em] transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
							mode === m
								? 'ios-glass-tab-active-dark text-[#ffd60a] font-semibold'
								: 'text-white/75 font-medium hover:text-white'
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
