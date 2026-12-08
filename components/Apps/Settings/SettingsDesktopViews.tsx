'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
	Battery,
	BatteryCharging,
	Camera,
	Check,
	Copy,
	KeyRound,
	Laptop,
	Lock,
	ShieldCheck,
	Sun,
	Trash2,
	Upload,
	Wifi,
} from 'lucide-react';
import { isImageWallpaper } from '../../../stores/settings';
import { useControlCenterStore } from '../../../stores/controlCenter';
import { useCloudStore } from '../../../stores/cloud';
import { formatIlmiAddress } from '../../../utils/ilmiCloud/protocol';
import { triggerHaptic } from '../../../utils/haptic';
import { ListItem, Section, SETTINGS_THEME, Toggle, WallpaperOption } from './SettingsPrimitives';
import { TimeMachineResetSection } from './SettingsSubViews';

export interface WallpaperPreset {
	src: string;
	label: string;
}

function WallpaperPreviewThumb({ src, label, className }: { src: string; label: string; className?: string }) {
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
	const { brightness, setBrightness } = useControlCenterStore();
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
							<span className={`text-[11px] font-medium ${!darkMode ? theme.text : theme.textSecondary}`}>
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
							<span className={`text-[11px] font-medium ${darkMode ? theme.text : theme.textSecondary}`}>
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
						<label htmlFor="settings-glass-tint-desktop" className={`text-[13px] font-medium ${theme.text}`}>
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
					<label htmlFor="settings-brightness-slider" className={`text-[13px] ${theme.text} shrink-0`}>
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
	const { brightness, setBrightness } = useControlCenterStore();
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
								darkMode
									? 'border-white/18 text-white/95'
									: 'border-white/65 text-black/80'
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
		wallpapers.find(w => w.src === wallpaper)?.label ?? (isCustomWallpaper ? 'Custom Image' : 'Wallpaper');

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
	const { wifi, toggleWifi } = useControlCenterStore();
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
								<p className="text-[11px] text-ios-green font-medium">Connected · Synced with Control Center</p>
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
	const { bluetooth, toggleBluetooth, airdrop, toggleAirdrop } = useControlCenterStore();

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
	const { lowPowerMode, toggleLowPowerMode } = useControlCenterStore();
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const [levelPct, setLevelPct] = useState<number>(100);
	const [charging, setCharging] = useState<boolean>(false);

	useEffect(() => {
		let active = true;
		let manager: Awaited<ReturnType<NonNullable<Navigator['getBattery']>>> | null = null;
		const getBattery = typeof navigator !== 'undefined' ? navigator.getBattery?.bind(navigator) : undefined;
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
								<Battery aria-hidden="true" size={18} className={lowPowerMode ? 'text-[#ff9f0a]' : 'text-ios-green'} />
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

const AVATAR_SIZE = 128;

function resizeAvatarToDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		if (!file.type.startsWith('image/')) {
			reject(new Error('Please choose a valid image file for your avatar.'));
			return;
		}
		const reader = new FileReader();
		reader.onerror = () => reject(new Error('Could not read the selected image file.'));
		reader.onload = () => {
			const dataUrl = typeof reader.result === 'string' ? reader.result : '';
			if (!dataUrl) {
				reject(new Error('Selected image file is empty.'));
				return;
			}
			const img = new window.Image();
			img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
			img.onload = () => {
				const side = Math.min(img.naturalWidth, img.naturalHeight);
				if (side <= 0) {
					reject(new Error('Image has invalid dimensions.'));
					return;
				}
				const sx = Math.floor((img.naturalWidth - side) / 2);
				const sy = Math.floor((img.naturalHeight - side) / 2);
				const canvas = document.createElement('canvas');
				canvas.width = AVATAR_SIZE;
				canvas.height = AVATAR_SIZE;
				const ctx = canvas.getContext('2d');
				if (!ctx) {
					reject(new Error('Could not process avatar image in this browser.'));
					return;
				}
				ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
				const webp = canvas.toDataURL('image/webp', 0.82);
				if (webp.startsWith('data:image/webp')) {
					resolve(webp);
					return;
				}
				resolve(canvas.toDataURL('image/jpeg', 0.82));
			};
			img.src = dataUrl;
		};
		reader.readAsDataURL(file);
	});
}

