'use client';

import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, memo } from 'react';
import { useSettingsStore } from '@/stores/settings';
import { useNotificationsStore } from '@/stores/notifications';
import { appStorage } from '@/utils/storage';
import { triggerHaptic } from '@/utils/haptic';
import {
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	Inbox,
	Plus,
	Search,
	Trash2,
	X,
} from 'lucide-react';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import {
	CALENDAR_STORAGE_KEY,
	type CalendarEvent,
	MONTH_NAMES,
	formatDateStr,
	getDefaultCalendarEvents,
	isHolidayEvent,
	resolveInitialCalendarEvents,
} from './calendarUtils';
import { DesktopMonthGrid, Month } from './CalendarGrid';
import { AddEventSheet } from './AddEventSheet';
import { CalendarsSheet, InboxSheet } from './CalendarBottomSheets';

function Calendar() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
	const [displayMonth, setDisplayMonth] = useState<{ year: number; month: number }>(() => {
		const now = new Date();
		return { year: now.getFullYear(), month: now.getMonth() };
	});
	const scrollRef = useRef<HTMLDivElement>(null);
	const todayRef = useRef<HTMLDivElement | null>(null);
	const currentMonthRef = useRef<HTMLDivElement | null>(null);

	const months = useMemo(() => {
		const result = [];
		const currentYear = new Date().getFullYear();

		for (let y = currentYear - 1; y <= currentYear + 1; y++) {
			for (let m = 0; m < 12; m++) {
				result.push({
					year: y,
					month: m,
					// m is always 0-11 and MONTH_NAMES has exactly 12 entries.
					name: MONTH_NAMES[m] ?? '',
				});
			}
		}
		return result;
	}, []);

	const handleSelectDate = (date: Date) => {
		setSelectedDate(date);
		setDisplayMonth({ year: date.getFullYear(), month: date.getMonth() });
	};

	const handlePrevMonth = () => {
		triggerHaptic('light');
		setDisplayMonth(prev =>
			prev.month === 0
				? { year: prev.year - 1, month: 11 }
				: { year: prev.year, month: prev.month - 1 }
		);
	};

	const handleNextMonth = () => {
		triggerHaptic('light');
		setDisplayMonth(prev =>
			prev.month === 11
				? { year: prev.year + 1, month: 0 }
				: { year: prev.year, month: prev.month + 1 }
		);
	};

	const scrollToToday = () => {
		triggerHaptic('medium');
		const now = new Date();
		setSelectedDate(now);
		setDisplayMonth({ year: now.getFullYear(), month: now.getMonth() });
		if (currentMonthRef.current) {
			currentMonthRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
		} else if (todayRef.current) {
			todayRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
		}
	};

	useLayoutEffect(() => {
		if (currentMonthRef.current) {
			currentMonthRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
		} else if (todayRef.current) {
			todayRef.current.scrollIntoView({ behavior: 'auto', block: 'center' });
		}
	}, []);

	const [events, setEvents] = useState<CalendarEvent[]>(() => getDefaultCalendarEvents());
	const [mounted, setMounted] = useState(false);
	const [saveFailed, setSaveFailed] = useState(false);
	const [storageCorrupted, setStorageCorrupted] = useState(false);
	const [addEventError, setAddEventError] = useState<string | null>(null);
	const [deleteEventError, setDeleteEventError] = useState<string | null>(null);
	const skipInitialSave = useRef(false);
	const storageCorruptedRef = useRef(false);

	useEffect(() => {
		const stored = appStorage.load<unknown>(CALENDAR_STORAGE_KEY, null);
		let destinationPresent = false;
		try {
			destinationPresent = window.localStorage.getItem(CALENDAR_STORAGE_KEY) !== null;
		} catch {
			destinationPresent = false;
		}
		const resolved = resolveInitialCalendarEvents(stored, destinationPresent);
		setEvents(resolved.events);
		skipInitialSave.current = resolved.skipInitialSave;
		storageCorruptedRef.current = resolved.storageCorrupted;
		setStorageCorrupted(resolved.storageCorrupted);
		setMounted(true);
	}, []);

	useEffect(() => {
		if (!mounted) return;
		if (storageCorruptedRef.current) {
			if (skipInitialSave.current) {
				skipInitialSave.current = false;
				return;
			}
			setSaveFailed(true);
			return;
		}
		if (skipInitialSave.current) {
			skipInitialSave.current = false;
			return;
		}
		setSaveFailed(!appStorage.save(CALENDAR_STORAGE_KEY, events));
	}, [events, mounted]);

	// Cross-tab live sync via native storage events
	useEffect(() => {
		if (!mounted) return;
		const handleStorage = (event: StorageEvent) => {
			if (event.key !== null && event.key !== CALENDAR_STORAGE_KEY) return;
			let destinationPresent = false;
			try {
				destinationPresent = window.localStorage.getItem(CALENDAR_STORAGE_KEY) !== null;
			} catch {
				return;
			}
			const stored = appStorage.load<unknown>(CALENDAR_STORAGE_KEY, null);
			const resolved = resolveInitialCalendarEvents(stored, destinationPresent);
			skipInitialSave.current = true;
			storageCorruptedRef.current = resolved.storageCorrupted;
			setStorageCorrupted(resolved.storageCorrupted);
			if (!resolved.storageCorrupted) {
				setSaveFailed(false);
				setDeleteEventError(null);
			}
			setEvents([...resolved.events]);
		};
		window.addEventListener('storage', handleStorage);
		return () => window.removeEventListener('storage', handleStorage);
	}, [mounted]);

	const [showSearch, setShowSearch] = useState(false);
	const [searchQuery, setSearchQuery] = useState('');
	const [searchMiss, setSearchMiss] = useState(false);
	const [showAddSheet, setShowAddSheet] = useState(false);
	const [showCalendars, setShowCalendars] = useState(false);
	const [showInbox, setShowInbox] = useState(false);
	const [showHolidays, setShowHolidays] = useState(true);
	const [showPersonal, setShowPersonal] = useState(true);
	const [newTitle, setNewTitle] = useState('');
	const sheetRef = useRef<HTMLDivElement>(null);
	useRestoreFocus(showAddSheet, sheetRef);
	useFocusTrap(showAddSheet, sheetRef);

	const visibleEvents = useMemo(() => {
		return events.filter(ev => (isHolidayEvent(ev) ? showHolidays : showPersonal));
	}, [events, showHolidays, showPersonal]);

	const selectedDateIso = formatDateStr(selectedDate);
	const selectedDayEvents = useMemo(
		() => visibleEvents.filter(ev => ev.date === selectedDateIso),
		[visibleEvents, selectedDateIso]
	);

	const scrollToDate = (iso: string) => {
		const nextDate = new Date(`${iso}T12:00:00`);
		setSelectedDate(nextDate);
		setDisplayMonth({ year: nextDate.getFullYear(), month: nextDate.getMonth() });
		requestAnimationFrame(() => {
			scrollRef.current
				?.querySelector(`[data-date="${iso}"]`)
				?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		});
	};

	const jumpToEvent = (query: string) => {
		const q = query.trim().toLowerCase();
		if (!q) return;
		const hit = events.find(e => e.title.toLowerCase().includes(q));
		if (!hit) {
			setSearchMiss(true);
			return;
		}
		setSearchMiss(false);
		scrollToDate(hit.date);
	};

	const handleAddEvent = () => {
		const title = newTitle.trim();
		if (!title) return;
		if (storageCorruptedRef.current) {
			setSaveFailed(true);
			setAddEventError(
				'Stored calendar data is corrupted. Could not save event so existing data is preserved.'
			);
			return;
		}
		const iso = formatDateStr(selectedDate);
		const nextEvents = events.some(e => e.date === iso && e.title === title)
			? events
			: [...events, { date: iso, title }];
		if (!appStorage.save(CALENDAR_STORAGE_KEY, nextEvents)) {
			setSaveFailed(true);
			setAddEventError(
				'Could not save event. Storage may be unavailable — your draft is kept open.'
			);
			return;
		}
		setSaveFailed(false);
		setAddEventError(null);
		setDeleteEventError(null);
		skipInitialSave.current = true;
		setEvents(nextEvents);
		setNewTitle('');
		setShowAddSheet(false);
		scrollToDate(iso);
		useNotificationsStore.getState().addNotification({
			appId: 'calendar',
			appName: 'Calendar',
			appIcon: '/media/Calendar.webp',
			title: title,
			message: `Scheduled for ${selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`,
			time: 'now',
			unread: true,
		});
	};

	const handleDeleteEvent = (target: CalendarEvent) => {
		triggerHaptic('light');
		if (storageCorruptedRef.current) {
			setSaveFailed(true);
			setDeleteEventError(
				'Stored calendar data is corrupted. Could not delete event so existing data is preserved.'
			);
			return;
		}
		const nextEvents = events.filter(e => !(e.date === target.date && e.title === target.title));
		if (!appStorage.save(CALENDAR_STORAGE_KEY, nextEvents)) {
			setSaveFailed(true);
			setDeleteEventError('Could not delete event. Storage may be unavailable — event was kept.');
			return;
		}
		setSaveFailed(false);
		setDeleteEventError(null);
		skipInitialSave.current = true;
		setEvents(nextEvents);
	};

	const displayMonthName = MONTH_NAMES[displayMonth.month] ?? '';

	return (
		<div className="calendar-app @container w-full h-full overflow-hidden font-sans select-none">
			<div
				className={`relative w-full h-full flex flex-col overflow-hidden transition-colors duration-300 ${
					darkMode ? 'bg-black @xl:bg-[#1e1e20] text-white' : 'bg-[#f2f2f7] @xl:bg-white text-black'
				}`}
			>
				{(storageCorrupted || saveFailed || deleteEventError) && (
					<div
						role="alert"
						className="mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 shrink-0"
					>
						{storageCorrupted
							? 'Stored calendar data is corrupted. Showing default events in read-only mode so your saved data is not overwritten.'
							: (deleteEventError ?? 'Could not save calendar events. Storage may be unavailable.')}
					</div>
				)}

				{/* macOS Desktop Top Toolbar */}
				<div
					className={`hidden @xl:flex h-[48px] shrink-0 items-center justify-between px-4 border-b z-20 transition-colors ${
						darkMode ? 'bg-[#252527]/95 border-white/10' : 'bg-[#f5f5f7]/95 border-black/10'
					}`}
				>
					<div className="flex items-center gap-1.5">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setShowInbox(false);
								setShowCalendars(prev => !prev);
							}}
							aria-expanded={showCalendars}
							className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[13px] font-medium transition-colors active:scale-[0.98] ${
								showCalendars
									? 'bg-ios-red/15 text-ios-red'
									: darkMode
										? 'text-gray-200 hover:bg-white/10'
										: 'text-gray-700 hover:bg-black/5'
							}`}
						>
							<CalendarDays aria-hidden="true" size={14} className="text-ios-red" />
							<span>Calendars</span>
						</button>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setShowCalendars(false);
								setShowInbox(prev => !prev);
							}}
							aria-expanded={showInbox}
							className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[13px] font-medium transition-colors active:scale-[0.98] ${
								showInbox
									? 'bg-ios-red/15 text-ios-red'
									: darkMode
										? 'text-gray-200 hover:bg-white/10'
										: 'text-gray-700 hover:bg-black/5'
							}`}
						>
							<Inbox aria-hidden="true" size={14} className="text-ios-red" />
							<span>Inbox</span>
						</button>
					</div>

					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={handlePrevMonth}
							aria-label="Previous month"
							className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors active:scale-[0.98] ${
								darkMode
									? 'text-gray-300 hover:bg-white/10 hover:text-white'
									: 'text-gray-600 hover:bg-black/5 hover:text-gray-900'
							}`}
						>
							<ChevronLeft aria-hidden="true" size={16} />
						</button>
						<h1 className="text-[15px] font-semibold tracking-tight min-w-[144px] text-center">
							{displayMonthName} {displayMonth.year}
						</h1>
						<button
							type="button"
							onClick={scrollToToday}
							className={`px-2.5 py-1 rounded-md text-[12px] font-medium border transition-colors active:scale-[0.98] ${
								darkMode
									? 'bg-white/[0.06] border-white/10 text-gray-100 hover:bg-white/[0.12]'
									: 'bg-white border-black/10 text-gray-800 hover:bg-black/[0.04]'
							}`}
						>
							Today
						</button>
						<button
							type="button"
							onClick={handleNextMonth}
							aria-label="Next month"
							className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors active:scale-[0.98] ${
								darkMode
									? 'text-gray-300 hover:bg-white/10 hover:text-white'
									: 'text-gray-600 hover:bg-black/5 hover:text-gray-900'
							}`}
						>
							<ChevronRight aria-hidden="true" size={16} />
						</button>
					</div>

					<div className="flex items-center gap-1">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setSearchMiss(false);
								setShowSearch(prev => !prev);
							}}
							aria-label="Search Events"
							aria-expanded={showSearch}
							className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors active:scale-[0.98] ${
								showSearch
									? 'bg-ios-red/15 text-ios-red'
									: darkMode
										? 'text-gray-300 hover:bg-white/10 hover:text-white'
										: 'text-gray-600 hover:bg-black/5 hover:text-gray-900'
							}`}
						>
							<Search aria-hidden="true" size={15} />
						</button>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setNewTitle('');
								setShowAddSheet(true);
							}}
							aria-label="Add Event"
							className="w-7 h-7 rounded-md flex items-center justify-center text-ios-red hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-[0.98]"
						>
							<Plus aria-hidden="true" size={16} strokeWidth={2.2} />
						</button>
					</div>
				</div>

				{/* Mobile Top Header */}
				<div
					className={`@xl:hidden pt-3 px-4 pb-2 flex justify-between items-center z-20 shrink-0 ${darkMode ? 'bg-black' : 'bg-[#f2f2f7]'}`}
				>
					<button
						type="button"
						onClick={scrollToToday}
						className="relative flex items-center text-ios-red gap-0.5 -ml-1.5 active:opacity-50 transition-opacity after:absolute after:-inset-y-2.5 after:content-['']"
					>
						<ChevronLeft aria-hidden="true" size={22} strokeWidth={2.2} />
						<span className="text-[17px] font-normal tracking-tight">
							{selectedDate.getFullYear()}
						</span>
					</button>

					<div className="flex items-center gap-4 text-ios-red">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setSearchMiss(false);
								setShowSearch(prev => !prev);
							}}
							className="relative p-1 active:scale-95 transition-transform after:absolute after:-inset-2.5 after:content-['']"
							aria-label="Search Events"
							aria-expanded={showSearch}
						>
							<Search aria-hidden="true" size={18} />
						</button>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setNewTitle('');
								setShowAddSheet(true);
							}}
							className="relative p-1 active:scale-95 transition-transform after:absolute after:-inset-2.5 after:content-['']"
							aria-label="Add Event"
						>
							<Plus aria-hidden="true" size={20} />
						</button>
					</div>
				</div>

				{showSearch && (
					<div
						className={`px-4 pb-2 @xl:py-2 shrink-0 @xl:border-b ${
							darkMode
								? 'bg-black @xl:bg-[#1e1e20] @xl:border-white/10'
								: 'bg-[#f2f2f7] @xl:bg-white @xl:border-black/8'
						}`}
					>
						<div className="flex items-center h-9 @xl:h-auto rounded-[10px] @xl:rounded-lg px-2.5 @xl:px-3 @xl:py-1.5 border-0 @xl:border bg-[#767680]/12 dark:bg-[#767680]/24 @xl:bg-[#e3e3e8]/70 dark:@xl:bg-[#1c1c1e] @xl:border-black/5 dark:@xl:border-white/10 @xl:max-w-md @xl:mx-auto">
							<Search
								aria-hidden="true"
								className="w-4 h-4 @xl:w-3 @xl:h-3 text-[#3c3c43]/60 dark:text-[#ebebf5]/60 @xl:text-gray-400 mr-2 shrink-0"
							/>
							<input
								type="search"
								autoComplete="off"
								value={searchQuery}
								onChange={e => {
									setSearchQuery(e.target.value);
									setSearchMiss(false);
								}}
								onKeyDown={e => {
									if (e.key === 'Enter') jumpToEvent(searchQuery);
									if (e.key === 'Escape') setShowSearch(false);
								}}
								placeholder="Search events"
								aria-label="Search events"
								autoFocus
								className="flex-1 min-w-0 bg-transparent border-none outline-none text-[17px] @xl:text-sm leading-tight placeholder-[#3c3c43]/60 dark:placeholder-[#ebebf5]/60 @xl:placeholder-gray-400 appearance-none [&::-webkit-search-cancel-button]:hidden"
							/>
							{searchQuery && (
								<button
									type="button"
									onClick={() => {
										setSearchQuery('');
										setSearchMiss(false);
									}}
									aria-label="Clear search"
									className="relative text-[#3c3c43]/60 dark:text-[#ebebf5]/60 @xl:text-gray-400 after:absolute after:-inset-2.5 after:content-['']"
								>
									<X aria-hidden="true" className="w-4 h-4 @xl:w-3 @xl:h-3" />
								</button>
							)}
						</div>
						{searchMiss && (
							<p className="text-xs text-gray-500 dark:text-gray-400 pt-1.5 px-1 @xl:text-center">
								No events found
							</p>
						)}
					</div>
				)}

				{/* Mobile Days Header */}
				<div
					className={`@xl:hidden flex text-[11px] font-bold text-gray-500 dark:text-gray-400 py-1.5 px-3 select-none ${darkMode ? 'bg-black' : 'bg-[#f2f2f7]'}`}
				>
					<div className="flex-1 grid grid-cols-7 text-center">
						<div>M</div>
						<div>T</div>
						<div>W</div>
						<div>T</div>
						<div>F</div>
						<div>S</div>
						<div>S</div>
					</div>
				</div>

				{/* Mobile Scrollable Month List */}
				<div className="@xl:hidden flex-1 overflow-y-auto pb-4" ref={scrollRef}>
					{months.map(m => (
						<Month
							key={`${m.year}-${m.month}`}
							year={m.year}
							month={m.month}
							name={m.name}
							selectedDate={selectedDate}
							events={visibleEvents}
							onDateClick={handleSelectDate}
							setTodayRef={el => {
								todayRef.current = el;
							}}
							setCurrentMonthRef={el => {
								currentMonthRef.current = el;
							}}
							darkMode={darkMode}
						/>
					))}
				</div>

				{/* Mobile Selected Day Agenda Card */}
				<div className="@xl:hidden shrink-0 px-3 pt-2 pb-24">
					<div
						className={`rounded-2xl border px-3.5 py-2.5 shadow-xs ${
							darkMode ? 'bg-[#1c1c1e] border-white/10' : 'bg-white border-black/5'
						}`}
					>
						<div
							className={`flex items-center justify-between ${selectedDayEvents.length > 0 ? 'mb-2' : ''}`}
						>
							<h3 className="text-[13px] font-semibold text-gray-700 dark:text-gray-200">
								{selectedDate.toLocaleDateString(undefined, {
									weekday: 'short',
									month: 'short',
									day: 'numeric',
								})}
							</h3>
							<span className="text-xs text-gray-500 dark:text-gray-400">
								{selectedDayEvents.length === 0
									? 'No events'
									: `${selectedDayEvents.length} ${selectedDayEvents.length === 1 ? 'event' : 'events'}`}
							</span>
						</div>
						{selectedDayEvents.length > 0 && (
							<ul className="space-y-1.5 max-h-28 overflow-y-auto">
								{selectedDayEvents.map(ev => {
									const isHoliday = isHolidayEvent(ev);
									return (
										<li
											key={`${ev.date}-${ev.title}`}
											className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-xl bg-[#f2f2f7] dark:bg-[#2c2c2e]"
										>
											<span className="flex items-center gap-2 min-w-0">
												<span
													className={`w-1.5 h-1.5 rounded-full shrink-0 ${
														isHoliday ? 'bg-ios-red' : 'bg-ios-blue'
													}`}
												/>
												<span className="truncate font-medium">{ev.title}</span>
											</span>
											<button
												type="button"
												onClick={() => handleDeleteEvent(ev)}
												aria-label={`Delete ${ev.title}`}
												className="p-1 text-gray-400 hover:text-ios-red transition-colors shrink-0"
											>
												<Trash2 aria-hidden="true" size={13} />
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</div>
				</div>

				{/* macOS Desktop Month Grid + Event Inspector Pane */}
				<div className="hidden @xl:flex flex-1 min-h-0">
					<DesktopMonthGrid
						year={displayMonth.year}
						month={displayMonth.month}
						selectedDate={selectedDate}
						events={visibleEvents}
						onDateClick={handleSelectDate}
						darkMode={darkMode}
					/>

					<aside
						aria-label="Selected day events"
						className={`w-[256px] shrink-0 flex flex-col border-l ${
							darkMode
								? 'bg-[#161618] border-white/10 text-white'
								: 'bg-[#f5f5f7] border-black/8 text-gray-900'
						}`}
					>
						<div
							className={`px-4 py-3.5 border-b shrink-0 ${
								darkMode ? 'border-white/10' : 'border-black/8'
							}`}
						>
							<h2 className="text-sm font-semibold tracking-tight">
								{selectedDate.toLocaleDateString(undefined, {
									weekday: 'short',
									day: 'numeric',
									month: 'short',
								})}
							</h2>
							<p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
								{selectedDayEvents.length === 0
									? 'No events'
									: `${selectedDayEvents.length} ${selectedDayEvents.length === 1 ? 'event' : 'events'}`}
							</p>
						</div>

						<div className="flex-1 overflow-y-auto px-3 py-3">
							{selectedDayEvents.length === 0 ? (
								<div className="h-full flex flex-col items-center justify-center text-center px-3 py-6">
									<CalendarDays
										aria-hidden="true"
										size={24}
										className="text-gray-400 dark:text-gray-600 mb-2"
									/>
									<p className="text-xs font-medium text-gray-500 dark:text-gray-400">
										No events scheduled
									</p>
								</div>
							) : (
								<ul className="space-y-2">
									{selectedDayEvents.map(ev => {
										const isHoliday = isHolidayEvent(ev);
										return (
											<li
												key={`${ev.date}-${ev.title}`}
												className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
													darkMode
														? 'bg-white/[0.04] border-white/8 hover:bg-white/[0.07]'
														: 'bg-white border-black/6 hover:border-black/12'
												}`}
											>
												<div className="flex items-start gap-2.5 min-w-0">
													<span
														aria-hidden="true"
														className={`w-1 self-stretch rounded-full shrink-0 ${
															isHoliday ? 'bg-ios-red' : 'bg-ios-blue'
														}`}
													/>
													<div className="min-w-0">
														<div className="text-xs font-semibold leading-snug break-words">
															{ev.title}
														</div>
														<div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
															{isHoliday ? 'Holiday' : 'Personal'}
														</div>
													</div>
												</div>
												<button
													type="button"
													onClick={() => handleDeleteEvent(ev)}
													aria-label={`Delete ${ev.title}`}
													className="p-1 rounded-md text-gray-400 hover:text-ios-red hover:bg-red-500/10 transition-colors shrink-0 active:scale-95"
												>
													<Trash2 aria-hidden="true" size={13} />
												</button>
											</li>
										);
									})}
								</ul>
							)}
						</div>

						<div
							className={`p-3 border-t shrink-0 ${darkMode ? 'border-white/10' : 'border-black/8'}`}
						>
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									setNewTitle('');
									setShowAddSheet(true);
								}}
								className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors active:scale-[0.98] ${
									darkMode
										? 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
										: 'bg-white hover:bg-black/[0.04] text-gray-900 border border-black/8'
								}`}
							>
								<Plus aria-hidden="true" size={14} className="text-ios-red" />
								<span>New Event</span>
							</button>
						</div>
					</aside>
				</div>

				{showAddSheet && (
					<AddEventSheet
						sheetRef={sheetRef}
						selectedDate={selectedDate}
						newTitle={newTitle}
						setNewTitle={setNewTitle}
						saveError={addEventError}
						onClose={() => {
							setAddEventError(null);
							setShowAddSheet(false);
						}}
						onAdd={handleAddEvent}
					/>
				)}

				{showCalendars && (
					<CalendarsSheet
						showHolidays={showHolidays}
						showPersonal={showPersonal}
						onToggleHolidays={() => setShowHolidays(v => !v)}
						onTogglePersonal={() => setShowPersonal(v => !v)}
						onClose={() => setShowCalendars(false)}
					/>
				)}

				{showInbox && (
					<InboxSheet
						events={visibleEvents}
						onSelectDate={scrollToDate}
						onClose={() => setShowInbox(false)}
					/>
				)}

				{/* Liquid Glass floating action pill */}
				<div className="@xl:hidden absolute bottom-0 inset-x-0 z-40 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-1.5 select-none">
					<div className="ios-glass-pill pointer-events-auto relative h-[52px] rounded-full p-1 grid grid-cols-3 items-center text-ios-red">
						<span
							aria-hidden="true"
							className="ios-glass-tab-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
							style={{
								transform: `translate3d(${showInbox ? 200 : showCalendars ? 100 : 0}%, 0, 0)`,
							}}
						/>
						<button
							type="button"
							onClick={() => {
								setShowCalendars(false);
								setShowInbox(false);
								scrollToToday();
							}}
							aria-current={!showCalendars && !showInbox ? 'page' : undefined}
							className={`relative z-10 h-full flex items-center justify-center rounded-full text-[15px] leading-none transition-colors duration-200 active:scale-[0.97] ${
								!showCalendars && !showInbox
									? 'font-semibold text-ios-red'
									: 'font-medium text-ios-red/80 hover:text-ios-red'
							}`}
						>
							Today
						</button>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setShowInbox(false);
								setShowCalendars(prev => !prev);
							}}
							aria-expanded={showCalendars}
							className={`relative z-10 h-full flex items-center justify-center rounded-full text-[15px] leading-none transition-colors duration-200 active:scale-[0.97] ${
								showCalendars
									? 'font-semibold text-ios-red'
									: 'font-medium text-ios-red/80 hover:text-ios-red'
							}`}
						>
							Calendars
						</button>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setShowCalendars(false);
								setShowInbox(prev => !prev);
							}}
							aria-expanded={showInbox}
							className={`relative z-10 h-full flex items-center justify-center rounded-full text-[15px] leading-none transition-colors duration-200 active:scale-[0.97] ${
								showInbox
									? 'font-semibold text-ios-red'
									: 'font-medium text-ios-red/80 hover:text-ios-red'
							}`}
						>
							Inbox
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}

export default memo(Calendar);
