'use client';

import React, { useMemo, memo } from 'react';
import { triggerHaptic } from '../../../utils/haptic';
import {
	type CalendarEvent,
	formatDateStr,
	getDaysInMonth,
	getFirstDayOfMonth,
	isHolidayEvent,
	isSameDay,
} from './calendarUtils';

const Day = memo(
	({
		date,
		isToday,
		isSelected,
		hasHolidayEvent,
		hasPersonalEvent,
		onClick,
		setTodayRef,
		darkMode,
	}: {
		date: Date | null;
		isToday: boolean;
		isSelected: boolean;
		hasHolidayEvent: boolean;
		hasPersonalEvent: boolean;
		onClick: (date: Date) => void;
		setTodayRef?: (el: HTMLDivElement | null) => void;
		darkMode: boolean;
	}) => {
		if (!date) return <div className="flex-1"></div>;
		const hasEvent = hasHolidayEvent || hasPersonalEvent;

		return (
			<div
				ref={isToday && setTodayRef ? setTodayRef : null}
				data-date={formatDateStr(date)}
				className="flex flex-col items-center justify-center relative cursor-pointer py-1 select-none"
				onClick={() => {
					triggerHaptic('light');
					onClick(date);
				}}
				onKeyDown={e => {
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						triggerHaptic('light');
						onClick(date);
					}
				}}
				role="gridcell"
				tabIndex={0}
				aria-label={`${date.toLocaleDateString(undefined, { dateStyle: 'full' })}${hasEvent ? ', has events' : ''}`}
				aria-selected={isSelected}
			>
				<div
					className={`w-8 h-8 flex items-center justify-center rounded-full text-base font-normal transition-all active:scale-90
                ${
									isToday
										? 'bg-ios-red text-white font-bold shadow-[0_2px_8px_rgba(255,59,48,0.4)]'
										: isSelected
											? darkMode
												? 'bg-white text-black font-semibold'
												: 'bg-black text-white font-semibold'
											: darkMode
												? 'text-white'
												: 'text-black'
								}`}
				>
					{date.getDate()}
				</div>
				<div className="h-1.5 mt-0.5 flex items-center justify-center gap-0.5">
					{hasHolidayEvent && (
						<div
							className={`w-1.5 h-1.5 rounded-full ${
								isToday || isSelected ? 'bg-ios-red' : 'bg-ios-red/80 dark:bg-ios-red/90'
							}`}
						/>
					)}
					{hasPersonalEvent && (
						<div
							className={`w-1.5 h-1.5 rounded-full ${
								isToday || isSelected ? 'bg-ios-blue' : 'bg-ios-blue/80 dark:bg-ios-blue/90'
							}`}
						/>
					)}
				</div>
			</div>
		);
	},
	(prev, next) => {
		return (
			prev.isToday === next.isToday &&
			prev.isSelected === next.isSelected &&
			prev.hasHolidayEvent === next.hasHolidayEvent &&
			prev.hasPersonalEvent === next.hasPersonalEvent &&
			prev.darkMode === next.darkMode &&
			prev.date?.getTime() === next.date?.getTime()
		);
	}
);
Day.displayName = 'Day';

const Week = memo(
	({
		weekDates,
		today,
		selectedDate,
		events,
		onDateClick,
		setTodayRef,
		darkMode,
		isLast,
	}: {
		weekDates: (Date | null)[];
		today: Date;
		selectedDate: Date;
		events: CalendarEvent[];
		onDateClick: (date: Date) => void;
		setTodayRef: (el: HTMLDivElement | null) => void;
		darkMode: boolean;
		isLast: boolean;
	}) => {
		return (
			<div
				className={`flex py-1 ${isLast ? '' : 'border-b border-gray-100 dark:border-white/5'}`}
			>
				<div className="flex-1 grid grid-cols-7">
					{weekDates.map((date, i) => {
						if (!date) return <div key={`empty-${i}`} className="flex-1"></div>;
						const dateStr = formatDateStr(date);
						const isToday = isSameDay(date, today);
						const isSelected = isSameDay(date, selectedDate);
						const dayEvents = events.filter(e => e.date === dateStr);
						const hasHolidayEvent = dayEvents.some(e => isHolidayEvent(e));
						const hasPersonalEvent = dayEvents.some(e => !isHolidayEvent(e));

						return (
							<Day
								key={date.toISOString()}
								date={date}
								isToday={isToday}
								isSelected={isSelected}
								hasHolidayEvent={hasHolidayEvent}
								hasPersonalEvent={hasPersonalEvent}
								onClick={onDateClick}
								setTodayRef={setTodayRef}
								darkMode={darkMode}
							/>
						);
					})}
				</div>
			</div>
		);
	}
);
Week.displayName = 'Week';

