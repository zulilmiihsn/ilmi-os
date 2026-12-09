'use client';

import { Calendar, Check, ChevronRight } from 'lucide-react';
import {
	REMINDER_COLOR_HEX,
	formatDueDateLabel,
	formatDueTimeLabel,
	getPrioritySymbol,
	isReminderOverdue,
	type ReminderItem,
	type ReminderList,
	type SelectedView,
} from './remindersStorage';

export interface MobileSearchResultsProps {
	darkMode: boolean;
	visibleReminders: ReminderItem[];
	listById: Map<string, ReminderList>;
	pendingCompleteIds: Set<string>;
	viewCompletedCount: number;
	showCompleted: boolean;
	today: string;
	onToggleShowCompleted: () => void;
	onToggleComplete: (id: string) => void;
	onSelectResult: (view: SelectedView) => void;
}

interface MobileSearchResultRowProps {
	item: ReminderItem;
	ownerList: ReminderList | undefined;
	darkMode: boolean;
	today: string;
	isPendingComplete: boolean;
	onToggleComplete: (id: string) => void;
	onSelectResult: (view: SelectedView) => void;
}

function MobileSearchResultRow({
	item,
	ownerList,
	darkMode,
	today,
	isPendingComplete,
	onToggleComplete,
	onSelectResult,
}: MobileSearchResultRowProps) {
	const listPalette = REMINDER_COLOR_HEX[ownerList?.color ?? 'blue'];
	const itemAccent = darkMode ? listPalette.dark : listPalette.light;
	const isVisuallyCompleted = item.completed || isPendingComplete;
	const overdue = isReminderOverdue(item.dueDate, isVisuallyCompleted, today, item.dueTime);
	const prioritySymbol = getPrioritySymbol(item.priority);

	return (
		<li
			className={`flex items-start gap-3 px-3.5 py-2.5 transition-opacity ${
				isPendingComplete ? 'opacity-55' : 'opacity-100'
			}`}
		>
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
				className="mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all active:scale-90"
			>
				{isVisuallyCompleted && (
					<Check aria-hidden="true" size={12} strokeWidth={3} className="text-white" />
				)}
			</button>

			<button
				type="button"
				onClick={() => {
					if (ownerList) {
						onSelectResult({ type: 'list', id: ownerList.id });
					} else {
						onSelectResult({ type: 'smart', id: 'all' });
					}
				}}
				className="flex-1 min-w-0 text-left active:opacity-70 transition-opacity"
			>
				<p className="text-[15px] leading-snug break-words">
					{prioritySymbol && (
						<span style={{ color: itemAccent }} className="font-bold tracking-tight mr-1.5">
							{prioritySymbol}
						</span>
					)}
					<span
						className={`font-medium ${
							isVisuallyCompleted
								? 'line-through text-[#8e8e93]'
								: darkMode
									? 'text-[#f5f5f7]'
									: 'text-[#1d1d1f]'
						}`}
					>
						{item.title}
					</span>
				</p>
				{item.notes.length > 0 && (
					<p
						className={`mt-0.5 text-xs line-clamp-2 break-words ${
							darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]'
						}`}
					>
						{item.notes}
					</p>
				)}
				<div className="mt-1 flex flex-wrap items-center gap-2">
					{item.dueDate !== null && (
						<span
							className={`inline-flex items-center gap-1 text-[11px] font-medium ${
								overdue
									? 'text-[#ff3b30] dark:text-[#ff453a]'
									: darkMode
										? 'text-[#8e8e93]'
										: 'text-[#6e6e73]'
							}`}
						>
							<Calendar aria-hidden="true" size={11} />
							<span>
								{formatDueDateLabel(item.dueDate, today)}
								{item.dueTime ? `, ${formatDueTimeLabel(item.dueTime)}` : ''}
							</span>
						</span>
					)}
					{ownerList && (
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
			</button>

			<ChevronRight
				aria-hidden="true"
				size={15}
				className="mt-1 shrink-0 text-[#c7c7cc] dark:text-[#48484a]"
			/>
		</li>
	);
}

export function MobileSearchResults({
	darkMode,
	visibleReminders,
	listById,
	pendingCompleteIds,
	viewCompletedCount,
	showCompleted,
	today,
	onToggleShowCompleted,
	onToggleComplete,
	onSelectResult,
}: MobileSearchResultsProps) {
	return (
		<div className="@xl:hidden pt-1 space-y-2.5">
			<div className="flex items-center justify-between px-1">
				<h2
					className={`text-xs font-semibold uppercase tracking-wider ${
						darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]'
					}`}
				>
					{visibleReminders.length} {visibleReminders.length === 1 ? 'Result' : 'Results'}
				</h2>
				{(viewCompletedCount > 0 || showCompleted) && (
					<button
						type="button"
						onClick={onToggleShowCompleted}
						aria-pressed={showCompleted}
						className="text-xs font-medium text-ios-blue active:opacity-60"
					>
						{showCompleted ? 'Hide Completed' : `Show Completed (${viewCompletedCount})`}
					</button>
				)}
			</div>

			{visibleReminders.length === 0 ? (
				<div
					className={`rounded-xl px-5 py-10 text-center ${darkMode ? 'bg-[#1c1c1e]' : 'bg-white'}`}
				>
					<p className={`text-sm font-semibold ${darkMode ? 'text-[#c7c7cc]' : 'text-[#48484a]'}`}>
						No Matching Reminders
					</p>
					<p className={`mt-1 text-xs ${darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]'}`}>
						Try a different keyword or clear the search filter.
					</p>
				</div>
			) : (
				<ul
					role="list"
					className={`rounded-xl overflow-hidden divide-y ${
						darkMode
							? 'bg-[#1c1c1e] divide-white/[0.08]'
							: 'bg-white divide-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
					}`}
				>
					{visibleReminders.map(item => (
						<MobileSearchResultRow
							key={item.id}
							item={item}
							ownerList={listById.get(item.listId)}
							darkMode={darkMode}
							today={today}
							isPendingComplete={pendingCompleteIds.has(item.id)}
							onToggleComplete={onToggleComplete}
							onSelectResult={onSelectResult}
						/>
					))}
				</ul>
			)}
		</div>
	);
}
