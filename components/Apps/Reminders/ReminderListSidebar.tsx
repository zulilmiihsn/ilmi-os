'use client';

import type { CSSProperties } from 'react';
import {
	AlertCircle,
	Calendar,
	CalendarClock,
	Check,
	ChevronRight,
	Flag,
	Inbox,
	List,
	Minus,
	Plus,
	Search,
	Trash2,
	X,
} from 'lucide-react';
import {
	REMINDER_COLOR_HEX,
	formatDueDateLabel,
	formatDueTimeLabel,
	getListIncompleteCount,
	getPrioritySymbol,
	isReminderOverdue,
	type ReminderItem,
	type ReminderList,
	type SelectedView,
	type SmartListCounts,
	type SmartListId,
} from './remindersStorage';

export function getSmartListMeta(
	id: SmartListId,
	darkMode: boolean
): { label: string; accent: string; badgeBg: string } {
	switch (id) {
		case 'today':
			return {
				label: 'Today',
				accent: darkMode ? '#0a84ff' : '#007aff',
				badgeBg: darkMode ? '#0a84ff' : '#007aff',
			};
		case 'scheduled':
			return {
				label: 'Scheduled',
				accent: darkMode ? '#ff453a' : '#ff3b30',
				badgeBg: darkMode ? '#ff453a' : '#ff3b30',
			};
		case 'all':
			return {
				label: 'All',
				accent: darkMode ? '#e5e5ea' : '#2c2c2e',
				badgeBg: darkMode ? '#52525b' : '#3a3a3c',
			};
		case 'flagged':
			return {
				label: 'Flagged',
				accent: darkMode ? '#ff9f0a' : '#ff9500',
				badgeBg: darkMode ? '#ff9f0a' : '#ff9500',
			};
		case 'completed':
			return {
				label: 'Completed',
				accent: darkMode ? '#98989d' : '#636366',
				badgeBg: darkMode ? '#636366' : '#636366',
			};
	}
}

export interface ReminderListSidebarProps {
	darkMode: boolean;
	mobileView: 'lists' | 'detail';
	hasNavigated: boolean;
	alertMessage: string | null;
	hasSearch: boolean;
	searchQuery: string;
	onSearchQueryChange: (value: string) => void;
	isEditingLists: boolean;
	onToggleEditingLists: () => void;
	lists: ReminderList[];
	reminders: ReminderItem[];
	visibleReminders: ReminderItem[];
	listById: Map<string, ReminderList>;
	pendingCompleteIds: Set<string>;
	selectedView: SelectedView;
	smartCounts: SmartListCounts;
	viewCompletedCount: number;
	showCompleted: boolean;
	onToggleShowCompleted: () => void;
	today: string;
	onOpenView: (view: SelectedView) => void;
	onToggleComplete: (id: string) => void;
	onDeleteList: (listId: string) => void;
	onMobileNewReminder: () => void;
	onOpenAddList: (resetEditing?: boolean) => void;
}

