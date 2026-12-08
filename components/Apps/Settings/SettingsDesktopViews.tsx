'use client';

import React, { useEffect, useState } from 'react';
import { Battery, BatteryCharging, Check, Laptop, Sun, Upload, Wifi } from 'lucide-react';
import { isImageWallpaper } from '@/stores/settings';
import { useControlCenterStore } from '@/stores/controlCenter';
import { triggerHaptic } from '@/utils/haptic';
import { ListItem, Section, SETTINGS_THEME, Toggle, WallpaperOption } from './SettingsPrimitives';
import { TimeMachineResetSection } from './SettingsSubViews';
import type { WallpaperPreset } from './settingsConfig';

export type { WallpaperPreset };

function WallpaperPreviewThumb({
	src,
	label,
	className,
}: {
	src: string;
	label: string;
	className?: string;
}) {
	if (isImageWallpaper(src)) {
		return (
			// eslint-disable-next-line @next/next/no-img-element
			<img src={src} alt={label} className={`w-full h-full object-cover ${className ?? ''}`} />
		);
	}
	return <div className={`w-full h-full ${className ?? ''}`} style={{ background: src }} />;
}

export function AppearanceDesktopExtras({
	darkMode,
	setDarkMode,
	glassTint,
	setGlassTint,
	wallpaper,
	wallpaperLabel,
	onOpenWallpaper,
}: {
	darkMode: boolean;
	setDarkMode: (dark: boolean) => void;
	glassTint: number;
	setGlassTint: (tint: number) => void;
	wallpaper: string;
	wallpaperLabel: string;
	onOpenWallpaper: () => void;
}) {
	const brightness = useControlCenterStore(s => s.brightness);
	const setBrightness = useControlCenterStore(s => s.setBrightness);
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;

	return (
		<div className="hidden @xl:block space-y-5">
			<Section title="Theme" darkMode={darkMode}>
				<div className="p-4 flex items-center justify-between gap-4">
					<div>
						<p className={`text-[13px] font-medium ${theme.text}`}>Appearance</p>
						<p className={`text-[11px] ${theme.textSecondary} mt-0.5`}>
							Choose Light or Dark mode across windows and chrome.
						</p>
					</div>
					<div className="flex items-center gap-3 shrink-0">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setDarkMode(false);
							}}
							aria-pressed={!darkMode}
							className="flex flex-col items-center gap-1.5 group active:scale-[0.98] transition-transform"
						>
							<span
								className={`w-[68px] h-[44px] rounded-[7px] overflow-hidden border p-1.5 flex flex-col justify-between bg-[#e8eef5] transition-all ${
									!darkMode
										? 'ring-2 ring-[#0a84ff] border-transparent'
										: 'border-black/15 dark:border-white/15 opacity-80 group-hover:opacity-100'
								}`}
							>
								<span className="h-1.5 w-full rounded-xs bg-white/80 block" />
								<span className="h-5 w-4/5 ml-auto rounded-xs bg-white shadow-xs border border-black/5 block" />
							</span>
							<span
								className={`text-[11px] font-medium ${!darkMode ? theme.text : theme.textSecondary}`}
							>
								Light
							</span>
						</button>

						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setDarkMode(true);
							}}
							aria-pressed={darkMode}
							className="flex flex-col items-center gap-1.5 group active:scale-[0.98] transition-transform"
						>
							<span
								className={`w-[68px] h-[44px] rounded-[7px] overflow-hidden border p-1.5 flex flex-col justify-between bg-[#1b2230] transition-all ${
									darkMode
										? 'ring-2 ring-[#0a84ff] border-transparent'
										: 'border-black/15 dark:border-white/15 opacity-80 group-hover:opacity-100'
								}`}
							>
								<span className="h-1.5 w-full rounded-xs bg-white/15 block" />
								<span className="h-5 w-4/5 ml-auto rounded-xs bg-[#2c2c2e] border border-white/10 block" />
							</span>
							<span
								className={`text-[11px] font-medium ${darkMode ? theme.text : theme.textSecondary}`}
							>
								Dark
							</span>
						</button>
					</div>
				</div>
				<div
					className={`px-4 py-3.5 border-t ${
						darkMode ? 'border-white/10' : 'border-black/[0.06]'
					} flex items-center justify-between gap-4`}
				>
					<div className="min-w-0">
						<label
							htmlFor="settings-glass-tint-desktop"
							className={`text-[13px] font-medium ${theme.text}`}
						>
							Liquid Glass
						</label>
						<p className={`text-[11px] ${theme.textSecondary} mt-0.5`}>
							Adjust menu bar, dock, and pill translucency from Clear to Tinted.
						</p>
					</div>
					<div className="flex items-center gap-2.5 w-[210px] shrink-0">
						<span className={`text-[11px] ${theme.textSecondary} shrink-0`}>Clear</span>
						<input
							id="settings-glass-tint-desktop"
							type="range"
							min={0}
							max={100}
							value={glassTint}
							aria-label="Liquid Glass tint"
							onChange={e => setGlassTint(Number(e.target.value))}
							className="flex-1 accent-[#0a84ff] cursor-pointer"
						/>
						<span className={`text-[11px] ${theme.textSecondary} shrink-0`}>Tinted</span>
					</div>
				</div>
			</Section>

			<Section title="Display" darkMode={darkMode}>
				<div className="px-4 py-3 flex items-center gap-3">
					<Sun aria-hidden="true" size={14} className={theme.textSecondary} />
					<label
						htmlFor="settings-brightness-slider"
						className={`text-[13px] ${theme.text} shrink-0`}
					>
						Brightness
					</label>
					<input
						id="settings-brightness-slider"
						type="range"
						min={20}
						max={100}
						value={brightness}
						onChange={e => setBrightness(Number(e.target.value))}
						className="flex-1 accent-[#0a84ff] cursor-pointer"
					/>
					<span className={`text-[12px] tabular-nums w-9 text-right ${theme.textSecondary}`}>
						{brightness}%
					</span>
				</div>
			</Section>

			<Section title="Desktop Wallpaper" darkMode={darkMode}>
				<div className="p-3.5 flex items-center justify-between gap-3">
					<div className="flex items-center gap-3 min-w-0">
						<div className="w-16 h-10 rounded-md overflow-hidden border border-black/10 dark:border-white/10 shrink-0">
							<WallpaperPreviewThumb src={wallpaper} label={wallpaperLabel} />
						</div>
						<div className="min-w-0">
							<p className={`text-[13px] font-medium truncate ${theme.text}`}>{wallpaperLabel}</p>
							<p className={`text-[11px] ${theme.textSecondary}`}>Current desktop background</p>
						</div>
					</div>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onOpenWallpaper();
						}}
						className={`px-3 py-1.5 rounded-md text-[12px] font-medium border active:scale-[0.98] transition-all shrink-0 ${
							darkMode
								? 'bg-white/10 hover:bg-white/15 border-white/10 text-white'
								: 'bg-black/[0.04] hover:bg-black/[0.08] border-black/10 text-black'
						}`}
					>
						Customize...
					</button>
				</div>
			</Section>
		</div>
	);
}

