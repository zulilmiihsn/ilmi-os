'use client';

import { useId } from 'react';
import type React from 'react';
import { Search } from 'lucide-react';
import { useControlCenterStore } from '@/stores/controlCenter';
import DesktopClock from '../DesktopClock';
import { BatteryPopover, WifiPopover } from './SystemTrayPopovers';

export type TrayPopover = 'battery' | 'wifi' | null;

interface SystemTrayProps {
	isSpotlightOpen: boolean;
	onToggleSpotlight: () => void;
	isNotificationCenterOpen: boolean;
	onToggleNotificationCenter: () => void;
	activeTrayPopover: TrayPopover;
	onToggleTrayPopover: (popover: Exclude<TrayPopover, null>) => void;
	onCloseTrayPopover: () => void;
	batteryCharging: boolean;
	batteryColor: string;
	batteryFillWidth: number;
	onToggleControlCenter: (e: React.MouseEvent) => void;
}

export default function SystemTray({
	isSpotlightOpen,
	onToggleSpotlight,
	isNotificationCenterOpen,
	onToggleNotificationCenter,
	activeTrayPopover,
	onToggleTrayPopover,
	onCloseTrayPopover,
	batteryCharging,
	batteryColor,
	batteryFillWidth,
	onToggleControlCenter,
}: SystemTrayProps) {
	const wifiEnabled = useControlCenterStore(state => state.wifi);
	const lowPowerMode = useControlCenterStore(state => state.lowPowerMode);
	const isControlCenterOpen = useControlCenterStore(state => state.isOpen);
	const batteryMaskId = useId();
	const clampedBattery = Math.max(0, Math.min(100, batteryFillWidth));
	const batteryInnerWidth = (17.5 * clampedBattery) / 100;
	const effectiveBatteryColor = lowPowerMode ? '#f5b800' : batteryColor;

	return (
		/* Authentic macOS right tray order: Battery -> Wi-Fi -> Spotlight -> Control Center -> Clock */
		<div className="flex items-center gap-1 text-black dark:text-white">
			{/* 1. Battery */}
			<div className="relative flex items-center">
				<button
					type="button"
					aria-label="Battery"
					aria-expanded={activeTrayPopover === 'battery'}
					aria-haspopup="dialog"
					onClick={() => onToggleTrayPopover('battery')}
					className={`h-[22px] px-1.5 flex items-center rounded-[4px] transition-colors cursor-default focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
						activeTrayPopover === 'battery' ? 'bg-black/10 dark:bg-white/15' : ''
					}`}
				>
					<svg
						aria-hidden="true"
						width="25"
						height="12"
						viewBox="0 0 25 12"
						fill="none"
						className="shrink-0"
					>
						{batteryCharging && (
							<defs>
								<mask
									id={batteryMaskId}
									maskUnits="userSpaceOnUse"
									x="0"
									y="0"
									width="25"
									height="12"
								>
									<rect x="0" y="0" width="25" height="12" fill="white" />
									<path
										d="M12.1 1.0L7.9 6.5h2.8L9.9 11.0l4.2-5.5h-2.8L12.1 1.0Z"
										fill="black"
										stroke="black"
										strokeWidth="2.2"
										strokeLinejoin="round"
										strokeLinecap="round"
									/>
								</mask>
							</defs>
						)}
						<g mask={batteryCharging ? `url(#${batteryMaskId})` : undefined}>
							{/* Outer battery body */}
							<rect
								x="0.5"
								y="0.75"
								width="21"
								height="10.5"
								rx="3"
								ry="3"
								stroke="currentColor"
								strokeOpacity="0.45"
								strokeWidth="1"
							/>
							{/* Inner charge fill */}
							{batteryInnerWidth > 0 && (
								<rect
									x="2.25"
									y="2.5"
									width={batteryInnerWidth}
									height="7"
									rx="1.5"
									ry="1.5"
									fill={effectiveBatteryColor}
									className="transition-[width] duration-300"
								/>
							)}
						</g>
						{/* Semicircular terminal cap */}
						<path
							d="M22.75 4.25v3.5a1.65 1.65 0 0 0 1.4-1.75 1.65 1.65 0 0 0-1.4-1.75Z"
							fill="currentColor"
							fillOpacity="0.45"
						/>
						{/* Crisp SF-style monochrome charging bolt */}
						{batteryCharging && (
							<path d="M12.1 1.0L7.9 6.5h2.8L9.9 11.0l4.2-5.5h-2.8L12.1 1.0Z" fill="currentColor" />
						)}
					</svg>
				</button>
				<BatteryPopover
					isOpen={activeTrayPopover === 'battery'}
					batteryLevel={batteryFillWidth}
					batteryCharging={batteryCharging}
					onClose={onCloseTrayPopover}
				/>
			</div>

			{/* 2. Wi-Fi */}
			<div className="relative flex items-center">
				<button
					type="button"
					className={`h-[22px] px-1.5 flex items-center justify-center rounded-[4px] transition-colors cursor-default focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
						activeTrayPopover === 'wifi' ? 'bg-black/10 dark:bg-white/15' : ''
					} ${wifiEnabled ? '' : 'opacity-40'}`}
					aria-label="Wi-Fi"
					aria-expanded={activeTrayPopover === 'wifi'}
					aria-haspopup="dialog"
					onClick={() => onToggleTrayPopover('wifi')}
				>
					<svg
						aria-hidden="true"
						width="15"
						height="11.5"
						viewBox="1.5 0.5 15 12.5"
						fill="none"
						className="shrink-0"
					>
						<path
							d="M3.06 4.4A8.55 8.55 0 0 1 14.94 4.4"
							stroke="currentColor"
							strokeWidth="2.1"
							strokeLinecap="round"
						/>
						<path
							d="M5.74 7.17A4.7 4.7 0 0 1 12.26 7.17"
							stroke="currentColor"
							strokeWidth="2.1"
							strokeLinecap="round"
						/>
						<circle cx="9" cy="10.55" r="1.85" fill="currentColor" />
					</svg>
				</button>
				<WifiPopover isOpen={activeTrayPopover === 'wifi'} onClose={onCloseTrayPopover} />
			</div>

			{/* 3. Spotlight Search */}
			<button
				type="button"
				className={`h-[22px] px-1.5 flex items-center justify-center rounded-[4px] transition-colors cursor-default focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
					isSpotlightOpen ? 'bg-black/10 dark:bg-white/15' : ''
				}`}
				aria-label="Search"
				aria-expanded={isSpotlightOpen}
				aria-haspopup="dialog"
				onClick={onToggleSpotlight}
			>
				<Search aria-hidden="true" size={13} strokeWidth={2.2} />
			</button>

			{/* 4. Control Center (Authentic macOS Dual Toggle Switches) */}
			<button
				type="button"
				className={`h-[22px] px-1.5 flex items-center justify-center rounded-[4px] transition-colors relative z-70 cursor-default focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
					isControlCenterOpen ? 'bg-black/10 dark:bg-white/15' : ''
				}`}
				onClick={onToggleControlCenter}
				aria-label="Control Center"
				aria-expanded={isControlCenterOpen}
				aria-haspopup="dialog"
			>
				<svg
					aria-hidden="true"
					width="15"
					height="15"
					viewBox="0 0 16 16"
					fill="none"
					className="pointer-events-none shrink-0"
				>
					{/* Top toggle pill (outlined, right thumb) */}
					<rect
						x="1.5"
						y="2"
						width="13"
						height="5.2"
						rx="2.6"
						stroke="currentColor"
						strokeWidth="1.25"
					/>
					<circle cx="11.8" cy="4.6" r="1.55" fill="currentColor" />
					{/* Bottom toggle pill (filled, left thumb) */}
					<rect x="1.5" y="8.8" width="13" height="5.2" rx="2.6" fill="currentColor" />
					<circle
						cx="4.2"
						cy="11.4"
						r="1.45"
						fill="currentColor"
						className="text-white dark:text-[#1c1c1e]"
					/>
				</svg>
			</button>

			{/* 5. Date and Time (opens macOS Notification Center) */}
			<DesktopClock isOpen={isNotificationCenterOpen} onClick={onToggleNotificationCenter} />
		</div>
	);
}
