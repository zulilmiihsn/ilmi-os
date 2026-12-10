'use client';

import { useState, useEffect, useRef } from 'react';
import { useControlCenterStore } from '@/stores/controlCenter';
import { useSettingsStore } from '@/stores/settings';
import { useNowPlayingStore } from '@/stores/nowPlaying';
import { getBatteryInfo } from '@/utils/deviceInfo';
import { useFullscreen } from '@/utils/fullscreen';
import { usePwaInstall } from '@/utils/pwaInstall';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import ConnectivityGrid from './ControlCenter/ConnectivityGrid';
import MediaBatterySection from './ControlCenter/MediaBatterySection';
import SmoothSlider from './ControlCenter/SmoothSlider';

export default function ControlCenter() {
	const isOpen = useControlCenterStore(state => state.isOpen);
	const close = useControlCenterStore(state => state.close);
	const panelRef = useRef<HTMLDivElement>(null);

	useFocusTrap(isOpen, panelRef);
	useRestoreFocus(isOpen, panelRef);

	// Shared connectivity, focus, display & sound state
	const wifiEnabled = useControlCenterStore(state => state.wifi);
	const toggleWifi = useControlCenterStore(state => state.toggleWifi);
	const bluetoothEnabled = useControlCenterStore(state => state.bluetooth);
	const toggleBluetooth = useControlCenterStore(state => state.toggleBluetooth);
	const airdropEnabled = useControlCenterStore(state => state.airdrop);
	const toggleAirdrop = useControlCenterStore(state => state.toggleAirdrop);
	const focusEnabled = useControlCenterStore(state => state.focusMode);
	const toggleFocusMode = useControlCenterStore(state => state.toggleFocusMode);
	const lowPowerMode = useControlCenterStore(state => state.lowPowerMode);
	const toggleLowPowerMode = useControlCenterStore(state => state.toggleLowPowerMode);
	const displayBrightness = useControlCenterStore(state => state.brightness);
	const setDisplayBrightness = useControlCenterStore(state => state.setBrightness);
	const soundVolume = useControlCenterStore(state => state.volume);
	const setSoundVolume = useControlCenterStore(state => state.setVolume);
	const darkMode = useSettingsStore(state => state.darkMode);
	const toggleDarkMode = useSettingsStore(state => state.toggleDarkMode);
	const { isFullscreen, toggleFullscreen } = useFullscreen();
	const { isInstalled, canPrompt, installApp } = usePwaInstall();
	const [pwaHint, setPwaHint] = useState<string | null>(null);
	const pwaHintTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (pwaHintTimerRef.current !== null) window.clearTimeout(pwaHintTimerRef.current);
		};
	}, []);

	const handleInstallApp = async () => {
		const res = await installApp();
		if (res.outcome === 'dialog') {
			setPwaHint(null);
			close();
			return;
		}
		if (res.hint) {
			setPwaHint(res.hint);
			if (pwaHintTimerRef.current !== null) window.clearTimeout(pwaHintTimerRef.current);
			pwaHintTimerRef.current = window.setTimeout(() => {
				pwaHintTimerRef.current = null;
				setPwaHint(null);
			}, 4200);
		} else {
			setPwaHint(null);
		}
	};

	// Synced Music player
	const nowPlayingTrack = useNowPlayingStore(state => state.currentTrack);
	const isPlaying = useNowPlayingStore(state => state.isPlaying);
	const dispatchControl = useNowPlayingStore(state => state.dispatchControl);
	const displayTrack = nowPlayingTrack;

	// Battery info
	const [batteryLevel, setBatteryLevel] = useState<number | null>(84);
	const [batteryCharging, setBatteryCharging] = useState(false);

	useEffect(() => {
		let disposed = false;
		async function updateBattery() {
			const battery = await getBatteryInfo();
			if (disposed || !battery) return;
			setBatteryLevel(Math.round(battery.level * 100));
			setBatteryCharging(battery.charging);
		}
		updateBattery();
		return () => {
			disposed = true;
		};
	}, []);

	useEffect(() => {
		if (!isOpen) return;
		const rafId = requestAnimationFrame(() => {
			panelRef.current?.focus({ preventScroll: true });
		});
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				event.preventDefault();
				close();
			}
		}
		window.addEventListener('keydown', handleKeyDown);
		return () => {
			cancelAnimationFrame(rafId);
			window.removeEventListener('keydown', handleKeyDown);
		};
	}, [isOpen, close]);

	return (
		<>
			{/* Overlay */}
			<div
				className={`fixed top-7 left-0 right-0 bottom-0 z-[9990] bg-transparent ${
					isOpen ? 'visible opacity-100' : 'invisible opacity-0 pointer-events-none'
				}`}
				onClick={close}
				role="button"
				tabIndex={-1}
				aria-label="Close Control Center"
			/>

			{/* Control Center Panel: macOS Liquid Glass matching Light/Dark Mode */}
			<div
				ref={panelRef}
				tabIndex={isOpen ? -1 : undefined}
				className={`control-center ios-glass-notification fixed top-8 right-6 w-80 z-[9991] p-3.5 rounded-[22px] text-gray-900 dark:text-white origin-top-right focus:outline-none ${
					isOpen ? 'will-change-transform pointer-events-auto' : 'pointer-events-none'
				}`}
				style={{
					opacity: isOpen ? 1 : 0,
					transform: isOpen
						? 'translate3d(0, 0, 0) scale(1)'
						: 'translate3d(0, -10px, 0) scale(0.92)',
					visibility: isOpen ? 'visible' : 'hidden',
					transition:
						'opacity 0.22s cubic-bezier(0.22, 1, 0.36, 1), transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
						(isOpen ? '0s' : '0.26s'),
				}}
				onClick={e => e.stopPropagation()}
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label={isOpen ? 'Control Center' : undefined}
				aria-hidden={!isOpen}
			>
				<div>
					{/* Top Section: Authentic macOS 2-Column Bento (Connectivity List + Focus & Quick Tiles) */}
					<ConnectivityGrid
						wifiEnabled={wifiEnabled}
						onToggleWifi={toggleWifi}
						bluetoothEnabled={bluetoothEnabled}
						onToggleBluetooth={toggleBluetooth}
						focusEnabled={focusEnabled}
						onToggleFocus={toggleFocusMode}
						airdropEnabled={airdropEnabled}
						onToggleAirdrop={toggleAirdrop}
						darkMode={darkMode}
						onToggleDarkMode={toggleDarkMode}
						lowPowerMode={lowPowerMode}
						onToggleLowPowerMode={toggleLowPowerMode}
					/>

					{/* Middle Section: Display & Sound - Stacked Bars */}
					<div className="mb-2.5">
						<div className="grid grid-cols-1 gap-2.5">
							<SmoothSlider
								value={displayBrightness}
								onChange={setDisplayBrightness}
								icon="sun"
								label="Display"
								endIcon="desktop"
							/>
							<SmoothSlider
								value={soundVolume}
								onChange={setSoundVolume}
								icon={
									soundVolume === 0 ? 'volume-mute' : soundVolume < 50 ? 'volume-down' : 'volume-up'
								}
								label="Sound"
								endIcon="broadcast-tower"
							/>
						</div>
					</div>

					{/* Bottom Section: Music Player & Battery - Compact */}
					<MediaBatterySection
						isPlaying={isPlaying}
						onTogglePlay={() => dispatchControl('toggle')}
						onPrevTrack={() => dispatchControl('prev')}
						onNextTrack={() => dispatchControl('next')}
						trackTitle={displayTrack?.title ?? 'Not Playing'}
						trackArtist={displayTrack?.artist ?? 'Music'}
						artworkUrl={displayTrack?.artworkUrl}
						batteryLevel={batteryLevel}
						batteryCharging={batteryCharging}
						lowPowerMode={lowPowerMode}
						isFullscreen={isFullscreen}
						onToggleFullscreen={() => void toggleFullscreen()}
						isPwaInstalled={isInstalled}
						canPromptPwa={canPrompt}
						pwaHint={pwaHint}
						onInstallPwa={() => void handleInstallApp()}
					/>
				</div>
			</div>
		</>
	);
}