export function DisplayPaneView({
	darkMode,
	setDarkMode,
	glassTint,
	setGlassTint,
}: {
	darkMode: boolean;
	setDarkMode: (dark: boolean) => void;
	glassTint: number;
	setGlassTint: (tint: number) => void;
}) {
	const brightness = useControlCenterStore(s => s.brightness);
	const setBrightness = useControlCenterStore(s => s.setBrightness);
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const glassLabel = glassTint === 0 ? 'Clear' : glassTint === 100 ? 'Tinted' : `${glassTint}%`;
	const glassOpacity = (0.14 + (glassTint / 100) * 0.42).toFixed(2);
	const glassBlur = Math.round(10 + (glassTint / 100) * 18);

	return (
		<>
			<Section title="Appearance" darkMode={darkMode}>
				<div className="px-6 py-5 flex items-center justify-center gap-10">
					{/* Light miniature iPhone card */}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setDarkMode(false);
						}}
						aria-pressed={!darkMode}
						className="flex flex-col items-center gap-2.5 group active:scale-[0.97] transition-transform"
					>
						<span
							className={`w-[64px] h-[116px] rounded-[14px] p-1.5 flex flex-col justify-between bg-gradient-to-b from-[#dce8f5] via-[#eef2f6] to-[#f8fafc] border shadow-xs transition-all ${
								!darkMode
									? 'ring-2 ring-ios-blue border-transparent'
									: 'border-black/15 dark:border-white/15 opacity-75 group-hover:opacity-100'
							}`}
						>
							<span className="w-6 h-1.5 rounded-full bg-black/75 mx-auto mt-0.5 block" />
							<span className="text-[11px] font-semibold tracking-tight text-black/80 text-center leading-none">
								9:41
							</span>
							<span className="space-y-1 px-0.5 mb-1">
								<span className="h-2.5 w-full rounded-[4px] bg-white/95 shadow-2xs block" />
								<span className="h-2.5 w-4/5 rounded-[4px] bg-white/80 block" />
							</span>
							<span className="w-7 h-[2px] rounded-full bg-black/35 mx-auto block" />
						</span>
						<span className={`text-[14px] font-normal ${theme.text}`}>Light</span>
						<span
							aria-hidden="true"
							className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
								!darkMode
									? 'bg-ios-blue border-ios-blue text-white'
									: 'border-[#c7c7cc] dark:border-[#48484a]'
							}`}
						>
							{!darkMode && <Check size={12} strokeWidth={2.6} />}
						</span>
					</button>

					{/* Dark miniature iPhone card */}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setDarkMode(true);
						}}
						aria-pressed={darkMode}
						className="flex flex-col items-center gap-2.5 group active:scale-[0.97] transition-transform"
					>
						<span
							className={`w-[64px] h-[116px] rounded-[14px] p-1.5 flex flex-col justify-between bg-gradient-to-b from-[#171d29] via-[#1b2230] to-[#111318] border shadow-xs transition-all ${
								darkMode
									? 'ring-2 ring-ios-blue border-transparent'
									: 'border-black/15 dark:border-white/15 opacity-75 group-hover:opacity-100'
							}`}
						>
							<span className="w-6 h-1.5 rounded-full bg-black mx-auto mt-0.5 block" />
							<span className="text-[11px] font-semibold tracking-tight text-white/90 text-center leading-none">
								9:41
							</span>
							<span className="space-y-1 px-0.5 mb-1">
								<span className="h-2.5 w-full rounded-[4px] bg-white/15 block" />
								<span className="h-2.5 w-4/5 rounded-[4px] bg-white/10 block" />
							</span>
							<span className="w-7 h-[2px] rounded-full bg-white/40 mx-auto block" />
						</span>
						<span className={`text-[14px] font-normal ${theme.text}`}>Dark</span>
						<span
							aria-hidden="true"
							className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
								darkMode
									? 'bg-ios-blue border-ios-blue text-white'
									: 'border-[#c7c7cc] dark:border-[#48484a]'
							}`}
						>
							{darkMode && <Check size={12} strokeWidth={2.6} />}
						</span>
					</button>
				</div>

				<div className={`border-t ${theme.separator}`}>
					<div className="px-4 py-2.5 flex items-center justify-between gap-3">
						<span className={`text-[16px] @xl:text-[13px] ${theme.text}`}>Dark Mode</span>
						<Toggle
							checked={darkMode}
							onChange={setDarkMode}
							darkMode={darkMode}
							label="Dark Mode"
						/>
					</div>
				</div>
			</Section>

			<Section
				title="Brightness"
				footer="Adjust screen brightness. Syncs live with Control Center."
				darkMode={darkMode}
			>
				<div className="px-4 py-3 flex items-center gap-3">
					<Sun aria-hidden="true" size={14} className="text-[#8e8e93] shrink-0" />
					<input
						id="settings-brightness-mobile"
						type="range"
						min={20}
						max={100}
						value={brightness}
						aria-label="Screen brightness"
						onChange={e => setBrightness(Number(e.target.value))}
						className="flex-1 accent-ios-blue cursor-pointer"
					/>
					<Sun aria-hidden="true" size={19} className="text-[#8e8e93] shrink-0" />
				</div>
			</Section>

			<Section
				title="Liquid Glass"
				footer="Adjusts translucency across Control Center, Dock, and floating glass controls."
				darkMode={darkMode}
			>
				<div className="px-4 py-3.5 space-y-3">
					<div className="flex items-center justify-between">
						<label
							htmlFor="settings-glass-tint-mobile"
							className={`text-[15px] @xl:text-[13px] font-normal ${theme.text}`}
						>
							Glass Tint
						</label>
						<span className="text-[13px] tabular-nums text-[#8e8e93]">{glassLabel}</span>
					</div>

					{/* Subtle live surface preview */}
					<div
						aria-hidden="true"
						className="relative h-12 rounded-[10px] overflow-hidden flex items-center justify-center px-3"
						style={{
							background: darkMode
								? 'linear-gradient(125deg, #273449 0%, #1c2433 50%, #2d3748 100%)'
								: 'linear-gradient(125deg, #b8d4ec 0%, #d8e5f2 50%, #c6d7e6 100%)',
						}}
					>
						<div
							className={`px-3.5 py-1.5 rounded-full border text-[11px] font-medium tracking-tight ${
								darkMode ? 'border-white/18 text-white/95' : 'border-white/65 text-black/80'
							}`}
							style={{
								backgroundColor: darkMode
									? `rgba(28, 28, 30, ${glassOpacity})`
									: `rgba(255, 255, 255, ${glassOpacity})`,
								WebkitBackdropFilter: `blur(${glassBlur}px) saturate(1.6)`,
								backdropFilter: `blur(${glassBlur}px) saturate(1.6)`,
							}}
						>
							Liquid Glass · {glassLabel}
						</div>
					</div>

					<div className="flex items-center gap-2.5">
						<span className="text-[12px] text-[#8e8e93] shrink-0">Clear</span>
						<input
							id="settings-glass-tint-mobile"
							type="range"
							min={0}
							max={100}
							value={glassTint}
							aria-label="Liquid Glass tint"
							onChange={e => setGlassTint(Number(e.target.value))}
							className="flex-1 accent-ios-blue cursor-pointer"
						/>
						<span className="text-[12px] text-[#8e8e93] shrink-0">Tinted</span>
					</div>
				</div>
			</Section>
		</>
	);
}

