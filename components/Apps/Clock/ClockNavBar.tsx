'use client';

import { Plus } from 'lucide-react';

interface ClockNavBarProps {
	activeTab: 'world' | 'alarms' | 'stopwatch' | 'timers';
	isEditingCities: boolean;
	isEditingAlarms: boolean;
	alarmsCount: number;
	onToggleEditCities: () => void;
	onOpenCityPicker: () => void;
	onToggleEditAlarms: () => void;
	onOpenAddAlarm: () => void;
	theme: {
		header: string;
		text: string;
	};
}

export default function ClockNavBar({
	activeTab,
	isEditingCities,
	isEditingAlarms,
	alarmsCount,
	onToggleEditCities,
	onOpenCityPicker,
	onToggleEditAlarms,
	onOpenAddAlarm,
	theme,
}: ClockNavBarProps) {
	return (
		<div
			className={`@xl:hidden px-4 pt-3 pb-2 z-10 backdrop-blur-md sticky top-0 transition-colors ${theme.header}`}
		>
			<div className="flex items-center justify-between h-9">
				{activeTab === 'world' ? (
					<>
						<button
							type="button"
							onClick={onToggleEditCities}
							className="relative text-[#ff9f0a] text-[17px] font-normal active:opacity-60 after:absolute after:-inset-y-2 after:content-['']"
							aria-label="Edit cities"
						>
							{isEditingCities ? 'Done' : 'Edit'}
						</button>
						<button
							type="button"
							onClick={onOpenCityPicker}
							className="ios-glass-circle-dark w-8 h-8 rounded-full flex items-center justify-center text-[#ff9f0a] active:scale-90 transition-transform"
							aria-label="Add city"
						>
							<Plus aria-hidden="true" size={18} strokeWidth={2.3} />
						</button>
					</>
				) : activeTab === 'alarms' ? (
					<>
						<button
							type="button"
							onClick={onToggleEditAlarms}
							disabled={alarmsCount === 0}
							className="relative text-[#ff9f0a] text-[17px] font-normal disabled:opacity-0 active:opacity-60 after:absolute after:-inset-y-2 after:content-['']"
							aria-label={isEditingAlarms ? 'Done editing alarms' : 'Edit alarms'}
						>
							{isEditingAlarms ? 'Done' : 'Edit'}
						</button>
						<button
							type="button"
							onClick={onOpenAddAlarm}
							className="ios-glass-circle-dark w-8 h-8 rounded-full flex items-center justify-center text-[#ff9f0a] active:scale-90 transition-transform"
							aria-label="Add alarm"
						>
							<Plus aria-hidden="true" size={18} strokeWidth={2.3} />
						</button>
					</>
				) : (
					<span aria-hidden="true" />
				)}
			</div>
			<h1 className={`${theme.text} text-ios-large-title`}>
				{activeTab === 'world'
					? 'World Clock'
					: activeTab === 'alarms'
						? 'Alarms'
						: activeTab === 'stopwatch'
							? 'Stopwatch'
							: 'Timers'}
			</h1>
		</div>
	);
}
