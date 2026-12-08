'use client';

import { Bell, Calendar, Check, Clock, Flag, Trash2 } from 'lucide-react';
import {
	REMINDER_COLOR_HEX,
	formatDueDateLabel,
	formatDueTimeLabel,
	getPrioritySymbol,
	isReminderOverdue,
	type ReminderItem,
	type ReminderList,
} from './remindersStorage';

export interface ReminderRowProps {
	item: ReminderItem;
	ownerList: ReminderList | undefined;
	darkMode: boolean;
	today: string;
	isPendingComplete: boolean;
	showListBadgeOnRows: boolean;
	isEditing: boolean;
	editTitle: string;
	editNotes: string;
	editDueDate: string;
	editDueTime: string;
	editError: string | null;
	onChangeEditTitle: (value: string) => void;
	onChangeEditNotes: (value: string) => void;
	onChangeEditDueDate: (value: string) => void;
	onChangeEditDueTime: (value: string) => void;
	onToggleComplete: (id: string) => void;
	onStartEdit: (item: ReminderItem) => void;
	onCommitEdit: (id: string) => void;
	onCancelEdit: () => void;
	onToggleFlag: (id: string) => void;
	onDelete: (id: string) => void;
}

export function ReminderRow({
	item,
	ownerList,
	darkMode,
	today,
	isPendingComplete,
	showListBadgeOnRows,
	isEditing,
	editTitle,
	editNotes,
	editDueDate,
	editDueTime,
	editError,
	onChangeEditTitle,
	onChangeEditNotes,
	onChangeEditDueDate,
	onChangeEditDueTime,
	onToggleComplete,
	onStartEdit,
	onCommitEdit,
	onCancelEdit,
	onToggleFlag,
	onDelete,
}: ReminderRowProps) {
	const listPalette = REMINDER_COLOR_HEX[ownerList?.color ?? 'blue'];
	const itemAccent = darkMode ? listPalette.dark : listPalette.light;
	const isVisuallyCompleted = item.completed || isPendingComplete;
	const overdue = isReminderOverdue(item.dueDate, isVisuallyCompleted, today, item.dueTime);
	const prioritySymbol = getPrioritySymbol(item.priority);

	return (
		<li
			className={`group flex items-start gap-3 py-2.5 transition-all duration-300 ${
				isPendingComplete ? 'opacity-55' : 'opacity-100'
			}`}
		>
			{/* Tactile Circular Checkbox */}
			<button
				type="button"
				role="checkbox"
				aria-checked={isVisuallyCompleted}
				aria-label={
					isPendingComplete
						? `Undo completing "${item.title}"`
						: item.completed
							? `Mark "${item.title}" as incomplete`
							: `Mark "${item.title}" as completed`
				}
				onClick={() => onToggleComplete(item.id)}
				style={
					isVisuallyCompleted
						? {
								backgroundColor: itemAccent,
								borderColor: itemAccent,
							}
						: {
								borderColor: darkMode ? '#636366' : '#c7c7cc',
							}
				}
				className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-200 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ios-blue ${
					isPendingComplete ? 'scale-105' : ''
				}`}
			>
				{isVisuallyCompleted && (
					<Check aria-hidden="true" size={12} strokeWidth={3} className="text-white" />
				)}
			</button>

			{/* Reminder Body */}
			<div className="flex-1 min-w-0">
				{isEditing && (
					<div className="hidden @xl:block space-y-1.5">
						<input
							type="text"
							value={editTitle}
							onChange={e => onChangeEditTitle(e.target.value)}
							onKeyDown={e => {
								if (e.key === 'Enter') {
									e.preventDefault();
									onCommitEdit(item.id);
								} else if (e.key === 'Escape') {
									onCancelEdit();
								}
							}}
							aria-label="Edit reminder title"
							autoFocus
							className={`w-full rounded px-2 py-0.5 text-sm font-medium border outline-none ${
								darkMode
									? 'bg-[#2c2c2e] border-white/15 text-[#f5f5f7]'
									: 'bg-[#f5f5f7] border-black/15 text-[#1d1d1f]'
							}`}
						/>
						<input
							type="text"
							value={editNotes}
							onChange={e => onChangeEditNotes(e.target.value)}
							onKeyDown={e => {
								if (e.key === 'Enter') {
									e.preventDefault();
									onCommitEdit(item.id);
								} else if (e.key === 'Escape') {
									onCancelEdit();
								}
							}}
							placeholder="Notes"
							aria-label="Edit reminder notes"
							className={`w-full rounded px-2 py-0.5 text-xs border outline-none ${
								darkMode
									? 'bg-[#2c2c2e] border-white/15 text-[#aeaeb2]'
									: 'bg-[#f5f5f7] border-black/15 text-[#6e6e73]'
							}`}
						/>
						<div className="flex flex-wrap items-center gap-1.5 pt-0.5">
							<input
								type="date"
								value={editDueDate}
								onChange={e => onChangeEditDueDate(e.target.value)}
								aria-label="Edit due date"
								className={`h-6 rounded px-1.5 text-[11px] border outline-none ${
									darkMode
										? 'bg-[#2c2c2e] border-white/15 text-[#f5f5f7] [color-scheme:dark]'
										: 'bg-white border-black/15 text-[#1d1d1f]'
								}`}
							/>
							<input
								type="time"
								value={editDueTime}
								onChange={e => {
									onChangeEditDueTime(e.target.value);
									if (e.target.value && !editDueDate) {
										onChangeEditDueDate(today);
									}
								}}
								aria-label="Edit due time"
								className={`h-6 rounded px-1.5 text-[11px] border outline-none ${
									darkMode
										? 'bg-[#2c2c2e] border-white/15 text-[#f5f5f7] [color-scheme:dark]'
										: 'bg-white border-black/15 text-[#1d1d1f]'
								}`}
							/>
							<button
								type="button"
								onClick={() => onCommitEdit(item.id)}
								className="h-6 px-2.5 rounded text-[11px] font-semibold bg-ios-blue text-white"
							>
								Save
							</button>
							<button
								type="button"
								onClick={onCancelEdit}
								className={`h-6 px-2 rounded text-[11px] font-medium ${
									darkMode ? 'text-[#a1a1a6]' : 'text-[#6e6e73]'
								}`}
							>
								Cancel
							</button>
						</div>
						{editError && (
							<p role="alert" className="text-[11px] text-red-600 dark:text-red-400">
								{editError}
							</p>
						)}
					</div>
				)}
				<div className={isEditing ? '@xl:hidden' : ''}>
					<button
						type="button"
						onClick={() => onStartEdit(item)}
						className="block w-full text-left group/title"
					>
						<p className="text-[14px] leading-snug break-words">
							{prioritySymbol && (
								<span style={{ color: itemAccent }} className="font-bold tracking-tight mr-1.5">
									{prioritySymbol}
								</span>
							)}
							<span
								className={`font-medium transition-colors ${
									isVisuallyCompleted
										? 'line-through text-[#8e8e93]'
										: darkMode
											? 'text-[#f5f5f7]'
											: 'text-[#1d1d1f]'
								}`}
							>
								{item.title}
							</span>
							{isPendingComplete && (
								<span className="ml-1.5 text-[11px] font-medium text-ios-blue">
									Completed · Click circle to undo
								</span>
							)}
						</p>
					</button>

					{item.notes.length > 0 && (
						<p
							className={`mt-0.5 text-xs leading-relaxed break-words ${
								isVisuallyCompleted ? 'line-through ' : ''
							}${darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]'}`}
						>
							{item.notes}
						</p>
					)}

					{(item.dueDate !== null || (showListBadgeOnRows && ownerList)) && (
						<div className="mt-1.5 flex flex-wrap items-center gap-2">
							{item.dueDate !== null && (
								<span
									className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded ${
										overdue
											? darkMode
												? 'bg-[#ff453a]/15 text-[#ff453a]'
												: 'bg-[#ff3b30]/10 text-[#ff3b30]'
											: darkMode
												? 'bg-white/[0.06] text-[#aeaeb2]'
												: 'bg-black/[0.05] text-[#6e6e73]'
									}`}
								>
									{item.dueTime ? (
										<Clock aria-hidden="true" size={11} />
									) : (
										<Calendar aria-hidden="true" size={11} />
									)}
									<span>
										{formatDueDateLabel(item.dueDate, today)}
										{item.dueTime ? `, ${formatDueTimeLabel(item.dueTime)}` : ''}
									</span>
									{item.notifiedAt && !item.completed && (
										<Bell
											aria-label="Notification sent"
											size={10}
											className="ml-0.5 text-ios-blue"
										/>
									)}
								</span>
							)}

							{showListBadgeOnRows && ownerList && (
								<span
									className={`inline-flex items-center gap-1 text-[11px] font-medium ${
										darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]'
									}`}
								>
									<span
										aria-hidden="true"
										style={{ backgroundColor: itemAccent }}
										className="w-2 h-2 rounded-full shrink-0"
									/>
									<span>{ownerList.name}</span>
								</span>
							)}
						</div>
					)}
				</div>
			</div>

			{/* Row Actions: Flag & Delete */}
			<div className="flex items-center gap-1 shrink-0 pt-0.5">
				<button
					type="button"
					onClick={() => onToggleFlag(item.id)}
					aria-pressed={item.flagged}
					aria-label={item.flagged ? `Remove flag from "${item.title}"` : `Flag "${item.title}"`}
					className={`p-1.5 rounded-md transition-all active:scale-90 ${
						item.flagged
							? 'text-[#ff9500]'
							: darkMode
								? 'text-[#636366] hover:text-[#ff9f0a] hover:bg-white/[0.06]'
								: 'text-[#aeaeb2] hover:text-[#ff9500] hover:bg-black/[0.05]'
					}`}
				>
					<Flag aria-hidden="true" size={14} fill={item.flagged ? 'currentColor' : 'none'} />
				</button>
				<button
					type="button"
					onClick={() => onDelete(item.id)}
					aria-label={`Delete "${item.title}"`}
					className={`p-1.5 rounded-md transition-all active:scale-90 ${
						darkMode
							? 'text-[#636366] hover:text-[#ff453a] hover:bg-white/[0.06]'
							: 'text-[#aeaeb2] hover:text-[#ff3b30] hover:bg-black/[0.05]'
					}`}
				>
					<Trash2 aria-hidden="true" size={14} />
				</button>
			</div>
		</li>
	);
}
