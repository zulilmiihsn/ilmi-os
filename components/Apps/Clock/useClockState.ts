import { useState, useEffect, useMemo, useCallback, useRef, type SetStateAction } from 'react';
import { generateId } from '../../../utils/id';
import { TIMING } from '../../../constants';
import { useTheme } from '../../../utils/hooks';
import { useNotificationsStore } from '../../../stores/notifications';
import {
	Alarm,
	CITY_CHOICES,
	CityTime,
	INITIAL_CITIES,
	LapTime,
	computeCityTimes,
	zoneOffsetHours,
} from './clockUtils';
import {
	clampTimerDuration,
	loadClockAlarmsResult,
	loadClockCitiesResult,
	loadClockTimerResult,
	saveClockAlarms,
	saveClockCities,
	saveClockTimer,
	toCityTimes,
	toPersistedCities,
	type TimerDuration,
} from './clockStorage';

export function useClockState() {
	const { isDarkMode: darkMode } = useTheme();

	const [currentTime, setCurrentTime] = useState(new Date());
	const [activeTab, setActiveTab] = useState<'world' | 'alarms' | 'stopwatch' | 'timers'>('world');
	const [cities, setCitiesState] = useState<CityTime[]>(INITIAL_CITIES);
	const citiesRef = useRef<CityTime[]>(INITIAL_CITIES);
	const [isEditingCities, setIsEditingCities] = useState(false);
	const [showCityPicker, setShowCityPicker] = useState(false);

	const [alarms, setAlarmsState] = useState<Alarm[]>([]);
	const alarmsRef = useRef<Alarm[]>([]);
	const [isEditingAlarms, setIsEditingAlarms] = useState(false);
	const [showAddAlarm, setShowAddAlarm] = useState(false);
	const [stopwatchTime, setStopwatchTime] = useState(0);
	const [stopwatchRunning, setStopwatchRunning] = useState(false);
	const [lapTimes, setLapTimes] = useState<LapTime[]>([]);

	const [timerHours, setTimerHoursState] = useState(0);
	const [timerMinutes, setTimerMinutesState] = useState(0);
	const [timerSeconds, setTimerSecondsState] = useState(0);
	const timerDurationRef = useRef<TimerDuration>({ hours: 0, minutes: 0, seconds: 0 });
	const [timerRunning, setTimerRunning] = useState(false);
	const [timerRemaining, setTimerRemaining] = useState(0);
	const [timerTotalMs, setTimerTotalMs] = useState(0);
	const [timerCompleted, setTimerCompleted] = useState(false);
	const [persistError, setPersistError] = useState<string | null>(null);

	const triggeredAlarmsRef = useRef<Map<string, string>>(new Map());

	const clearPersistError = useCallback(() => {
		setPersistError(null);
	}, []);

	const reportSaveResult = useCallback((ok: boolean, label: string) => {
		if (!ok) {
			setPersistError(
				`Could not save ${label}. Browser storage may be full or unavailable.`
			);
		} else {
			setPersistError(null);
		}
	}, []);

	// Hydrate persisted clock state on client mount to avoid SSR mismatch.
	useEffect(() => {
		const citiesResult = loadClockCitiesResult();
		if (citiesResult.status === 'valid') {
			const hydratedCities = toCityTimes(citiesResult.data);
			citiesRef.current = hydratedCities;
			setCitiesState(hydratedCities);
		}

		const alarmsResult = loadClockAlarmsResult();
		if (alarmsResult.status === 'valid') {
			alarmsRef.current = alarmsResult.data;
			setAlarmsState(alarmsResult.data);
		}

		const timerResult = loadClockTimerResult();
		if (timerResult.status === 'valid') {
			timerDurationRef.current = timerResult.data;
			setTimerHoursState(timerResult.data.hours);
			setTimerMinutesState(timerResult.data.minutes);
			setTimerSecondsState(timerResult.data.seconds);
		}

		if (
			citiesResult.status === 'corrupted' ||
			alarmsResult.status === 'corrupted' ||
			timerResult.status === 'corrupted'
		) {
			setPersistError(
				'Stored clock data is corrupted. Changes cannot be saved until storage is cleared.'
			);
		}
	}, []);

	const setAlarms = useCallback(
		(action: SetStateAction<Alarm[]>) => {
			const next = typeof action === 'function' ? action(alarmsRef.current) : action;
			alarmsRef.current = next;
			setAlarmsState(next);
			reportSaveResult(saveClockAlarms(next), 'alarms');
		},
		[reportSaveResult]
	);

	const updateTimerField = useCallback(
		(field: keyof TimerDuration, action: SetStateAction<number>) => {
			const prev = timerDurationRef.current[field];
			const rawNext = typeof action === 'function' ? action(prev) : action;
			const nextDuration = clampTimerDuration({
				...timerDurationRef.current,
				[field]: rawNext,
			});
			timerDurationRef.current = nextDuration;
			setTimerHoursState(nextDuration.hours);
			setTimerMinutesState(nextDuration.minutes);
			setTimerSecondsState(nextDuration.seconds);
			reportSaveResult(saveClockTimer(nextDuration), 'timer');
		},
		[reportSaveResult]
	);

	const setTimerHours = useCallback(
		(action: SetStateAction<number>) => updateTimerField('hours', action),
		[updateTimerField]
	);

	const setTimerMinutes = useCallback(
		(action: SetStateAction<number>) => updateTimerField('minutes', action),
		[updateTimerField]
	);

	const setTimerSeconds = useCallback(
		(action: SetStateAction<number>) => updateTimerField('seconds', action),
		[updateTimerField]
	);

	useEffect(() => {
		const interval = setInterval(() => {
			setCurrentTime(new Date());
		}, TIMING.CLOCK_UPDATE_INTERVAL);
		return () => clearInterval(interval);
	}, []);

	// Ring enabled alarms when wall clock matches HH:MM (once per minute per alarm)
	useEffect(() => {
		if (alarms.length === 0) return;
		const hh = currentTime.getHours().toString().padStart(2, '0');
		const mm = currentTime.getMinutes().toString().padStart(2, '0');
		const hhmm = `${hh}:${mm}`;
		const minuteKey = `${currentTime.getFullYear()}-${currentTime.getMonth()}-${currentTime.getDate()} ${hhmm}`;

		for (const alarm of alarms) {
			if (!alarm.enabled || alarm.time !== hhmm) continue;
			if (triggeredAlarmsRef.current.get(alarm.id) === minuteKey) continue;
			triggeredAlarmsRef.current.set(alarm.id, minuteKey);
			useNotificationsStore.getState().addNotification({
				appId: 'clock',
				appName: 'Clock',
				appIcon: '/media/Clock.webp',
				title: alarm.label || 'Alarm',
				message: `Alarm ringing (${alarm.time})`,
				time: 'now',
				unread: true,
			});
			if (typeof navigator !== 'undefined' && navigator.vibrate) {
				navigator.vibrate([120, 80, 120]);
			}
		}
	}, [currentTime, alarms]);

	// Elapsed-time sources: intervals only refresh the display, so background
	// throttling cannot silently lose time.
	const stopwatchAnchorRef = useRef(0);
	const timerDeadlineRef = useRef(0);

	useEffect(() => {
		let interval: ReturnType<typeof setInterval> | undefined;
		if (stopwatchRunning) {
			stopwatchAnchorRef.current = Date.now() - stopwatchTime;
			interval = setInterval(() => {
				setStopwatchTime(Date.now() - stopwatchAnchorRef.current);
			}, TIMING.STOPWATCH_INTERVAL);
		}
		return () => clearInterval(interval);
		// stopwatchTime is intentionally read once per run to anchor elapsed time.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [stopwatchRunning]);

	useEffect(() => {
		let interval: ReturnType<typeof setInterval> | undefined;
		if (timerRunning && timerRemaining > 0) {
			timerDeadlineRef.current = Date.now() + timerRemaining;
			interval = setInterval(() => {
				const remaining = timerDeadlineRef.current - Date.now();
				if (remaining <= 0) {
					setTimerRemaining(0);
					setTimerRunning(false);
					setTimerCompleted(true);
					useNotificationsStore.getState().addNotification({
						appId: 'clock',
						appName: 'Clock',
						appIcon: '/media/Clock.webp',
						title: 'Timer Done',
						message: 'Your countdown timer has finished.',
						time: 'now',
						unread: true,
					});
				} else {
					setTimerRemaining(remaining);
				}
			}, TIMING.TIMER_INTERVAL);
		}
		return () => clearInterval(interval);
		// timerRemaining is intentionally read once when starting/resuming.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [timerRunning]);

	const cityTimes = useMemo(() => computeCityTimes(cities, currentTime), [currentTime, cities]);

	const [deletingAlarmId, setDeletingAlarmId] = useState<string | null>(null);
	const [resetKey, setResetKey] = useState(0);

	const handleTabChange = (newTab: typeof activeTab) => {
		if (activeTab === newTab) return;
		setActiveTab(newTab);
	};

	const formatStopwatchTime = useCallback((ms: number) => {
		const minutes = Math.floor(ms / 60000);
		const seconds = Math.floor((ms % 60000) / 1000);
		const centiseconds = Math.floor((ms % 1000) / 10);
		return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${centiseconds.toString().padStart(2, '0')}`;
	}, []);

	const handleStopwatchStartStop = useCallback(() => {
		setStopwatchRunning(prev => !prev);
	}, []);

	const handleStopwatchReset = useCallback(() => {
		setStopwatchTime(0);
		setStopwatchRunning(false);
		setLapTimes([]);
		setResetKey(prev => prev + 1);
	}, []);

	const handleLap = useCallback(() => {
		const firstLap = lapTimes[0];
		const lapDiff = firstLap ? stopwatchTime - firstLap.time : stopwatchTime;
		setLapTimes(prev => [{ id: generateId('lap'), time: stopwatchTime, lapDiff }, ...prev]);
	}, [stopwatchTime, lapTimes]);

	const formatTimerTime = useCallback((ms: number) => {
		const totalSeconds = Math.ceil(ms / 1000);
		const hours = Math.floor(totalSeconds / 3600);
		const minutes = Math.floor((totalSeconds % 3600) / 60);
		const seconds = totalSeconds % 60;
		if (hours > 0) {
			return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
		}
		return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
	}, []);

	const handleTimerStart = useCallback(() => {
		setTimerCompleted(false);
		if (!timerRunning && timerRemaining === 0) {
			const totalMs = (timerHours * 3600 + timerMinutes * 60 + timerSeconds) * 1000;
			if (totalMs > 0) {
				reportSaveResult(
					saveClockTimer({ hours: timerHours, minutes: timerMinutes, seconds: timerSeconds }),
					'timer'
				);
				setTimerTotalMs(totalMs);
				setTimerRemaining(totalMs);
				setTimerRunning(true);
			}
		} else {
			setTimerRunning(prev => !prev);
		}
	}, [timerRunning, timerRemaining, timerHours, timerMinutes, timerSeconds, reportSaveResult]);

	const handleTimerReset = useCallback(() => {
		setTimerRemaining(0);
		setTimerTotalMs(0);
		setTimerRunning(false);
		setTimerCompleted(false);
		setResetKey(prev => prev + 1);
	}, []);

	const handleAddCity = useCallback(
		(timezone: string) => {
			const choice = CITY_CHOICES.find(c => c.timezone === timezone);
			if (!choice) return;
			if (!citiesRef.current.some(c => c.timezone === timezone)) {
				const next = [
					...citiesRef.current,
					{ city: choice.city, timezone, offset: zoneOffsetHours(timezone) },
				];
				citiesRef.current = next;
				setCitiesState(next);
				reportSaveResult(saveClockCities(toPersistedCities(next)), 'world clocks');
			}
			setShowCityPicker(false);
		},
		[reportSaveResult]
	);

	const handleRemoveCity = useCallback(
		(city: string) => {
			const next = citiesRef.current.filter(c => c.city !== city);
			citiesRef.current = next;
			setCitiesState(next);
			reportSaveResult(saveClockCities(toPersistedCities(next)), 'world clocks');
		},
		[reportSaveResult]
	);

	const availableChoices = CITY_CHOICES.filter(
		c => !cities.some(existing => existing.timezone === c.timezone)
	);

	const handleAddAlarm = useCallback(
		(time: string, label: string) => {
			const resolvedLabel = label || 'Alarm';
			setAlarms(prev => [
				...prev,
				{ id: generateId('alarm'), time, enabled: true, label: resolvedLabel },
			]);
			useNotificationsStore.getState().addNotification({
				appId: 'clock',
				appName: 'Clock',
				appIcon: '/media/Clock.webp',
				title: 'Alarm Set',
				message: `${resolvedLabel} scheduled for ${time}.`,
				time: 'now',
				unread: true,
			});
		},
		[setAlarms]
	);

	const deleteAlarmTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

	useEffect(() => {
		if (alarms.length === 0 && isEditingAlarms) {
			setIsEditingAlarms(false);
		}
	}, [alarms.length, isEditingAlarms]);

	const handleDeleteAlarm = useCallback(
		(id: string) => {
			setDeletingAlarmId(id);
			const timer = setTimeout(() => {
				deleteAlarmTimersRef.current.delete(timer);
				setAlarms(prev => prev.filter(alarm => alarm.id !== id));
				setDeletingAlarmId(null);
			}, TIMING.ALARM_DELETE_DURATION);
			deleteAlarmTimersRef.current.add(timer);
		},
		[setAlarms]
	);

	const handleToggleAlarm = useCallback(
		(id: string) => {
			setAlarms(prev =>
				prev.map(alarm => (alarm.id === id ? { ...alarm, enabled: !alarm.enabled } : alarm))
			);
		},
		[setAlarms]
	);

	const [deletableAlarmId, setDeletableAlarmId] = useState<string | null>(null);
	const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		const deleteTimers = deleteAlarmTimersRef.current;
		return () => {
			if (longPressTimer.current) {
				clearTimeout(longPressTimer.current);
				longPressTimer.current = null;
			}
			deleteTimers.forEach(t => clearTimeout(t));
			deleteTimers.clear();
		};
	}, []);

	const handlePressStart = useCallback((id: string) => {
		if (longPressTimer.current) {
			clearTimeout(longPressTimer.current);
			longPressTimer.current = null;
		}
		longPressTimer.current = setTimeout(() => {
			setDeletableAlarmId(id);
			if (typeof navigator !== 'undefined' && navigator.vibrate) {
				navigator.vibrate(50);
			}
		}, TIMING.LONG_PRESS_DELETE_SHOW);
	}, []);

	const handlePressEnd = useCallback(() => {
		if (longPressTimer.current) {
			clearTimeout(longPressTimer.current);
			longPressTimer.current = null;
		}
	}, []);

	useEffect(() => {
		const handleClickOutside = (e: MouseEvent) => {
			const target = e.target as HTMLElement;
			if (!target.closest('.alarm-item')) {
				setDeletableAlarmId(null);
			}
		};
		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, []);

	// Mobile (< @xl) always renders authentic iOS 18 Dark Mode; desktop (@xl:) follows darkMode.
	const theme = useMemo(
		() => ({
			bg: darkMode ? 'bg-black @xl:bg-[#1e1e20]' : 'bg-black @xl:bg-white',
			text: darkMode ? 'text-white' : 'text-white @xl:text-black',
			textSecondary: darkMode
				? 'text-[#8e8e93] @xl:text-gray-400'
				: 'text-[#8e8e93] @xl:text-gray-600',
			border: darkMode
				? 'border-white/12 @xl:border-gray-800'
				: 'border-white/12 @xl:border-gray-200',
			activeItem: darkMode
				? 'active:bg-[#2c2c2e] @xl:active:bg-gray-900'
				: 'active:bg-[#2c2c2e] @xl:active:bg-gray-100',
			header: 'bg-black/88 border-white/12',
			resetBtn: darkMode
				? 'bg-[#333333] text-white @xl:bg-ios-dark-gray5 @xl:text-white'
				: 'bg-[#333333] text-white @xl:bg-ios-gray5 @xl:text-black',
			disabledBtn: darkMode
				? 'bg-[#1c1c1e] text-[#636366] @xl:bg-ios-dark-gray6 @xl:text-gray-600'
				: 'bg-[#1c1c1e] text-[#636366] @xl:bg-ios-gray6 @xl:text-gray-400',
			input: darkMode
				? 'bg-[#1c1c1e] border-white/12 text-white placeholder-[#8e8e93] [color-scheme:dark] @xl:bg-ios-dark-gray6 @xl:border-ios-dark-separator @xl:text-white'
				: 'bg-[#1c1c1e] border-white/12 text-white placeholder-[#8e8e93] [color-scheme:dark] @xl:bg-ios-gray6 @xl:border-ios-gray4 @xl:text-black @xl:placeholder-gray-400 @xl:[color-scheme:light]',
		}),
		[darkMode]
	);

	return {
		darkMode,
		activeTab,
		isEditingCities,
		setIsEditingCities,
		isEditingAlarms,
		setIsEditingAlarms,
		showAddAlarm,
		setShowAddAlarm,
		showCityPicker,
		setShowCityPicker,
		alarms,
		setAlarms,
		stopwatchTime,
		stopwatchRunning,
		lapTimes,
		timerHours,
		setTimerHours,
		timerMinutes,
		setTimerMinutes,
		timerSeconds,
		setTimerSeconds,
		timerRunning,
		timerRemaining,
		timerTotalMs,
		timerCompleted,
		setTimerCompleted,
		persistError,
		clearPersistError,
		cityTimes,
		deletingAlarmId,
		resetKey,
		deletableAlarmId,
		setDeletableAlarmId,
		availableChoices,
		theme,
		handleTabChange,
		formatStopwatchTime,
		handleStopwatchStartStop,
		handleStopwatchReset,
		handleLap,
		formatTimerTime,
		handleTimerStart,
		handleTimerReset,
		handleAddCity,
		handleRemoveCity,
		handleAddAlarm,
		handleDeleteAlarm,
		handleToggleAlarm,
		handlePressStart,
		handlePressEnd,
	};
}