export const Month = memo(
	({
		year,
		month,
		name,
		selectedDate,
		events,
		onDateClick,
		setTodayRef,
		setCurrentMonthRef,
		darkMode,
	}: {
		year: number;
		month: number;
		name: string;
		selectedDate: Date;
		events: CalendarEvent[];
		onDateClick: (date: Date) => void;
		setTodayRef: (el: HTMLDivElement | null) => void;
		setCurrentMonthRef?: (el: HTMLDivElement | null) => void;
		darkMode: boolean;
	}) => {
		const today = useMemo(() => new Date(), []);
		const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
		const daysInMonth = useMemo(() => getDaysInMonth(year, month), [year, month]);
		const firstDay = useMemo(() => getFirstDayOfMonth(year, month), [year, month]);

		const weeks = useMemo(() => {
			const result: (Date | null)[][] = [];
			let currentWeek: (Date | null)[] = [];

			// Monday-first weeks (ID locale), like iOS Calendar.
			const leadingBlanks = (firstDay + 6) % 7;
			for (let i = 0; i < leadingBlanks; i++) {
				currentWeek.push(null);
			}

			for (let day = 1; day <= daysInMonth; day++) {
				currentWeek.push(new Date(year, month, day));
				if (currentWeek.length === 7) {
					result.push(currentWeek);
					currentWeek = [];
				}
			}

			if (currentWeek.length > 0) {
				while (currentWeek.length < 7) {
					currentWeek.push(null);
				}
				result.push(currentWeek);
			}

			return result;
		}, [year, month, daysInMonth, firstDay]);

		return (
			<div
				ref={isCurrentMonth && setCurrentMonthRef ? setCurrentMonthRef : null}
				className="mb-6 px-3 scroll-mt-1"
			>
				<h2 className="text-xl font-bold px-3 py-2 text-ios-red">
					{name} {year !== today.getFullYear() ? year : ''}
				</h2>
				<div className="rounded-2xl overflow-hidden bg-white dark:bg-[#1c1c1e] border border-black/5 dark:border-white/10 shadow-xs">
					{weeks.map((weekDates, idx) => (
						<Week
							key={idx}
							weekDates={weekDates}
							today={today}
							selectedDate={selectedDate}
							events={events}
							onDateClick={onDateClick}
							setTodayRef={setTodayRef}
							darkMode={darkMode}
							isLast={idx === weeks.length - 1}
						/>
					))}
				</div>
			</div>
		);
	}
);
Month.displayName = 'Month';

const DESKTOP_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

interface DesktopMonthGridProps {
	year: number;
	month: number;
	selectedDate: Date;
	events: CalendarEvent[];
	onDateClick: (date: Date) => void;
	darkMode: boolean;
}

