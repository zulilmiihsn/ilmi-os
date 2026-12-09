'use client';

import { useEffect, useState } from 'react';
import { Lock, Wifi } from 'lucide-react';
import { useControlCenterStore } from '@/stores/controlCenter';

interface BatteryPopoverProps {
	isOpen: boolean;
	anchorRight: number;
	batteryLevel: number;
	batteryCharging: boolean;
	onClose: () => void;
}

export function BatteryPopover({
	isOpen,
	anchorRight,
	batteryLevel,
	batteryCharging,
	onClose,
}: BatteryPopoverProps) {
	const lowPowerMode = useControlCenterStore(state => state.lowPowerMode);
	const toggleLowPowerMode = useControlCenterStore(state => state.toggleLowPowerMode);

	useEffect(() => {
		if (!isOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [isOpen, onClose]);

	const openSettings = () => {
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'settings' }));
		onClose();
	};

	return (
		<div
			data-menubar-popover="true"
			role={isOpen ? 'dialog' : undefined}
			aria-label={isOpen ? 'Battery' : undefined}
			aria-hidden={!isOpen}
			onMouseDown={e => e.stopPropagation()}
			style={{
				right: `${anchorRight}px`,
				opacity: isOpen ? 1 : 0,
				transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -6px, 0) scale(0.95)',
				visibility: isOpen ? 'visible' : 'hidden',
				pointerEvents: isOpen ? 'auto' : 'none',
				transition:
					'opacity 170ms cubic-bezier(0.22, 1, 0.36, 1), transform 200ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
					(isOpen ? '0s' : '200ms'),
			}}
			className="fixed top-[34px] w-[270px] rounded-2xl bg-white/70 dark:bg-[#1e1e20]/72 text-gray-900 dark:text-gray-100 border border-black/10 dark:border-white/15 backdrop-blur-2xl saturate-150 shadow-[0_18px_48px_rgba(0,0,0,0.24)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] p-3 z-[9999] origin-top-right select-none"
		>
			<div className="flex items-center justify-between">
				<span className="text-[13px] font-semibold">Battery</span>
				<span className="text-[13px] font-medium text-gray-500 dark:text-gray-400 tabular-nums">
					{Math.round(batteryLevel)}%
				</span>
			</div>
			<div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
				Power Source: {batteryCharging ? 'Power Adapter' : 'Battery'}
			</div>

			<div className="h-[1px] bg-black/10 dark:bg-white/10 my-2.5" />

			<div className="flex items-center justify-between py-0.5">
				<span className="text-[12.5px] font-medium">Low Power Mode</span>
				<button
					type="button"
					tabIndex={isOpen ? 0 : -1}
					role="switch"
					aria-checked={lowPowerMode}
					aria-label="Toggle Low Power Mode"
					onClick={toggleLowPowerMode}
					className={`w-[32px] h-[18px] rounded-full p-[2px] transition-colors duration-200 cursor-pointer border-0 flex items-center ${
						lowPowerMode ? 'bg-[#ffcc00]' : 'bg-black/20 dark:bg-white/25'
					}`}
				>
					<span
						className={`block w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
							lowPowerMode ? 'translate-x-[14px]' : 'translate-x-0'
						}`}
					/>
				</button>
			</div>

			<div className="h-[1px] bg-black/10 dark:bg-white/10 my-2.5" />

			<button
				type="button"
				tabIndex={isOpen ? 0 : -1}
				onClick={openSettings}
				className="w-full text-left px-2 py-1 -mx-2 rounded-[6px] text-[12.5px] hover:bg-ios-blue hover:text-white transition-colors cursor-default"
			>
				Battery Settings...
			</button>
		</div>
	);
}

const OTHER_NETWORKS = ['CoffeeShop_5G', 'Studio_Guest'] as const;

interface WifiPopoverProps {
	isOpen: boolean;
	anchorRight: number;
	onClose: () => void;
}

