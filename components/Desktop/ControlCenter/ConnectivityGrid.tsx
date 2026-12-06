'use client';

import { useId } from 'react';
import {
	AirDropIcon,
	BluetoothIcon,
	DarkModeGlyph,
	LowPowerBatteryGlyph,
	MoonFillIcon,
	WifiIcon,
} from '../../Mobile/ControlCenter/ControlCenterIcons';

interface ConnectivityGridProps {
	wifiEnabled: boolean;
	onToggleWifi: () => void;
	bluetoothEnabled: boolean;
	onToggleBluetooth: () => void;
	focusEnabled: boolean;
	onToggleFocus: () => void;
	airdropEnabled: boolean;
	onToggleAirdrop: () => void;
	darkMode: boolean;
	onToggleDarkMode: () => void;
	lowPowerMode: boolean;
	onToggleLowPowerMode: () => void;
}

const circleBtnBase =
	'w-7 h-7 rounded-full shrink-0 flex items-center justify-center transition-[transform,background-color,filter] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:brightness-110 active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue';

const bentoCardBase =
	'rounded-2xl bg-white/55 dark:bg-white/[0.09] border border-black/8 dark:border-white/12 shadow-[0_1px_2px_rgba(0,0,0,0.06)]';

const inactiveCircle = 'bg-black/8 text-gray-700 dark:bg-white/15 dark:text-white/65';

