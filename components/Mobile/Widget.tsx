'use client';

import { useState, useEffect, memo } from 'react';
import { getBatteryInfo } from '@/utils/deviceInfo';
import { useControlCenterStore } from '@/stores/controlCenter';

interface WidgetProps {
	type?: 'battery' | 'calendar' | 'weather';
}

const RING_RADIUS = 26;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function Widget({ type = 'battery' }: WidgetProps) {
	const [batteryLevel, setBatteryLevel] = useState<number>(100);
	const [batteryCharging, setBatteryCharging] = useState<boolean>(false);
	const [calendarDate, setCalendarDate] = useState<{ weekday: string; day: string }>({
		weekday: '',
		day: '',
	});
	const lowPowerMode = useControlCenterStore(state => state.lowPowerMode);

	useEffect(() => {
		if (type === 'battery') {
			let disposed = false;
			let batteryRef: { removeEventListener: (type: string, listener: () => void) => void } | null =
				null;

			async function updateBattery() {
				if (typeof document !== 'undefined' && document.hidden) return;
				const battery = await getBatteryInfo();
				if (!disposed && battery) {
					setBatteryLevel(Math.round(battery.level * 100));
					setBatteryCharging(battery.charging);
				}
			}
			updateBattery();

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

			const interval = setInterval(updateBattery, 300000);
			return () => {
				disposed = true;
				clearInterval(interval);
				if (batteryRef) {
					batteryRef.removeEventListener('chargingchange', updateBattery);
					batteryRef.removeEventListener('levelchange', updateBattery);
				}
			};
		}

		if (type === 'calendar') {
			const updateDate = () => {
				if (typeof document !== 'undefined' && document.hidden) return;
				const now = new Date();
				const weekday = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
				const day = String(now.getDate());
				setCalendarDate(prev =>
					prev.weekday === weekday && prev.day === day ? prev : { weekday, day }
				);
			};
			updateDate();
			const interval = setInterval(updateDate, 60000);
			document.addEventListener('visibilitychange', updateDate);
			return () => {
				clearInterval(interval);
				document.removeEventListener('visibilitychange', updateDate);
			};
		}
	}, [type]);

	const clampedBattery = Math.max(0, Math.min(100, batteryLevel));
	const strokeOffset = RING_CIRCUMFERENCE * (1 - clampedBattery / 100);
	// Match StatusBar battery color priority: Low Power Mode yellow (even while charging) > charging green > low-battery red > normal green
	const ringColor = lowPowerMode
		? '#ffcc00'
		: batteryCharging
			? '#34c759'
			: clampedBattery <= 20
				? '#ff3b30'
				: '#34c759';

	return (
		<div className="ios-widget w-full h-full flex flex-col">
			{type === 'battery' && (
				<>
					{/* Widget Box (Consistent Liquid Glass Batteries Widget across Light & Dark modes) */}
					<div className="ios-glass-notification-dark w-full flex-1 p-3.5 rounded-[22px] text-white flex flex-col justify-between transition-colors">
						{/* Top Row: Progress Ring Top-Left */}
						<div className="flex items-start justify-between">
							<div className="relative w-[58px] h-[58px] flex items-center justify-center">
								<svg
									aria-hidden="true"
									viewBox="0 0 64 64"
									className="w-[58px] h-[58px] -rotate-90"
								>
									<circle
										cx="32"
										cy="32"
										r={RING_RADIUS}
										fill="none"
										className="stroke-white/25"
										strokeWidth="5.5"
									/>
									<circle
										cx="32"
										cy="32"
										r={RING_RADIUS}
										fill="none"
										stroke={ringColor}
										strokeWidth="5.5"
										strokeLinecap="round"
										strokeDasharray={RING_CIRCUMFERENCE}
										strokeDashoffset={strokeOffset}
										className="transition-[stroke-dashoffset,stroke] duration-500 ease-out"
									/>
								</svg>
								{/* Center iPhone Glyph */}
								<div
									aria-hidden="true"
									className="absolute inset-0 flex items-center justify-center text-white drop-shadow-xs"
								>
									<svg
										viewBox="0 0 24 24"
										className="w-5 h-5"
										fill="none"
										stroke="currentColor"
										strokeWidth="2.1"
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<rect x="6" y="2.5" width="12" height="19" rx="2.5" />
										<line x1="10.5" y1="18.5" x2="13.5" y2="18.5" />
									</svg>
								</div>
								{/* Charging Bolt Badge on Ring */}
								{batteryCharging && (
									<div
										aria-hidden="true"
										className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#1c1c1e]/88 flex items-center justify-center shadow-xs"
									>
										<svg
											viewBox="0 0 16 20"
											className="w-2.5 h-3 text-[#34c759]"
											fill="currentColor"
										>
											<path d="M9.5 0.5L2 11h5l-1 8.5L14 9H9l0.5-8.5z" />
										</svg>
									</div>
								)}
							</div>
						</div>

						{/* Bottom Left: iOS Batteries Percentage */}
						<div
							style={{ fontSize: '38px', fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1 }}
							className="text-white drop-shadow-sm tabular-nums"
						>
							{clampedBattery}%
						</div>
					</div>
					{/* Batteries Label (outside box) */}
					<div className="text-xs font-medium text-white drop-shadow-md mt-1.5 text-center">
						Batteries
					</div>
				</>
			)}
			{type === 'calendar' && (
				<>
					<div className="w-full flex-1 p-3.5 rounded-[22px] bg-white/80 dark:bg-[#1c1c1e]/80 backdrop-blur-2xl border border-white/40 dark:border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.18),inset_0_1px_1px_rgba(255,255,255,0.25)] flex flex-col justify-between">
						<div className="text-xs font-bold tracking-wider text-ios-red uppercase">
							{calendarDate.weekday}
						</div>
						<div className="text-5xl font-semibold leading-none text-gray-900 dark:text-white tabular-nums">
							{calendarDate.day}
						</div>
					</div>
					<div className="text-xs font-medium text-white drop-shadow-md mt-1.5 text-center">
						Calendar
					</div>
				</>
			)}
			{type === 'weather' && (
				<>
					<div className="w-full flex-1 p-3.5 rounded-[22px] bg-white/18 dark:bg-black/30 backdrop-blur-2xl border border-white/25 dark:border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.18),inset_0_1px_1px_rgba(255,255,255,0.25)] flex flex-col justify-between text-white">
						<div className="text-3xl font-semibold tabular-nums drop-shadow-sm">72°</div>
						<div className="text-sm font-medium text-white/85">Sunny</div>
					</div>
					<div className="text-xs font-medium text-white drop-shadow-md mt-1.5 text-center">
						Weather
					</div>
				</>
			)}
		</div>
	);
}

export default memo(Widget);
