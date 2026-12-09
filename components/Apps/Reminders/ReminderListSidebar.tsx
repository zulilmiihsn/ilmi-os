'use client';

import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
	AlertCircle,
	Calendar,
	CalendarClock,
	Check,
	ChevronRight,
	Flag,
	Inbox,
	List,
	ListTodo,
	Minus,
	MoreHorizontal,
	Plus,
	Search,
	Trash2,
	X,
} from 'lucide-react';
import {
	REMINDER_COLOR_HEX,
	getListIncompleteCount,
	type ReminderItem,
	type ReminderList,
	type SelectedView,
	type SmartListCounts,
	type SmartListId,
} from './remindersStorage';

export function getSmartListMeta(
	id: SmartListId,
	darkMode: boolean
): { label: string; accent: string; badgeBg: string; fabBg: string; cardGradient: string } {
	switch (id) {
		case 'today':
			return {
				label: 'Today',
				accent: darkMode ? '#0a84ff' : '#007aff',
				badgeBg: darkMode ? '#0a84ff' : '#007aff',
				fabBg: darkMode ? '#0a84ff' : '#007aff',
				cardGradient: darkMode
					? 'linear-gradient(145deg, #4f9eff 0%, #2478ed 50%, #155dc8 100%)'
					: 'linear-gradient(145deg, #6db8ff 0%, #3d8ef8 50%, #1e74f0 100%)',
			};
		case 'scheduled':
			return {
				label: 'Scheduled',
				accent: darkMode ? '#ff453a' : '#ff3b30',
				badgeBg: darkMode ? '#ff453a' : '#ff3b30',
				fabBg: darkMode ? '#ff453a' : '#ff3b30',
				cardGradient: darkMode
					? 'linear-gradient(145deg, #e57a74 0%, #d4554f 50%, #bd3f39 100%)'
					: 'linear-gradient(145deg, #f39a94 0%, #e56c65 50%, #d84f49 100%)',
			};
		case 'all':
			return {
				label: 'All',
				accent: darkMode ? '#e5e5ea' : '#2c2c2e',
				badgeBg: darkMode ? '#52525b' : '#3a3a3c',
				fabBg: darkMode ? '#52525b' : '#3a3a3c',
				cardGradient: darkMode
					? 'linear-gradient(145deg, #525359 0%, #313237 52%, #1f2024 100%)'
					: 'linear-gradient(145deg, #626369 0%, #3a3b40 52%, #242529 100%)',
			};
		case 'flagged':
			return {
				label: 'Flagged',
				accent: darkMode ? '#ff9f0a' : '#ff9500',
				badgeBg: darkMode ? '#ff9f0a' : '#ff9500',
				fabBg: darkMode ? '#ff9f0a' : '#ff9500',
				cardGradient: darkMode
					? 'linear-gradient(145deg, #e8b85a 0%, #d9992e 50%, #c27e16 100%)'
					: 'linear-gradient(145deg, #f8d07c 0%, #efb146 50%, #e29522 100%)',
			};
		case 'completed':
			return {
				label: 'Completed',
				accent: darkMode ? '#98989d' : '#636366',
				badgeBg: darkMode ? '#636366' : '#636366',
				fabBg: darkMode ? '#636366' : '#636366',
				cardGradient: darkMode
					? 'linear-gradient(145deg, #828891 0%, #646a73 52%, #50555d 100%)'
					: 'linear-gradient(145deg, #adb3bc 0%, #8e959f 52%, #787f89 100%)',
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
	selectedView: SelectedView;
	smartCounts: SmartListCounts;
	today: string;
	onOpenView: (view: SelectedView) => void;
	onDeleteList: (listId: string) => void;
	onMobileNewReminder: () => void;
	onOpenAddList: (resetEditing?: boolean) => void;
	renderMobileSearchResults: (onCloseSearch: () => void) => ReactNode;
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
	selectedView,
	smartCounts,
	today,
	onOpenView,
	onDeleteList,
	onMobileNewReminder,
	onOpenAddList,
	renderMobileSearchResults,
}: ReminderListSidebarProps) {
	const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
	const mobileSearchInputRef = useRef<HTMLInputElement>(null);
	const isMobileSearchVisible = mobileSearchOpen || hasSearch;
	const todayDayNumber = Number(today.split('-')[2]) || new Date().getDate();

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

			{/* Top-Right Floating Liquid Glass Action Capsule (Search · Add List · More/Edit) */}
			{!isMobileSearchVisible && (
				<div className="flex @xl:hidden items-center justify-end px-4 pt-2.5 pb-1.5 shrink-0">
					{isEditingLists ? (
						<button
							type="button"
							onClick={onToggleEditingLists}
							className="ios-glass-pill inline-flex items-center justify-center h-[38px] px-4 rounded-full text-[15px] leading-none font-semibold text-ios-blue active:scale-95 transition-transform"
						>
							Done
						</button>
					) : (
						<div className="ios-glass-pill inline-flex items-center h-[40px] px-1.5 gap-0.5 rounded-full">
							<button
								type="button"
								onClick={() => {
									setMobileSearchOpen(true);
									requestAnimationFrame(() => mobileSearchInputRef.current?.focus());
								}}
								aria-label="Search reminders"
								className="w-9 h-8 rounded-full flex items-center justify-center text-[#1d1d1f] dark:text-white active:scale-90 transition-transform"
							>
								<Search aria-hidden="true" size={18} strokeWidth={2} />
							</button>
							<button
								type="button"
								onClick={() => onOpenAddList(true)}
								aria-label="Add List"
								className="w-9 h-8 rounded-full flex items-center justify-center text-[#1d1d1f] dark:text-white active:scale-90 transition-transform"
							>
								<ListTodo aria-hidden="true" size={18} strokeWidth={1.9} />
							</button>
							<button
								type="button"
								onClick={onToggleEditingLists}
								disabled={lists.length <= 1}
								aria-label="Edit lists"
								className="w-9 h-8 rounded-full flex items-center justify-center text-[#1d1d1f] dark:text-white active:scale-90 transition-transform disabled:opacity-35"
							>
								<MoreHorizontal aria-hidden="true" size={18} strokeWidth={2.1} />
							</button>
						</div>
					)}
				</div>
			)}

			{/* Search Bar (always visible on Desktop @xl+; slides open on Mobile when Search icon tapped) */}
			<div
				className={`${isMobileSearchVisible ? 'block' : 'hidden @xl:block'} px-4 @xl:px-3 pt-2 @xl:pt-3 pb-2 shrink-0`}
			>
				<div className="flex items-center gap-2">
					<div
						className={`relative flex-1 flex items-center rounded-full @xl:rounded-lg px-3 @xl:px-2.5 h-10 @xl:h-8 transition-colors ${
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
							ref={mobileSearchInputRef}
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
								className={`absolute right-2.5 @xl:right-2 p-0.5 rounded-full transition-colors after:absolute after:-inset-2 after:content-[''] ${
									darkMode
										? 'text-[#ebebf5]/60 @xl:text-[#98989d] hover:text-white'
										: 'text-[#3c3c43]/60 @xl:text-[#8e8e93] hover:text-[#1d1d1f]'
								}`}
							>
								<X aria-hidden="true" size={14} className="@xl:w-3 @xl:h-3" />
							</button>
						)}
					</div>
					{isMobileSearchVisible && (
						<button
							type="button"
							onClick={() => {
								onSearchQueryChange('');
								setMobileSearchOpen(false);
							}}
							className="@xl:hidden shrink-0 text-[16px] font-medium text-ios-blue active:opacity-60 transition-opacity"
						>
							Cancel
						</button>
					)}
				</div>
			</div>

			{/* Scrollable Smart Lists, Custom Lists & Inline Mobile Search Results */}
			<div className="flex-1 overflow-y-auto px-4 @xl:px-3 pb-24 @xl:pb-3">
				{hasSearch && renderMobileSearchResults(() => setMobileSearchOpen(false))}

				<div className={`${hasSearch ? 'hidden @xl:block' : 'block'} space-y-5 @xl:space-y-4`}>
					{/* Vibrant Full-Color Smart List Cards (Mobile) + Classic Compact Bento (Desktop) */}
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
											'--tile-gradient': meta.cardGradient,
										} as CSSProperties
									}
									className={`group relative overflow-hidden flex flex-col justify-between min-h-[72px] @xl:min-h-0 rounded-[18px] @xl:rounded-xl p-3 @xl:p-2.5 text-left transition-all duration-150 active:scale-[0.97] [background:var(--tile-gradient)] text-white shadow-[0_6px_18px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.28)] @xl:shadow-none ${
										isSelected
											? '@xl:[background:var(--tile-accent)] @xl:text-white @xl:shadow-sm'
											: darkMode
												? '@xl:[background:#252528] @xl:hover:[background:#2c2c30] @xl:text-[#f5f5f7]'
												: '@xl:[background:#ffffff] @xl:hover:[background:rgba(0,0,0,0.02)] @xl:text-[#1d1d1f] @xl:shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
									}`}
								>
									{/* Soft luminous top-left specular bloom on mobile colored cards */}
									<span
										aria-hidden="true"
										className="@xl:hidden pointer-events-none absolute -top-6 -left-6 w-28 h-28 rounded-full bg-white/20 blur-xl"
									/>
									<div className="relative z-10 flex items-center justify-between w-full mb-1.5 @xl:mb-2">
										{/* Mobile: direct crisp white glyph; Desktop: colored circular badge */}
										<span
											className={`w-7 h-7 flex items-center justify-center shrink-0 transition-colors rounded-none bg-transparent text-white @xl:rounded-full @xl:bg-[var(--tile-accent)] @xl:text-white ${
												isSelected ? '@xl:bg-white @xl:text-[var(--tile-accent)]' : ''
											}`}
										>
											{tile.id === 'today' ? (
												<span className="relative inline-flex items-center justify-center">
													<Calendar
														aria-hidden="true"
														className="w-[22px] h-[22px] @xl:w-3.5 @xl:h-3.5"
														strokeWidth={2}
													/>
													<span className="@xl:hidden absolute top-[7px] text-[8.5px] font-bold leading-none tabular-nums">
														{todayDayNumber}
													</span>
												</span>
											) : (
												<Icon
													aria-hidden="true"
													className="w-[22px] h-[22px] @xl:w-3.5 @xl:h-3.5"
													strokeWidth={2}
													fill={tile.id === 'flagged' ? 'currentColor' : 'none'}
												/>
											)}
										</span>
										<span
											className={`text-[26px] @xl:text-[21px] font-bold leading-none tabular-nums text-white ${
												isSelected
													? '@xl:text-white'
													: darkMode
														? '@xl:text-[#f5f5f7]'
														: '@xl:text-[#1d1d1f]'
											}`}
										>
											{tile.count}
										</span>
									</div>
									<span
										className={`relative z-10 text-[15px] @xl:text-xs font-semibold truncate text-white/95 ${
											isSelected
												? '@xl:text-white'
												: darkMode
													? '@xl:text-[#a1a1a6]'
													: '@xl:text-[#6e6e73]'
										}`}
									>
										{meta.label}
									</span>
								</button>
							);
						})}

						{/* Mobile 5th Smart Card (Completed) sits inside the 2-column grid */}
						<button
							type="button"
							onClick={() => onOpenView({ type: 'smart', id: 'completed' })}
							aria-pressed={isCompletedSelected}
							style={{ background: completedMeta.cardGradient }}
							className="@xl:hidden relative overflow-hidden flex flex-col justify-between min-h-[72px] rounded-[18px] p-3 text-left text-white shadow-[0_6px_18px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.28)] transition-transform duration-150 active:scale-[0.97]"
						>
							<span
								aria-hidden="true"
								className="pointer-events-none absolute -top-6 -left-6 w-28 h-28 rounded-full bg-white/20 blur-xl"
							/>
							<div className="relative z-10 flex items-center justify-between w-full mb-1.5">
								<span className="w-7 h-7 flex items-center justify-center shrink-0 text-white">
									<Check aria-hidden="true" size={23} strokeWidth={2.5} />
								</span>
								<span className="text-[26px] font-bold leading-none tabular-nums text-white">
									{smartCounts.completed}
								</span>
							</div>
							<span className="relative z-10 text-[15px] font-semibold truncate text-white/95">
								Completed
							</span>
						</button>
					</div>

					{/* Desktop macOS Completed Tile Row */}
					<button
						type="button"
						onClick={() => onOpenView({ type: 'smart', id: 'completed' })}
						aria-pressed={isCompletedSelected}
						style={
							{
								'--tile-accent': completedMeta.badgeBg,
							} as CSSProperties
						}
						className={`hidden @xl:flex w-full items-center justify-between rounded-xl px-2.5 py-2 transition-all duration-150 active:scale-[0.98] ${
							isCompletedSelected
								? 'bg-[var(--tile-accent)] text-white shadow-sm'
								: darkMode
									? 'bg-[#252528] hover:bg-[#2c2c30] text-[#f5f5f7]'
									: 'bg-white hover:bg-black/[0.02] text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
						}`}
					>
						<div className="flex items-center gap-2.5 min-w-0">
							<span
								className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-[var(--tile-accent)] text-white ${
									isCompletedSelected ? 'bg-white text-[var(--tile-accent)]' : ''
								}`}
							>
								<Check aria-hidden="true" size={14} strokeWidth={2.5} />
							</span>
							<span
								className={`text-xs font-semibold truncate ${
									isCompletedSelected
										? 'text-white'
										: darkMode
											? 'text-[#a1a1a6]'
											: 'text-[#6e6e73]'
								}`}
							>
								Completed
							</span>
						</div>
						<span
							className={`text-[15px] font-bold tabular-nums ${
								isCompletedSelected ? 'text-white' : darkMode ? 'text-[#f5f5f7]' : 'text-[#1d1d1f]'
							}`}
						>
							{smartCounts.completed}
						</span>
					</button>

					{/* MY LISTS Section */}
					<div>
						<div className="px-1.5 mb-2.5 @xl:mb-1.5 flex items-center justify-between">
							<h2
								className={`text-[20px] font-bold tracking-tight @xl:text-[11px] @xl:font-semibold @xl:tracking-wider @xl:uppercase ${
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
							className={`rounded-[22px] overflow-hidden @xl:rounded-none @xl:overflow-visible @xl:space-y-0.5 @xl:bg-transparent @xl:shadow-none ${
								darkMode ? 'bg-[#1c1c1e]' : 'bg-white shadow-[0_2px_10px_rgba(0,0,0,0.04)]'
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
												className={`@xl:hidden pointer-events-none absolute bottom-0 right-0 left-[60px] h-px ${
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
											className={`flex-1 flex items-center justify-between gap-2 px-4 py-3.5 @xl:rounded-lg @xl:px-2 @xl:py-1.5 text-left transition-colors active:opacity-70 @xl:active:opacity-100 @xl:active:scale-[0.98] min-w-0 ${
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
													className={`w-8 h-8 @xl:w-6 @xl:h-6 rounded-full flex items-center justify-center shrink-0 bg-[var(--list-accent)] text-white ${
														isSelected ? '@xl:bg-white @xl:text-[var(--list-accent)]' : ''
													}`}
												>
													<List
														aria-hidden="true"
														className="w-4 h-4 @xl:w-3.5 @xl:h-3.5"
														strokeWidth={2.2}
													/>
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

			{/* Floating Bottom-Right Blue + FAB (New Reminder) */}
			<div className="flex @xl:hidden absolute bottom-0 right-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe pr-5 pt-1.5 select-none">
				<button
					type="button"
					onClick={onMobileNewReminder}
					aria-label="New Reminder"
					className="pointer-events-auto w-[54px] h-[54px] rounded-full bg-ios-blue text-white flex items-center justify-center shadow-[0_10px_26px_rgba(0,122,255,0.42),inset_0_1px_0_rgba(255,255,255,0.35)] active:scale-90 transition-transform duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ios-blue"
				>
					<Plus aria-hidden="true" size={26} strokeWidth={2.5} />
				</button>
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
