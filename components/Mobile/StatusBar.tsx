'use client';

import { useState, useEffect, useMemo, useRef, useId, memo } from 'react';
import { getBatteryInfo, getNetworkInfo, getSignalStrength } from '../../utils/deviceInfo';
import { useControlCenterStore } from '../../stores/controlCenter';
import { useNotificationsStore } from '../../stores/notifications';
import '../../types/navigator';
import MobileClock from './MobileClock';
import DynamicIsland from './DynamicIsland';
import { AirplaneIcon } from './ControlCenter/ControlCenterIcons';

interface StatusBarProps {
	backgroundColor?: string;
	textColor?: string;
	onOpenNotificationCenter?: () => void;
	onOpenControlCenter?: () => void;
}

function StatusBar({
	backgroundColor,
	textColor,
	onOpenNotificationCenter,
	onOpenControlCenter,
}: StatusBarProps) {
	const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
	const [batteryCharging, setBatteryCharging] = useState(false);
	const [signalBars, setSignalBars] = useState(3);
	const lowBatteryNotifiedRef = useRef(false);

	const wifi = useControlCenterStore(state => state.wifi);
	const airplaneMode = useControlCenterStore(state => state.airplaneMode);
	const lowPowerMode = useControlCenterStore(state => state.lowPowerMode);

	const batteryMaskId = useId();

	// Authentic iOS 18 battery color priority: Low Power Mode yellow (even while charging) > charging green > critically low red > monochrome
	const batteryColor = useMemo(() => {
		if (lowPowerMode) return '#ffcc00';
		if (batteryCharging) return '#34c759';
		if (batteryLevel !== null && batteryLevel <= 20) return '#ff3b30';
		return 'currentColor';
	}, [batteryCharging, lowPowerMode, batteryLevel]);

	// Computed battery fill width
	const batteryFillWidth = useMemo(() => {
		if (batteryLevel === null) return 100;
		return Math.max(0, Math.min(100, batteryLevel));
	}, [batteryLevel]);

	useEffect(() => {
		let disposed = false;

		// Get battery info
		async function updateBattery() {
			const battery = await getBatteryInfo();
			if (disposed || !battery) return;
			const pct = Math.round(battery.level * 100);
			setBatteryLevel(pct);
			setBatteryCharging(battery.charging);
			if (pct <= 20 && !battery.charging && !lowBatteryNotifiedRef.current) {
				lowBatteryNotifiedRef.current = true;
				useNotificationsStore.getState().addNotification({
					appId: 'settings',
					appName: 'Battery',
					appIcon: '/media/Settings.webp',
					title: 'Low Battery',
					message: `${pct}% of battery remaining. Enable Low Power Mode in Control Center.`,
					time: 'now',
					unread: true,
				});
			} else if (pct > 20 || battery.charging) {
				lowBatteryNotifiedRef.current = false;
			}
		}

		// Get network info
		function updateNetwork() {
			if (disposed) return;
			const network = getNetworkInfo();
			if (network) {
				setSignalBars(getSignalStrength(network));
			}
		}

		// Initial load
		updateBattery();
		updateNetwork();

		// Listen for battery changes using event-based updates (no polling)
		let batteryRef: { removeEventListener: (type: string, listener: () => void) => void } | null =
			null;
		if (typeof window !== 'undefined' && navigator.getBattery) {
			navigator
				.getBattery()
				.then(battery => {
					if (disposed) return;
					batteryRef = battery;
					battery.addEventListener('chargingchange', updateBattery);
					battery.addEventListener('levelchange', updateBattery);
				})
				.catch(() => {
					// Battery API not available
				});
		}

		// Listen for network changes using event-based updates (no polling needed if events work)
		const connection =
			navigator.connection || navigator.mozConnection || navigator.webkitConnection;

		if (connection) {
			connection.addEventListener('change', updateNetwork);
		}

		// Only poll network if connection API doesn't support events (reduced from 5s to 30s)
		const networkInterval = !connection ? setInterval(updateNetwork, 30000) : null;

		return () => {
			disposed = true;
			if (networkInterval) clearInterval(networkInterval);
			if (batteryRef) {
				batteryRef.removeEventListener('chargingchange', updateBattery);
				batteryRef.removeEventListener('levelchange', updateBattery);
			}
			if (connection) {
				connection.removeEventListener('change', updateNetwork);
			}
		};
	}, []);

	const statusTextColor = textColor || 'white';
	const statusBgColor = backgroundColor || 'transparent';

	return (
		<div
			className="ios-statusbar fixed top-0 left-0 right-0 z-60 text-sm font-semibold select-none"
			style={{
				background: statusBgColor,
				backgroundColor: statusBgColor,
				color: statusTextColor,
				backdropFilter: 'none',
				paddingTop: 'env(safe-area-inset-top)',
			}}
		>
			<div className="relative h-[44px] flex items-center justify-between px-6">
				{/* Left Side: Clock */}
				<button
					type="button"
					className="flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue rounded"
					style={{ color: statusTextColor }}
					onClick={onOpenNotificationCenter}
					aria-label="Open Notification Center"
					aria-haspopup="dialog"
				>
					<span aria-hidden="true">
						<MobileClock textColor={statusTextColor} />
					</span>
				</button>

				{/* Center: Live Dynamic Island */}
				<DynamicIsland />

				{/* Right Side: Connectivity & Battery */}
				<button
					type="button"
					className="flex items-center gap-[5px] cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue rounded"
					style={{ color: statusTextColor }}
					onClick={onOpenControlCenter}
					aria-label="Open Control Center"
					aria-haspopup="dialog"
				>
					{airplaneMode ? (
						<AirplaneIcon size={15} className="shrink-0" />
					) : (
						<>
							{/* Crisp unified SF-style Cellular Signal Bars SVG */}
							<svg
								aria-hidden="true"
								width="17"
								height="11"
								viewBox="0 0 17 11"
								fill="none"
								className="shrink-0"
							>
								{[
									{ x: 0.5, y: 7, h: 4 },
									{ x: 5, y: 5, h: 6 },
									{ x: 9.5, y: 2.5, h: 8.5 },
									{ x: 14, y: 0, h: 11 },
								].map((bar, i) => (
									<rect
										key={bar.x}
										x={bar.x}
										y={bar.y}
										width="2.8"
										height={bar.h}
										rx="1.1"
										fill="currentColor"
										fillOpacity={i < signalBars ? 1 : 0.3}
									/>
								))}
							</svg>

							{/* Crisp balanced Apple SF-style Wi-Fi SVG */}
							{wifi && (
								<svg
									aria-hidden="true"
									width="15.5"
									height="11.5"
									viewBox="0 0 16 12"
									fill="none"
									className="shrink-0"
								>
									<path
										d="M1.35 3.85C5.05 0.55 10.95 0.55 14.65 3.85"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
									/>
									<path
										d="M4.15 6.8C6.3 4.85 9.7 4.85 11.85 6.8"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
									/>
									<circle cx="8" cy="10.1" r="1.45" fill="currentColor" />
								</svg>
							)}
						</>
					)}

					{/* Authentic iOS 18 unified SVG Battery with knockout charging bolt */}
					<svg
						aria-hidden="true"
						width="26"
						height="12"
						viewBox="0 0 26 12"
						fill="none"
						className="shrink-0 overflow-visible"
					>
						{batteryCharging && (
							<defs>
								<mask id={batteryMaskId}>
									<rect x="0" y="0" width="26" height="12" fill="white" />
									<path
										d="M12.5 0.4L8.1 6.6H11.3L10.3 11.6L15.1 5.4H11.9L12.5 0.4Z"
										fill="black"
										stroke="black"
										strokeWidth="1.2"
										strokeLinejoin="round"
									/>
								</mask>
							</defs>
						)}
						<g mask={batteryCharging ? `url(#${batteryMaskId})` : undefined}>
							<rect
								x="0.75"
								y="0.75"
								width="21.5"
								height="10.5"
								rx="3"
								stroke="currentColor"
								strokeOpacity="0.4"
								strokeWidth="1.15"
							/>
							{batteryFillWidth > 0 && (
								<rect
									x="2.25"
									y="2.25"
									width={Math.max(1.5, (18.5 * batteryFillWidth) / 100)}
									height="7.5"
									rx="1.5"
									fill={batteryColor}
								/>
							)}
						</g>
						<path
							d="M23.5 4.2V7.8C24.35 7.5 24.9 6.82 24.9 6C24.9 5.18 24.35 4.5 23.5 4.2Z"
							fill="currentColor"
							fillOpacity="0.42"
						/>
						{batteryCharging && (
							<path
								d="M12.5 0.4L8.1 6.6H11.3L10.3 11.6L15.1 5.4H11.9L12.5 0.4Z"
								fill="currentColor"
							/>
						)}
					</svg>
				</button>
			</div>
		</div>
	);
}

export default memo(StatusBar);
