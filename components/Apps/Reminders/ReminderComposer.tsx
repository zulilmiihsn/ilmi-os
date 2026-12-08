'use client';

import type { FormEvent, RefObject } from 'react';
import { Flag } from 'lucide-react';
import {
	REMINDER_PRIORITIES,
	addDaysToDateString,
	computeOffsetDateTime,
	formatDueTimeLabel,
	type ReminderList,
	type ReminderPriority,
	type SelectedView,
} from './remindersStorage';

const PRIORITY_LABELS: Record<ReminderPriority, string> = {
	none: 'None',
	low: '!',
	medium: '!!',
	high: '!!!',
};

export interface NewReminderFormProps {
	darkMode: boolean;
	today: string;
	selectedView: SelectedView;
	lists: ReminderList[];
	draftTitle: string;
	draftNotes: string;
	draftDueDate: string;
	draftDueTime: string;
	draftPriority: ReminderPriority;
	draftFlagged: boolean;
	draftListId: string;
	onChangeTitle: (value: string) => void;
	onChangeNotes: (value: string) => void;
	onChangeDueDate: (value: string) => void;
	onChangeDueTime: (value: string) => void;
	onChangePriority: (value: ReminderPriority) => void;
	onToggleFlagged: () => void;
	onChangeListId: (value: string) => void;
	onCancel: () => void;
	onSubmit: (event: FormEvent) => void;
}

export interface DesktopNewReminderFormProps extends NewReminderFormProps {
	titleInputRef: RefObject<HTMLInputElement>;
}