export function WifiPopover({ isOpen, anchorRight, onClose }: WifiPopoverProps) {
	const wifiEnabled = useControlCenterStore(state => state.wifi);
	const toggleWifi = useControlCenterStore(state => state.toggleWifi);
	const [activeNetwork, setActiveNetwork] = useState<string>('iLmi Home 5G');

	useEffect(() => {
		if (!isOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [isOpen, onClose]);

	const openSettings = () => {
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'settings' }));
		onClose();
	};

	const availableOthers = ['iLmi Home 5G', ...OTHER_NETWORKS].filter(n => n !== activeNetwork);

	return (
		<div
			data-menubar-popover="true"
			role={isOpen ? 'dialog' : undefined}
			aria-label={isOpen ? 'Wi-Fi' : undefined}
			aria-hidden={!isOpen}
			onMouseDown={e => e.stopPropagation()}
			style={{
				right: `${anchorRight}px`,
				opacity: isOpen ? 1 : 0,
				transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -6px, 0) scale(0.95)',
				visibility: isOpen ? 'visible' : 'hidden',
				pointerEvents: isOpen ? 'auto' : 'none',
				transition:
					'opacity 170ms cubic-bezier(0.22, 1, 0.36, 1), transform 200ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
					(isOpen ? '0s' : '200ms'),
			}}
			className="fixed top-[34px] w-[280px] rounded-2xl bg-white/70 dark:bg-[#1e1e20]/72 text-gray-900 dark:text-gray-100 border border-black/10 dark:border-white/15 backdrop-blur-2xl saturate-150 shadow-[0_18px_48px_rgba(0,0,0,0.24)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] p-3 z-[9999] origin-top-right select-none"
		>
			<div className="flex items-center justify-between">
				<span className="text-[13px] font-semibold">Wi-Fi</span>
				<button
					type="button"
					tabIndex={isOpen ? 0 : -1}
					role="switch"
					aria-checked={wifiEnabled}
					aria-label="Toggle Wi-Fi"
					onClick={toggleWifi}
					className={`w-[32px] h-[18px] rounded-full p-[2px] transition-colors duration-200 cursor-pointer border-0 flex items-center ${
						wifiEnabled ? 'bg-ios-blue' : 'bg-black/20 dark:bg-white/25'
					}`}
				>
					<span
						className={`block w-[14px] h-[14px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
							wifiEnabled ? 'translate-x-[14px]' : 'translate-x-0'
						}`}
					/>
				</button>
			</div>

			<div className="h-[1px] bg-black/10 dark:bg-white/10 my-2.5" />

			{wifiEnabled ? (
				<>
					<div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1.5">
						Known Network
					</div>
					<div className="flex items-center justify-between px-1.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10">
						<div className="flex items-center gap-2.5 min-w-0">
							<span className="w-6 h-6 rounded-full bg-ios-blue text-white flex items-center justify-center shrink-0">
								<Wifi aria-hidden="true" size={13} />
							</span>
							<span className="text-[12.5px] font-medium truncate">{activeNetwork}</span>
						</div>
						<Lock
							aria-hidden="true"
							size={11}
							className="text-gray-500 dark:text-gray-400 shrink-0"
						/>
					</div>

					<div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mt-2.5 mb-1">
						Other Networks
					</div>
					<div className="space-y-0.5">
						{availableOthers.map(net => (
							<button
								key={net}
								type="button"
								tabIndex={isOpen ? 0 : -1}
								onClick={() => setActiveNetwork(net)}
								className="w-full flex items-center justify-between px-1.5 py-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-default"
							>
								<div className="flex items-center gap-2.5 min-w-0">
									<span className="w-6 h-6 rounded-full bg-black/10 dark:bg-white/15 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0">
										<Wifi aria-hidden="true" size={13} />
									</span>
									<span className="text-[12.5px] truncate">{net}</span>
								</div>
								<Lock
									aria-hidden="true"
									size={11}
									className="text-gray-500 dark:text-gray-400 shrink-0"
								/>
							</button>
						))}
					</div>
				</>
			) : (
				<div className="py-3 text-center text-[12px] text-gray-500 dark:text-gray-400">
					Wi-Fi is turned off
				</div>
			)}

			<div className="h-[1px] bg-black/10 dark:bg-white/10 my-2.5" />

			<button
				type="button"
				tabIndex={isOpen ? 0 : -1}
				onClick={openSettings}
				className="w-full text-left px-2 py-1 -mx-2 rounded-[6px] text-[12.5px] hover:bg-ios-blue hover:text-white transition-colors cursor-default"
			>
				Wi-Fi Settings...
			</button>
		</div>
	);
}
