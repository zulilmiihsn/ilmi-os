'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AlertCircle, Check, ChevronLeft, Plus } from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import { triggerHaptic } from '@/utils/haptic';
import { useEdgeSwipeBack } from '@/utils/hooks/useEdgeSwipeBack';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import {
	REMINDERS_CHANGED_EVENT,
	REMINDERS_STORAGE_KEY,
	REMINDER_COLOR_HEX,
	addReminder,
	addReminderList,
	clearCompletedReminders,
	deleteReminder,
	deleteReminderList,
	filterReminders,
	getListIncompleteCount,
	getSmartListCounts,
	getTodayDateString,
	getViewCompletedCount,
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
} from './remindersStorage';
import { AddListModal } from './AddListModal';
import { MobileSearchResults } from './MobileSearchResults';
import { applyPendingCompletions } from './pendingCompletions';
import { ReminderListSidebar, getSmartListMeta } from './ReminderListSidebar';
import { ReminderRow } from './ReminderRow';
import {
	DesktopNewReminderForm,
	MobileEditReminderSheet,
	MobileNewReminderSheet,
} from './ReminderComposer';

const COMPLETE_DELAY_MS = 1600;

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
	const [editError, setEditError] = useState<string | null>(null);

	// Container width tracking (matches Tailwind @xl = 36rem = 576px) so mobile sheet
	// focus traps / Escape handlers only activate when mobile bottom sheets are visible.
	const remindersContainerRef = useRef<HTMLDivElement | null>(null);
	const [isNarrowContainer, setIsNarrowContainer] = useState(false);
	const mobileAddSheetRef = useRef<HTMLFormElement | null>(null);
	const mobileEditSheetRef = useRef<HTMLFormElement | null>(null);
	const mobileEditTitleInputRef = useRef<HTMLInputElement | null>(null);

	const hasSearch = searchQuery.trim().length > 0;
	const isCompletedSmartView =
		!hasSearch && selectedView.type === 'smart' && selectedView.id === 'completed';
	const canAddReminders = data.lists.length > 0 && !isCompletedSmartView;
	const isMobileAddSheetOpen = isNarrowContainer && isAddingReminder && canAddReminders;
	const isMobileEditSheetOpen = isNarrowContainer && editingId !== null;

	useRestoreFocus(isMobileAddSheetOpen, mobileAddSheetRef);
	useFocusTrap(isMobileAddSheetOpen, mobileAddSheetRef);
	useRestoreFocus(isMobileEditSheetOpen, mobileEditSheetRef);
	useFocusTrap(isMobileEditSheetOpen, mobileEditSheetRef);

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
			const pendingIds: string[] = [];
			for (const [id, timer] of timers.entries()) {
				window.clearTimeout(timer);
				pendingIds.push(id);
			}
			timers.clear();
			const latest = applyPendingCompletions(dataRef.current, pendingIds);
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

	// Track whether the container is narrower than Tailwind @xl (36rem = 576px)
	useEffect(() => {
		if (!mounted) return;
		const el = remindersContainerRef.current;
		if (!el) return;
		const syncWidth = (width: number) => {
			setIsNarrowContainer(width < 576);
		};
		syncWidth(el.getBoundingClientRect().width);
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(entries => {
			const entry = entries[0];
			if (entry) {
				syncWidth(entry.contentRect.width);
			}
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, [mounted]);

	// Document-level Escape close handler for mobile New Reminder modal sheet
	useEffect(() => {
		if (!isMobileAddSheetOpen) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				setIsAddingReminder(false);
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => {
			document.removeEventListener('keydown', handleKeyDown);
		};
	}, [isMobileAddSheetOpen]);

	// Document-level Escape close handler + initial focus for mobile Edit Reminder modal sheet
	useEffect(() => {
		if (!isMobileEditSheetOpen) return;
		const frame = window.requestAnimationFrame(() => {
			mobileEditTitleInputRef.current?.focus();
		});
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				setEditError(null);
				setEditingId(null);
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => {
			window.cancelAnimationFrame(frame);
			document.removeEventListener('keydown', handleKeyDown);
		};
	}, [isMobileEditSheetOpen]);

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

	const activeList = selectedView.type === 'list' ? (listById.get(selectedView.id) ?? null) : null;

	const headerInfo = useMemo(() => {
		if (searchQuery.trim().length > 0) {
			const accent = darkMode ? '#0a84ff' : '#007aff';
			return {
				title: `Results for "${searchQuery.trim()}"`,
				accent,
				fabBg: accent,
				count: visibleReminders.length,
			};
		}
		if (selectedView.type === 'smart') {
			const meta = getSmartListMeta(selectedView.id, darkMode);
			return {
				title: meta.label,
				accent: meta.accent,
				fabBg: meta.fabBg,
				count: smartCounts[selectedView.id],
			};
		}
		const colorKey = activeList?.color ?? 'blue';
		const palette = REMINDER_COLOR_HEX[colorKey];
		const accent = darkMode ? palette.dark : palette.light;
		return {
			title: activeList?.name ?? 'Reminders',
			accent,
			fabBg: accent,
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
		const pendingIds: string[] = [];
		for (const [id, timer] of timers.entries()) {
			window.clearTimeout(timer);
			pendingIds.push(id);
		}
		timers.clear();
		setPendingCompleteIds(new Set());
		commitData(applyPendingCompletions(dataRef.current, pendingIds));
	}, [commitData]);

	const openView = (nextView: SelectedView) => {
		flushPendingCompletions();
		setHasNavigated(true);
		setSelectedView(nextView);
		setMobileView('detail');
		setIsEditingLists(false);
		setSearchQuery('');
		setIsAddingReminder(false);
		setEditError(null);
		setEditingId(null);
	};

	const openNewReminderForm = () => {
		const defaultList = selectedView.type === 'list' ? selectedView.id : (data.lists[0]?.id ?? '');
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
		if (editingId === id) {
			setEditError(null);
			setEditingId(null);
		}
		commitData(deleteReminder(data, id));
	};

	const startEditingReminder = (item: ReminderItem) => {
		setEditError(null);
		setEditingId(item.id);
		setEditTitle(item.title);
		setEditNotes(item.notes);
		setEditDueDate(item.dueDate ?? '');
		setEditDueTime(item.dueTime ?? '');
	};

	const cancelEditReminder = () => {
		setEditError(null);
		setEditingId(null);
	};

	const commitEditReminder = (id: string) => {
		if (editTitle.trim().length === 0) {
			setEditError(null);
			setEditingId(null);
			return;
		}
		const saved = commitData(
			updateReminder(data, id, {
				title: editTitle,
				notes: editNotes,
				dueDate: editDueDate || null,
				dueTime: editDueTime || null,
			})
		);
		if (saved) {
			setEditError(null);
			setEditingId(null);
		} else {
			setEditError(
				storageCorruptedRef.current
					? 'Stored reminders data is corrupted. Could not save changes so existing data is preserved.'
					: 'Could not save changes. Storage may be unavailable — your draft is kept open.'
			);
		}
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

	const handleMobileBackToLists = useCallback(() => {
		setHasNavigated(true);
		setMobileView('lists');
		setSearchQuery('');
	}, []);

	const edgeSwipeBack = useEdgeSwipeBack({
		enabled: mounted && mobileView === 'detail',
		onBack: handleMobileBackToLists,
	});

	if (!mounted) return null;

	const showListBadgeOnRows = hasSearch || selectedView.type === 'smart';

	const alertMessage = storageCorrupted
		? 'Stored reminders data is corrupted. Showing default reminders in read-only mode so your saved data is not overwritten.'
		: saveFailed
			? 'Could not save reminders. Storage may be unavailable — changes may not persist.'
			: null;

	const sharedNewReminderProps = {
		darkMode,
		today,
		selectedView,
		lists: data.lists,
		draftTitle,
		draftNotes,
		draftDueDate,
		draftDueTime,
		draftPriority,
		draftFlagged,
		draftListId,
		onChangeTitle: setDraftTitle,
		onChangeNotes: setDraftNotes,
		onChangeDueDate: setDraftDueDate,
		onChangeDueTime: setDraftDueTime,
		onChangePriority: setDraftPriority,
		onToggleFlagged: () => setDraftFlagged(prev => !prev),
		onChangeListId: setDraftListId,
		onCancel: () => setIsAddingReminder(false),
		onSubmit: handleCreateReminder,
	};

	return (
		<div
			ref={remindersContainerRef}
			className="reminders-app @container relative w-full h-full overflow-hidden font-sans select-none"
		>
			<div
				className={`w-full h-full flex flex-col @xl:flex-row overflow-hidden transition-colors duration-200 ${
					darkMode
						? 'bg-black @xl:bg-[#1e1e20] text-[#f5f5f7]'
						: 'bg-[#f2f2f7] @xl:bg-white text-[#1d1d1f]'
				}`}
			>
				{/* Left Sidebar: full-width home on < @xl, fixed 250px pane on @xl+ */}
				<ReminderListSidebar
					darkMode={darkMode}
					mobileView={mobileView}
					hasNavigated={hasNavigated}
					alertMessage={alertMessage}
					hasSearch={hasSearch}
					searchQuery={searchQuery}
					onSearchQueryChange={setSearchQuery}
					isEditingLists={isEditingLists}
					onToggleEditingLists={() => setIsEditingLists(prev => !prev)}
					lists={data.lists}
					reminders={data.reminders}
					selectedView={selectedView}
					smartCounts={smartCounts}
					today={today}
					onOpenView={openView}
					onDeleteList={handleDeleteList}
					onMobileNewReminder={() => {
						setIsEditingLists(false);
						setHasNavigated(true);
						setMobileView('detail');
						openNewReminderForm();
					}}
					onOpenAddList={resetEditing => {
						setAddListError(null);
						if (resetEditing) setIsEditingLists(false);
						setIsAddListOpen(true);
					}}
					renderMobileSearchResults={closeMobileSearch => (
						<MobileSearchResults
							darkMode={darkMode}
							visibleReminders={visibleReminders}
							listById={listById}
							pendingCompleteIds={pendingCompleteIds}
							viewCompletedCount={viewCompletedCount}
							showCompleted={showCompleted}
							today={today}
							onToggleShowCompleted={() => setShowCompleted(prev => !prev)}
							onToggleComplete={handleToggleComplete}
							onSelectResult={view => {
								closeMobileSearch();
								openView(view);
							}}
						/>
					)}
				/>

				{/* Right Detail Pane */}
				<main
					aria-label={headerInfo.title}
					{...edgeSwipeBack}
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
						<div className="flex items-center justify-between gap-2 mb-2 @xl:hidden">
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									setHasNavigated(true);
									setMobileView('lists');
									setSearchQuery('');
								}}
								className="ios-glass-pill inline-flex items-center gap-0.5 h-[36px] pl-2 pr-3.5 rounded-full text-[15px] leading-none font-semibold text-ios-blue active:scale-95 transition-transform"
							>
								<ChevronLeft aria-hidden="true" size={18} strokeWidth={2.4} className="-ml-0.5" />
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
						className={`flex-1 overflow-y-auto overflow-x-hidden px-5 py-2 select-text ${
							canAddReminders
								? 'pb-24 @xl:pb-4'
								: 'pb-[max(env(safe-area-inset-bottom),2rem)] @xl:pb-4'
						}`}
					>
						{isAddingReminder && canAddReminders && (
							<DesktopNewReminderForm
								{...sharedNewReminderProps}
								titleInputRef={addTitleInputRef}
							/>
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
								{visibleReminders.map(item => (
									<ReminderRow
										key={item.id}
										item={item}
										ownerList={listById.get(item.listId)}
										darkMode={darkMode}
										today={today}
										isPendingComplete={pendingCompleteIds.has(item.id)}
										showListBadgeOnRows={showListBadgeOnRows}
										isEditing={editingId === item.id}
										editTitle={editTitle}
										editNotes={editNotes}
										editDueDate={editDueDate}
										editDueTime={editDueTime}
										editError={editError}
										onChangeEditTitle={setEditTitle}
										onChangeEditNotes={setEditNotes}
										onChangeEditDueDate={setEditDueDate}
										onChangeEditDueTime={setEditDueTime}
										onToggleComplete={handleToggleComplete}
										onStartEdit={startEditingReminder}
										onCommitEdit={commitEditReminder}
										onCancelEdit={cancelEditReminder}
										onToggleFlag={handleToggleFlag}
										onDelete={handleDeleteReminder}
									/>
								))}
							</ul>
						)}
					</div>

					{/* Floating Bottom-Right Accent + FAB (consistent with Lists screen) */}
					{canAddReminders && (
						<div className="@xl:hidden absolute bottom-0 right-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe pr-5 pt-1.5 select-none">
							<button
								type="button"
								onClick={openNewReminderForm}
								aria-label="New Reminder"
								style={{ backgroundColor: headerInfo.fabBg }}
								className="pointer-events-auto w-[54px] h-[54px] rounded-full text-white flex items-center justify-center shadow-[0_10px_26px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.35)] active:scale-90 transition-transform duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ios-blue"
							>
								<Plus aria-hidden="true" size={26} strokeWidth={2.5} />
							</button>
						</div>
					)}
				</main>
			</div>

			{/* Mobile iOS New Reminder Bottom Sheet */}
			{isMobileAddSheetOpen && (
				<MobileNewReminderSheet
					{...sharedNewReminderProps}
					sheetRef={mobileAddSheetRef}
					titleInputRef={mobileAddTitleInputRef}
				/>
			)}

			{/* Mobile iOS Edit Reminder Bottom Sheet */}
			{isMobileEditSheetOpen && editingId !== null && (
				<MobileEditReminderSheet
					darkMode={darkMode}
					today={today}
					editingId={editingId}
					editTitle={editTitle}
					editNotes={editNotes}
					editDueDate={editDueDate}
					editDueTime={editDueTime}
					editError={editError}
					sheetRef={mobileEditSheetRef}
					titleInputRef={mobileEditTitleInputRef}
					onChangeTitle={setEditTitle}
					onChangeNotes={setEditNotes}
					onChangeDueDate={setEditDueDate}
					onChangeDueTime={setEditDueTime}
					onCancel={cancelEditReminder}
					onCommit={commitEditReminder}
				/>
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