export function GeneralPaneView({
	darkMode,
	updateState,
	storageSummary,
	onOpenAboutDialog,
	onCheckUpdates,
	onOpenStorage,
	onStorageError,
}: {
	darkMode: boolean;
	updateState: 'idle' | 'checking' | 'done';
	storageSummary: string;
	onOpenAboutDialog: () => void;
	onCheckUpdates: () => void;
	onOpenStorage: () => void;
	onStorageError?: (msg: string) => void;
}) {
	return (
		<>
			<Section darkMode={darkMode}>
				<ListItem
					label="About"
					iconClass="info-circle"
					iconColor="bg-[#8e8e93]"
					darkMode={darkMode}
					onClick={onOpenAboutDialog}
				/>
				<ListItem
					label="Software Update"
					iconClass="gear"
					iconColor="bg-[#8e8e93]"
					darkMode={darkMode}
					value={
						updateState === 'checking'
							? 'Checking…'
							: updateState === 'done'
								? 'Up to date'
								: undefined
					}
					onClick={onCheckUpdates}
					isLast
				/>
			</Section>

			<Section darkMode={darkMode}>
				<ListItem
					label="Storage"
					iconClass="server"
					iconColor="bg-[#636366]"
					darkMode={darkMode}
					value={storageSummary}
					onClick={onOpenStorage}
					isLast
				/>
			</Section>

			<TimeMachineResetSection darkMode={darkMode} onStorageError={onStorageError} />
		</>
	);
}

