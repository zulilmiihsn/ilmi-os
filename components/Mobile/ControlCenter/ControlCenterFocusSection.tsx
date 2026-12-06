'use client';

import React from 'react';
import { triggerHaptic } from '../../../utils/haptic';
import {
	BedFillIcon,
	BriefcaseFillIcon,
	MoonFillIcon,
	OrientationLockIcon,
	PersonFillIcon,
	SilentBellIcon,
} from './ControlCenterIcons';

const FOCUS_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
	moon: MoonFillIcon,
	briefcase: BriefcaseFillIcon,
	user: PersonFillIcon,
	bed: BedFillIcon,
};

const getFocusInfo = (activeFocus: string | null) => {
	if (activeFocus === 'Do Not Disturb') {
		return {
			label: 'Do Not Disturb',
			icon: 'moon',
			bg: 'bg-ios-indigo',
			shadow: 'shadow-[0_6px_18px_rgba(0,0,0,0.24)]',
			border: 'border-white/20',
		};
	}
	if (activeFocus === 'Work') {
		return {
			label: 'Work',
			icon: 'briefcase',
			bg: 'bg-ios-blue',
			shadow: 'shadow-[0_6px_18px_rgba(0,0,0,0.24)]',
			border: 'border-white/20',
		};
	}
	if (activeFocus === 'Personal') {
		return {
			label: 'Personal',
			icon: 'user',
			bg: 'bg-ios-orange',
			shadow: 'shadow-[0_6px_18px_rgba(0,0,0,0.24)]',
			border: 'border-white/20',
		};
	}
	if (activeFocus === 'Sleep') {
		return {
			label: 'Sleep',
			icon: 'bed',
			bg: 'bg-ios-green',
			shadow: 'shadow-[0_6px_18px_rgba(0,0,0,0.24)]',
			border: 'border-white/20',
		};
	}
	return {
		label: 'Focus',
		icon: 'moon',
		bg: 'bg-[#1c1c1e]/45',
		shadow: 'shadow-[0_6px_18px_rgba(0,0,0,0.22)]',
		border: 'border-white/15',
	};
};

type FocusMode = 'Do Not Disturb' | 'Work' | 'Personal' | 'Sleep' | null;

interface ControlCenterFocusSectionProps {
	orientationLock: boolean;
	silentMode: boolean;
	activeFocus: FocusMode;
	onToggleOrientationLock: () => void;
	onToggleSilentMode: () => void;
	onSetActiveFocus: (focus: FocusMode) => void;
}

export default function ControlCenterFocusSection({
	orientationLock,
	silentMode,
	activeFocus,
	onToggleOrientationLock,
	onToggleSilentMode,
	onSetActiveFocus,
}: ControlCenterFocusSectionProps) {
	// Cycle through Focus modes
	const handleFocusCycle = () => {
		triggerHaptic('medium');

		if (!activeFocus) {
			onSetActiveFocus('Do Not Disturb');
		} else if (activeFocus === 'Do Not Disturb') {
			onSetActiveFocus('Work');
		} else if (activeFocus === 'Work') {
			onSetActiveFocus('Personal');
		} else if (activeFocus === 'Personal') {
			onSetActiveFocus('Sleep');
		} else {
			onSetActiveFocus(null);
		}
	};

	const focusInfo = getFocusInfo(activeFocus);
	const FocusIcon = FOCUS_ICONS[focusInfo.icon] ?? MoonFillIcon;

	return (
		<div className="flex flex-col justify-between gap-3">
			{/* Top Row: 2 Big Circular Solid-White / Red Buttons aligned with 4-col grid */}
			<div className="grid grid-cols-2 gap-3">
				{/* Orientation Lock (Dynamic Active White/Red vs Inactive Smoky Glass) */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						onToggleOrientationLock();
					}}
					className={`w-full aspect-square rounded-full border flex items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-90 ${
						orientationLock
							? 'bg-white text-ios-red border-transparent shadow-[0_4px_16px_rgba(0,0,0,0.2)]'
							: 'bg-[#1c1c1e]/45 text-white border-white/15 shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
					}`}
					aria-label="Orientation Lock"
					aria-pressed={orientationLock}
				>
					<OrientationLockIcon size={30} />
				</button>

				{/* Silent Mode / Bell (Dynamic Active White/Red vs Inactive Smoky Glass) */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						onToggleSilentMode();
					}}
					className={`w-full aspect-square rounded-full border flex items-center justify-center transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-90 ${
						silentMode
							? 'bg-white text-ios-red border-transparent shadow-[0_4px_16px_rgba(0,0,0,0.2)]'
							: 'bg-[#1c1c1e]/45 text-white border-white/15 shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
					}`}
					aria-label="Silent Mode"
					aria-pressed={silentMode}
				>
					<SilentBellIcon muted={silentMode} size={29} />
				</button>
			</div>

			{/* Focus Capsule with crisp scale spring */}
			<div className="w-full">
				<button
					type="button"
					onClick={handleFocusCycle}
					className={`w-full h-[76px] rounded-full border flex items-center justify-between px-3.5 select-none transition-all duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${focusInfo.bg} ${focusInfo.border} ${focusInfo.shadow} text-white active:scale-[0.95]`}
					aria-label="Cycle Focus Mode"
				>
					<div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
						<div className="w-10 h-10 rounded-full bg-white/15 border border-white/10 flex items-center justify-center flex-shrink-0">
							<FocusIcon size={20} />
						</div>
						{/* Text container with gradient fade-out mask */}
						<div
							className="flex-1 overflow-hidden whitespace-nowrap text-left"
							style={{
								maskImage: 'linear-gradient(to right, black 75%, transparent 100%)',
								WebkitMaskImage: 'linear-gradient(to right, black 75%, transparent 100%)',
							}}
						>
							<span className="text-[14px] font-semibold tracking-tight text-white block">
								{focusInfo.label}
							</span>
						</div>
					</div>
					<svg
						aria-hidden="true"
						width="14"
						height="14"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2.2"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="text-white/60 flex-shrink-0 ml-1"
					>
						<polyline points="7 15 12 20 17 15" />
						<polyline points="7 9 12 4 17 9" />
					</svg>
				</button>
			</div>
		</div>
	);
}
