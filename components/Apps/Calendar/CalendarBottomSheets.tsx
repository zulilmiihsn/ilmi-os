'use client';

import React, { useRef, useEffect, useState } from 'react';
import { CalendarDays, Check, X } from 'lucide-react';
import { useFocusTrap } from '../../../utils/hooks/useFocusTrap';
import { useRestoreFocus } from '../../../utils/hooks/useRestoreFocus';
import type { CalendarEvent } from './calendarUtils';

const INBOX_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	year: 'numeric',
});

function formatInboxDate(iso: string): string {
	const parsed = new Date(`${iso}T12:00:00`);
	if (Number.isNaN(parsed.getTime())) return iso;
	return INBOX_DATE_FORMATTER.format(parsed);
}

interface CalendarsSheetProps {
	showHolidays: boolean;
	showPersonal: boolean;
	onToggleHolidays: () => void;
	onTogglePersonal: () => void;
	onClose: () => void;
}

export function CalendarsSheet({
	showHolidays,
	showPersonal,
	onToggleHolidays,
	onTogglePersonal,
	onClose,
}: CalendarsSheetProps) {
	const sheetRef = useRef<HTMLDivElement>(null);
	const [closing, setClosing] = useState(false);
	const closeTimerRef = useRef<number | null>(null);
	useRestoreFocus(true, sheetRef);
	useFocusTrap(true, sheetRef);

	useEffect(() => {
		return () => {
			if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
		};
	}, []);

	const requestClose = () => {
		if (closing) return;
		setClosing(true);
		closeTimerRef.current = window.setTimeout(() => {
			closeTimerRef.current = null;
			onClose();
		}, 190);
	};

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				if (!closing) {
					setClosing(true);
					closeTimerRef.current = window.setTimeout(() => {
						closeTimerRef.current = null;
						onClose();
					}, 190);
				}
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [closing, onClose]);

	return (
		<div
			className={`${closing ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-30 flex items-end @xl:items-center justify-center bg-black/40 backdrop-blur-[2px] p-4 pb-[calc(max(env(safe-area-inset-bottom),22px)+64px)] @xl:pb-4`}
			onClick={requestClose}
		>
			<div
				ref={sheetRef}
				role="dialog"
				aria-modal="true"
				aria-label="Calendars"
				className={`${closing ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'} w-full max-w-sm rounded-2xl p-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] @xl:pb-4 bg-white dark:bg-[#1c1c1e] text-black dark:text-white shadow-2xl border border-black/5 dark:border-white/10`}
				onClick={e => e.stopPropagation()}
			>
				<div
					aria-hidden="true"
					className="@xl:hidden w-9 h-1 rounded-full bg-black/20 dark:bg-white/25 mx-auto mb-3"
				/>
				<div className="flex items-center justify-between mb-3">
					<h2 className="text-base font-semibold">Calendars</h2>
					<button
						type="button"
						autoFocus
						onClick={requestClose}
						aria-label="Close calendars"
						className="p-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
					>
						<X aria-hidden="true" size={16} />
					</button>
				</div>
				<div className="space-y-2">
					<button
						type="button"
						onClick={onToggleHolidays}
						aria-pressed={showHolidays}
						className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#f2f2f7] dark:bg-[#2c2c2e] text-sm font-medium"
					>
						<span className="flex items-center gap-2.5">
							<span className="w-3 h-3 rounded-full bg-ios-red" />
							Holidays
						</span>
						{showHolidays && <Check aria-hidden="true" size={16} className="text-ios-red" />}
					</button>
					<button
						type="button"
						onClick={onTogglePersonal}
						aria-pressed={showPersonal}
						className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#f2f2f7] dark:bg-[#2c2c2e] text-sm font-medium"
					>
						<span className="flex items-center gap-2.5">
							<span className="w-3 h-3 rounded-full bg-ios-blue" />
							Personal
						</span>
						{showPersonal && <Check aria-hidden="true" size={16} className="text-ios-red" />}
					</button>
				</div>
			</div>
		</div>
	);
}

interface InboxSheetProps {
	events: CalendarEvent[];
	onSelectDate: (iso: string) => void;
	onClose: () => void;
}

export function InboxSheet({ events, onSelectDate, onClose }: InboxSheetProps) {
	const sheetRef = useRef<HTMLDivElement>(null);
	const [closing, setClosing] = useState(false);
	const closeTimerRef = useRef<number | null>(null);
	useRestoreFocus(true, sheetRef);
	useFocusTrap(true, sheetRef);

	useEffect(() => {
		return () => {
			if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
		};
	}, []);

	const requestClose = () => {
		if (closing) return;
		setClosing(true);
		closeTimerRef.current = window.setTimeout(() => {
			closeTimerRef.current = null;
			onClose();
		}, 190);
	};

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				if (!closing) {
					setClosing(true);
					closeTimerRef.current = window.setTimeout(() => {
						closeTimerRef.current = null;
						onClose();
					}, 190);
				}
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [closing, onClose]);

	return (
		<div
			className={`${closing ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-30 flex items-end @xl:items-center justify-center bg-black/40 backdrop-blur-[2px] p-4 pb-[calc(max(env(safe-area-inset-bottom),22px)+64px)] @xl:pb-4`}
			onClick={requestClose}
		>
			<div
				ref={sheetRef}
				role="dialog"
				aria-modal="true"
				aria-label="Event Inbox"
				className={`${closing ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'} w-full max-w-sm rounded-2xl p-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] @xl:pb-4 bg-white dark:bg-[#1c1c1e] text-black dark:text-white shadow-2xl border border-black/5 dark:border-white/10 max-h-[60%] flex flex-col`}
				onClick={e => e.stopPropagation()}
			>
				<div
					aria-hidden="true"
					className="@xl:hidden w-9 h-1 rounded-full bg-black/20 dark:bg-white/25 mx-auto mb-3 shrink-0"
				/>
				<div className="flex items-center justify-between mb-3 shrink-0">
					<h2 className="text-base font-semibold">Upcoming Events</h2>
					<button
						type="button"
						autoFocus
						onClick={requestClose}
						aria-label="Close inbox"
						className="p-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
					>
						<X aria-hidden="true" size={16} />
					</button>
				</div>
				<div className="flex-1 overflow-y-auto space-y-2 pb-1">
					{events.length === 0 ? (
						<p className="text-sm text-gray-500 dark:text-gray-400 py-4 text-center">
							No events scheduled
						</p>
					) : (
						events.map(ev => (
							<button
								key={`${ev.date}-${ev.title}`}
								type="button"
								onClick={() => {
									onSelectDate(ev.date);
									requestClose();
								}}
								className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#f2f2f7] dark:bg-[#2c2c2e] text-left hover:opacity-90 active:scale-[0.99] transition-all"
							>
								<CalendarDays aria-hidden="true" size={16} className="text-ios-red shrink-0" />
								<div className="min-w-0 flex-1">
									<div className="text-sm font-medium truncate">{ev.title}</div>
									<div className="text-xs text-gray-500 dark:text-gray-400">
										{formatInboxDate(ev.date)}
									</div>
								</div>
							</button>
						))
					)}
				</div>
			</div>
		</div>
	);
}