export function WallpaperPaneView({
	darkMode,
	wallpaper,
	wallpapers,
	isCustomWallpaper,
	onSelectWallpaper,
	onPickCustomWallpaper,
}: {
	darkMode: boolean;
	wallpaper: string;
	wallpapers: WallpaperPreset[];
	isCustomWallpaper: boolean;
	onSelectWallpaper: (src: string) => void;
	onPickCustomWallpaper: () => void;
}) {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const activeLabel =
		wallpapers.find(w => w.src === wallpaper)?.label ??
		(isCustomWallpaper ? 'Custom Image' : 'Wallpaper');

	return (
		<>
			<Section title="Current Wallpaper" darkMode={darkMode}>
				<div className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
					<div className="relative w-full sm:w-44 aspect-[16/10] rounded-lg overflow-hidden border border-black/10 dark:border-white/15 shadow-sm shrink-0">
						<WallpaperPreviewThumb src={wallpaper} label={activeLabel} />
						<div className="absolute inset-x-0 top-0 h-2.5 bg-black/25 backdrop-blur-xs" />
						<div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-16 h-2 rounded-full bg-white/45 backdrop-blur-xs" />
					</div>
					<div className="flex-1 min-w-0 space-y-2">
						<div>
							<p className={`text-[14px] font-semibold ${theme.text}`}>{activeLabel}</p>
							<p className={`text-[12px] ${theme.textSecondary} mt-0.5`}>
								Applied to your desktop and lock screen.
							</p>
						</div>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								onPickCustomWallpaper();
							}}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0a84ff] text-white text-[12px] font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all"
						>
							<Upload aria-hidden="true" size={13} />
							<span>Choose a New Wallpaper</span>
						</button>
					</div>
				</div>
			</Section>

			<Section title="Built-In Wallpapers" darkMode={darkMode}>
				<div className="p-4 grid grid-cols-2 @xl:grid-cols-3 gap-3">
					{isCustomWallpaper && (
						<WallpaperOption
							src={wallpaper}
							label="Custom"
							active={true}
							onClick={onPickCustomWallpaper}
							darkMode={darkMode}
						/>
					)}
					{wallpapers.map(wp => (
						<WallpaperOption
							key={wp.src}
							src={wp.src}
							label={wp.label}
							active={wallpaper === wp.src}
							onClick={() => onSelectWallpaper(wp.src)}
							darkMode={darkMode}
						/>
					))}
				</div>
			</Section>
		</>
	);
}

