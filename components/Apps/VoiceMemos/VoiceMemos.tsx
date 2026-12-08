'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AlertCircle, Mic, Pencil, X } from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import {
	VOICE_MEMOS_STORAGE_KEY,
	addMemo,
	deleteMemo,
	deleteMemos,
	filterMemos,
	formatMemoDate,
	formatMemoDuration,
	loadMemosResult,
	renameMemo,
	saveMemos,
	type VoiceMemo,
} from './memosStorage';
import { WaveformScrubber } from './WaveformScrubbers';
import { useVoiceRecorder, type RecordedMemoPayload } from './useVoiceRecorder';
import { TransportControls } from './TransportControls';
import { RecordDock } from './RecordDock';
import { MemoListPane, type FolderKey, type MobileView } from './MemoListPane';

export default function VoiceMemos() {
	const darkMode = useSettingsStore(s => s.darkMode);

	const [memos, setMemos] = useState<VoiceMemo[]>([]);
	const [storageCorrupted, setStorageCorrupted] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [searchQuery, setSearchQuery] = useState('');
	const [isWideContainer, setIsWideContainer] = useState(false);

	// Mobile Folders & folder filter state
	const [mobileView, setMobileView] = useState<MobileView>('list');
	const [activeFolder, setActiveFolder] = useState<FolderKey>('all');
	const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
	const [deletedMemos, setDeletedMemos] = useState<VoiceMemo[]>([]);

	// Selection & Edit mode
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [isEditingList, setIsEditingList] = useState(false);
	const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());

	// Inline rename state
	const [renamingId, setRenamingId] = useState<string | null>(null);
	const [renameTarget, setRenameTarget] = useState<'list' | 'detail'>('list');
	const [renameDraft, setRenameDraft] = useState('');
	const renameInputRef = useRef<HTMLInputElement | null>(null);
	const renameCommittingRef = useRef(false);

	// Expanded row actions menu & playback speed options
	const [menuOpenForId, setMenuOpenForId] = useState<string | null>(null);
	const [optionsOpenForId, setOptionsOpenForId] = useState<string | null>(null);
	const [playbackRate, setPlaybackRate] = useState<number>(1);
	const [copiedMemoId, setCopiedMemoId] = useState<string | null>(null);
	const containerRef = useRef<HTMLDivElement | null>(null);
	const menuContainerRef = useRef<HTMLDivElement | null>(null);
	const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
	const copyTimerRef = useRef<number | null>(null);

	// Playback state
	const [playingId, setPlayingId] = useState<string | null>(null);
	const [isPlaying, setIsPlaying] = useState(false);
	const [playheadSec, setPlayheadSec] = useState(0);
	const audioRef = useRef<HTMLAudioElement | null>(null);
	const playRafRef = useRef<number | null>(null);
	const playTickStartRef = useRef<number>(0);
	const playBaseSecRef = useRef<number>(0);
	const playbackRateRef = useRef<number>(1);
	const playheadSecRef = useRef<number>(0);
	const isPlayingRef = useRef<boolean>(false);

	const memosRef = useRef<VoiceMemo[]>(memos);
	const storageCorruptedRef = useRef(false);

	memosRef.current = memos;
	storageCorruptedRef.current = storageCorrupted;
	playbackRateRef.current = playbackRate;
	playheadSecRef.current = playheadSec;
	isPlayingRef.current = isPlaying;

	// Track whether the container is at/above Tailwind @xl (36rem = 576px) so only ONE RecordDock mounts.
	useEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		const syncWidth = (width: number) => {
			setIsWideContainer(width >= 576);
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
	}, []);

	// Hydrate persisted memos on mount + listen to cross-tab storage changes
	useEffect(() => {
		const initial = loadMemosResult();
		setMemos(initial.data);
		setStorageCorrupted(initial.corrupted);
		setSelectedId(initial.data[0]?.id ?? null);

		const handleStorage = (event: StorageEvent) => {
			if (event.key !== VOICE_MEMOS_STORAGE_KEY) return;
			const next = loadMemosResult();
			setMemos(next.data);
			setStorageCorrupted(next.corrupted);
		};
		window.addEventListener('storage', handleStorage);
		return () => {
			window.removeEventListener('storage', handleStorage);
		};
	}, []);

	// Focus rename input when entering inline rename
	useEffect(() => {
		if (renamingId && renameInputRef.current) {
			renameInputRef.current.focus();
			renameInputRef.current.select();
		}
	}, [renamingId]);

	// Close row actions menu on outside click or Escape key
	useEffect(() => {
		if (!menuOpenForId) return;

		const handlePointerDown = (event: PointerEvent) => {
			const container = menuContainerRef.current;
			if (container && event.target instanceof Node && !container.contains(event.target)) {
				setMenuOpenForId(null);
			}
		};

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				setMenuOpenForId(null);
				menuTriggerRef.current?.focus();
			}
		};

		window.addEventListener('pointerdown', handlePointerDown);
		window.addEventListener('keydown', handleKeyDown);
		return () => {
			window.removeEventListener('pointerdown', handlePointerDown);
			window.removeEventListener('keydown', handleKeyDown);
		};
	}, [menuOpenForId]);

	const persistMemos = useCallback((nextMemos: VoiceMemo[]): boolean => {
		if (storageCorruptedRef.current) {
			// Do not silently overwrite a corrupted payload.
			setMemos(nextMemos);
			setSaveError(
				'Stored recordings data is unreadable. Changes are kept for this session only so the original data is not overwritten.'
			);
			return false;
		}
		const saved = saveMemos(nextMemos);
		if (!saved) {
			setSaveError('Unable to save changes to storage. Storage may be full or unavailable.');
			return false;
		}
		setSaveError(null);
		setMemos(nextMemos);
		return true;
	}, []);

	const stopPlaybackEngine = useCallback(() => {
		if (playRafRef.current !== null) {
			cancelAnimationFrame(playRafRef.current);
			playRafRef.current = null;
		}
		if (audioRef.current) {
			audioRef.current.pause();
			audioRef.current.onended = null;
			audioRef.current.ontimeupdate = null;
			audioRef.current = null;
		}
		setIsPlaying(false);
	}, []);

	// Cleanup playback and copy timer on unmount
	useEffect(() => {
		return () => {
			if (copyTimerRef.current !== null) {
				window.clearTimeout(copyTimerRef.current);
				copyTimerRef.current = null;
			}
			stopPlaybackEngine();
		};
	}, [stopPlaybackEngine]);

	const handleBeforeStartRecording = useCallback(() => {
		stopPlaybackEngine();
		setIsEditingList(false);
		setCheckedIds(new Set());
		setRenamingId(null);
		setMenuOpenForId(null);
		setOptionsOpenForId(null);
		setActiveFolder('all');
		setMobileView('list');
		setSaveError(null);
	}, [stopPlaybackEngine]);

	const handleRecordingSaved = useCallback(
		(payload: RecordedMemoPayload) => {
			const nextMemos = addMemo(memosRef.current, payload);
			const createdMemo = nextMemos[0];
			const saved = persistMemos(nextMemos);
			if ((saved || storageCorruptedRef.current) && createdMemo) {
				setSelectedId(createdMemo.id);
				setPlayingId(createdMemo.id);
				setPlayheadSec(0);
			}
		},
		[persistMemos]
	);

	const {
		recordingState,
		recordingStateRef,
		recordingMode,
		recordingTitle,
		recordingElapsedMs,
		livePeaks,
		isFinalizingRecording,
		isRecordingActive,
		startRecording,
		togglePauseRecording,
		stopAndSaveRecording,
	} = useVoiceRecorder({
		memosRef,
		onBeforeStart: handleBeforeStartRecording,
		onRecordingSaved: handleRecordingSaved,
	});

	const startSimulatedPlaybackLoop = useCallback((durationSec: number, startSec: number) => {
		if (playRafRef.current !== null) {
			cancelAnimationFrame(playRafRef.current);
			playRafRef.current = null;
		}
		const safeDuration = Math.max(1, durationSec);
		playBaseSecRef.current = startSec;
		playTickStartRef.current = performance.now();

		const tick = (now: number) => {
			const elapsed = ((now - playTickStartRef.current) / 1000) * playbackRateRef.current;
			const nextSec = playBaseSecRef.current + elapsed;
			if (nextSec >= safeDuration) {
				setPlayheadSec(0);
				setIsPlaying(false);
				playRafRef.current = null;
				return;
			}
			setPlayheadSec(nextSec);
			playRafRef.current = requestAnimationFrame(tick);
		};

		playRafRef.current = requestAnimationFrame(tick);
	}, []);

	const handleChangePlaybackRate = useCallback((nextRate: number) => {
		setPlaybackRate(nextRate);
		playbackRateRef.current = nextRate;
		if (audioRef.current) {
			audioRef.current.playbackRate = nextRate;
		} else if (isPlayingRef.current && playRafRef.current !== null) {
			playBaseSecRef.current = playheadSecRef.current;
			playTickStartRef.current = performance.now();
		}
	}, []);

	const playMemoFrom = useCallback(
		(memo: VoiceMemo, startSec: number) => {
			stopPlaybackEngine();
			const safeDuration = Math.max(1, memo.durationSec);
			const clampedStart = startSec >= safeDuration - 0.05 ? 0 : Math.max(0, startSec);

			setSelectedId(memo.id);
			setPlayingId(memo.id);
			setPlayheadSec(clampedStart);
			setIsPlaying(true);

			if (memo.audioDataUrl) {
				try {
					const audio = new Audio(memo.audioDataUrl);
					audioRef.current = audio;
					audio.playbackRate = playbackRateRef.current;
					audio.currentTime = clampedStart;
					audio.ontimeupdate = () => {
						setPlayheadSec(Math.min(safeDuration, audio.currentTime));
					};
					audio.onended = () => {
						setPlayheadSec(0);
						setIsPlaying(false);
						audioRef.current = null;
					};
					const playPromise = audio.play();
					if (playPromise && typeof playPromise.catch === 'function') {
						void playPromise.catch(() => {
							// Fallback to simulated playhead when browser blocks or lacks codec support.
							if (audioRef.current === audio) {
								audioRef.current = null;
								startSimulatedPlaybackLoop(safeDuration, clampedStart);
							}
						});
					}
					return;
				} catch {
					audioRef.current = null;
				}
			}

			startSimulatedPlaybackLoop(safeDuration, clampedStart);
		},
		[startSimulatedPlaybackLoop, stopPlaybackEngine]
	);

	const handleTogglePlay = useCallback(
		(memo: VoiceMemo) => {
			if (recordingStateRef.current !== 'idle') return;
			if (playingId === memo.id && isPlaying) {
				stopPlaybackEngine();
				return;
			}
			const startAt = playingId === memo.id ? playheadSec : 0;
			playMemoFrom(memo, startAt);
		},
		[isPlaying, playMemoFrom, playheadSec, playingId, recordingStateRef, stopPlaybackEngine]
	);

	const handleSeek = useCallback(
		(memo: VoiceMemo, nextSec: number) => {
			const safeDuration = Math.max(1, memo.durationSec);
			const clamped = Math.min(safeDuration, Math.max(0, nextSec));
			setPlayingId(memo.id);
			setPlayheadSec(clamped);

			if (playingId === memo.id && isPlaying) {
				if (audioRef.current) {
					try {
						audioRef.current.currentTime = clamped;
					} catch {
						// Ignore seek errors before metadata is loaded.
					}
				} else {
					startSimulatedPlaybackLoop(safeDuration, clamped);
				}
			}
		},
		[isPlaying, playingId, startSimulatedPlaybackLoop]
	);

	const handleSkip = useCallback(
		(memo: VoiceMemo, deltaSec: number) => {
			const current = playingId === memo.id ? playheadSec : 0;
			handleSeek(memo, current + deltaSec);
		},
		[handleSeek, playheadSec, playingId]
	);

	const handleSelectMemo = useCallback(
		(id: string) => {
			if (isEditingList) {
				setCheckedIds(prev => {
					const next = new Set(prev);
					if (next.has(id)) {
						next.delete(id);
					} else {
						next.add(id);
					}
					return next;
				});
				return;
			}
			if (playingId !== id) {
				stopPlaybackEngine();
				setPlayingId(id);
				setPlayheadSec(0);
			}
			setSelectedId(id);
			setRenamingId(null);
			setMenuOpenForId(null);
			setOptionsOpenForId(null);
		},
		[isEditingList, playingId, stopPlaybackEngine]
	);

	const startRename = useCallback((memo: VoiceMemo, target: 'list' | 'detail') => {
		renameCommittingRef.current = false;
		setMenuOpenForId(null);
		setRenamingId(memo.id);
		setRenameTarget(target);
		setRenameDraft(memo.title);
	}, []);

	const cancelRename = useCallback(() => {
		renameCommittingRef.current = true;
		setRenamingId(null);
	}, []);

	const commitRename = useCallback(() => {
		if (!renamingId || renameCommittingRef.current) return;
		renameCommittingRef.current = true;
		const trimmed = renameDraft.trim();
		const targetId = renamingId;
		if (trimmed.length === 0) {
			setRenamingId(null);
			return;
		}
		const next = renameMemo(memosRef.current, targetId, trimmed);
		const saved = persistMemos(next);
		if (saved) {
			setRenamingId(null);
		} else {
			renameCommittingRef.current = false;
		}
	}, [persistMemos, renameDraft, renamingId]);

	const handleDuplicateMemo = useCallback(
		(memo: VoiceMemo) => {
			setMenuOpenForId(null);
			const next = addMemo(memosRef.current, {
				title: `${memo.title} Copy`,
				durationSec: memo.durationSec,
				peaks: memo.peaks,
				audioDataUrl: memo.audioDataUrl ?? null,
			});
			const created = next[0];
			const ok = persistMemos(next);
			if ((ok || storageCorruptedRef.current) && created) {
				setSelectedId(created.id);
				setPlayingId(created.id);
				setPlayheadSec(0);
			}
		},
		[persistMemos]
	);

	const handleToggleFavorite = useCallback((id: string) => {
		setMenuOpenForId(null);
		setFavoriteIds(prev => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const handleCopyInfo = useCallback((memo: VoiceMemo) => {
		setMenuOpenForId(null);
		const summary = `${memo.title} (${formatMemoDuration(memo.durationSec)}) — ${formatMemoDate(memo.createdAt)}`;
		if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
			void navigator.clipboard.writeText(summary).catch(() => {
				// Ignore clipboard permission errors in restricted contexts.
			});
		}
		setCopiedMemoId(memo.id);
		if (copyTimerRef.current !== null) {
			window.clearTimeout(copyTimerRef.current);
		}
		copyTimerRef.current = window.setTimeout(() => {
			setCopiedMemoId(null);
			copyTimerRef.current = null;
		}, 1800);
	}, []);

	const handleDeleteSingle = useCallback(
		(id: string) => {
			if (playingId === id) {
				stopPlaybackEngine();
				setPlayingId(null);
				setPlayheadSec(0);
			}
			const removed = memosRef.current.find(memo => memo.id === id);
			const next = deleteMemo(memosRef.current, id);
			const ok = persistMemos(next);
			if (ok || storageCorruptedRef.current) {
				if (removed) {
					setDeletedMemos(prev => [removed, ...prev.filter(item => item.id !== removed.id)]);
				}
				setFavoriteIds(prev => {
					if (!prev.has(id)) return prev;
					const updated = new Set(prev);
					updated.delete(id);
					return updated;
				});
				if (selectedId === id) {
					setSelectedId(next[0]?.id ?? null);
				}
				if (renamingId === id) {
					setRenamingId(null);
				}
				if (menuOpenForId === id) {
					setMenuOpenForId(null);
				}
				if (optionsOpenForId === id) {
					setOptionsOpenForId(null);
				}
			}
		},
		[
			menuOpenForId,
			optionsOpenForId,
			persistMemos,
			playingId,
			renamingId,
			selectedId,
			stopPlaybackEngine,
		]
	);

	const handleDeleteChecked = useCallback(() => {
		if (checkedIds.size === 0) return;
		if (playingId && checkedIds.has(playingId)) {
			stopPlaybackEngine();
			setPlayingId(null);
			setPlayheadSec(0);
		}
		const removedItems = memosRef.current.filter(memo => checkedIds.has(memo.id));
		const next = deleteMemos(memosRef.current, checkedIds);
		const ok = persistMemos(next);
		if (ok || storageCorruptedRef.current) {
			if (removedItems.length > 0) {
				setDeletedMemos(prev => [
					...removedItems,
					...prev.filter(item => !checkedIds.has(item.id)),
				]);
			}
			setFavoriteIds(prev => {
				const updated = new Set(prev);
				for (const id of checkedIds) {
					updated.delete(id);
				}
				return updated;
			});
			setCheckedIds(new Set());
			if (selectedId && checkedIds.has(selectedId)) {
				setSelectedId(next[0]?.id ?? null);
			}
			if (next.length === 0) {
				setIsEditingList(false);
			}
		}
	}, [checkedIds, persistMemos, playingId, selectedId, stopPlaybackEngine]);

	const handleRestoreMemo = useCallback(
		(id: string) => {
			const target = deletedMemos.find(memo => memo.id === id);
			if (!target) return;
			const next = [target, ...memosRef.current.filter(memo => memo.id !== id)];
			const ok = persistMemos(next);
			if (ok || storageCorruptedRef.current) {
				setDeletedMemos(prev => prev.filter(memo => memo.id !== id));
				setSelectedId(target.id);
			}
		},
		[deletedMemos, persistMemos]
	);

	const handleEraseDeletedMemo = useCallback((id: string) => {
		setDeletedMemos(prev => prev.filter(memo => memo.id !== id));
	}, []);

	const handleRestoreAllDeleted = useCallback(() => {
		if (deletedMemos.length === 0) return;
		const existingIds = new Set(memosRef.current.map(memo => memo.id));
		const toRestore = deletedMemos.filter(memo => !existingIds.has(memo.id));
		const next = [...toRestore, ...memosRef.current];
		const ok = persistMemos(next);
		if (ok || storageCorruptedRef.current) {
			setDeletedMemos([]);
		}
	}, [deletedMemos, persistMemos]);

	const handleEraseAllDeleted = useCallback(() => {
		setDeletedMemos([]);
	}, []);

	const openFolder = useCallback(
		(folder: FolderKey) => {
			stopPlaybackEngine();
			setIsEditingList(false);
			setCheckedIds(new Set());
			setRenamingId(null);
			setMenuOpenForId(null);
			setOptionsOpenForId(null);
			setSearchQuery('');
			setActiveFolder(folder);
			setMobileView('list');
			if (folder === 'all') {
				setSelectedId(memosRef.current[0]?.id ?? null);
			} else if (folder === 'favorites') {
				const firstFav = memosRef.current.find(memo => favoriteIds.has(memo.id));
				setSelectedId(firstFav?.id ?? null);
			} else {
				setSelectedId(deletedMemos[0]?.id ?? null);
			}
		},
		[deletedMemos, favoriteIds, stopPlaybackEngine]
	);

	const toggleEditMode = useCallback(() => {
		setIsEditingList(prev => {
			if (prev) {
				setCheckedIds(new Set());
			}
			return !prev;
		});
		setRenamingId(null);
		setMenuOpenForId(null);
		setOptionsOpenForId(null);
	}, []);

	const favoriteMemos = useMemo(
		() => memos.filter(memo => favoriteIds.has(memo.id)),
		[favoriteIds, memos]
	);

	const folderMemos = useMemo(() => {
		if (activeFolder === 'favorites') return favoriteMemos;
		if (activeFolder === 'deleted') return deletedMemos;
		return memos;
	}, [activeFolder, deletedMemos, favoriteMemos, memos]);

	const filteredMemos = useMemo(
		() => filterMemos(folderMemos, searchQuery),
		[folderMemos, searchQuery]
	);

	const selectedMemo = useMemo(
		() => folderMemos.find(memo => memo.id === selectedId) ?? filteredMemos[0] ?? null,
		[filteredMemos, folderMemos, selectedId]
	);

	const folderTitle =
		activeFolder === 'favorites'
			? 'Favorites'
			: activeFolder === 'deleted'
				? 'Recently Deleted'
				: 'All Recordings';

	const handleToggleSelectAll = useCallback(() => {
		if (checkedIds.size === filteredMemos.length && filteredMemos.length > 0) {
			setCheckedIds(new Set());
		} else {
			setCheckedIds(new Set(filteredMemos.map(m => m.id)));
		}
	}, [checkedIds.size, filteredMemos]);

	const handleToggleOptionsForId = useCallback((memoId: string) => {
		setOptionsOpenForId(prev => (prev === memoId ? null : memoId));
	}, []);

	const handleToggleMenuForId = useCallback((memoId: string) => {
		setMenuOpenForId(prev => (prev === memoId ? null : memoId));
	}, []);

	const dockProps = {
		activeFolder,
		isEditingList,
		isRecordingActive,
		recordingState,
		recordingMode,
		recordingTitle,
		recordingElapsedMs,
		livePeaks,
		isFinalizingRecording,
		deletedCount: deletedMemos.length,
		checkedCount: checkedIds.size,
		filteredCount: filteredMemos.length,
		onRestoreAllDeleted: handleRestoreAllDeleted,
		onEraseAllDeleted: handleEraseAllDeleted,
		onToggleSelectAll: handleToggleSelectAll,
		onDeleteChecked: handleDeleteChecked,
		onTogglePauseRecording: togglePauseRecording,
		onStartRecording: () => {
			void startRecording();
		},
		onStopAndSaveRecording: () => {
			void stopAndSaveRecording();
		},
	};

	const banners = (
		<>
			{storageCorrupted && (
				<div
					role="alert"
					className="mx-4 mb-2 px-3 py-2 rounded-xl bg-ios-orange/15 text-[12px] text-[#9a5700] dark:text-[#ffb340] flex items-start gap-2"
				>
					<AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
					<span>
						Saved recordings could not be parsed. Showing defaults without overwriting stored data.
					</span>
				</div>
			)}
			{saveError && (
				<div
					role="alert"
					className="mx-4 mb-2 px-3 py-2 rounded-xl bg-ios-red/12 text-[12px] text-ios-red flex items-start justify-between gap-2"
				>
					<div className="flex items-start gap-2">
						<AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
						<span>{saveError}</span>
					</div>
					<button
						type="button"
						onClick={() => setSaveError(null)}
						aria-label="Dismiss storage alert"
						className="shrink-0 p-0.5 rounded hover:bg-ios-red/10"
					>
						<X className="w-3.5 h-3.5" aria-hidden="true" />
					</button>
				</div>
			)}
		</>
	);

	return (
		<div
			ref={containerRef}
			className="voicememos-app @container w-full h-full flex flex-col overflow-hidden font-sans select-none bg-white dark:bg-black text-black dark:text-white"
		>
			<div className="flex-1 min-h-0 flex flex-col @xl:flex-row">
				<MemoListPane
					darkMode={darkMode}
					mobileView={mobileView}
					activeFolder={activeFolder}
					folderTitle={folderTitle}
					searchQuery={searchQuery}
					onSearchQueryChange={setSearchQuery}
					allMemosCount={memos.length}
					favoriteMemosCount={favoriteMemos.length}
					deletedMemosCount={deletedMemos.length}
					folderMemosCount={folderMemos.length}
					filteredMemos={filteredMemos}
					selectedMemoId={selectedMemo?.id ?? null}
					favoriteIds={favoriteIds}
					isEditingList={isEditingList}
					checkedIds={checkedIds}
					isRecordingActive={isRecordingActive}
					renamingId={renamingId}
					renameTarget={renameTarget}
					renameDraft={renameDraft}
					renameInputRef={renameInputRef}
					onRenameDraftChange={setRenameDraft}
					onCommitRename={commitRename}
					onCancelRename={cancelRename}
					menuOpenForId={menuOpenForId}
					menuContainerRef={menuContainerRef}
					menuTriggerRef={menuTriggerRef}
					onToggleMenuForId={handleToggleMenuForId}
					optionsOpenForId={optionsOpenForId}
					onToggleOptionsForId={handleToggleOptionsForId}
					playingId={playingId}
					isPlaying={isPlaying}
					playheadSec={playheadSec}
					playbackRate={playbackRate}
					copiedMemoId={copiedMemoId}
					banners={banners}
					mobileDock={
						!isWideContainer ? (
							<div className="@xl:hidden">
								<RecordDock isMobile {...dockProps} />
							</div>
						) : null
					}
					onOpenFoldersView={() => {
						setIsEditingList(false);
						setCheckedIds(new Set());
						setMenuOpenForId(null);
						setOptionsOpenForId(null);
						setMobileView('folders');
					}}
					onOpenFolder={openFolder}
					onToggleEditMode={toggleEditMode}
					onSelectMemo={handleSelectMemo}
					onStartRename={memo => startRename(memo, 'list')}
					onDuplicateMemo={handleDuplicateMemo}
					onToggleFavorite={handleToggleFavorite}
					onCopyInfo={handleCopyInfo}
					onSeek={handleSeek}
					onSkip={handleSkip}
					onTogglePlay={handleTogglePlay}
					onDeleteSingle={handleDeleteSingle}
					onChangePlaybackRate={handleChangePlaybackRate}
					onRestoreMemo={handleRestoreMemo}
					onEraseDeletedMemo={handleEraseDeletedMemo}
					onToggleSelectAll={handleToggleSelectAll}
					onDeleteChecked={handleDeleteChecked}
				/>

				{/* Desktop (@xl) Right Pane: Waveform Player + Bottom Record Dock */}
				<section
					aria-label="Recording player and recorder"
					className="hidden @xl:flex flex-1 min-w-0 flex-col bg-[#f9f9fb] dark:bg-[#0d0d0f]"
				>
					{selectedMemo && activeFolder !== 'deleted' ? (
						<div className="flex-1 min-h-0 flex flex-col justify-between p-8">
							{/* Selected memo header */}
							<div className="flex items-start justify-between gap-4">
								<div className="min-w-0 flex-1">
									{renamingId === selectedMemo.id && renameTarget === 'detail' ? (
										<form
											onSubmit={e => {
												e.preventDefault();
												commitRename();
											}}
										>
											<input
												ref={renameInputRef}
												type="text"
												value={renameDraft}
												onChange={e => setRenameDraft(e.target.value)}
												onBlur={commitRename}
												onKeyDown={e => {
													if (e.key === 'Escape') {
														cancelRename();
													}
												}}
												aria-label="Recording title"
												className="w-full max-w-md rounded-lg bg-black/5 dark:bg-white/10 px-2.5 py-1 text-ios-title2 text-black dark:text-white outline-none ring-2 ring-ios-blue"
											/>
										</form>
									) : (
										<button
											type="button"
											onClick={() => startRename(selectedMemo, 'detail')}
											className="group text-left flex items-center gap-2 max-w-full"
											title="Click to rename"
										>
											<h2 className="text-ios-title2 text-black dark:text-white truncate">
												{selectedMemo.title}
											</h2>
											<Pencil
												className="w-4 h-4 shrink-0 text-[#8e8e93] opacity-0 group-hover:opacity-100 transition-opacity"
												aria-hidden="true"
											/>
										</button>
									)}
									<p className="mt-1 text-ios-subhead text-[#8e8e93] tabular-nums">
										{formatMemoDate(selectedMemo.createdAt)} ·{' '}
										{formatMemoDuration(selectedMemo.durationSec)}
									</p>
								</div>
							</div>

							{/* Main waveform stage */}
							<div className="my-auto py-6">
								<div className="rounded-2xl border border-black/8 dark:border-white/10 bg-white dark:bg-[#1c1c1e] px-5 py-6 shadow-xs">
									<WaveformScrubber
										peaks={selectedMemo.peaks}
										durationSec={selectedMemo.durationSec}
										currentSec={playingId === selectedMemo.id ? playheadSec : 0}
										onSeek={sec => handleSeek(selectedMemo, sec)}
										darkMode={darkMode}
										large
										memoTitle={selectedMemo.title}
									/>
									<div className="mt-4">
										<TransportControls
											memo={selectedMemo}
											size="large"
											isThisPlaying={playingId === selectedMemo.id && isPlaying}
											isRecordingActive={isRecordingActive}
											showSpeedOptions={optionsOpenForId === selectedMemo.id}
											playbackRate={playbackRate}
											onToggleOptions={handleToggleOptionsForId}
											onSkip={handleSkip}
											onTogglePlay={handleTogglePlay}
											onDelete={handleDeleteSingle}
											onChangePlaybackRate={handleChangePlaybackRate}
										/>
									</div>
								</div>
							</div>

							<div className="h-2" />
						</div>
					) : (
						<div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
							<div className="w-14 h-14 rounded-2xl bg-black/5 dark:bg-white/8 flex items-center justify-center mb-3 text-[#8e8e93]">
								<Mic className="w-7 h-7" aria-hidden="true" />
							</div>
							<p className="text-ios-title3 text-black dark:text-white">No Recording Selected</p>
							<p className="mt-1 text-ios-subhead text-[#8e8e93]">
								Select a memo from the sidebar or start a new recording below.
							</p>
						</div>
					)}

					{/* Desktop Bottom Record Dock (mounted only when container >= @xl) */}
					{isWideContainer && !isEditingList && <RecordDock isMobile={false} {...dockProps} />}
				</section>
			</div>
		</div>
	);
}
