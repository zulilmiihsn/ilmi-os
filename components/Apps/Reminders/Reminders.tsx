'use client';

import { useState, useEffect, useMemo, useRef, useCallback, type CSSProperties } from 'react';
import {
	AlertCircle,
	Bell,
	Calendar,
	CalendarClock,
	Check,
	ChevronLeft,
	ChevronRight,
	Clock,
	Flag,
	Inbox,
	List,
	Minus,
	Plus,
	Search,
	Trash2,
	X,
} from 'lucide-react';
import { useSettingsStore } from '../../../stores/settings';
import { useFocusTrap } from '../../../utils/hooks/useFocusTrap';
import { useRestoreFocus } from '../../../utils/hooks/useRestoreFocus';
import {
	REMINDERS_CHANGED_EVENT,
	REMINDERS_STORAGE_KEY,
	REMINDER_COLOR_HEX,
	REMINDER_PRIORITIES,
	addDaysToDateString,
	addReminder,
	addReminderList,
	clearCompletedReminders,
	computeOffsetDateTime,
	deleteReminder,
	deleteReminderList,
	filterReminders,
	formatDueDateLabel,
	formatDueTimeLabel,
	getListIncompleteCount,
	getPrioritySymbol,
	getSmartListCounts,
	getTodayDateString,
	getViewCompletedCount,
	isReminderOverdue,
	loadRemindersResult,
	saveReminders,
	toggleReminderCompleted,
	toggleReminderFlagged,
	updateReminder,
	type ReminderColor,
	type ReminderItem,
	type ReminderList,
	type ReminderPriority,
	type RemindersData,
	type SelectedView,
	type SmartListId,
} from './remindersStorage';
import { AddListModal } from './AddListModal';

const COMPLETE_DELAY_MS = 1600;

const PRIORITY_LABELS: Record<ReminderPriority, string> = {
	none: 'None',
	low: '!',
	medium: '!!',
	high: '!!!',
};