export function DesktopNewReminderForm({
	darkMode,
	today,
	selectedView,
	lists,
	draftTitle,
	draftNotes,
	draftDueDate,
	draftDueTime,
	draftPriority,
	draftFlagged,
	draftListId,
	titleInputRef,
	onChangeTitle,
	onChangeNotes,
	onChangeDueDate,
	onChangeDueTime,
	onChangePriority,
	onToggleFlagged,
	onChangeListId,
	onCancel,
	onSubmit,
}: DesktopNewReminderFormProps) {
	return (
		<form
			onSubmit={onSubmit}
			aria-label="New reminder"
			className={`hidden @xl:block mb-2 rounded-lg px-2.5 py-2.5 border transition-colors ${
				darkMode ? 'bg-white/[0.04] border-white/10' : 'bg-[#f8f8fa] border-black/[0.08]'
			}`}
		>
			<div className="flex items-start gap-3">
				{/* Aligned empty macOS checkbox preview */}
				<span
					aria-hidden="true"
					style={{ borderColor: darkMode ? '#636366' : '#c7c7cc' }}
					className="mt-0.5 w-5 h-5 rounded-full border-2 shrink-0"
				/>
				<div className="flex-1 min-w-0">
					<input
						ref={titleInputRef}
						type="text"
						value={draftTitle}
						onChange={e => onChangeTitle(e.target.value)}
						onKeyDown={e => {
							if (e.key === 'Escape') {
								onCancel();
							}
						}}
						placeholder="New Reminder"
						aria-label="Reminder title"
						required
						className={`w-full bg-transparent text-[14px] font-medium outline-none leading-snug ${
							darkMode
								? 'text-[#f5f5f7] placeholder:text-[#636366]'
								: 'text-[#1d1d1f] placeholder:text-[#aeaeb2]'
						}`}
					/>
					<input
						type="text"
						value={draftNotes}
						onChange={e => onChangeNotes(e.target.value)}
						onKeyDown={e => {
							if (e.key === 'Escape') {
								onCancel();
							}
						}}
						placeholder="Notes"
						aria-label="Reminder notes"
						className={`mt-0.5 w-full bg-transparent text-[12px] outline-none ${
							darkMode
								? 'text-[#aeaeb2] placeholder:text-[#525256]'
								: 'text-[#6e6e73] placeholder:text-[#b0b0b5]'
						}`}
					/>

					{/* Compact macOS Pill Controls */}
					<div className="mt-2.5 flex flex-wrap items-center gap-1.5">
						<input
							type="date"
							value={draftDueDate}
							onChange={e => onChangeDueDate(e.target.value)}
							aria-label="Due date"
							className={`h-6 rounded-md px-1.5 text-[11px] border outline-none ${
								darkMode
									? 'bg-[#2c2c2e] border-white/10 text-[#f5f5f7] [color-scheme:dark]'
									: 'bg-white border-black/10 text-[#1d1d1f]'
							}`}
						/>

						<input
							type="time"
							value={draftDueTime}
							onChange={e => {
								const nextTime = e.target.value;
								onChangeDueTime(nextTime);
								if (nextTime && !draftDueDate) {
									onChangeDueDate(today);
								}
							}}
							aria-label="Due time"
							title="Set alert time to trigger a live notification"
							className={`h-6 rounded-md px-1.5 text-[11px] border outline-none ${
								darkMode
									? 'bg-[#2c2c2e] border-white/10 text-[#f5f5f7] [color-scheme:dark]'
									: 'bg-white border-black/10 text-[#1d1d1f]'
							}`}
						/>

						<button
							type="button"
							onClick={() => {
								const preset = computeOffsetDateTime(1);
								onChangeDueDate(preset.dueDate);
								onChangeDueTime(preset.dueTime);
							}}
							title="Schedule alert 1 minute from now"
							className={`h-6 px-2 rounded-md text-[11px] font-medium transition-colors ${
								darkMode
									? 'bg-white/[0.08] text-[#c7c7cc] hover:bg-white/[0.14]'
									: 'bg-black/[0.05] text-[#48484a] hover:bg-black/[0.1]'
							}`}
						>
							In 1m
						</button>

						<button
							type="button"
							onClick={() => onChangeDueDate(addDaysToDateString(today, 1))}
							className={`h-6 px-2 rounded-md text-[11px] font-medium transition-colors ${
								draftDueDate === addDaysToDateString(today, 1)
									? 'bg-ios-blue text-white'
									: darkMode
										? 'bg-white/[0.08] text-[#c7c7cc] hover:bg-white/[0.14]'
										: 'bg-black/[0.05] text-[#48484a] hover:bg-black/[0.1]'
							}`}
						>
							Tomorrow
						</button>

						{/* Compact Priority */}
						<div
							role="group"
							aria-label="Priority"
							className={`h-6 inline-flex items-center rounded-md p-0.5 border ${
								darkMode ? 'bg-[#2c2c2e] border-white/10' : 'bg-white border-black/10'
							}`}
						>
							{REMINDER_PRIORITIES.map(level => (
								<button
									key={level}
									type="button"
									onClick={() => onChangePriority(level)}
									aria-pressed={draftPriority === level}
									className={`h-full px-1.5 rounded-[4px] text-[10.5px] font-semibold transition-colors ${
										draftPriority === level
											? 'bg-ios-blue text-white'
											: darkMode
												? 'text-[#a1a1a6] hover:text-white'
												: 'text-[#6e6e73] hover:text-[#1d1d1f]'
									}`}
								>
									{PRIORITY_LABELS[level]}
								</button>
							))}
						</div>

						{/* Compact Flag Toggle */}
						<button
							type="button"
							onClick={onToggleFlagged}
							aria-pressed={draftFlagged}
							aria-label="Flag reminder"
							title="Flag"
							className={`h-6 px-2 rounded-md inline-flex items-center justify-center transition-colors ${
								draftFlagged
									? 'bg-[#ff9500] text-white'
									: darkMode
										? 'bg-white/[0.08] text-[#c7c7cc] hover:bg-white/[0.14]'
										: 'bg-black/[0.05] text-[#48484a] hover:bg-black/[0.1]'
							}`}
						>
							<Flag aria-hidden="true" size={11} fill={draftFlagged ? 'currentColor' : 'none'} />
						</button>
					</div>

					<div
						className={`mt-2.5 pt-2 border-t flex items-center justify-between gap-2 ${
							darkMode ? 'border-white/[0.08]' : 'border-black/[0.06]'
						}`}
					>
						<div className="flex items-center gap-2 min-w-0">
							{selectedView.type === 'smart' && lists.length > 0 && (
								<select
									value={draftListId || lists[0]?.id || ''}
									onChange={e => onChangeListId(e.target.value)}
									aria-label="Target list"
									className={`h-6 rounded-md px-1.5 text-[11px] border outline-none shrink-0 ${
										darkMode
											? 'bg-[#2c2c2e] border-white/10 text-[#f5f5f7]'
											: 'bg-white border-black/10 text-[#1d1d1f]'
									}`}
								>
									{lists.map(list => (
										<option key={list.id} value={list.id}>
											{list.name}
										</option>
									))}
								</select>
							)}
							<span className="text-[11px] text-[#8e8e93] truncate">
								{draftDueTime
									? `Alert at ${formatDueTimeLabel(draftDueTime)}`
									: 'Set a time for a live alert'}
							</span>
						</div>
						<div className="flex items-center gap-1.5 shrink-0">
							<button
								type="button"
								onClick={onCancel}
								className={`h-6 px-2.5 rounded-md text-[11px] font-medium transition-colors ${
									darkMode
										? 'text-[#a1a1a6] hover:bg-white/[0.08]'
										: 'text-[#6e6e73] hover:bg-black/[0.06]'
								}`}
							>
								Cancel
							</button>
							<button
								type="submit"
								disabled={draftTitle.trim().length === 0}
								className="h-6 px-3 rounded-md text-[11px] font-semibold bg-ios-blue text-white disabled:opacity-40 transition-transform active:scale-[0.98]"
							>
								Add
							</button>
						</div>
					</div>
				</div>
			</div>
		</form>
	);
}