export interface AccountPaneViewProps {
	darkMode: boolean;
	userName: string;
	userAvatar: string;
	passcodeEnabled: boolean;
	reopenWindows: boolean;
	onUpdateUserName: (name: string) => void;
	onUpdateUserAvatar: (avatar: string) => void;
	onSetPasscode: (passcode: string | null) => void;
	onToggleReopenWindows: (reopen: boolean) => void;
	onError?: (msg: string) => void;
}

export function AccountPaneView({
	darkMode,
	userName,
	userAvatar,
	passcodeEnabled,
	reopenWindows,
	onUpdateUserName,
	onUpdateUserAvatar,
	onSetPasscode,
	onToggleReopenWindows,
	onError,
}: AccountPaneViewProps) {
	const theme = darkMode ? SETTINGS_THEME.dark : SETTINGS_THEME.light;
	const avatarInputRef = useRef<HTMLInputElement>(null);

	const [nameDraft, setNameDraft] = useState(userName);
	const [nameSaved, setNameSaved] = useState(false);
	const cloudHandle = useCloudStore(s => s.handle);
	const cloudStatus = useCloudStore(s => s.status);
	const cloudConfigured = useCloudStore(s => s.configured);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const changeHandle = useCloudStore(s => s.changeHandle);
	const syncProfile = useCloudStore(s => s.syncProfile);
	const getRecoveryKey = useCloudStore(s => s.getRecoveryKey);
	const restoreAccount = useCloudStore(s => s.restoreAccount);
	const [handleDraft, setHandleDraft] = useState(cloudHandle);
	const [savingHandle, setSavingHandle] = useState(false);
	const [handleFeedback, setHandleFeedback] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [copiedKey, setCopiedKey] = useState(false);
	const [restoreKeyDraft, setRestoreKeyDraft] = useState('');
	const [restoringAccount, setRestoringAccount] = useState(false);
	const [restoreFeedback, setRestoreFeedback] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [passcodeDraft, setPasscodeDraft] = useState('');
	const [passcodeConfirm, setPasscodeConfirm] = useState('');
	const [passcodeFeedback, setPasscodeFeedback] = useState<{
		type: 'success' | 'error';
		text: string;
	} | null>(null);
	const [savingPasscode, setSavingPasscode] = useState(false);

	useEffect(() => {
		setNameDraft(userName);
	}, [userName]);

	useEffect(() => {
		setHandleDraft(cloudHandle);
	}, [cloudHandle]);

	const handleSaveCloudHandle = async (e: React.FormEvent) => {
		e.preventDefault();
		if (savingHandle) return;
		setHandleFeedback(null);
		setSavingHandle(true);
		try {
			const res = await changeHandle(handleDraft);
			if (!res.ok) {
				setHandleFeedback({ type: 'error', text: res.error ?? 'Could not update handle.' });
				return;
			}
			triggerHaptic('light');
			const updated = useCloudStore.getState().handle;
			setHandleDraft(updated);
			setHandleFeedback({
				type: 'success',
				text: `Address set to ${formatIlmiAddress(updated)}.`,
			});
		} finally {
			setSavingHandle(false);
		}
	};

	const handleCopySyncKey = () => {
		const key = getRecoveryKey();
		if (!key) return;
		triggerHaptic('light');
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(key);
		}
		setCopiedKey(true);
		window.setTimeout(() => setCopiedKey(false), 2200);
	};

	const handleRestoreAccount = async (e: React.FormEvent) => {
		e.preventDefault();
		if (restoringAccount || !restoreKeyDraft.trim()) return;
		setRestoreFeedback(null);
		setRestoringAccount(true);
		try {
			const res = await restoreAccount(restoreKeyDraft);
			if (!res.ok || !res.handle) {
				setRestoreFeedback({
					type: 'error',
					text: res.error ?? 'Could not restore account.',
				});
				return;
			}
			triggerHaptic('medium');
			setRestoreKeyDraft('');
			setHandleDraft(res.handle);
			setRestoreFeedback({
				type: 'success',
				text: `Restored ${formatIlmiAddress(res.handle)} — contacts, messages, and mail synced.`,
			});
		} finally {
			setRestoringAccount(false);
		}
	};

	const displayName = userName.trim() || 'User';
	const initial = displayName.charAt(0).toUpperCase() || 'U';

	const handleSaveName = (e: React.FormEvent) => {
		e.preventDefault();
		triggerHaptic('light');
		const cleaned = nameDraft.trim() || 'User';
		onUpdateUserName(cleaned);
		setNameDraft(cleaned);
		setNameSaved(true);
		void syncProfile(cleaned, userAvatar);
		window.setTimeout(() => setNameSaved(false), 1800);
	};

	const handleAvatarPick = async (file: File) => {
		try {
			const resized = await resizeAvatarToDataUrl(file);
			onUpdateUserAvatar(resized);
			void syncProfile(userName, resized);
			triggerHaptic('light');
		} catch (error) {
			const msg = error instanceof Error ? error.message : 'Could not update avatar.';
			onError?.(msg);
		}
	};

	const handlePasscodeSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setPasscodeFeedback(null);
		if (!/^\d{4}$/.test(passcodeDraft)) {
			setPasscodeFeedback({ type: 'error', text: 'Passcode must be exactly 4 digits.' });
			return;
		}
		if (passcodeDraft !== passcodeConfirm) {
			setPasscodeFeedback({ type: 'error', text: 'Passcodes do not match.' });
			return;
		}
		setSavingPasscode(true);
		try {
			await onSetPasscode(passcodeDraft);
			triggerHaptic('medium');
			setPasscodeDraft('');
			setPasscodeConfirm('');
			setPasscodeFeedback({
				type: 'success',
				text: passcodeEnabled ? 'Lock screen passcode updated.' : 'Lock screen passcode enabled.',
			});
		} catch (error) {
			const msg = error instanceof Error ? error.message : 'Could not save passcode.';
			setPasscodeFeedback({ type: 'error', text: msg });
			onError?.(msg);
		} finally {
			setSavingPasscode(false);
		}
	};

	const handleRemovePasscode = async () => {
		setPasscodeFeedback(null);
		setSavingPasscode(true);
		try {
			await onSetPasscode(null);
			triggerHaptic('light');
			setPasscodeDraft('');
			setPasscodeConfirm('');
			setPasscodeFeedback({ type: 'success', text: 'Lock screen passcode removed.' });
		} catch (error) {
			const msg = error instanceof Error ? error.message : 'Could not remove passcode.';
			setPasscodeFeedback({ type: 'error', text: msg });
			onError?.(msg);
		} finally {
			setSavingPasscode(false);
		}
	};

	const inputClass = `w-full px-3 py-2 rounded-lg text-[13px] border outline-none transition-colors ${
		darkMode
			? 'bg-white/[0.06] border-white/10 text-white placeholder-white/40 focus:border-[#0a84ff]'
			: 'bg-black/[0.03] border-black/10 text-black placeholder-black/40 focus:border-[#0a84ff]'
	}`;

	return (
		<>
			<input
				ref={avatarInputRef}
				type="file"
				accept="image/*"
				aria-label="Upload profile avatar"
				className="hidden"
				onChange={e => {
					const file = e.target.files?.[0];
					if (file) void handleAvatarPick(file);
					e.target.value = '';
				}}
			/>

			<Section title="Profile" darkMode={darkMode}>
				<div className="p-4 space-y-4">
					<div className="flex items-center gap-4">
						<div className="w-16 h-16 rounded-full overflow-hidden flex items-center justify-center bg-gradient-to-br from-ios-blue to-ios-indigo text-white text-xl font-bold shadow-sm shrink-0">
							{userAvatar ? (
								// eslint-disable-next-line @next/next/no-img-element
								<img src={userAvatar} alt={displayName} className="w-full h-full object-cover" />
							) : (
								<span>{initial}</span>
							)}
						</div>
						<div className="min-w-0 flex-1 space-y-2">
							<div>
								<p className={`text-[15px] font-semibold truncate ${theme.text}`}>{displayName}</p>
								<p className={`text-[11px] ${theme.textSecondary} truncate`}>
									{cloudConfigured && cloudHandle
										? `${formatIlmiAddress(cloudHandle)} · Synced with iLmi Cloud`
										: 'Local Apple Account · Stored in this browser'}
								</p>
							</div>
							<div className="flex flex-wrap items-center gap-2">
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										avatarInputRef.current?.click();
									}}
									className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all"
								>
									<Camera aria-hidden="true" size={13} />
									<span>Upload Avatar</span>
								</button>
								{userAvatar && (
									<button
										type="button"
										onClick={() => {
											triggerHaptic('light');
											onUpdateUserAvatar('');
											void syncProfile(userName, '');
										}}
										className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 text-ios-red text-xs font-medium hover:bg-red-500/15 active:scale-[0.98] transition-all"
									>
										<Trash2 aria-hidden="true" size={12} />
										<span>Remove</span>
									</button>
								)}
							</div>
						</div>
					</div>

					<form onSubmit={handleSaveName} className="space-y-1.5 pt-2 border-t border-black/5 dark:border-white/10">
						<label htmlFor="settings-display-name" className={`block text-xs font-medium ${theme.text}`}>
							Display Name
						</label>
						<div className="flex items-center gap-2">
							<input
								id="settings-display-name"
								type="text"
								maxLength={32}
								value={nameDraft}
								onChange={e => setNameDraft(e.target.value)}
								placeholder="Your name"
								className={inputClass}
							/>
							<button
								type="submit"
								className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all shrink-0"
							>
								{nameSaved ? (
									<>
										<Check aria-hidden="true" size={13} />
										<span>Saved</span>
									</>
								) : (
									<span>Save</span>
								)}
							</button>
						</div>
					</form>
				</div>
			</Section>

			<Section title="iLmi Cloud" darkMode={darkMode}>
				<div className="p-4 space-y-3">
					<div className="flex items-center justify-between gap-2">
						<div className="min-w-0">
							<p className={`text-[13px] font-semibold truncate ${theme.text}`}>
								{cloudHandle ? formatIlmiAddress(cloudHandle) : 'Generating handle…'}
							</p>
							<p className={`text-[11px] ${theme.textSecondary}`}>
								{cloudConfigured
									? cloudStatus === 'connected'
										? `Live relay active · ${onlinePeers.length} peer${onlinePeers.length === 1 ? '' : 's'} online`
										: cloudStatus === 'connecting'
											? 'Connecting to live relay…'
											: 'Live relay configured'
									: 'Local mode · Add Supabase env keys to message & mail other users live'}
							</p>
						</div>
						<span
							className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
								cloudStatus === 'connected'
									? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
									: 'bg-black/5 dark:bg-white/10 text-[#8e8e93]'
							}`}
						>
							<span
								aria-hidden="true"
								className={`w-1.5 h-1.5 rounded-full ${
									cloudStatus === 'connected'
										? 'bg-ios-green'
										: cloudStatus === 'connecting'
											? 'bg-ios-orange'
											: 'bg-[#8e8e93]'
								}`}
							/>
							<span>
								{cloudStatus === 'connected'
									? 'Live'
									: cloudStatus === 'connecting'
										? 'Connecting'
										: 'Local'}
							</span>
						</span>
					</div>

					<form
						onSubmit={e => void handleSaveCloudHandle(e)}
						className="space-y-2 pt-2 border-t border-black/5 dark:border-white/10"
					>
						<label htmlFor="settings-cloud-handle" className={`block text-xs font-medium ${theme.text}`}>
							Your @ilmi.os Handle
						</label>
						<div className="flex items-center gap-2">
							<div className="flex-1 flex items-center min-w-0">
								<input
									id="settings-cloud-handle"
									type="text"
									maxLength={24}
									value={handleDraft}
									onChange={e => setHandleDraft(e.target.value)}
									placeholder="yourname"
									aria-label="iLmi Cloud handle"
									className={`${inputClass} rounded-r-none border-r-0 font-mono`}
								/>
								<span
									className={`px-2.5 py-2 rounded-r-lg border text-[12px] font-mono shrink-0 ${
										darkMode
											? 'bg-white/[0.04] border-white/10 text-white/60'
											: 'bg-black/[0.04] border-black/10 text-black/60'
									}`}
								>
									@ilmi.os
								</span>
							</div>
							<button
								type="submit"
								disabled={savingHandle}
								className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all shrink-0 disabled:opacity-50"
							>
								<span>{savingHandle ? 'Saving…' : 'Save'}</span>
							</button>
						</div>
						{handleFeedback && (
							<p
								role={handleFeedback.type === 'error' ? 'alert' : 'status'}
								className={`text-xs ${
									handleFeedback.type === 'error'
										? 'text-ios-red'
										: 'text-emerald-600 dark:text-emerald-400'
								}`}
							>
								{handleFeedback.text}
							</p>
						)}
					</form>

					<div className="space-y-2.5 pt-2.5 border-t border-black/5 dark:border-white/10">
						<div className="flex items-center justify-between gap-2">
							<div className="min-w-0">
								<p className={`text-xs font-medium inline-flex items-center gap-1.5 ${theme.text}`}>
									<KeyRound aria-hidden="true" size={12} className="text-[#0a84ff] shrink-0" />
									<span>Cross-Device Sync Key</span>
								</p>
								<p className={`text-[11px] ${theme.textSecondary}`}>
									Keep private. Paste on another device to restore your handle, contacts, messages, and mail without a password.
								</p>
							</div>
							<button
								type="button"
								onClick={handleCopySyncKey}
								className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0 active:scale-[0.98] transition-all ${
									darkMode
										? 'bg-white/10 hover:bg-white/15 text-white'
										: 'bg-black/[0.06] hover:bg-black/10 text-black'
								}`}
							>
								{copiedKey ? (
									<>
										<Check aria-hidden="true" size={12} className="text-emerald-500" />
										<span>Copied</span>
									</>
								) : (
									<>
										<Copy aria-hidden="true" size={12} />
										<span>Copy Key</span>
									</>
								)}
							</button>
						</div>

						<form onSubmit={e => void handleRestoreAccount(e)} className="flex items-center gap-2">
							<input
								type="password"
								value={restoreKeyDraft}
								onChange={e => setRestoreKeyDraft(e.target.value)}
								placeholder="Paste ilmi1.handle.key to switch device"
								aria-label="Account Sync Key"
								autoComplete="off"
								className={`${inputClass} font-mono`}
							/>
							<button
								type="submit"
								disabled={restoringAccount || !restoreKeyDraft.trim()}
								className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] active:scale-[0.98] transition-all shrink-0 disabled:opacity-45"
							>
								<span>{restoringAccount ? 'Restoring…' : 'Restore'}</span>
							</button>
						</form>
						{restoreFeedback && (
							<p
								role={restoreFeedback.type === 'error' ? 'alert' : 'status'}
								className={`text-xs ${
									restoreFeedback.type === 'error'
										? 'text-ios-red'
										: 'text-emerald-600 dark:text-emerald-400'
								}`}
							>
								{restoreFeedback.text}
							</p>
						)}
					</div>
				</div>
			</Section>

			<div className="hidden @xl:block">
				<Section title="Session" darkMode={darkMode}>
					<ListItem
						label="Reopen Windows on Login"
						subtitle="Restore open desktop windows automatically when starting a new session."
						iconClass="gear"
						iconColor="bg-ios-blue"
						hasArrow={false}
						darkMode={darkMode}
						isLast
					>
						<Toggle
							checked={reopenWindows}
							onChange={onToggleReopenWindows}
							darkMode={darkMode}
							label="Reopen Windows on Login"
						/>
					</ListItem>
				</Section>
			</div>

			<Section title="Lock Screen Passcode" darkMode={darkMode}>
				<div className="p-4 space-y-3">
					<div className="flex items-center justify-between gap-3">
						<div className="flex items-center gap-2.5 min-w-0">
							<div
								className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
									passcodeEnabled
										? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
										: 'bg-black/5 dark:bg-white/10 text-gray-500 dark:text-gray-400'
								}`}
							>
								{passcodeEnabled ? (
									<ShieldCheck aria-hidden="true" size={16} />
								) : (
									<Lock aria-hidden="true" size={16} />
								)}
							</div>
							<div className="min-w-0">
								<p className={`text-[13px] font-medium ${theme.text}`}>
									{passcodeEnabled ? '4-Digit Passcode Active' : 'No Passcode Set'}
								</p>
								<p className={`text-[11px] ${theme.textSecondary}`}>
									Require a 4-digit PIN to unlock the macOS and iOS lock screen.
								</p>
							</div>
						</div>
					</div>

					<form onSubmit={e => void handlePasscodeSubmit(e)} className="space-y-2.5">
						<div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
							<div>
								<label
									htmlFor="settings-passcode-new"
									className={`block text-[11px] font-medium mb-1 ${theme.textSecondary}`}
								>
									{passcodeEnabled ? 'New 4-Digit Passcode' : '4-Digit Passcode'}
								</label>
								<input
									id="settings-passcode-new"
									type="password"
									inputMode="numeric"
									pattern="[0-9]*"
									maxLength={4}
									autoComplete="new-password"
									placeholder="0000"
									value={passcodeDraft}
									onChange={e => {
										setPasscodeDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
										setPasscodeFeedback(null);
									}}
									className={`${inputClass} tracking-[0.3em] font-mono`}
								/>
							</div>
							<div>
								<label
									htmlFor="settings-passcode-confirm"
									className={`block text-[11px] font-medium mb-1 ${theme.textSecondary}`}
								>
									Confirm Passcode
								</label>
								<input
									id="settings-passcode-confirm"
									type="password"
									inputMode="numeric"
									pattern="[0-9]*"
									maxLength={4}
									autoComplete="new-password"
									placeholder="0000"
									value={passcodeConfirm}
									onChange={e => {
										setPasscodeConfirm(e.target.value.replace(/\D/g, '').slice(0, 4));
										setPasscodeFeedback(null);
									}}
									className={`${inputClass} tracking-[0.3em] font-mono`}
								/>
							</div>
						</div>

						<div className="flex flex-wrap items-center gap-2">
							<button
								type="submit"
								disabled={savingPasscode}
								className="px-3 py-1.5 rounded-lg bg-[#0a84ff] text-white text-xs font-medium hover:bg-[#0070e0] disabled:opacity-50 active:scale-[0.98] transition-all"
							>
								{passcodeEnabled ? 'Update Passcode' : 'Set Passcode'}
							</button>
							{passcodeEnabled && (
								<>
									<button
										type="button"
										disabled={savingPasscode}
										onClick={() => window.dispatchEvent(new CustomEvent('ilmi:lock-screen'))}
										className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 ${theme.text} text-xs font-medium disabled:opacity-50 active:scale-[0.98] transition-all`}
									>
										<Lock aria-hidden="true" size={12} />
										Lock Screen Now
									</button>
									<button
										type="button"
										disabled={savingPasscode}
										onClick={() => void handleRemovePasscode()}
										className="px-3 py-1.5 rounded-lg bg-red-500/10 text-ios-red text-xs font-medium hover:bg-red-500/15 disabled:opacity-50 active:scale-[0.98] transition-all"
									>
										Remove Passcode
									</button>
								</>
							)}
						</div>

						{passcodeFeedback && (
							<p
								role={passcodeFeedback.type === 'error' ? 'alert' : 'status'}
								className={`text-xs ${
									passcodeFeedback.type === 'error'
										? 'text-red-600 dark:text-red-400'
										: 'text-emerald-600 dark:text-emerald-400'
								}`}
							>
								{passcodeFeedback.text}
							</p>
						)}
					</form>
				</div>
			</Section>
		</>
	);
}
