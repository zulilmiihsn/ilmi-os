'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useControlCenterStore } from '@/stores/controlCenter';
import { useFullscreen } from '@/utils/fullscreen';
import { usePwaInstall } from '@/utils/pwaInstall';
import { triggerHaptic } from '@/utils/haptic';
import {
	CalculatorGlyph,
	CameraGlyph,
	DarkModeGlyph,
	FlashlightGlyph,
	FullscreenGlyph,
	InstallAppGlyph,
	LowPowerBatteryGlyph,
	NotesGlyph,
	PhotosGlyph,
	TimerGlyph,
} from './ControlCenterIcons';

interface ControlCenterQuickGridProps {
	flashlight: boolean;
	darkMode: boolean;
	onToggleFlashlight: () => void;
	onToggleDarkMode: () => void;
	onClose: () => void;
	onOpenApp?: (appId: string) => void;
}

const baseTileClass =
	'w-full aspect-square rounded-full flex items-center justify-center active:scale-[0.88] transition-[transform,background-color,border-color,filter] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]';

const glassTileClass = `${baseTileClass} ios-glass-wallpaper text-white hover:brightness-110`;

export default function ControlCenterQuickGrid({
	flashlight,
	darkMode,
	onToggleFlashlight,
	onToggleDarkMode,
	onClose,
	onOpenApp,
}: ControlCenterQuickGridProps) {
	const lowPowerMode = useControlCenterStore(state => state.lowPowerMode);
	const toggleLowPowerMode = useControlCenterStore(state => state.toggleLowPowerMode);
	const { isFullscreen, toggleFullscreen } = useFullscreen();
	const { isInstalled, installApp } = usePwaInstall();
	const [pwaHint, setPwaHint] = useState<string | null>(null);
	const hintTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
		};
	}, []);

	const handleInstallPwa = async () => {
		triggerHaptic('light');
		const res = await installApp();
		if (res.outcome === 'dialog') {
			setPwaHint(null);
			onClose();
			return;
		}
		if (res.hint) {
			setPwaHint(res.hint);
			if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
			hintTimerRef.current = window.setTimeout(() => {
				hintTimerRef.current = null;
				setPwaHint(null);
			}, 4200);
		} else {
			setPwaHint(null);
		}
	};

	const openQuickApp = (appId: string) => {
		triggerHaptic('light');
		onClose();
		if (onOpenApp) onOpenApp(appId);
	};

	return (
		<div className="grid grid-cols-4 gap-3 pt-1">
			{/* 1. Calculator App */}
			<button
				type="button"
				onClick={() => openQuickApp('calculator')}
				className={glassTileClass}
				aria-label="Open Calculator"
			>
				<CalculatorGlyph size={29} />
			</button>

			{/* 2. Flashlight Toggle */}
			<button
				type="button"
				onClick={() => {
					triggerHaptic('medium');
					onToggleFlashlight();
				}}
				className={`${baseTileClass} ${
					flashlight
						? 'bg-white text-[#1c1c1e] border border-transparent shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
						: 'ios-glass-wallpaper text-white hover:brightness-110'
				}`}
				aria-label="Toggle Flashlight"
				aria-pressed={flashlight}
			>
				<FlashlightGlyph active={flashlight} size={29} />
			</button>

			{/* 3. Low Power Mode / Battery */}
			<button
				type="button"
				onClick={() => {
					triggerHaptic('light');
					toggleLowPowerMode();
				}}
				className={`${baseTileClass} ${
					lowPowerMode
						? 'bg-ios-yellow text-[#1c1c1e] border border-transparent shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
						: 'ios-glass-wallpaper text-white hover:brightness-110'
				}`}
				aria-label="Low Power Mode"
				aria-pressed={lowPowerMode}
			>
				<LowPowerBatteryGlyph size={30} />
			</button>

			{/* 4. Clock / Timer */}
			<button
				type="button"
				onClick={() => openQuickApp('clock')}
				className={glassTileClass}
				aria-label="Open Clock"
			>
				<TimerGlyph size={29} />
			</button>

			{/* 5. Dark Mode */}
			<button
				type="button"
				onClick={() => {
					triggerHaptic('light');
					onToggleDarkMode();
				}}
				className={`${baseTileClass} ${
					darkMode
						? 'bg-white text-[#1c1c1e] border border-transparent shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
						: 'ios-glass-wallpaper text-white hover:brightness-110'
				}`}
				aria-label="Toggle Dark Mode"
				aria-pressed={darkMode}
			>
				<DarkModeGlyph size={28} />
			</button>

			{/* 6. Notes App */}
			<button
				type="button"
				onClick={() => openQuickApp('notes')}
				className={glassTileClass}
				aria-label="Open Notes"
			>
				<NotesGlyph size={29} />
			</button>

			{/* 7. Photos App */}
			<button
				type="button"
				onClick={() => openQuickApp('photos')}
				className={glassTileClass}
				aria-label="Open Photos"
			>
				<PhotosGlyph size={29} />
			</button>

			{/* 8. Camera App */}
			<button
				type="button"
				onClick={() => openQuickApp('camera')}
				className={glassTileClass}
				aria-label="Open Camera"
			>
				<CameraGlyph size={29} />
			</button>

			{/* 9. Full Screen Toggle */}
			<button
				type="button"
				onClick={() => {
					triggerHaptic('light');
					void toggleFullscreen();
				}}
				className={`${baseTileClass} ${
					isFullscreen
						? 'bg-white text-[#1c1c1e] border border-transparent shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
						: 'ios-glass-wallpaper text-white hover:brightness-110'
				}`}
				aria-label={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
				aria-pressed={isFullscreen}
			>
				<FullscreenGlyph size={26} active={isFullscreen} />
			</button>

			{/* 10. Install App (PWA) */}
			<button
				type="button"
				onClick={() => void handleInstallPwa()}
				className={`${baseTileClass} ${
					isInstalled
						? 'bg-white text-[#1c1c1e] border border-transparent shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
						: 'ios-glass-wallpaper text-white hover:brightness-110'
				}`}
				aria-label={isInstalled ? 'App Installed' : 'Install App'}
				aria-pressed={isInstalled}
			>
				<InstallAppGlyph size={26} installed={isInstalled} />
			</button>

			{pwaHint && (
				<button
					type="button"
					role="status"
					onClick={() => setPwaHint(null)}
					className="col-span-4 motion-fast-enter ios-glass-wallpaper rounded-full px-4 py-2 text-[12px] font-medium text-white text-center active:scale-[0.98] transition-transform"
				>
					{pwaHint}
				</button>
			)}
		</div>
	);
}