export function WifiPaneView({ darkMode }: { darkMode: boolean }) {
	const wifi = useControlCenterStore(s => s.wifi);
	const toggleWifi = useControlCenterStore(s => s.toggleWifi);
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;

	return (
		<>
			<Section title="Network" darkMode={darkMode}>
				<ListItem
					label="Wi-Fi"
					subtitle={wifi ? 'Connected to iLmi Network' : 'Wi-Fi is turned off'}
					iconClass="wifi"
					iconColor="bg-ios-blue"
					hasArrow={false}
					darkMode={darkMode}
					isLast
				>
					<Toggle checked={wifi} onChange={toggleWifi} darkMode={darkMode} label="Wi-Fi" />
				</ListItem>
			</Section>

			{wifi && (
				<Section title="Current Network" darkMode={darkMode}>
					<div className="px-4 py-3 flex items-center justify-between gap-3">
						<div className="flex items-center gap-2.5 min-w-0">
							<Wifi aria-hidden="true" size={15} className="text-ios-blue shrink-0" />
							<div className="min-w-0">
								<p className={`text-[13px] font-medium truncate ${theme.text}`}>iLmi Network</p>
								<p className="text-[11px] text-ios-green font-medium">
									Connected · Synced with Control Center
								</p>
							</div>
						</div>
						<span className={`text-[11px] ${theme.textSecondary} shrink-0`}>WPA3</span>
					</div>
				</Section>
			)}
		</>
	);
}

export function BluetoothPaneView({ darkMode }: { darkMode: boolean }) {
	const bluetooth = useControlCenterStore(s => s.bluetooth);
	const toggleBluetooth = useControlCenterStore(s => s.toggleBluetooth);
	const airdrop = useControlCenterStore(s => s.airdrop);
	const toggleAirdrop = useControlCenterStore(s => s.toggleAirdrop);

	return (
		<>
			<Section title="Wireless" darkMode={darkMode}>
				<ListItem
					label="Bluetooth"
					subtitle={bluetooth ? 'Now discoverable as "iLmi Mac"' : 'Bluetooth is turned off'}
					iconClass="bluetooth"
					iconColor="bg-ios-blue"
					hasArrow={false}
					darkMode={darkMode}
				>
					<Toggle
						checked={bluetooth}
						onChange={toggleBluetooth}
						darkMode={darkMode}
						label="Bluetooth"
					/>
				</ListItem>
				<ListItem
					label="AirDrop"
					subtitle={airdrop ? 'Receiving from Contacts & Nearby' : 'Receiving Off'}
					iconClass="radio"
					iconColor="bg-[#30b0c7]"
					hasArrow={false}
					darkMode={darkMode}
					isLast
				>
					<Toggle checked={airdrop} onChange={toggleAirdrop} darkMode={darkMode} label="AirDrop" />
				</ListItem>
			</Section>
		</>
	);
}