export default function ConnectivityGrid({
	wifiEnabled,
	onToggleWifi,
	bluetoothEnabled,
	onToggleBluetooth,
	focusEnabled,
	onToggleFocus,
	airdropEnabled,
	onToggleAirdrop,
	darkMode,
	onToggleDarkMode,
	lowPowerMode,
	onToggleLowPowerMode,
}: ConnectivityGridProps) {
	const idPrefix = useId();
	const wifiId = `${idPrefix}-wifi`;
	const bluetoothId = `${idPrefix}-bluetooth`;
	const airdropId = `${idPrefix}-airdrop`;
	const focusId = `${idPrefix}-focus`;

	return (
		<div className="grid grid-cols-2 gap-2.5 mb-2.5">
			{/* Left Bento Card: 3-Row Connectivity List (Wi-Fi, Bluetooth, AirDrop) */}
			<div className={`${bentoCardBase} p-2.5 flex flex-col justify-between gap-2`}>
				{/* Wi-Fi Row */}
				<div className="relative flex items-center gap-2.5 group">
					<button
						id={wifiId}
						type="button"
						className={`relative z-10 ${circleBtnBase} ${wifiEnabled ? 'bg-ios-blue text-white' : inactiveCircle}`}
						onClick={onToggleWifi}
						aria-label={`Wi-Fi ${wifiEnabled ? 'On' : 'Off'}`}
						aria-pressed={wifiEnabled}
					>
						<WifiIcon size={15} />
					</button>
					<label
						htmlFor={wifiId}
						className="min-w-0 flex-1 leading-tight cursor-pointer before:content-[''] before:absolute before:inset-0"
					>
						<span className="block text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
							Wi-Fi
						</span>
						<span className="block text-[10.5px] font-normal text-gray-600 dark:text-white/60 truncate">
							{wifiEnabled ? 'Home 5G' : 'Off'}
						</span>
					</label>
				</div>

				{/* Bluetooth Row */}
				<div className="relative flex items-center gap-2.5 group">
					<button
						id={bluetoothId}
						type="button"
						className={`relative z-10 ${circleBtnBase} ${bluetoothEnabled ? 'bg-ios-blue text-white' : inactiveCircle}`}
						onClick={onToggleBluetooth}
						aria-label={`Bluetooth ${bluetoothEnabled ? 'On' : 'Off'}`}
						aria-pressed={bluetoothEnabled}
					>
						<BluetoothIcon size={15} />
					</button>
					<label
						htmlFor={bluetoothId}
						className="min-w-0 flex-1 leading-tight cursor-pointer before:content-[''] before:absolute before:inset-0"
					>
						<span className="block text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
							Bluetooth
						</span>
						<span className="block text-[10.5px] font-normal text-gray-600 dark:text-white/60 truncate">
							{bluetoothEnabled ? 'On' : 'Off'}
						</span>
					</label>
				</div>

				{/* AirDrop Row */}
				<div className="relative flex items-center gap-2.5 group">
					<button
						id={airdropId}
						type="button"
						className={`relative z-10 ${circleBtnBase} ${airdropEnabled ? 'bg-ios-blue text-white' : inactiveCircle}`}
						onClick={onToggleAirdrop}
						aria-label={`AirDrop ${airdropEnabled ? 'On' : 'Off'}`}
						aria-pressed={airdropEnabled}
					>
						<AirDropIcon size={15} />
					</button>
					<label
						htmlFor={airdropId}
						className="min-w-0 flex-1 leading-tight cursor-pointer before:content-[''] before:absolute before:inset-0"
					>
						<span className="block text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
							AirDrop
						</span>
						<span className="block text-[10.5px] font-normal text-gray-600 dark:text-white/60 truncate">
							{airdropEnabled ? 'Contacts Only' : 'Off'}
						</span>
					</label>
				</div>
			</div>

			{/* Right Bento Column: Focus Pill + 2 Compact Quick Tiles */}
			<div className="flex flex-col gap-2.5">
				{/* Focus Pill Card */}
				<div className={`relative ${bentoCardBase} p-2.5 flex items-center gap-2.5`}>
					<button
						id={focusId}
						type="button"
						className={`relative z-10 ${circleBtnBase} ${focusEnabled ? 'bg-ios-indigo text-white' : inactiveCircle}`}
						onClick={onToggleFocus}
						aria-label={`Focus ${focusEnabled ? 'On' : 'Off'}`}
						aria-pressed={focusEnabled}
					>
						<MoonFillIcon size={14} />
					</button>
					<label
						htmlFor={focusId}
						className="min-w-0 flex-1 leading-tight cursor-pointer before:content-[''] before:absolute before:inset-0 before:rounded-2xl"
					>
						<span className="block text-[12px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 truncate">
							{focusEnabled ? 'Do Not Disturb' : 'Focus'}
						</span>
						{focusEnabled && (
							<span className="block text-[10.5px] font-normal text-gray-600 dark:text-white/60 truncate">
								On
							</span>
						)}
					</label>
				</div>

				{/* Bottom 2 Mini Tiles: Dark Mode & Low Power (macOS Sequoia icon-only glass tiles) */}
				<div className="grid grid-cols-2 gap-2.5 flex-1">
					<button
						type="button"
						onClick={onToggleDarkMode}
						aria-label={`Dark Mode ${darkMode ? 'On' : 'Off'}`}
						aria-pressed={darkMode}
						className={`min-w-0 rounded-2xl border px-1.5 py-2 flex flex-col items-center justify-center gap-1.5 transition-[transform,background-color,border-color,color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:brightness-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
							darkMode
								? 'bg-white/[0.18] border-white/18 text-white'
								: 'bg-white/55 border-black/8 text-gray-700 shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
						}`}
					>
						<DarkModeGlyph
							size={19}
							className={darkMode ? 'text-[#3898ff]' : 'text-gray-700'}
						/>
						<span className="text-[10px] font-medium tracking-[-0.01em] leading-none whitespace-nowrap">
							Dark
						</span>
					</button>

					<button
						type="button"
						onClick={onToggleLowPowerMode}
						aria-label={`Low Power Mode ${lowPowerMode ? 'On' : 'Off'}`}
						aria-pressed={lowPowerMode}
						className={`min-w-0 rounded-2xl border px-1.5 py-2 flex flex-col items-center justify-center gap-1.5 transition-[transform,background-color,border-color,color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:brightness-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
							lowPowerMode
								? 'bg-white/80 dark:bg-white/[0.18] border-black/10 dark:border-white/18 text-gray-900 dark:text-white'
								: 'bg-white/55 dark:bg-white/[0.09] border-black/8 dark:border-white/12 text-gray-700 dark:text-white/85 shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
						}`}
					>
						<LowPowerBatteryGlyph
							size={20}
							className={lowPowerMode ? 'text-[#f5b800]' : 'text-gray-700 dark:text-white/80'}
						/>
						<span className="text-[10px] font-medium tracking-[-0.01em] leading-none whitespace-nowrap">
							Low Power
						</span>
					</button>
				</div>
			</div>
		</div>
	);
}