function getSmartListMeta(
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

export default function Reminders() {
	const darkMode = useSettingsStore(s => s.darkMode);

	const [mounted, setMounted] = useState(false);
	const [data, setData] = useState<RemindersData>({ lists: [], reminders: [] });
	const [storageCorrupted, setStorageCorrupted] = useState(false);
	const [saveFailed, setSaveFailed] = useState(false);
	const storageCorruptedRef = useRef(false);

	const [selectedView, setSelectedView] = useState<SelectedView>({ type: 'smart', id: 'today' });
	const [mobileView, setMobileView] = useState<'lists' | 'detail'>('lists');
	const [hasNavigated, setHasNavigated] = useState(false);
	const [isEditingLists, setIsEditingLists] = useState(false);
	const [searchQuery, setSearchQuery] = useState('');
	const [showCompleted, setShowCompleted] = useState(false);

	// Inline add reminder form state
	const [isAddingReminder, setIsAddingReminder] = useState(false);
	const [draftTitle, setDraftTitle] = useState('');
	const [draftNotes, setDraftNotes] = useState('');
	const [draftDueDate, setDraftDueDate] = useState('');
	const [draftDueTime, setDraftDueTime] = useState('');
	const [draftPriority, setDraftPriority] = useState<ReminderPriority>('none');
	const [draftFlagged, setDraftFlagged] = useState(false);
	const [draftListId, setDraftListId] = useState('');
	const addTitleInputRef = useRef<HTMLInputElement | null>(null);
	const mobileAddTitleInputRef = useRef<HTMLInputElement | null>(null);

	// Inline title/notes/schedule editing state
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editTitle, setEditTitle] = useState('');
	const [editNotes, setEditNotes] = useState('');
	const [editDueDate, setEditDueDate] = useState('');
	const [editDueTime, setEditDueTime] = useState('');

	// Delayed completion grace window (authentic macOS check -> strikethrough -> fade out)
	const [pendingCompleteIds, setPendingCompleteIds] = useState<Set<string>>(() => new Set());
	const pendingTimersRef = useRef<Map<string, number>>(new Map());
	const dataRef = useRef<RemindersData>(data);
	dataRef.current = data;

	// Add List modal state + focus management
	const [isAddListOpen, setIsAddListOpen] = useState(false);
	const [newListName, setNewListName] = useState('');
	const [newListColor, setNewListColor] = useState<ReminderColor>('blue');
	const [addListError, setAddListError] = useState<string | null>(null);
	const addListDialogRef = useRef<HTMLDivElement | null>(null);
	const addListNameInputRef = useRef<HTMLInputElement | null>(null);
	useRestoreFocus(isAddListOpen, addListDialogRef);
	useFocusTrap(isAddListOpen, addListDialogRef);

	const today = getTodayDateString();

	// Load on mount
	useEffect(() => {
		const loaded = loadRemindersResult();
		setData(loaded.data);
		const isCorrupted = loaded.status === 'invalid';
		storageCorruptedRef.current = isCorrupted;
		setStorageCorrupted(isCorrupted);
		setSaveFailed(loaded.status === 'unavailable');
		setMounted(true);
	}, []);

	// Cross-tab & same-document live sync (keeps notifiedAt and external edits fresh)
	useEffect(() => {
		if (!mounted) return;
		const syncFromStorage = () => {
			const reloaded = loadRemindersResult();
			const isCorrupted = reloaded.status === 'invalid';
			storageCorruptedRef.current = isCorrupted;
			setStorageCorrupted(isCorrupted);
			if (!isCorrupted) {
				setSaveFailed(reloaded.status === 'unavailable');
			}
			setData(reloaded.data);
		};
		const handleStorage = (event: StorageEvent) => {
			if (event.key !== null && event.key !== REMINDERS_STORAGE_KEY) return;
			syncFromStorage();
		};
		window.addEventListener('storage', handleStorage);
		window.addEventListener(REMINDERS_CHANGED_EVENT, syncFromStorage);
		return () => {
			window.removeEventListener('storage', handleStorage);
			window.removeEventListener(REMINDERS_CHANGED_EVENT, syncFromStorage);
		};
	}, [mounted]);

	// Flush pending delayed completions cleanly on unmount so no check-off is lost
	useEffect(() => {
		const timers = pendingTimersRef.current;
		return () => {
			if (timers.size === 0) return;
			let latest = dataRef.current;
			for (const [id, timer] of timers.entries()) {
				window.clearTimeout(timer);
				const item = latest.reminders.find(r => r.id === id);
				if (item && !item.completed) {
					latest = toggleReminderCompleted(latest, id);
				}
			}
			timers.clear();
			if (!storageCorruptedRef.current) {
				saveReminders(latest, { writeLocked: storageCorruptedRef.current });
			}
		};
	}, []);

	// Keep selected custom list valid if deleted from another tab
	useEffect(() => {
		if (
			selectedView.type === 'list' &&
			data.lists.length > 0 &&
			!data.lists.some(l => l.id === selectedView.id)
		) {
			setSelectedView({ type: 'smart', id: 'today' });
		}
	}, [data.lists, selectedView]);

	// Escape to close + initial input focus for Add List modal
	useEffect(() => {
		if (!isAddListOpen) return;
		const frame = window.requestAnimationFrame(() => {
			addListNameInputRef.current?.focus();
		});

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				setAddListError(null);
				setIsAddListOpen(false);
			}
		};

		document.addEventListener('keydown', handleKeyDown);
		return () => {
			window.cancelAnimationFrame(frame);
			document.removeEventListener('keydown', handleKeyDown);
		};
	}, [isAddListOpen]);

	const commitData = useCallback((next: RemindersData): boolean => {
		if (storageCorruptedRef.current) {
			setSaveFailed(true);
			return false;
		}
		const persisted = saveReminders(next, { writeLocked: storageCorruptedRef.current });
		if (persisted) {
			setData(next);
		}
		setSaveFailed(!persisted);
		return persisted;
	}, []);

	const listById = useMemo(() => {
		const map = new Map<string, ReminderList>();
		for (const list of data.lists) {
			map.set(list.id, list);
		}
		return map;
	}, [data.lists]);

	const smartCounts = useMemo(
		() => getSmartListCounts(data.reminders, today),
		[data.reminders, today]
	);

	const viewCompletedCount = useMemo(
		() => getViewCompletedCount(data.reminders, selectedView, searchQuery, today),
		[data.reminders, selectedView, searchQuery, today]
	);

	const visibleReminders = useMemo(
		() =>
			filterReminders(data.reminders, {
				view: selectedView,
				showCompleted,
				searchQuery,
				today,
			}),
		[data.reminders, selectedView, showCompleted, searchQuery, today]
	);

	const activeList =
		selectedView.type === 'list' ? (listById.get(selectedView.id) ?? null) : null;

	const headerInfo = useMemo(() => {
		if (searchQuery.trim().length > 0) {
			return {
				title: `Results for "${searchQuery.trim()}"`,
				accent: darkMode ? '#0a84ff' : '#007aff',
				count: visibleReminders.length,
			};
		}
		if (selectedView.type === 'smart') {
			const meta = getSmartListMeta(selectedView.id, darkMode);
			return {
				title: meta.label,
				accent: meta.accent,
				count: smartCounts[selectedView.id],
			};
		}
		const colorKey = activeList?.color ?? 'blue';
		const palette = REMINDER_COLOR_HEX[colorKey];
		return {
			title: activeList?.name ?? 'Reminders',
			accent: darkMode ? palette.dark : palette.light,
			count: activeList ? getListIncompleteCount(data.reminders, activeList.id) : 0,
		};
	}, [
		searchQuery,
		selectedView,
		darkMode,
		visibleReminders.length,
		smartCounts,
		activeList,
		data.reminders,
	]);

	const flushPendingCompletions = useCallback(() => {
		const timers = pendingTimersRef.current;
		if (timers.size === 0) return;
		let latest = dataRef.current;
		for (const [id, timer] of timers.entries()) {
			window.clearTimeout(timer);
			const item = latest.reminders.find(r => r.id === id);
			if (item && !item.completed) {
				latest = toggleReminderCompleted(latest, id);
			}
		}
		timers.clear();
		setPendingCompleteIds(new Set());
		commitData(latest);
	}, [commitData]);

	const openView = (nextView: SelectedView) => {
		flushPendingCompletions();
		setHasNavigated(true);
		setSelectedView(nextView);
		setMobileView('detail');
		setIsEditingLists(false);
		setSearchQuery('');
		setIsAddingReminder(false);
		setEditingId(null);
	};

	const openNewReminderForm = () => {
		const defaultList =
			selectedView.type === 'list' ? selectedView.id : (data.lists[0]?.id ?? '');
		setDraftListId(defaultList);
		setDraftTitle('');
		setDraftNotes('');
		setDraftDueDate(
			selectedView.type === 'smart' &&
				(selectedView.id === 'today' || selectedView.id === 'scheduled')
				? today
				: ''
		);
		setDraftDueTime('');
		setDraftPriority('none');
		setDraftFlagged(selectedView.type === 'smart' && selectedView.id === 'flagged');
		setIsAddingReminder(true);
		window.requestAnimationFrame(() => {
			if (addTitleInputRef.current && addTitleInputRef.current.offsetParent !== null) {
				addTitleInputRef.current.focus();
			} else {
				mobileAddTitleInputRef.current?.focus();
			}
		});
	};

	const handleCreateReminder = (event: React.FormEvent) => {
		event.preventDefault();
		const targetList = draftListId || data.lists[0]?.id || '';
		const created = addReminder(data, {
			listId: targetList,
			title: draftTitle,
			notes: draftNotes,
			dueDate: draftDueDate || null,
			dueTime: draftDueTime || null,
			priority: draftPriority,
			flagged: draftFlagged,
		});
		if (!created) return;
		const saved = commitData(created.data);
		if (saved) {
			setDraftTitle('');
			setDraftNotes('');
			setDraftDueTime('');
			setDraftPriority('none');
			setIsAddingReminder(false);
		}
	};

	const handleToggleComplete = (id: string) => {
		const target = data.reminders.find(r => r.id === id);
		if (!target) return;

		// Clicking a pending-complete checkbox cancels the timer (instant Undo!)
		const existingTimer = pendingTimersRef.current.get(id);
		if (existingTimer) {
			window.clearTimeout(existingTimer);
			pendingTimersRef.current.delete(id);
			setPendingCompleteIds(prev => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
			return;
		}

		// When checking off an incomplete reminder in a filtered view (Show Completed off),
		// display checked + strikethrough state briefly before fading into Completed like macOS.
		const shouldDelayHide =
			!target.completed &&
			!showCompleted &&
			!(selectedView.type === 'smart' && selectedView.id === 'completed');

		if (!shouldDelayHide) {
			commitData(toggleReminderCompleted(data, id));
			return;
		}

		setPendingCompleteIds(prev => {
			const next = new Set(prev);
			next.add(id);
			return next;
		});

		const timer = window.setTimeout(() => {
			pendingTimersRef.current.delete(id);
			setPendingCompleteIds(prev => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
			commitData(toggleReminderCompleted(dataRef.current, id));
		}, COMPLETE_DELAY_MS);
		pendingTimersRef.current.set(id, timer);
	};

	const handleToggleFlag = (id: string) => {
		commitData(toggleReminderFlagged(data, id));
	};

	const handleDeleteReminder = (id: string) => {
		const existingTimer = pendingTimersRef.current.get(id);
		if (existingTimer) {
			window.clearTimeout(existingTimer);
			pendingTimersRef.current.delete(id);
			setPendingCompleteIds(prev => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
		}
		if (editingId === id) setEditingId(null);
		commitData(deleteReminder(data, id));
	};

	const startEditingReminder = (item: ReminderItem) => {
		setEditingId(item.id);
		setEditTitle(item.title);
		setEditNotes(item.notes);
		setEditDueDate(item.dueDate ?? '');
		setEditDueTime(item.dueTime ?? '');
	};

	const commitEditReminder = (id: string) => {
		if (editTitle.trim().length > 0) {
			commitData(
				updateReminder(data, id, {
					title: editTitle,
					notes: editNotes,
					dueDate: editDueDate || null,
					dueTime: editDueTime || null,
				})
			);
		}
		setEditingId(null);
	};

	const handleCreateList = (event: React.FormEvent) => {
		event.preventDefault();
		const created = addReminderList(data, { name: newListName, color: newListColor });
		if (!created) return;
		const saved = commitData(created.data);
		if (saved) {
			setNewListName('');
			setNewListColor('blue');
			setAddListError(null);
			setIsEditingLists(false);
			setIsAddListOpen(false);
			setHasNavigated(true);
			setSelectedView({ type: 'list', id: created.list.id });
			setMobileView('detail');
		} else {
			setAddListError(
				storageCorruptedRef.current
					? 'Stored reminders data is corrupted. Could not create list so existing data is preserved.'
					: 'Could not save list. Storage may be unavailable — your draft is kept open.'
			);
		}
	};

	const handleDeleteList = (listId: string) => {
		if (data.lists.length <= 1) return;
		const next = deleteReminderList(data, listId);
		const saved = commitData(next);
		if (saved) {
			if (next.lists.length <= 1) {
				setIsEditingLists(false);
			}
			if (selectedView.type === 'list' && selectedView.id === listId) {
				setSelectedView({ type: 'smart', id: 'today' });
			}
		}
	};

	const handleClearCompleted = () => {
		commitData(clearCompletedReminders(data));
	};

	if (!mounted) return null;

	const hasSearch = searchQuery.trim().length > 0;

	const isCompletedSmartView =
		!hasSearch &&
		selectedView.type === 'smart' &&
		selectedView.id === 'completed';

	const canAddReminders = data.lists.length > 0 && !isCompletedSmartView;

	const showListBadgeOnRows = hasSearch || selectedView.type === 'smart';

	const alertMessage = storageCorrupted
		? 'Stored reminders data is corrupted. Showing default reminders in read-only mode so your saved data is not overwritten.'
		: saveFailed
			? 'Could not save reminders. Storage may be unavailable — changes may not persist.'
			: null;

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
		!hasSearch &&
		selectedView.type === 'smart' &&
		selectedView.id === 'completed';

	return (
		<div className="reminders-app @container relative w-full h-full overflow-hidden font-sans select-none">
			<div
				className={`w-full h-full flex flex-col @xl:flex-row overflow-hidden transition-colors duration-200 ${
					darkMode
						? 'bg-black @xl:bg-[#1e1e20] text-[#f5f5f7]'
						: 'bg-[#f2f2f7] @xl:bg-white text-[#1d1d1f]'
				}`}
			>
				{/* Left Sidebar: full-width home on < @xl, fixed 250px pane on @xl+ */}
				<aside
					aria-label="Reminder lists"
					className={`${
						mobileView === 'lists'
							? hasNavigated
								? 'flex ios-push-left'
								: 'flex'
							: 'hidden @xl:flex'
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
								onClick={() => setIsEditingLists(prev => !prev)}
								disabled={!isEditingLists && data.lists.length <= 1}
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
									onChange={e => setSearchQuery(e.target.value)}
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
										onClick={() => setSearchQuery('')}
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
									onClick={() => setSearchQuery('')}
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
										{visibleReminders.length}{' '}
										{visibleReminders.length === 1 ? 'Result' : 'Results'}
									</h2>
									{(viewCompletedCount > 0 || showCompleted) && (
										<button
											type="button"
											onClick={() => setShowCompleted(prev => !prev)}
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
										<p
											className={`mt-1 text-xs ${
												darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]'
											}`}
										>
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
														onClick={() => handleToggleComplete(item.id)}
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
																openView({ type: 'list', id: ownerList.id });
															} else {
																openView({ type: 'smart', id: 'all' });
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
										!hasSearch &&
										selectedView.type === 'smart' &&
										selectedView.id === tile.id;

									return (
										<button
											key={tile.id}
											type="button"
											onClick={() => openView({ type: 'smart', id: tile.id })}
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
								onClick={() => openView({ type: 'smart', id: 'completed' })}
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
										darkMode
											? 'bg-[#1c1c1e]'
											: 'bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
									}`}
								>
									{data.lists.map((list, idx) => {
										const palette = REMINDER_COLOR_HEX[list.color];
										const colorHex = darkMode ? palette.dark : palette.light;
										const count = getListIncompleteCount(data.reminders, list.id);
										const isSelected =
											!hasSearch &&
											selectedView.type === 'list' &&
											selectedView.id === list.id;
										const isLastList = idx === data.lists.length - 1;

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
												{isEditingLists && data.lists.length > 1 && (
													<button
														type="button"
														onClick={() => handleDeleteList(list.id)}
														aria-label={`Delete list ${list.name}`}
														className="@xl:hidden ml-3 w-6 h-6 rounded-full bg-[#ff3b30] dark:bg-[#ff453a] text-white flex items-center justify-center shrink-0 active:scale-90 transition-transform"
													>
														<Minus aria-hidden="true" size={14} strokeWidth={3} />
													</button>
												)}
												<button
													type="button"
													onClick={() => openView({ type: 'list', id: list.id })}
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
												{data.lists.length > 1 && (
													<button
														type="button"
														onClick={() => handleDeleteList(list.id)}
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
								onClick={() => {
									setIsEditingLists(false);
									setHasNavigated(true);
									setMobileView('detail');
									openNewReminderForm();
								}}
								className="inline-flex items-center gap-2 text-[17px] font-semibold text-ios-blue active:opacity-60 transition-opacity"
							>
								<span className="w-6 h-6 rounded-full bg-ios-blue text-white flex items-center justify-center">
									<Plus aria-hidden="true" size={15} strokeWidth={2.7} />
								</span>
								<span>New Reminder</span>
							</button>
							<button
								type="button"
								onClick={() => {
									setAddListError(null);
									setIsEditingLists(false);
									setIsAddListOpen(true);
								}}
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
							onClick={() => {
								setAddListError(null);
								setIsAddListOpen(true);
							}}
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

				{/* Right Detail Pane */}
				<main
					aria-label={headerInfo.title}
					className={`${
						mobileView === 'detail' ? 'flex ios-push-right' : 'hidden @xl:flex'
					} relative flex-col flex-1 min-w-0 h-full overflow-hidden ${
						darkMode ? 'bg-black @xl:bg-[#1e1e20]' : 'bg-white'
					}`}
				>
					{alertMessage && (
						<div
							role="alert"
							className="mx-5 mt-3 px-3 py-2 text-xs rounded-lg flex items-start gap-2 shrink-0 bg-red-500/15 text-red-600 dark:text-red-400"
						>
							<AlertCircle aria-hidden="true" size={14} className="shrink-0 mt-0.5" />
							<span>{alertMessage}</span>
						</div>
					)}

					{/* Detail Header — authentic minimal macOS Reminders chrome */}
					<header
						className={`shrink-0 px-5 pt-3 @xl:pt-4 pb-2.5 border-b ${
							darkMode ? 'border-white/10' : 'border-black/[0.08]'
						}`}
					>
						<div className="flex items-center justify-between gap-2 mb-1 @xl:hidden">
							<button
								type="button"
								onClick={() => {
									setHasNavigated(true);
									setMobileView('lists');
									setSearchQuery('');
								}}
								className="inline-flex items-center gap-0.5 -ml-2 px-1.5 py-1 rounded-md text-[17px] font-normal text-ios-blue active:opacity-60 transition-opacity"
							>
								<ChevronLeft aria-hidden="true" size={22} strokeWidth={2.2} />
								<span>Lists</span>
							</button>
						</div>

						<div className="flex items-center justify-between gap-4">
							<h1
								style={{ color: headerInfo.accent }}
								className="text-[30px] leading-tight @xl:text-[26px] font-bold tracking-tight truncate"
							>
								{headerInfo.title}
							</h1>
							<div className="flex items-center gap-2.5 shrink-0">
								<span
									style={{ color: headerInfo.accent }}
									className="text-[30px] leading-tight @xl:text-[26px] font-light tabular-nums opacity-90"
								>
									{headerInfo.count}
								</span>
								{canAddReminders && (
									<button
										type="button"
										onClick={openNewReminderForm}
										aria-label="New Reminder"
										title="New Reminder"
										className={`hidden @xl:inline-flex w-7 h-7 rounded-md items-center justify-center transition-colors active:scale-95 ${
											darkMode
												? 'text-[#aeaeb2] hover:text-white hover:bg-white/[0.1]'
												: 'text-[#6e6e73] hover:text-[#1d1d1f] hover:bg-black/[0.06]'
										}`}
									>
										<Plus aria-hidden="true" size={17} strokeWidth={2.2} />
									</button>
								)}
							</div>
						</div>

						{/* macOS Completed Subheader Strip */}
						<div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
							{!isCompletedSmartView ? (
								<div className="flex items-center gap-1.5 text-[#8e8e93]">
									<span>{viewCompletedCount} Completed</span>
									<span aria-hidden="true">·</span>
									<button
										type="button"
										onClick={() => setShowCompleted(prev => !prev)}
										aria-pressed={showCompleted}
										className="font-medium text-ios-blue hover:underline focus-visible:outline-2 focus-visible:outline-ios-blue rounded-xs"
									>
										{showCompleted ? 'Hide' : 'Show'}
									</button>
								</div>
							) : (
								<div className="flex items-center gap-1.5 text-[#8e8e93]">
									<span>{viewCompletedCount} Completed</span>
									{viewCompletedCount > 0 && (
										<>
											<span aria-hidden="true">·</span>
											<button
												type="button"
												onClick={handleClearCompleted}
												className="font-medium text-[#ff3b30] dark:text-[#ff453a] hover:underline focus-visible:outline-2 focus-visible:outline-ios-blue rounded-xs"
											>
												Clear
											</button>
										</>
									)}
								</div>
							)}
						</div>
					</header>

					{/* Reminder List & Inline Add Row */}
					<div
						className={`flex-1 overflow-y-auto px-5 py-2 select-text ${
							canAddReminders ? 'pb-24 @xl:pb-4' : 'pb-[max(env(safe-area-inset-bottom),2rem)] @xl:pb-4'
						}`}
					>
						{isAddingReminder && canAddReminders && (
							<form
								onSubmit={handleCreateReminder}
								aria-label="New reminder"
								className={`hidden @xl:block mb-2 rounded-lg px-2.5 py-2.5 border transition-colors ${
									darkMode
										? 'bg-white/[0.04] border-white/10'
										: 'bg-[#f8f8fa] border-black/[0.08]'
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
											ref={addTitleInputRef}
											type="text"
											value={draftTitle}
											onChange={e => setDraftTitle(e.target.value)}
											onKeyDown={e => {
												if (e.key === 'Escape') {
													setIsAddingReminder(false);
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
											onChange={e => setDraftNotes(e.target.value)}
											onKeyDown={e => {
												if (e.key === 'Escape') {
													setIsAddingReminder(false);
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
												onChange={e => setDraftDueDate(e.target.value)}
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
													setDraftDueTime(nextTime);
													if (nextTime && !draftDueDate) {
														setDraftDueDate(today);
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
													setDraftDueDate(preset.dueDate);
													setDraftDueTime(preset.dueTime);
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
												onClick={() => setDraftDueDate(addDaysToDateString(today, 1))}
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
													darkMode
														? 'bg-[#2c2c2e] border-white/10'
														: 'bg-white border-black/10'
												}`}
											>
												{REMINDER_PRIORITIES.map(level => (
													<button
														key={level}
														type="button"
														onClick={() => setDraftPriority(level)}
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
												onClick={() => setDraftFlagged(prev => !prev)}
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
												<Flag
													aria-hidden="true"
													size={11}
													fill={draftFlagged ? 'currentColor' : 'none'}
												/>
											</button>
										</div>

										<div
											className={`mt-2.5 pt-2 border-t flex items-center justify-between gap-2 ${
												darkMode ? 'border-white/[0.08]' : 'border-black/[0.06]'
											}`}
										>
											<div className="flex items-center gap-2 min-w-0">
												{selectedView.type === 'smart' && data.lists.length > 0 && (
													<select
														value={draftListId || data.lists[0]?.id || ''}
														onChange={e => setDraftListId(e.target.value)}
														aria-label="Target list"
														className={`h-6 rounded-md px-1.5 text-[11px] border outline-none shrink-0 ${
															darkMode
																? 'bg-[#2c2c2e] border-white/10 text-[#f5f5f7]'
																: 'bg-white border-black/10 text-[#1d1d1f]'
														}`}
													>
														{data.lists.map(list => (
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
													onClick={() => setIsAddingReminder(false)}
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
						)}

						{visibleReminders.length === 0 ? (
							<div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-12">
								<div
									className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${
										darkMode ? 'bg-white/[0.06] text-[#8e8e93]' : 'bg-black/[0.05] text-[#8e8e93]'
									}`}
								>
									<Check aria-hidden="true" size={22} />
								</div>
								<p
									className={`text-sm font-semibold ${
										darkMode ? 'text-[#c7c7cc]' : 'text-[#48484a]'
									}`}
								>
									{searchQuery.trim().length > 0
										? 'No Matching Reminders'
										: isCompletedSmartView
											? 'No Completed Reminders'
											: 'No Reminders'}
								</p>
								<p
									className={`mt-1 text-xs max-w-[260px] ${
										darkMode ? 'text-[#8e8e93]' : 'text-[#6e6e73]'
									}`}
								>
									{searchQuery.trim().length > 0
										? 'Try a different keyword or clear the search filter.'
										: isCompletedSmartView
											? 'Completed reminders will appear here once checked off.'
											: 'Add a reminder below with a date, alert time, or priority.'}
								</p>
							</div>
						) : (
							<ul className="divide-y divide-black/[0.07] dark:divide-white/[0.08]" role="list">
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
									const isEditing = editingId === item.id;

									return (
										<li
											key={item.id}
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
												onClick={() => handleToggleComplete(item.id)}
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
													<Check
														aria-hidden="true"
														size={12}
														strokeWidth={3}
														className="text-white"
													/>
												)}
											</button>

											{/* Reminder Body */}
											<div className="flex-1 min-w-0">
												{isEditing && (
													<div className="hidden @xl:block space-y-1.5">
														<input
															type="text"
															value={editTitle}
															onChange={e => setEditTitle(e.target.value)}
															onKeyDown={e => {
																if (e.key === 'Enter') {
																	e.preventDefault();
																	commitEditReminder(item.id);
																} else if (e.key === 'Escape') {
																	setEditingId(null);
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
															onChange={e => setEditNotes(e.target.value)}
															onKeyDown={e => {
																if (e.key === 'Enter') {
																	e.preventDefault();
																	commitEditReminder(item.id);
																} else if (e.key === 'Escape') {
																	setEditingId(null);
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
																onChange={e => setEditDueDate(e.target.value)}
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
																	setEditDueTime(e.target.value);
																	if (e.target.value && !editDueDate) {
																		setEditDueDate(today);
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
																onClick={() => commitEditReminder(item.id)}
																className="h-6 px-2.5 rounded text-[11px] font-semibold bg-ios-blue text-white"
															>
																Save
															</button>
															<button
																type="button"
																onClick={() => setEditingId(null)}
																className={`h-6 px-2 rounded text-[11px] font-medium ${
																	darkMode ? 'text-[#a1a1a6]' : 'text-[#6e6e73]'
																}`}
															>
																Cancel
															</button>
														</div>
													</div>
												)}
												<div className={isEditing ? '@xl:hidden' : ''}>
													<button
														type="button"
														onClick={() => startEditingReminder(item)}
														className="block w-full text-left group/title"
													>
														<p className="text-[14px] leading-snug break-words">
															{prioritySymbol && (
																<span
																	style={{ color: itemAccent }}
																	className="font-bold tracking-tight mr-1.5"
																>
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

													{(item.dueDate !== null ||
														(showListBadgeOnRows && ownerList)) && (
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
													onClick={() => handleToggleFlag(item.id)}
													aria-pressed={item.flagged}
													aria-label={
														item.flagged
															? `Remove flag from "${item.title}"`
															: `Flag "${item.title}"`
													}
													className={`p-1.5 rounded-md transition-all active:scale-90 ${
														item.flagged
															? 'text-[#ff9500]'
															: darkMode
																? 'text-[#636366] hover:text-[#ff9f0a] hover:bg-white/[0.06]'
																: 'text-[#aeaeb2] hover:text-[#ff9500] hover:bg-black/[0.05]'
													}`}
												>
													<Flag
														aria-hidden="true"
														size={14}
														fill={item.flagged ? 'currentColor' : 'none'}
													/>
												</button>
												<button
													type="button"
													onClick={() => handleDeleteReminder(item.id)}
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
								})}
							</ul>
						)}
					</div>

					{/* iOS 26/27 Liquid Glass Floating Bottom Pill */}
					{canAddReminders && (
						<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-4 pt-1.5 flex justify-start select-none">
							<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full inline-flex items-center px-4 w-fit">
								<button
									type="button"
									onClick={openNewReminderForm}
									style={{ color: headerInfo.accent }}
									className="inline-flex items-center gap-2 text-[17px] font-semibold transition-transform active:scale-[0.98]"
								>
									<span
										style={{ backgroundColor: headerInfo.accent }}
										className="w-6 h-6 rounded-full text-white flex items-center justify-center"
									>
										<Plus aria-hidden="true" size={15} strokeWidth={2.7} />
									</span>
									<span>New Reminder</span>
								</button>
							</div>
						</div>
					)}
				</main>
			</div>

			{/* Mobile iOS New Reminder Bottom Sheet */}
			{isAddingReminder && canAddReminders && (
				<div
					className="@xl:hidden motion-smooth-fade absolute inset-0 z-40 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
					onClick={() => setIsAddingReminder(false)}
				>
					<form
						onSubmit={handleCreateReminder}
						aria-label="New reminder"
						onClick={e => e.stopPropagation()}
						onKeyDown={e => {
							if (e.key === 'Escape') {
								e.stopPropagation();
								setIsAddingReminder(false);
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
								onClick={() => setIsAddingReminder(false)}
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
									ref={mobileAddTitleInputRef}
									type="text"
									value={draftTitle}
									onChange={e => setDraftTitle(e.target.value)}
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
									onChange={e => setDraftNotes(e.target.value)}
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
										onChange={e => setDraftDueDate(e.target.value)}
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
											setDraftDueTime(nextTime);
											if (nextTime && !draftDueDate) {
												setDraftDueDate(today);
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
											setDraftDueDate(preset.dueDate);
											setDraftDueTime(preset.dueTime);
										}}
										className={`h-8 px-3 rounded-lg text-[13px] font-medium transition-colors active:scale-95 ${
											darkMode
												? 'bg-white/10 text-[#f5f5f7]'
												: 'bg-black/[0.06] text-[#1d1d1f]'
										}`}
									>
										In 1m
									</button>
									<button
										type="button"
										onClick={() => setDraftDueDate(addDaysToDateString(today, 1))}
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
												onClick={() => setDraftPriority(level)}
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
										onClick={() => setDraftFlagged(prev => !prev)}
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
										<Flag
											aria-hidden="true"
											size={14}
											fill={draftFlagged ? 'currentColor' : 'none'}
										/>
										<span>{draftFlagged ? 'Flagged' : 'Off'}</span>
									</button>
								</div>

								{selectedView.type === 'smart' && data.lists.length > 0 && (
									<label className="min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-3">
										<span className="text-[16px]">List</span>
										<select
											value={draftListId || data.lists[0]?.id || ''}
											onChange={e => setDraftListId(e.target.value)}
											aria-label="Target list"
											className={`text-[16px] bg-transparent outline-none text-right ${
												darkMode ? 'text-[#f5f5f7]' : 'text-[#1d1d1f]'
											}`}
										>
											{data.lists.map(list => (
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
			)}

			{/* Mobile iOS Edit Reminder Bottom Sheet */}
			{editingId !== null && (
				<div
					className="@xl:hidden motion-smooth-fade absolute inset-0 z-40 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
					onClick={() => setEditingId(null)}
				>
					<form
						onSubmit={e => {
							e.preventDefault();
							commitEditReminder(editingId);
						}}
						aria-label="Edit reminder"
						onClick={e => e.stopPropagation()}
						onKeyDown={e => {
							if (e.key === 'Escape') {
								e.stopPropagation();
								setEditingId(null);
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
								onClick={() => setEditingId(null)}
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
							<div
								className={`rounded-xl overflow-hidden divide-y ${
									darkMode
										? 'bg-[#2c2c2e] divide-white/10'
										: 'bg-white divide-black/8 shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
								}`}
							>
								<input
									type="text"
									value={editTitle}
									onChange={e => setEditTitle(e.target.value)}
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
									onChange={e => setEditNotes(e.target.value)}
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
										onChange={e => setEditDueDate(e.target.value)}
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
											setEditDueTime(e.target.value);
											if (e.target.value && !editDueDate) {
												setEditDueDate(today);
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
			)}

			{/* Add List Modal Dialog — scoped inside the Reminders app container */}
			{isAddListOpen && (
				<AddListModal
					darkMode={darkMode}
					dialogRef={addListDialogRef}
					nameInputRef={addListNameInputRef}
					newListName={newListName}
					newListColor={newListColor}
					errorMessage={addListError}
					onChangeName={setNewListName}
					onChangeColor={setNewListColor}
					onClose={() => {
						setAddListError(null);
						setIsAddListOpen(false);
					}}
					onSubmit={handleCreateList}
				/>
			)}
		</div>
	);
}