export function BatteryPaneView({ darkMode }: { darkMode: boolean }) {
	const lowPowerMode = useControlCenterStore(s => s.lowPowerMode);
	const toggleLowPowerMode = useControlCenterStore(s => s.toggleLowPowerMode);
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const [levelPct, setLevelPct] = useState<number>(100);
	const [charging, setCharging] = useState<boolean>(false);

	useEffect(() => {
		let active = true;
		let manager: Awaited<ReturnType<NonNullable<Navigator['getBattery']>>> | null = null;
		const getBattery =
			typeof navigator !== 'undefined' ? navigator.getBattery?.bind(navigator) : undefined;
		if (!getBattery) return;

		const sync = () => {
			if (!active || !manager) return;
			setLevelPct(Math.round(manager.level * 100));
			setCharging(Boolean(manager.charging));
		};

		getBattery()
			.then(bat => {
				if (!active) return;
				manager = bat;
				sync();
				bat.addEventListener('levelchange', sync);
				bat.addEventListener('chargingchange', sync);
			})
			.catch(() => {
				// Battery Status API unavailable; keep default 100% readout.
			});

		return () => {
			active = false;
			if (manager) {
				manager.removeEventListener('levelchange', sync);
				manager.removeEventListener('chargingchange', sync);
			}
		};
	}, []);

	return (
		<>
			<Section title="Battery Level" darkMode={darkMode}>
				<div className="p-4 space-y-2.5">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-2">
							{charging ? (
								<BatteryCharging aria-hidden="true" size={18} className="text-ios-green" />
							) : (
								<Battery
									aria-hidden="true"
									size={18}
									className={lowPowerMode ? 'text-[#ff9f0a]' : 'text-ios-green'}
								/>
							)}
							<span className={`text-[14px] font-semibold tabular-nums ${theme.text}`}>
								{levelPct}%
							</span>
						</div>
						<span className={`text-[12px] ${theme.textSecondary}`}>
							{charging ? 'Charging' : lowPowerMode ? 'Low Power Mode' : 'Power Adapter / Normal'}
						</span>
					</div>
					<div className="w-full h-2.5 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
						<div
							className={`h-full rounded-full transition-all duration-300 ${
								lowPowerMode ? 'bg-[#ff9f0a]' : 'bg-ios-green'
							}`}
							style={{ width: `${Math.max(4, Math.min(100, levelPct))}%` }}
						/>
					</div>
				</div>
			</Section>

			<Section title="Energy" darkMode={darkMode}>
				<ListItem
					label="Low Power Mode"
					subtitle="Reduces energy usage to extend battery life. Syncs with Control Center."
					iconClass="battery"
					iconColor="bg-[#34c759]"
					hasArrow={false}
					darkMode={darkMode}
					isLast
				>
					<Toggle
						checked={lowPowerMode}
						onChange={toggleLowPowerMode}
						darkMode={darkMode}
						label="Low Power Mode"
					/>
				</ListItem>
			</Section>
		</>
	);
}

export function AboutPaneView({
	darkMode,
	updateState,
	onCheckUpdates,
	onOpenAboutDialog,
	onStorageError,
}: {
	darkMode: boolean;
	updateState: 'idle' | 'checking' | 'done';
	onCheckUpdates: () => void;
	onOpenAboutDialog: () => void;
	onStorageError?: (msg: string) => void;
}) {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;

	return (
		<>
			<Section darkMode={darkMode}>
				<div className="px-4 py-5 flex flex-col items-center text-center">
					<div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-ios-blue to-ios-indigo text-white flex items-center justify-center shadow-md mb-2.5">
						<Laptop aria-hidden="true" size={22} />
					</div>
					<p className={`text-[16px] font-bold tracking-tight ${theme.text}`}>iLmi</p>
					<p className={`text-[12px] ${theme.textSecondary} mt-0.5`}>
						macOS &amp; iOS Simulator · Version 0.0.1
					</p>
					<p className={`text-[11px] ${theme.textSecondary} mt-1`}>
						Created by <span className={`font-medium ${theme.text}`}>Zul Ilmi Ihsan</span>
					</p>
				</div>
			</Section>

			<Section title="System" darkMode={darkMode}>
				<ListItem
					label="Software Update"
					iconClass="gear"
					iconColor="bg-ios-gray"
					darkMode={darkMode}
					value={
						updateState === 'checking'
							? 'Checking…'
							: updateState === 'done'
								? 'Up to date'
								: undefined
					}
					onClick={onCheckUpdates}
				/>
				<ListItem
					label="About iLmi"
					iconClass="info-circle"
					iconColor="bg-ios-gray"
					darkMode={darkMode}
					onClick={onOpenAboutDialog}
					isLast
				/>
			</Section>

			<TimeMachineResetSection darkMode={darkMode} onStorageError={onStorageError} />
		</>
	);
}
