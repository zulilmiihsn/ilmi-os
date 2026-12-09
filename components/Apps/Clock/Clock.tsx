'use client';

import { memo } from 'react';
import { AlertCircle, Plus, X } from 'lucide-react';
import { triggerHaptic } from '@/utils/haptic';
import ClockWorldTab from './ClockWorldTab';
import ClockAlarmsTab from './ClockAlarmsTab';
import ClockStopwatchTab from './ClockStopwatchTab';
import ClockTimerTab from './ClockTimerTab';
import ClockTabBar from './ClockTabBar';
import ClockNavBar from './ClockNavBar';
import CityPickerModal from './CityPickerModal';
import { useClockState } from './useClockState';

const DESKTOP_TABS: { id: 'world' | 'alarms' | 'stopwatch' | 'timers'; label: string }[] = [
	{ id: 'world', label: 'World Clock' },
	{ id: 'alarms', label: 'Alarms' },
	{ id: 'stopwatch', label: 'Stopwatch' },
	{ id: 'timers', label: 'Timers' },
];

function Clock() {
	const state = useClockState();
	const { darkMode } = state;

	return (
		<div className="clock-app @container w-full h-full overflow-hidden font-sans">
			<div
				className={`relative w-full h-full flex flex-col overflow-hidden transition-colors duration-300 ${state.theme.bg} ${state.theme.text}`}
			>
				{/* macOS Desktop Top Segmented Toolbar */}
				<div
					className={`hidden @xl:flex h-[50px] shrink-0 items-center justify-between px-4 border-b select-none transition-colors ${
						darkMode ? 'bg-[#252527]/95 border-white/10' : 'bg-[#f5f5f7]/95 border-black/10'
					}`}
				>
					<div className="w-20 flex items-center justify-start">
						{state.activeTab === 'world' && (
							<button
								type="button"
								onClick={() => state.setIsEditingCities(prev => !prev)}
								className="px-2.5 py-1 rounded-md text-[13px] font-medium text-[#ff9f0a] hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-[0.98]"
								aria-label="Edit cities"
							>
								{state.isEditingCities ? 'Done' : 'Edit'}
							</button>
						)}
						{state.activeTab === 'alarms' && (
							<button
								type="button"
								onClick={() => {
									state.setIsEditingAlarms(prev => !prev);
									state.setDeletableAlarmId(null);
								}}
								disabled={state.alarms.length === 0}
								className="px-2.5 py-1 rounded-md text-[13px] font-medium text-[#ff9f0a] hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-[0.98] disabled:opacity-0 disabled:pointer-events-none"
								aria-label={state.isEditingAlarms ? 'Done editing alarms' : 'Edit alarms'}
							>
								{state.isEditingAlarms ? 'Done' : 'Edit'}
							</button>
						)}
					</div>

					<div
						role="tablist"
						aria-label="Clock sections"
						className={`relative inline-grid grid-cols-4 items-center h-[30px] p-[3px] rounded-[9px] border ${
							darkMode ? 'bg-white/[0.06] border-white/10' : 'bg-black/[0.05] border-black/8'
						}`}
					>
						<span
							aria-hidden="true"
							className={`pointer-events-none absolute top-[3px] bottom-[3px] left-[3px] w-[calc((100%-6px)/4)] rounded-[6px] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
								darkMode ? 'bg-white/[0.14]' : 'bg-white'
							}`}
							style={{
								transform: `translate3d(${
									Math.max(
										0,
										DESKTOP_TABS.findIndex(t => t.id === state.activeTab)
									) * 100
								}%, 0, 0)`,
							}}
						/>
						{DESKTOP_TABS.map(tab => {
							const isActive = state.activeTab === tab.id;
							return (
								<button
									key={tab.id}
									type="button"
									role="tab"
									aria-selected={isActive}
									aria-label={tab.label}
									onClick={() => {
										triggerHaptic('light');
										state.handleTabChange(tab.id);
									}}
									className={`relative z-10 h-full px-3.5 flex items-center justify-center rounded-[6px] text-[12px] leading-none font-medium transition-colors duration-200 active:scale-[0.98] whitespace-nowrap ${
										isActive
											? 'text-[#ff9f0a]'
											: darkMode
												? 'text-gray-300 hover:text-white'
												: 'text-gray-600 hover:text-gray-900'
									}`}
								>
									{tab.label}
								</button>
							);
						})}
					</div>

					<div className="w-20 flex items-center justify-end">
						{state.activeTab === 'world' && (
							<button
								type="button"
								onClick={() => state.setShowCityPicker(true)}
								className="w-7 h-7 rounded-md flex items-center justify-center text-[#ff9f0a] hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-[0.98]"
								aria-label="Add city"
							>
								<Plus aria-hidden="true" size={16} strokeWidth={2.2} />
							</button>
						)}
						{state.activeTab === 'alarms' && (
							<button
								type="button"
								onClick={() => {
									state.setIsEditingAlarms(false);
									state.setShowAddAlarm(true);
								}}
								className="w-7 h-7 rounded-md flex items-center justify-center text-[#ff9f0a] hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-[0.98]"
								aria-label="Add alarm"
							>
								<Plus aria-hidden="true" size={16} strokeWidth={2.2} />
							</button>
						)}
					</div>
				</div>

				<ClockNavBar
					activeTab={state.activeTab}
					isEditingCities={state.isEditingCities}
					isEditingAlarms={state.isEditingAlarms}
					alarmsCount={state.alarms.length}
					onToggleEditCities={() => state.setIsEditingCities(prev => !prev)}
					onOpenCityPicker={() => state.setShowCityPicker(true)}
					onToggleEditAlarms={() => {
						state.setIsEditingAlarms(prev => !prev);
						state.setDeletableAlarmId(null);
					}}
					onOpenAddAlarm={() => {
						state.setIsEditingAlarms(false);
						state.setShowAddAlarm(true);
					}}
					theme={state.theme}
				/>

				{state.persistError && (
					<div
						role="alert"
						className="shrink-0 px-4 py-2 border-b border-red-500/25 bg-red-500/15 text-red-300 @xl:text-red-700 dark:@xl:text-red-300 text-xs flex items-center justify-between gap-2"
					>
						<div className="flex items-center gap-2 min-w-0">
							<AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
							<span className="truncate">{state.persistError}</span>
						</div>
						<button
							type="button"
							onClick={state.clearPersistError}
							aria-label="Dismiss storage alert"
							className="p-0.5 rounded hover:bg-red-500/20 transition-colors shrink-0"
						>
							<X className="w-3.5 h-3.5" aria-hidden="true" />
						</button>
					</div>
				)}

				<div
					className="flex-1 overflow-y-auto overflow-x-hidden pb-28 @xl:pb-6"
					onScroll={() => state.setDeletableAlarmId(null)}
				>
					{state.activeTab === 'world' && (
						<ClockWorldTab
							cityTimes={state.cityTimes}
							theme={state.theme}
							isEditingCities={state.isEditingCities}
							onRemoveCity={state.handleRemoveCity}
						/>
					)}

					{state.activeTab === 'alarms' && (
						<ClockAlarmsTab
							alarms={state.alarms}
							isEditingAlarms={state.isEditingAlarms}
							showAddAlarm={state.showAddAlarm}
							deletableAlarmId={state.deletableAlarmId}
							deletingAlarmId={state.deletingAlarmId}
							onToggleAlarm={state.handleToggleAlarm}
							onDeleteAlarm={state.handleDeleteAlarm}
							onAddAlarm={state.handleAddAlarm}
							onCloseAddAlarm={() => state.setShowAddAlarm(false)}
							onPressStart={state.handlePressStart}
							onPressEnd={state.handlePressEnd}
							onClearDeletable={() => state.setDeletableAlarmId(null)}
							theme={state.theme}
						/>
					)}

					{state.activeTab === 'stopwatch' && (
						<ClockStopwatchTab
							stopwatchTime={state.stopwatchTime}
							stopwatchRunning={state.stopwatchRunning}
							lapTimes={state.lapTimes}
							resetKey={state.resetKey}
							formatStopwatchTime={state.formatStopwatchTime}
							onStartStop={state.handleStopwatchStartStop}
							onReset={state.handleStopwatchReset}
							onLap={state.handleLap}
							theme={state.theme}
						/>
					)}

					{state.activeTab === 'timers' && (
						<ClockTimerTab
							timerHours={state.timerHours}
							timerMinutes={state.timerMinutes}
							timerSeconds={state.timerSeconds}
							timerRunning={state.timerRunning}
							timerRemaining={state.timerRemaining}
							timerTotalMs={state.timerTotalMs}
							timerCompleted={state.timerCompleted}
							resetKey={state.resetKey}
							formatTimerTime={state.formatTimerTime}
							onHoursChange={state.setTimerHours}
							onMinutesChange={state.setTimerMinutes}
							onSecondsChange={state.setTimerSeconds}
							onStart={state.handleTimerStart}
							onReset={state.handleTimerReset}
							onDismissCompleted={() => state.setTimerCompleted(false)}
							theme={state.theme}
						/>
					)}
				</div>

				<ClockTabBar activeTab={state.activeTab} onTabChange={state.handleTabChange} />

				<CityPickerModal
					isOpen={state.showCityPicker}
					availableChoices={state.availableChoices}
					darkMode={darkMode}
					onClose={() => state.setShowCityPicker(false)}
					onAddCity={state.handleAddCity}
				/>
			</div>
		</div>
	);
}

export default memo(Clock);