export function ReminderListSidebar({
	darkMode,
	mobileView,
	hasNavigated,
	alertMessage,
	hasSearch,
	searchQuery,
	onSearchQueryChange,
	isEditingLists,
	onToggleEditingLists,
	lists,
	reminders,
	visibleReminders,
	listById,
	pendingCompleteIds,
	selectedView,
	smartCounts,
	viewCompletedCount,
	showCompleted,
	onToggleShowCompleted,
	today,
	onOpenView,
	onToggleComplete,
	onDeleteList,
	onMobileNewReminder,
	onOpenAddList,
}: ReminderListSidebarProps) {
	const smartTiles: ReadonlyArray<{
		id: Exclude<SmartListId, 'completed'>;
		icon: typeof Calendar;
		count: number;
	}> = [
		{ id: 'today', icon: Calendar, count: smartCounts.today },
		{ id: 'scheduled', icon: CalendarClock, count: smartCounts.scheduled },
		{ id: 'all', icon: Inbox, count: smartCounts.all },
		{ id: 'flagged', icon: Flag, count: smartCounts.flagged },
	];

	const completedMeta = getSmartListMeta('completed', darkMode);
	const isCompletedSelected =
		!hasSearch && selectedView.type === 'smart' && selectedView.id === 'completed';

	return (
		<aside
			aria-label="Reminder lists"
			className={`${
				mobileView === 'lists' ? (hasNavigated ? 'flex ios-push-left' : 'flex') : 'hidden @xl:flex'
			} relative flex-col w-full @xl:w-[250px] shrink-0 h-full overflow-hidden @xl:border-r ${
				darkMode
					? 'bg-black @xl:bg-[#161618] border-white/10'
					: 'bg-[#f2f2f7] @xl:bg-[#f5f5f7] border-black/10'
			}`}
		>
			{alertMessage && (
				<div
					role="alert"
					className="@xl:hidden mx-3 mt-3 px-3 py-2 text-xs rounded-lg flex items-start gap-2 bg-red-500/15 text-red-600 dark:text-red-400"
				>
					<AlertCircle aria-hidden="true" size={14} className="shrink-0 mt-0.5" />
					<span>{alertMessage}</span>
				</div>
			)}

			{/* Mobile iOS 18 Top Header with Edit / Done */}
			{!hasSearch && (
				<div className="flex @xl:hidden items-center justify-end px-4 pt-2.5 pb-0.5 shrink-0">
					<button
						type="button"
						onClick={onToggleEditingLists}
						disabled={!isEditingLists && lists.length <= 1}
						className={`text-[17px] text-ios-blue active:opacity-60 transition-opacity disabled:opacity-40 ${
							isEditingLists ? 'font-semibold' : 'font-normal'
						}`}
					>
						{isEditingLists ? 'Done' : 'Edit'}
					</button>
				</div>
			)}

			{/* Compact Search Bar */}
			<div className="px-4 @xl:px-3 pt-2 @xl:pt-3 pb-2 shrink-0">
				<div className="flex items-center gap-2">
					<div
						className={`relative flex-1 flex items-center rounded-[10px] @xl:rounded-lg px-2.5 h-9 @xl:h-8 transition-colors ${
							darkMode
								? 'bg-[#767680]/24 @xl:bg-white/[0.08] @xl:focus-within:bg-white/[0.12]'
								: 'bg-[#767680]/12 @xl:bg-black/[0.06] @xl:focus-within:bg-black/[0.09]'
						}`}
					>
						<Search
							aria-hidden="true"
							size={15}
							className={
								darkMode
									? 'text-[#ebebf5]/60 @xl:text-[#98989d] shrink-0'
									: 'text-[#3c3c43]/60 @xl:text-[#8e8e93] shrink-0'
							}
						/>
						<input
							type="search"
							autoComplete="off"
							value={searchQuery}
							onChange={e => onSearchQueryChange(e.target.value)}
							placeholder="Search"
							aria-label="Search reminders"
							className={`w-full bg-transparent text-[17px] @xl:text-[13px] leading-tight pl-2 pr-5 outline-none appearance-none [&::-webkit-search-cancel-button]:hidden ${
								darkMode
									? 'text-[#f5f5f7] placeholder:text-[#ebebf5]/60 @xl:placeholder:text-[#8e8e93]'
									: 'text-[#1d1d1f] placeholder:text-[#3c3c43]/60 @xl:placeholder:text-[#8e8e93]'
							}`}
						/>
						{searchQuery.length > 0 && (
							<button
								type="button"
								onClick={() => onSearchQueryChange('')}
								aria-label="Clear search"
								className={`absolute right-2 p-0.5 rounded-full transition-colors after:absolute after:-inset-2 after:content-[''] ${
									darkMode
										? 'text-[#ebebf5]/60 @xl:text-[#98989d] hover:text-white'
										: 'text-[#3c3c43]/60 @xl:text-[#8e8e93] hover:text-[#1d1d1f]'
								}`}
							>
								<X aria-hidden="true" size={14} className="@xl:w-3 @xl:h-3" />
							</button>
						)}
					</div>
					{searchQuery.length > 0 && (
						<button
							type="button"
							onClick={() => onSearchQueryChange('')}
							className="@xl:hidden shrink-0 text-[17px] font-normal text-ios-blue active:opacity-60 transition-opacity"
						>
							Cancel
						</button>
					)}
				</div>
			</div>

			{/* Scrollable Smart Lists, Custom Lists & Inline Mobile Search Results */}
			<div className="flex-1 overflow-y-auto px-4 @xl:px-3 pb-24 @xl:pb-3">
				{hasSearch && (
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
								className={`rounded-xl px-5 py-10 text-center ${
									darkMode ? 'bg-[#1c1c1e]' : 'bg-white'
								}`}
							>
								<p
									className={`text-sm font-semibold ${
										darkMode ? 'text-[#c7c7cc]' : 'text-[#48484a]'
									}`}
								>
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
								{visibleReminders.map(item => {
									const ownerList = listById.get(item.listId);
									const listPalette = REMINDER_COLOR_HEX[ownerList?.color ?? 'blue'];
									const itemAccent = darkMode ? listPalette.dark : listPalette.light;
									const isPendingComplete = pendingCompleteIds.has(item.id);
									const isVisuallyCompleted = item.completed || isPendingComplete;
									const overdue = isReminderOverdue(
										item.dueDate,
										isVisuallyCompleted,
										today,
										item.dueTime
									);
									const prioritySymbol = getPrioritySymbol(item.priority);

									return (
										<li
											key={item.id}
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
													<Check
														aria-hidden="true"
														size={12}
														strokeWidth={3}
														className="text-white"
													/>
												)}
											</button>

											<button
												type="button"
												onClick={() => {
													if (ownerList) {
														onOpenView({ type: 'list', id: ownerList.id });
													} else {
														onOpenView({ type: 'smart', id: 'all' });
													}
												}}
												className="flex-1 min-w-0 text-left active:opacity-70 transition-opacity"
											>
												<p className="text-[15px] leading-snug break-words">
													{prioritySymbol && (
														<span
															style={{ color: itemAccent }}
															className="font-bold tracking-tight mr-1.5"
														>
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
								})}
							</ul>
						)}
					</div>
				)}

				<div className={`${hasSearch ? 'hidden @xl:block' : 'block'} space-y-4`}>
					{/* 2x2 Smart List Tiles */}
					<div className="grid grid-cols-2 gap-3 @xl:gap-2.5 pt-1">
						{smartTiles.map(tile => {
							const Icon = tile.icon;
							const meta = getSmartListMeta(tile.id, darkMode);
							const isSelected =
								!hasSearch && selectedView.type === 'smart' && selectedView.id === tile.id;

							return (
								<button
									key={tile.id}
									type="button"
									onClick={() => onOpenView({ type: 'smart', id: tile.id })}
									aria-pressed={isSelected}
									style={
										{
											'--tile-accent': meta.badgeBg,
										} as CSSProperties
									}
									className={`group flex flex-col justify-between rounded-xl p-3 @xl:p-2.5 text-left transition-all duration-150 active:scale-[0.98] ${
										isSelected
											? `${
													darkMode
														? 'bg-[#1c1c1e] text-[#f5f5f7]'
														: 'bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
												} @xl:bg-[var(--tile-accent)] @xl:text-white @xl:shadow-sm`
											: darkMode
												? 'bg-[#1c1c1e] @xl:bg-[#252528] hover:bg-[#2c2c30] text-[#f5f5f7]'
												: 'bg-white hover:bg-black/[0.02] text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
									}`}
								>
									<div className="flex items-center justify-between w-full mb-2">
										<span
											className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors bg-[var(--tile-accent)] text-white ${
												isSelected ? '@xl:bg-white @xl:text-[var(--tile-accent)]' : ''
											}`}
										>
											<Icon aria-hidden="true" size={14} strokeWidth={2.2} />
										</span>
										<span
											className={`text-[24px] @xl:text-[21px] font-bold leading-none tabular-nums ${
												isSelected
													? `${darkMode ? 'text-[#f5f5f7]' : 'text-[#1d1d1f]'} @xl:text-white`
													: darkMode
														? 'text-[#f5f5f7]'
														: 'text-[#1d1d1f]'
											}`}
										>
											{tile.count}
										</span>
									</div>
									<span
										className={`text-[14px] @xl:text-xs font-semibold truncate ${
											isSelected
												? `${darkMode ? 'text-[#a1a1a6]' : 'text-[#6e6e73]'} @xl:text-white`
												: darkMode
													? 'text-[#a1a1a6]'
													: 'text-[#6e6e73]'
										}`}
									>
										{meta.label}
									</span>
								</button>
							);
						})}
					</div>

					{/* Completed Tile Row */}
					<button
						type="button"
						onClick={() => onOpenView({ type: 'smart', id: 'completed' })}
						aria-pressed={isCompletedSelected}
						style={
							{
								'--tile-accent': completedMeta.badgeBg,
							} as CSSProperties
						}
						className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 @xl:px-2.5 @xl:py-2 transition-all duration-150 active:scale-[0.98] ${
							isCompletedSelected
								? `${
										darkMode
											? 'bg-[#1c1c1e] text-[#f5f5f7]'
											: 'bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
									} @xl:bg-[var(--tile-accent)] @xl:text-white @xl:shadow-sm`
								: darkMode
									? 'bg-[#1c1c1e] @xl:bg-[#252528] hover:bg-[#2c2c30] text-[#f5f5f7]'
									: 'bg-white hover:bg-black/[0.02] text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
						}`}
					>
						<div className="flex items-center gap-2.5 min-w-0">
							<span
								className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[var(--tile-accent)] text-white ${
									isCompletedSelected ? '@xl:bg-white @xl:text-[var(--tile-accent)]' : ''
								}`}
							>
								<Check aria-hidden="true" size={14} strokeWidth={2.5} />
							</span>
							<span
								className={`text-[15px] @xl:text-xs font-semibold truncate ${
									isCompletedSelected
										? `${darkMode ? 'text-[#a1a1a6]' : 'text-[#6e6e73]'} @xl:text-white`
										: darkMode
											? 'text-[#a1a1a6]'
											: 'text-[#6e6e73]'
								}`}
							>
								Completed
							</span>
						</div>
						<span
							className={`text-[17px] @xl:text-[15px] font-bold tabular-nums ${
								isCompletedSelected
									? `${darkMode ? 'text-[#f5f5f7]' : 'text-[#1d1d1f]'} @xl:text-white`
									: darkMode
										? 'text-[#f5f5f7]'
										: 'text-[#1d1d1f]'
							}`}
						>
							{smartCounts.completed}
						</span>
					</button>

					{/* MY LISTS Section */}
					<div>
						<div className="px-1.5 mb-2 @xl:mb-1.5 flex items-center justify-between">
							<h2
								className={`text-[19px] font-bold tracking-tight @xl:text-[11px] @xl:font-semibold @xl:tracking-wider @xl:uppercase ${
									darkMode
										? 'text-[#f5f5f7] @xl:text-[#8e8e93]'
										: 'text-[#1d1d1f] @xl:text-[#6e6e73]'
								}`}
							>
								My Lists
							</h2>
						</div>
						<ul
							role="list"
							className={`rounded-xl overflow-hidden @xl:rounded-none @xl:overflow-visible @xl:space-y-0.5 @xl:bg-transparent @xl:shadow-none ${
								darkMode ? 'bg-[#1c1c1e]' : 'bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
							}`}
						>
							{lists.map((list, idx) => {
								const palette = REMINDER_COLOR_HEX[list.color];
								const colorHex = darkMode ? palette.dark : palette.light;
								const count = getListIncompleteCount(reminders, list.id);
								const isSelected =
									!hasSearch && selectedView.type === 'list' && selectedView.id === list.id;
								const isLastList = idx === lists.length - 1;

								return (
									<li key={list.id} className="group relative flex items-center @xl:gap-1">
										{!isLastList && (
											<span
												aria-hidden="true"
												className={`@xl:hidden pointer-events-none absolute bottom-0 right-0 left-[54px] h-px ${
													darkMode ? 'bg-white/[0.08]' : 'bg-black/[0.08]'
												}`}
											/>
										)}
										{isEditingLists && lists.length > 1 && (
											<button
												type="button"
												onClick={() => onDeleteList(list.id)}
												aria-label={`Delete list ${list.name}`}
												className="@xl:hidden ml-3 w-6 h-6 rounded-full bg-[#ff3b30] dark:bg-[#ff453a] text-white flex items-center justify-center shrink-0 active:scale-90 transition-transform"
											>
												<Minus aria-hidden="true" size={14} strokeWidth={3} />
											</button>
										)}
										<button
											type="button"
											onClick={() => onOpenView({ type: 'list', id: list.id })}
											aria-current={isSelected ? 'page' : undefined}
											style={
												{
													'--list-accent': colorHex,
												} as CSSProperties
											}
											className={`flex-1 flex items-center justify-between gap-2 px-3.5 py-2.5 @xl:rounded-lg @xl:px-2 @xl:py-1.5 text-left transition-colors active:opacity-70 @xl:active:opacity-100 @xl:active:scale-[0.98] min-w-0 ${
												isSelected
													? darkMode
														? 'text-[#f5f5f7] @xl:bg-[#0a84ff] @xl:text-white'
														: 'text-[#1d1d1f] @xl:bg-[#007aff] @xl:text-white'
													: darkMode
														? '@xl:hover:bg-white/[0.06] text-[#f5f5f7]'
														: '@xl:hover:bg-black/[0.05] text-[#1d1d1f]'
											}`}
										>
											<div className="flex items-center gap-3 @xl:gap-2.5 min-w-0">
												<span
													className={`w-7 h-7 @xl:w-6 @xl:h-6 rounded-full flex items-center justify-center shrink-0 bg-[var(--list-accent)] text-white ${
														isSelected ? '@xl:bg-white @xl:text-[var(--list-accent)]' : ''
													}`}
												>
													<List aria-hidden="true" size={14} strokeWidth={2.2} />
												</span>
												<span className="text-[16px] @xl:text-[13px] font-normal @xl:font-medium truncate">
													{list.name}
												</span>
											</div>
											<div className="flex items-center gap-1.5 shrink-0">
												<span
													className={`text-[16px] @xl:text-[13px] font-normal @xl:font-medium tabular-nums ${
														isSelected ? 'text-[#8e8e93] @xl:text-white/90' : 'text-[#8e8e93]'
													}`}
												>
													{count}
												</span>
												<ChevronRight
													aria-hidden="true"
													size={16}
													className="@xl:hidden shrink-0 text-[#c7c7cc] dark:text-[#48484a]"
												/>
											</div>
										</button>
										{lists.length > 1 && (
											<button
												type="button"
												onClick={() => onDeleteList(list.id)}
												aria-label={`Delete list ${list.name}`}
												className={`hidden @xl:inline-flex opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-md transition-opacity ${
													darkMode
														? 'text-[#8e8e93] hover:text-[#ff453a] hover:bg-white/[0.06]'
														: 'text-[#8e8e93] hover:text-[#ff3b30] hover:bg-black/[0.05]'
												}`}
											>
												<Trash2 aria-hidden="true" size={12} />
											</button>
										)}
									</li>
								);
							})}
						</ul>
					</div>
				</div>
			</div>

			{/* iOS 26/27 Liquid Glass Floating Lists Pill Bar */}
			<div className="flex @xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe flex-col px-4 pt-1.5 select-none">
				<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full flex items-center justify-between px-4 gap-3">
					<button
						type="button"
						onClick={onMobileNewReminder}
						className="inline-flex items-center gap-2 text-[17px] font-semibold text-ios-blue active:opacity-60 transition-opacity"
					>
						<span className="w-6 h-6 rounded-full bg-ios-blue text-white flex items-center justify-center">
							<Plus aria-hidden="true" size={15} strokeWidth={2.7} />
						</span>
						<span>New Reminder</span>
					</button>
					<button
						type="button"
						onClick={() => onOpenAddList(true)}
						className="text-[17px] font-normal text-ios-blue active:opacity-60 transition-opacity"
					>
						Add List
					</button>
				</div>
			</div>

			{/* Desktop macOS Sidebar Footer */}
			<div
				className={`hidden @xl:block shrink-0 border-t px-3 py-2.5 ${
					darkMode ? 'border-white/10' : 'border-black/10'
				}`}
			>
				<button
					type="button"
					onClick={() => onOpenAddList(false)}
					className={`flex w-full items-center gap-2 px-2 py-1.5 rounded-lg text-[13px] font-medium transition-colors active:scale-[0.98] ${
						darkMode
							? 'text-[#a1a1a6] hover:text-white hover:bg-white/[0.06]'
							: 'text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-black/[0.05]'
					}`}
				>
					<Plus aria-hidden="true" size={15} />
					<span>Add List</span>
				</button>
			</div>
		</aside>
	);
}