export interface MobileNewReminderSheetProps extends NewReminderFormProps {
	sheetRef: RefObject<HTMLFormElement>;
	titleInputRef: RefObject<HTMLInputElement>;
}

export function MobileNewReminderSheet({
	darkMode,
	today,
	selectedView,
	lists,
	draftTitle,
	draftNotes,
	draftDueDate,
	draftDueTime,
	draftPriority,
	draftFlagged,
	draftListId,
	sheetRef,
	titleInputRef,
	onChangeTitle,
	onChangeNotes,
	onChangeDueDate,
	onChangeDueTime,
	onChangePriority,
	onToggleFlagged,
	onChangeListId,
	onCancel,
	onSubmit,
}: MobileNewReminderSheetProps) {
	return (
		<div
			className="@xl:hidden motion-smooth-fade absolute inset-0 z-40 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
			onClick={onCancel}
		>
			<form
				ref={sheetRef}
				role="dialog"
				aria-modal="true"
				onSubmit={onSubmit}
				aria-label="New reminder"
				onClick={e => e.stopPropagation()}
				onKeyDown={e => {
					if (e.key === 'Escape') {
						e.stopPropagation();
						onCancel();
					}
				}}
				className={`motion-smooth-sheet w-full max-h-[88%] flex flex-col rounded-t-[26px] pb-[max(env(safe-area-inset-bottom),1.5rem)] shadow-2xl border-t overflow-hidden ${
					darkMode
						? 'bg-[#1c1c1e] border-white/10 text-[#f5f5f7]'
						: 'bg-[#f2f2f7] border-black/10 text-[#1d1d1f]'
				}`}
			>
				<div
					aria-hidden="true"
					className="w-9 h-1 rounded-full bg-black/20 dark:bg-white/25 mx-auto mt-2.5 shrink-0"
				/>
				<div
					className={`flex items-center justify-between px-4 pt-2 pb-3 border-b shrink-0 ${
						darkMode ? 'border-white/10' : 'border-black/8'
					}`}
				>
					<button
						type="button"
						onClick={onCancel}
						className="text-[17px] text-ios-blue font-normal active:opacity-50 transition-opacity"
					>
						Cancel
					</button>
					<h2 className="text-[17px] font-semibold">New Reminder</h2>
					<button
						type="submit"
						disabled={draftTitle.trim().length === 0}
						className="text-[17px] text-ios-blue font-semibold active:opacity-50 transition-opacity disabled:opacity-40"
					>
						Add
					</button>
				</div>

				<div className="flex-1 overflow-y-auto p-4 pb-6 space-y-4">
					<div
						className={`rounded-xl overflow-hidden divide-y ${
							darkMode
								? 'bg-[#2c2c2e] divide-white/10'
								: 'bg-white divide-black/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
						}`}
					>
						<input
							ref={titleInputRef}
							type="text"
							value={draftTitle}
							onChange={e => onChangeTitle(e.target.value)}
							placeholder="New Reminder"
							aria-label="Reminder title"
							required
							className={`w-full min-h-[44px] px-3.5 py-2.5 bg-transparent text-[16px] font-medium outline-none ${
								darkMode
									? 'text-[#f5f5f7] placeholder:text-[#8e8e93]'
									: 'text-[#1d1d1f] placeholder:text-[#8e8e93]'
							}`}
						/>
						<input
							type="text"
							value={draftNotes}
							onChange={e => onChangeNotes(e.target.value)}
							placeholder="Notes"
							aria-label="Reminder notes"
							className={`w-full min-h-[44px] px-3.5 py-2.5 bg-transparent text-[16px] outline-none ${
								darkMode
									? 'text-[#aeaeb2] placeholder:text-[#636366]'
									: 'text-[#6e6e73] placeholder:text-[#aeaeb2]'
							}`}
						/>
					</div>

					<div
						className={`rounded-xl overflow-hidden divide-y ${
							darkMode
								? 'bg-[#2c2c2e] divide-white/10'
								: 'bg-white divide-black/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
						}`}
					>
						<label className="min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3">
							<span className="text-[16px]">Date</span>
							<input
								type="date"
								value={draftDueDate}
								onChange={e => onChangeDueDate(e.target.value)}
								aria-label="Due date"
								className={`text-[16px] bg-transparent outline-none text-right ${
									darkMode ? 'text-[#f5f5f7] [color-scheme:dark]' : 'text-[#1d1d1f]'
								}`}
							/>
						</label>
						<label className="min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3">
							<span className="text-[16px]">Time</span>
							<input
								type="time"
								value={draftDueTime}
								onChange={e => {
									const nextTime = e.target.value;
									onChangeDueTime(nextTime);
									if (nextTime && !draftDueDate) {
										onChangeDueDate(today);
									}
								}}
								aria-label="Due time"
								title="Set alert time to trigger a live notification"
								className={`text-[16px] bg-transparent outline-none text-right ${
									darkMode ? 'text-[#f5f5f7] [color-scheme:dark]' : 'text-[#1d1d1f]'
								}`}
							/>
						</label>
						<div className="min-h-[44px] px-3.5 py-2 flex items-center gap-2">
							<button
								type="button"
								onClick={() => {
									const preset = computeOffsetDateTime(1);
									onChangeDueDate(preset.dueDate);
									onChangeDueTime(preset.dueTime);
								}}
								className={`h-8 px-3 rounded-lg text-[13px] font-medium transition-colors active:scale-95 ${
									darkMode ? 'bg-white/10 text-[#f5f5f7]' : 'bg-black/[0.06] text-[#1d1d1f]'
								}`}
							>
								In 1m
							</button>
							<button
								type="button"
								onClick={() => onChangeDueDate(addDaysToDateString(today, 1))}
								className={`h-8 px-3 rounded-lg text-[13px] font-medium transition-colors active:scale-95 ${
									draftDueDate === addDaysToDateString(today, 1)
										? 'bg-ios-blue text-white'
										: darkMode
											? 'bg-white/10 text-[#f5f5f7]'
											: 'bg-black/[0.06] text-[#1d1d1f]'
								}`}
							>
								Tomorrow
							</button>
						</div>
					</div>

					<div
						className={`rounded-xl overflow-hidden divide-y ${
							darkMode
								? 'bg-[#2c2c2e] divide-white/10'
								: 'bg-white divide-black/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
						}`}
					>
						<div className="min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2">
							<span className="text-[16px]">Priority</span>
							<div
								role="group"
								aria-label="Priority"
								className={`inline-flex items-center rounded-lg p-0.5 ${
									darkMode ? 'bg-black/30' : 'bg-[#f2f2f7]'
								}`}
							>
								{REMINDER_PRIORITIES.map(level => (
									<button
										key={level}
										type="button"
										onClick={() => onChangePriority(level)}
										aria-pressed={draftPriority === level}
										className={`min-h-[32px] px-2.5 rounded-md text-[13px] font-semibold transition-colors ${
											draftPriority === level
												? 'bg-ios-blue text-white'
												: darkMode
													? 'text-[#aeaeb2]'
													: 'text-[#6e6e73]'
										}`}
									>
										{PRIORITY_LABELS[level]}
									</button>
								))}
							</div>
						</div>

						<div className="min-h-[44px] px-3.5 py-2 flex items-center justify-between">
							<span className="text-[16px]">Flag</span>
							<button
								type="button"
								onClick={onToggleFlagged}
								aria-pressed={draftFlagged}
								aria-label="Flag reminder"
								className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 text-[14px] font-medium transition-colors active:scale-95 ${
									draftFlagged
										? 'bg-[#ff9500] text-white'
										: darkMode
											? 'bg-white/10 text-[#c7c7cc]'
											: 'bg-black/[0.06] text-[#48484a]'
								}`}
							>
								<Flag aria-hidden="true" size={14} fill={draftFlagged ? 'currentColor' : 'none'} />
								<span>{draftFlagged ? 'Flagged' : 'Off'}</span>
							</button>
						</div>

						{selectedView.type === 'smart' && lists.length > 0 && (
							<label className="min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3">
								<span className="text-[16px]">List</span>
								<select
									value={draftListId || lists[0]?.id || ''}
									onChange={e => onChangeListId(e.target.value)}
									aria-label="Target list"
									className={`text-[16px] bg-transparent outline-none text-right ${
										darkMode ? 'text-[#f5f5f7]' : 'text-[#1d1d1f]'
									}`}
								>
									{lists.map(list => (
										<option
											key={list.id}
											value={list.id}
											className={darkMode ? 'bg-[#1c1c1e] text-white' : 'bg-white text-black'}
										>
											{list.name}
										</option>
									))}
								</select>
							</label>
						)}
					</div>
				</div>
			</form>
		</div>
	);
}

export interface MobileEditReminderSheetProps {
	darkMode: boolean;
	today: string;
	editingId: string;
	editTitle: string;
	editNotes: string;
	editDueDate: string;
	editDueTime: string;
	editError: string | null;
	sheetRef: RefObject<HTMLFormElement>;
	titleInputRef: RefObject<HTMLInputElement>;
	onChangeTitle: (value: string) => void;
	onChangeNotes: (value: string) => void;
	onChangeDueDate: (value: string) => void;
	onChangeDueTime: (value: string) => void;
	onCancel: () => void;
	onCommit: (id: string) => void;
}

export function MobileEditReminderSheet({
	darkMode,
	today,
	editingId,
	editTitle,
	editNotes,
	editDueDate,
	editDueTime,
	editError,
	sheetRef,
	titleInputRef,
	onChangeTitle,
	onChangeNotes,
	onChangeDueDate,
	onChangeDueTime,
	onCancel,
	onCommit,
}: MobileEditReminderSheetProps) {
	return (
		<div
			className="@xl:hidden motion-smooth-fade absolute inset-0 z-40 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
			onClick={onCancel}
		>
			<form
				ref={sheetRef}
				role="dialog"
				aria-modal="true"
				onSubmit={e => {
					e.preventDefault();
					onCommit(editingId);
				}}
				aria-label="Edit reminder"
				onClick={e => e.stopPropagation()}
				onKeyDown={e => {
					if (e.key === 'Escape') {
						e.stopPropagation();
						onCancel();
					}
				}}
				className={`motion-smooth-sheet w-full max-h-[85%] flex flex-col rounded-t-[26px] pb-[max(env(safe-area-inset-bottom),1.5rem)] shadow-2xl border-t overflow-hidden ${
					darkMode
						? 'bg-[#1c1c1e] border-white/10 text-[#f5f5f7]'
						: 'bg-[#f2f2f7] border-black/10 text-[#1d1d1f]'
				}`}
			>
				<div
					aria-hidden="true"
					className="w-9 h-1 rounded-full bg-black/20 dark:bg-white/25 mx-auto mt-2.5 shrink-0"
				/>
				<div
					className={`flex items-center justify-between px-4 pt-2 pb-3 border-b shrink-0 ${
						darkMode ? 'border-white/10' : 'border-black/8'
					}`}
				>
					<button
						type="button"
						onClick={onCancel}
						className="text-[17px] text-ios-blue font-normal active:opacity-50 transition-opacity"
					>
						Cancel
					</button>
					<h2 className="text-[17px] font-semibold">Edit Reminder</h2>
					<button
						type="submit"
						disabled={editTitle.trim().length === 0}
						className="text-[17px] text-ios-blue font-semibold active:opacity-50 transition-opacity disabled:opacity-40"
					>
						Save
					</button>
				</div>

				<div className="flex-1 overflow-y-auto p-4 pb-6 space-y-4">
					{editError && (
						<div
							role="alert"
							className="px-3 py-2 text-xs rounded-xl bg-red-500/15 text-red-600 dark:text-red-400"
						>
							{editError}
						</div>
					)}
					<div
						className={`rounded-xl overflow-hidden divide-y ${
							darkMode
								? 'bg-[#2c2c2e] divide-white/10'
								: 'bg-white divide-black/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
						}`}
					>
						<input
							ref={titleInputRef}
							type="text"
							value={editTitle}
							onChange={e => onChangeTitle(e.target.value)}
							placeholder="Reminder title"
							aria-label="Edit reminder title"
							required
							className={`w-full min-h-[44px] px-3.5 py-2.5 bg-transparent text-[16px] font-medium outline-none ${
								darkMode
									? 'text-[#f5f5f7] placeholder:text-[#8e8e93]'
									: 'text-[#1d1d1f] placeholder:text-[#8e8e93]'
							}`}
						/>
						<input
							type="text"
							value={editNotes}
							onChange={e => onChangeNotes(e.target.value)}
							placeholder="Notes"
							aria-label="Edit reminder notes"
							className={`w-full min-h-[44px] px-3.5 py-2.5 bg-transparent text-[16px] outline-none ${
								darkMode
									? 'text-[#aeaeb2] placeholder:text-[#636366]'
									: 'text-[#6e6e73] placeholder:text-[#aeaeb2]'
							}`}
						/>
					</div>

					<div
						className={`rounded-xl overflow-hidden divide-y ${
							darkMode
								? 'bg-[#2c2c2e] divide-white/10'
								: 'bg-white divide-black/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
						}`}
					>
						<label className="min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3">
							<span className="text-[16px]">Date</span>
							<input
								type="date"
								value={editDueDate}
								onChange={e => onChangeDueDate(e.target.value)}
								aria-label="Edit due date"
								className={`text-[16px] bg-transparent outline-none text-right ${
									darkMode ? 'text-[#f5f5f7] [color-scheme:dark]' : 'text-[#1d1d1f]'
								}`}
							/>
						</label>
						<label className="min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3">
							<span className="text-[16px]">Time</span>
							<input
								type="time"
								value={editDueTime}
								onChange={e => {
									onChangeDueTime(e.target.value);
									if (e.target.value && !editDueDate) {
										onChangeDueDate(today);
									}
								}}
								aria-label="Edit due time"
								className={`text-[16px] bg-transparent outline-none text-right ${
									darkMode ? 'text-[#f5f5f7] [color-scheme:dark]' : 'text-[#1d1d1f]'
								}`}
							/>
						</label>
					</div>
				</div>
			</form>
		</div>
	);
}
