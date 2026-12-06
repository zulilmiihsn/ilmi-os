'use client';

import React from 'react';
import { triggerHaptic } from '../../../utils/haptic';
import { AirplaneIcon, AirDropIcon, BluetoothIcon, WifiIcon } from './ControlCenterIcons';

interface ControlCenterConnectivityProps {
	airplaneMode: boolean;
	airdrop: boolean;
	wifi: boolean;
	bluetooth: boolean;
	onToggleAirplaneMode: () => void;
	onToggleAirdrop: () => void;
	onToggleWifi: () => void;
	onToggleBluetooth: () => void;
}

const activeBtnClass = 'bg-ios-blue text-white border-transparent shadow-sm';
const activeAirplaneBtnClass = 'bg-ios-orange text-white border-transparent shadow-sm';
const inactiveBtnClass = 'bg-white/15 text-white/90 border-white/10';
const baseBtnClass =
	'w-16 h-16 sm:w-[72px] sm:h-[72px] max-w-full aspect-square rounded-full flex items-center justify-center transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.88] border';

export default function ControlCenterConnectivity({
	airplaneMode,
	airdrop,
	wifi,
	bluetooth,
	onToggleAirplaneMode,
	onToggleAirdrop,
	onToggleWifi,
	onToggleBluetooth,
}: ControlCenterConnectivityProps) {
	return (
		<div className="bg-[#1c1c1e]/45 p-3 rounded-[36px] border border-white/15 flex items-center justify-center aspect-square shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
			{/* 4 Big Circular Buttons inside Connectivity */}
			<div className="grid grid-cols-2 place-items-center gap-2 w-full">
				{/* 1. Airplane Mode (Top-Left: Bold Horizontal Plane) */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						onToggleAirplaneMode();
					}}
					className={`${baseBtnClass} ${airplaneMode ? activeAirplaneBtnClass : inactiveBtnClass}`}
					aria-label="Airplane Mode"
					aria-pressed={airplaneMode}
				>
					<AirplaneIcon size={28} />
				</button>

				{/* 2. AirDrop */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						onToggleAirdrop();
					}}
					className={`${baseBtnClass} ${airdrop && !airplaneMode ? activeBtnClass : inactiveBtnClass}`}
					aria-label="AirDrop"
					aria-pressed={airdrop && !airplaneMode}
				>
					<AirDropIcon size={28} />
				</button>

				{/* 3. Wi-Fi */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						onToggleWifi();
					}}
					className={`${baseBtnClass} ${wifi && !airplaneMode ? activeBtnClass : inactiveBtnClass}`}
					aria-label="Wi-Fi"
					aria-pressed={wifi && !airplaneMode}
				>
					<WifiIcon size={28} />
				</button>

				{/* 4. Bluetooth */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						onToggleBluetooth();
					}}
					className={`${baseBtnClass} ${bluetooth ? activeBtnClass : inactiveBtnClass}`}
					aria-label="Bluetooth"
					aria-pressed={bluetooth}
				>
					<BluetoothIcon size={28} />
				</button>
			</div>
		</div>
	);
}