export const DesktopMonthGrid = memo(
	({ year, month, selectedDate, events, onDateClick, darkMode }: DesktopMonthGridProps) => {
		const today = useMemo(() => new Date(), []);

		const eventsByDate = useMemo(() => {
			const map = new Map<string, CalendarEvent[]>();
			for (const ev of events) {
				const list = map.get(ev.date);
				if (list) list.push(ev);
				else map.set(ev.date, [ev]);
			}
			return map;
		}, [events]);

		const cells = useMemo(() => {
			const daysInMonth = getDaysInMonth(year, month);
			const firstDay = getFirstDayOfMonth(year, month);
			const leadingBlanks = (firstDay + 6) % 7; // Monday-first
			const result: { date: Date; inCurrentMonth: boolean }[] = [];

			const prevMonthDays = getDaysInMonth(year, month - 1);
			for (let i = leadingBlanks - 1; i >= 0; i--) {
				result.push({
					date: new Date(year, month - 1, prevMonthDays - i),
					inCurrentMonth: false,
				});
			}

			for (let day = 1; day <= daysInMonth; day++) {
				result.push({
					date: new Date(year, month, day),
					inCurrentMonth: true,
				});
			}

			const trailingCount = (7 - (result.length % 7)) % 7;
			for (let day = 1; day <= trailingCount; day++) {
				result.push({
					date: new Date(year, month + 1, day),
					inCurrentMonth: false,
				});
			}

			return result;
		}, [year, month]);

		const borderCol = darkMode ? 'border-white/8' : 'border-black/8';

		return (
			<div className="flex-1 flex flex-col min-w-0 min-h-0" role="grid" aria-label="Month view">
				<div
					className={`grid grid-cols-7 shrink-0 border-b ${borderCol} ${
						darkMode ? 'bg-[#1e1e20]' : 'bg-white'
					}`}
					role="row"
				>
					{DESKTOP_WEEKDAYS.map((dayName, idx) => (
						<div
							key={dayName}
							role="columnheader"
							className={`py-2 pr-2.5 text-right text-[11px] font-semibold tracking-wide ${
								idx >= 5
									? darkMode
										? 'text-gray-500'
										: 'text-gray-400'
									: darkMode
										? 'text-gray-400'
										: 'text-gray-500'
							}`}
						>
							{dayName}
						</div>
					))}
				</div>

				<div className="flex-1 grid grid-cols-7 auto-rows-fr min-h-0">
					{cells.map((cell, idx) => {
						const iso = formatDateStr(cell.date);
						const isToday = isSameDay(cell.date, today);
						const isSelected = isSameDay(cell.date, selectedDate);
						const dayEvents = eventsByDate.get(iso) ?? [];
						const isWeekend = idx % 7 >= 5;
						const isLastCol = (idx + 1) % 7 === 0;
						const isLastRow = idx >= cells.length - 7;

						return (
							<div
								key={iso}
								role="gridcell"
								tabIndex={0}
								data-date={iso}
								aria-selected={isSelected}
								aria-label={`${cell.date.toLocaleDateString(undefined, { dateStyle: 'full' })}${dayEvents.length > 0 ? `, ${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'}` : ''}`}
								onClick={() => {
									triggerHaptic('light');
									onDateClick(cell.date);
								}}
								onKeyDown={e => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										triggerHaptic('light');
										onDateClick(cell.date);
									}
								}}
								className={`p-1.5 flex flex-col gap-1 min-w-0 overflow-hidden cursor-pointer select-none transition-colors outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ios-red ${
									isLastCol ? '' : `border-r ${borderCol}`
								} ${isLastRow ? '' : `border-b ${borderCol}`} ${
									isSelected
										? darkMode
											? 'bg-ios-red/[0.12]'
											: 'bg-ios-red/[0.06]'
										: isWeekend
											? darkMode
												? 'bg-white/[0.02] hover:bg-white/[0.04]'
												: 'bg-black/[0.015] hover:bg-black/[0.03]'
											: darkMode
												? 'hover:bg-white/[0.03]'
												: 'hover:bg-black/[0.02]'
								}`}
							>
								<div className="flex justify-end shrink-0">
									<span
										className={`w-6 h-6 rounded-full flex items-center justify-center text-xs tabular-nums transition-transform active:scale-90 ${
											isToday
												? 'bg-ios-red text-white font-semibold shadow-[0_1px_6px_rgba(255,59,48,0.4)]'
												: isSelected
													? darkMode
														? 'bg-white text-black font-semibold'
														: 'bg-black text-white font-semibold'
													: cell.inCurrentMonth
														? darkMode
															? 'text-gray-100 font-medium'
															: 'text-gray-900 font-medium'
														: darkMode
															? 'text-gray-600'
															: 'text-gray-400'
										}`}
									>
										{cell.date.getDate()}
									</span>
								</div>

								{dayEvents.length > 0 && (
									<div className="flex flex-col gap-0.5 min-w-0">
										{dayEvents.slice(0, 2).map(ev => {
											const isHoliday = isHolidayEvent(ev);
											return (
												<div
													key={`${ev.date}-${ev.title}`}
													title={ev.title}
													className={`flex items-center gap-1 px-1.5 py-[1px] rounded-[4px] text-[10.5px] leading-tight font-medium min-w-0 ${
														isHoliday
															? darkMode
																? 'bg-ios-red/25 text-[#ff6961]'
																: 'bg-ios-red/12 text-[#d70015]'
															: darkMode
																? 'bg-ios-blue/25 text-[#64d2ff]'
																: 'bg-ios-blue/12 text-[#0051b3]'
													}`}
												>
													<span
														aria-hidden="true"
														className={`w-1.5 h-1.5 rounded-full shrink-0 ${
															isHoliday ? 'bg-ios-red' : 'bg-ios-blue'
														}`}
													/>
													<span className="truncate">{ev.title}</span>
												</div>
											);
										})}
										{dayEvents.length > 2 && (
											<span
												className={`px-1 text-[10px] leading-tight font-medium truncate ${
													darkMode ? 'text-gray-400' : 'text-gray-500'
												}`}
											>
												+{dayEvents.length - 2} more
											</span>
										)}
									</div>
								)}
							</div>
						);
					})}
				</div>
			</div>
		);
	}
);
DesktopMonthGrid.displayName = 'DesktopMonthGrid';
