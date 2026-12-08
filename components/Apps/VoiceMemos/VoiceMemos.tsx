'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
	AlertCircle,
	AudioLines,
	Check,
	ChevronLeft,
	ChevronRight,
	Copy,
	Heart,
	Mic,
	MicOff,
	MoreHorizontal,
	Pause,
	Pencil,
	Play,
	RotateCcw,
	RotateCw,
	Search,
	SlidersHorizontal,
	Trash2,
	X,
} from 'lucide-react';
import { useSettingsStore } from '../../../stores/settings';
import {
	MIN_PEAK,
	VOICE_MEMOS_STORAGE_KEY,
	WAVEFORM_BAR_COUNT,
	addMemo,
	clampPeak,
	deleteMemo,
	deleteMemos,
	filterMemos,
	formatMemoDate,
	formatMemoDuration,
	formatRecordTimer,
	loadMemosResult,
	nextRecordingTitle,
	normalizePeaks,
	renameMemo,
	saveMemos,
	type VoiceMemo,
} from './memosStorage';
import { WaveformScrubber } from './WaveformScrubbers';

type RecordingState = 'idle' | 'recording' | 'paused';
type RecordingMode = 'mic' | 'simulated';
type MobileView = 'list' | 'folders';
type FolderKey = 'all' | 'favorites' | 'deleted';

const LIVE_SAMPLE_INTERVAL_MS = 65;
const LIVE_VISIBLE_BARS = 56;
const MAX_AUDIO_BLOB_BYTES = 1_500_000;
const SKIP_SECONDS = 15;
const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

interface WindowWithWebkitAudio extends Window {
	webkitAudioContext?: typeof AudioContext;
}

function getAudioContextConstructor(): typeof AudioContext | null {
	if (typeof window === 'undefined') return null;
	if (typeof window.AudioContext === 'function') return window.AudioContext;
	const webkitCtor = (window as WindowWithWebkitAudio).webkitAudioContext;
	return typeof webkitCtor === 'function' ? webkitCtor : null;
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
	return new Promise(resolve => {
		if (blob.size === 0 || blob.size > MAX_AUDIO_BLOB_BYTES) {
			resolve(null);
			return;
		}
		const reader = new FileReader();
		reader.onloadend = () => {
			resolve(typeof reader.result === 'string' ? reader.result : null);
		};
		reader.onerror = () => resolve(null);
		reader.readAsDataURL(blob);
	});
}

function sampleSimulatedPeak(elapsedMs: number): number {
	const t = elapsedMs / 1000;
	// Natural speech cadence with syllable envelopes and brief breath dips.
	const cadence = Math.sin(t * 2.1) * 0.5 + 0.5;
	const syllable = Math.abs(Math.sin(t * 9.4 + Math.cos(t * 3.7)));
	const phrasePause = Math.sin(t * 0.9) > -0.62 ? 1 : 0.22;
	const jitter = 0.08 * Math.abs(Math.sin(t * 23.7));
	const level = (0.14 + cadence * 0.42 + syllable * 0.36 + jitter) * phrasePause;
	return clampPeak(level);
}

export default function VoiceMemos() {
	const darkMode = useSettingsStore(s => s.darkMode);

	const [memos, setMemos] = useState<VoiceMemo[]>([]);
	const [storageCorrupted, setStorageCorrupted] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);
	const [searchQuery, setSearchQuery] = useState('');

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

	// Expanded row actions menu & playback speed options
	const [menuOpenForId, setMenuOpenForId] = useState<string | null>(null);
	const [optionsOpenForId, setOptionsOpenForId] = useState<string | null>(null);
	const [playbackRate, setPlaybackRate] = useState<number>(1);
	const [copiedMemoId, setCopiedMemoId] = useState<string | null>(null);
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

	// Recording state
	const [recordingState, setRecordingState] = useState<RecordingState>('idle');
	const [recordingMode, setRecordingMode] = useState<RecordingMode>('mic');
	const [recordingTitle, setRecordingTitle] = useState('New Recording');
	const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
	const [livePeaks, setLivePeaks] = useState<number[]>([]);
	const [isFinalizingRecording, setIsFinalizingRecording] = useState(false);

	// Refs for recording resources & cleanup
	const mediaStreamRef = useRef<MediaStream | null>(null);
	const mediaRecorderRef = useRef<MediaRecorder | null>(null);
	const audioContextRef = useRef<AudioContext | null>(null);
	const analyserRef = useRef<AnalyserNode | null>(null);
	const timeDomainDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
	const audioChunksRef = useRef<Blob[]>([]);
	const recordTimerRef = useRef<number | null>(null);
	const recordAccumulatedMsRef = useRef<number>(0);
	const recordSegmentStartRef = useRef<number>(0);
	const allRecordedPeaksRef = useRef<number[]>([]);
	const recordingModeRef = useRef<RecordingMode>('mic');
	const recordingStateRef = useRef<RecordingState>('idle');
	const memosRef = useRef<VoiceMemo[]>(memos);
	const storageCorruptedRef = useRef(false);
	const unmountedRef = useRef(false);

	memosRef.current = memos;
	recordingStateRef.current = recordingState;
	storageCorruptedRef.current = storageCorrupted;
	playbackRateRef.current = playbackRate;
	playheadSecRef.current = playheadSec;
	isPlayingRef.current = isPlaying;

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

	const teardownRecorderHardware = useCallback(() => {
		if (recordTimerRef.current !== null) {
			window.clearInterval(recordTimerRef.current);
			recordTimerRef.current = null;
		}
		const stream = mediaStreamRef.current;
		if (stream) {
			for (const track of stream.getTracks()) {
				track.stop();
			}
			mediaStreamRef.current = null;
		}
		const ctx = audioContextRef.current;
		if (ctx) {
			void ctx.close().catch(() => {
				// Ignore close errors on already-closed AudioContext.
			});
			audioContextRef.current = null;
		}
		analyserRef.current = null;
		timeDomainDataRef.current = null;
		mediaRecorderRef.current = null;
	}, []);

	// Full cleanup on unmount
	useEffect(() => {
		unmountedRef.current = false;
		return () => {
			unmountedRef.current = true;
			if (copyTimerRef.current !== null) {
				window.clearTimeout(copyTimerRef.current);
				copyTimerRef.current = null;
			}
			stopPlaybackEngine();
			const recorder = mediaRecorderRef.current;
			if (recorder && recorder.state !== 'inactive') {
				try {
					recorder.onstop = null;
					recorder.stop();
				} catch {
					// Ignore already stopped recorder.
				}
			}
			teardownRecorderHardware();
		};
	}, [stopPlaybackEngine, teardownRecorderHardware]);

	const startSimulatedPlaybackLoop = useCallback(
		(durationSec: number, startSec: number) => {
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
		},
		[]
	);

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
		[isPlaying, playMemoFrom, playheadSec, playingId, stopPlaybackEngine]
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
		setMenuOpenForId(null);
		setRenamingId(memo.id);
		setRenameTarget(target);
		setRenameDraft(memo.title);
	}, []);

	const commitRename = useCallback(() => {
		if (!renamingId) return;
		const trimmed = renameDraft.trim();
		const targetId = renamingId;
		setRenamingId(null);
		if (trimmed.length === 0) return;
		const next = renameMemo(memosRef.current, targetId, trimmed);
		persistMemos(next);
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
		[menuOpenForId, optionsOpenForId, persistMemos, playingId, renamingId, selectedId, stopPlaybackEngine]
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

	const startSamplingLoop = useCallback(() => {
		if (recordTimerRef.current !== null) {
			window.clearInterval(recordTimerRef.current);
		}
		recordSegmentStartRef.current = performance.now();

		recordTimerRef.current = window.setInterval(() => {
			const now = performance.now();
			const elapsed = recordAccumulatedMsRef.current + (now - recordSegmentStartRef.current);
			setRecordingElapsedMs(elapsed);

			let peak = MIN_PEAK;
			const analyser = analyserRef.current;
			const buffer = timeDomainDataRef.current;

			if (recordingModeRef.current === 'mic' && analyser && buffer) {
				analyser.getByteTimeDomainData(buffer);
				let sumSquares = 0;
				for (let i = 0; i < buffer.length; i++) {
					const sample = buffer[i];
					if (sample !== undefined) {
						const centered = (sample - 128) / 128;
						sumSquares += centered * centered;
					}
				}
				const rms = Math.sqrt(sumSquares / Math.max(1, buffer.length));
				peak = clampPeak(Math.min(1, rms * 3.8 + MIN_PEAK));
			} else {
				peak = sampleSimulatedPeak(elapsed);
			}

			allRecordedPeaksRef.current.push(peak);
			setLivePeaks(prev => {
				const next = [...prev, peak];
				return next.length > LIVE_VISIBLE_BARS
					? next.slice(next.length - LIVE_VISIBLE_BARS)
					: next;
			});
		}, LIVE_SAMPLE_INTERVAL_MS);
	}, []);

	const startRecording = useCallback(async () => {
		if (recordingStateRef.current !== 'idle' || isFinalizingRecording) return;

		stopPlaybackEngine();
		setIsEditingList(false);
		setCheckedIds(new Set());
		setRenamingId(null);
		setMenuOpenForId(null);
		setOptionsOpenForId(null);
		setActiveFolder('all');
		setMobileView('list');
		setSaveError(null);

		const title = nextRecordingTitle(memosRef.current);
		setRecordingTitle(title);
		setRecordingElapsedMs(0);
		setLivePeaks([]);
		allRecordedPeaksRef.current = [];
		audioChunksRef.current = [];
		recordAccumulatedMsRef.current = 0;

		let mode: RecordingMode = 'simulated';

		if (
			typeof navigator !== 'undefined' &&
			navigator.mediaDevices &&
			typeof navigator.mediaDevices.getUserMedia === 'function'
		) {
			try {
				const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
				if (unmountedRef.current) {
					for (const track of stream.getTracks()) track.stop();
					return;
				}
				mediaStreamRef.current = stream;

				const AudioCtx = getAudioContextConstructor();
				if (AudioCtx) {
					const ctx = new AudioCtx();
					const source = ctx.createMediaStreamSource(stream);
					const analyser = ctx.createAnalyser();
					analyser.fftSize = 256;
					analyser.smoothingTimeConstant = 0.72;
					source.connect(analyser);
					audioContextRef.current = ctx;
					analyserRef.current = analyser;
					timeDomainDataRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
				}

				if (typeof MediaRecorder !== 'undefined') {
					const recorder = new MediaRecorder(stream);
					recorder.ondataavailable = event => {
						if (event.data && event.data.size > 0) {
							audioChunksRef.current.push(event.data);
						}
					};
					recorder.start(250);
					mediaRecorderRef.current = recorder;
				}

				mode = 'mic';
			} catch {
				teardownRecorderHardware();
				mode = 'simulated';
			}
		}

		if (unmountedRef.current) {
			teardownRecorderHardware();
			return;
		}

		recordingModeRef.current = mode;
		setRecordingMode(mode);
		setRecordingState('recording');
		startSamplingLoop();
	}, [isFinalizingRecording, startSamplingLoop, stopPlaybackEngine, teardownRecorderHardware]);

	const togglePauseRecording = useCallback(() => {
		if (recordingStateRef.current === 'recording') {
			const now = performance.now();
			recordAccumulatedMsRef.current += now - recordSegmentStartRef.current;
			setRecordingElapsedMs(recordAccumulatedMsRef.current);
			if (recordTimerRef.current !== null) {
				window.clearInterval(recordTimerRef.current);
				recordTimerRef.current = null;
			}
			const recorder = mediaRecorderRef.current;
			if (recorder && recorder.state === 'recording' && typeof recorder.pause === 'function') {
				try {
					recorder.pause();
				} catch {
					// Ignore pause failures on browsers without pause support.
				}
			}
			setRecordingState('paused');
			return;
		}

		if (recordingStateRef.current === 'paused') {
			const recorder = mediaRecorderRef.current;
			if (recorder && recorder.state === 'paused' && typeof recorder.resume === 'function') {
				try {
					recorder.resume();
				} catch {
					// Ignore resume failures.
				}
			}
			setRecordingState('recording');
			startSamplingLoop();
		}
	}, [startSamplingLoop]);

	const stopAndSaveRecording = useCallback(async () => {
		if (recordingStateRef.current === 'idle' || isFinalizingRecording) return;
		setIsFinalizingRecording(true);

		let totalMs = recordAccumulatedMsRef.current;
		if (recordingStateRef.current === 'recording') {
			totalMs += performance.now() - recordSegmentStartRef.current;
		}
		if (recordTimerRef.current !== null) {
			window.clearInterval(recordTimerRef.current);
			recordTimerRef.current = null;
		}

		let audioDataUrl: string | null = null;
		const recorder = mediaRecorderRef.current;

		if (recorder && recorder.state !== 'inactive') {
			audioDataUrl = await new Promise<string | null>(resolve => {
				const finish = async () => {
					const mimeType = recorder.mimeType || 'audio/webm';
					const blob = new Blob(audioChunksRef.current, { type: mimeType });
					const encoded = await blobToDataUrl(blob);
					resolve(encoded);
				};
				recorder.onstop = () => {
					void finish();
				};
				recorder.onerror = () => resolve(null);
				try {
					recorder.stop();
				} catch {
					resolve(null);
				}
			});
		}

		teardownRecorderHardware();

		if (unmountedRef.current) return;

		const durationSec = Math.max(1, Math.round(totalMs / 1000));
		const peaks = normalizePeaks(allRecordedPeaksRef.current, WAVEFORM_BAR_COUNT);
		const titleToSave = recordingTitle.trim() || nextRecordingTitle(memosRef.current);

		const nextMemos = addMemo(memosRef.current, {
			title: titleToSave,
			durationSec,
			peaks,
			audioDataUrl,
		});

		const createdMemo = nextMemos[0];
		const saved = persistMemos(nextMemos);
		if ((saved || storageCorruptedRef.current) && createdMemo) {
			setSelectedId(createdMemo.id);
			setPlayingId(createdMemo.id);
			setPlayheadSec(0);
		}

		setRecordingState('idle');
		setRecordingElapsedMs(0);
		setLivePeaks([]);
		allRecordedPeaksRef.current = [];
		audioChunksRef.current = [];
		recordAccumulatedMsRef.current = 0;
		setIsFinalizingRecording(false);
	}, [isFinalizingRecording, persistMemos, recordingTitle, teardownRecorderHardware]);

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

	const isRecordingActive = recordingState !== 'idle';
	const folderTitle =
		activeFolder === 'favorites'
			? 'Favorites'
			: activeFolder === 'deleted'
				? 'Recently Deleted'
				: 'All Recordings';

	const renderTransportControls = (memo: VoiceMemo, size: 'compact' | 'large') => {
		const isThisPlaying = playingId === memo.id && isPlaying;
		const showSpeedOptions = optionsOpenForId === memo.id;
		const playBtnSize = size === 'large' ? 'w-12 h-12' : 'w-11 h-11';

		return (
			<div className="pt-1.5">
				<div className="flex items-center justify-between">
					<div className="w-10 flex justify-start">
						<button
							type="button"
							onClick={e => {
								e.stopPropagation();
								setOptionsOpenForId(prev => (prev === memo.id ? null : memo.id));
							}}
							aria-label={`Playback options for ${memo.title}`}
							aria-expanded={showSpeedOptions}
							className={`w-8 h-8 rounded-full flex items-center justify-center text-ios-blue active:scale-[0.94] transition ${
								showSpeedOptions || playbackRate !== 1
									? 'bg-ios-blue/14'
									: 'hover:bg-black/5 dark:hover:bg-white/10'
							}`}
						>
							<SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
						</button>
					</div>

					<div className="flex items-center gap-6">
						<button
							type="button"
							onClick={e => {
								e.stopPropagation();
								handleSkip(memo, -SKIP_SECONDS);
							}}
							aria-label="Skip back 15 seconds"
							className="relative w-10 h-10 rounded-full flex items-center justify-center text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.94] transition"
						>
							<RotateCcw className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
							<span
								aria-hidden="true"
								className="absolute text-[8px] font-bold tracking-tighter mt-[1px]"
							>
								15
							</span>
						</button>

						<button
							type="button"
							onClick={e => {
								e.stopPropagation();
								handleTogglePlay(memo);
							}}
							disabled={isRecordingActive}
							aria-label={isThisPlaying ? `Pause ${memo.title}` : `Play ${memo.title}`}
							className={`${playBtnSize} rounded-full flex items-center justify-center text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.94] transition disabled:opacity-40`}
						>
							{isThisPlaying ? (
								<Pause
									size={26}
									className="fill-current"
									aria-hidden="true"
								/>
							) : (
								<Play
									size={26}
									className="fill-current ml-0.5"
									aria-hidden="true"
								/>
							)}
						</button>

						<button
							type="button"
							onClick={e => {
								e.stopPropagation();
								handleSkip(memo, SKIP_SECONDS);
							}}
							aria-label="Skip forward 15 seconds"
							className="relative w-10 h-10 rounded-full flex items-center justify-center text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-[0.94] transition"
						>
							<RotateCw className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
							<span
								aria-hidden="true"
								className="absolute text-[8px] font-bold tracking-tighter mt-[1px]"
							>
								15
							</span>
						</button>
					</div>

					<div className="w-10 flex justify-end">
						<button
							type="button"
							onClick={e => {
								e.stopPropagation();
								handleDeleteSingle(memo.id);
							}}
							aria-label={`Delete ${memo.title}`}
							className="w-9 h-9 rounded-full flex items-center justify-center text-ios-red hover:bg-ios-red/10 active:scale-[0.94] transition"
						>
							<Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
						</button>
					</div>
				</div>

				{showSpeedOptions && (
					<div
						role="group"
						aria-label="Playback speed"
						className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] px-2.5 py-1.5"
					>
						<span className="text-[11px] font-medium text-[#8e8e93]">Speed</span>
						<div className="flex items-center gap-1">
							{PLAYBACK_SPEEDS.map(speed => {
								const isActive = playbackRate === speed;
								return (
									<button
										key={speed}
										type="button"
										onClick={e => {
											e.stopPropagation();
											handleChangePlaybackRate(speed);
										}}
										aria-pressed={isActive}
										className={`px-2 py-0.5 rounded-full text-[11px] tabular-nums font-medium active:scale-[0.96] transition ${
											isActive
												? 'bg-ios-blue text-white'
												: 'text-black/75 dark:text-white/75 hover:bg-black/6 dark:hover:bg-white/10'
										}`}
									>
										{speed}x
									</button>
								);
							})}
						</div>
					</div>
				)}
			</div>
		);
	};

	const renderRecordDock = (isMobile: boolean) => {
		const isActionPill = activeFolder === 'deleted' || isEditingList;
		const wrapperClass = isMobile
			? 'absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-4 flex justify-center'
			: 'shrink-0 border-t border-black/8 dark:border-white/12 bg-[#f2f2f7]/92 dark:bg-[#1c1c1e]/92 backdrop-blur-2xl py-3 px-5';

		const innerClass = isMobile
			? isRecordingActive
				? 'motion-smooth-sheet ios-glass-pill pointer-events-auto w-full max-w-md rounded-[28px] px-5 py-4 shadow-xl'
				: isActionPill
					? 'ios-glass-pill pointer-events-auto w-full max-w-md rounded-full px-5 h-[52px] flex items-center'
					: 'ios-glass-pill pointer-events-auto rounded-full p-1.5 shadow-xl'
			: 'w-full';

		return (
			<div className={wrapperClass}>
				<div className={innerClass}>
					{activeFolder === 'deleted' ? (
						<div className="w-full flex items-center justify-between">
							<button
								type="button"
								onClick={handleRestoreAllDeleted}
								disabled={deletedMemos.length === 0}
								className="text-ios-body text-ios-blue disabled:opacity-35 active:opacity-60 transition"
							>
								Recover All
							</button>
							<button
								type="button"
								onClick={handleEraseAllDeleted}
								disabled={deletedMemos.length === 0}
								className="text-ios-body font-medium text-ios-red disabled:opacity-35 active:opacity-60 transition"
							>
								Delete All
							</button>
						</div>
					) : isEditingList ? (
						<div className="w-full flex items-center justify-between">
							<button
								type="button"
								onClick={() => {
									if (checkedIds.size === filteredMemos.length && filteredMemos.length > 0) {
										setCheckedIds(new Set());
									} else {
										setCheckedIds(new Set(filteredMemos.map(m => m.id)));
									}
								}}
								className="text-ios-body text-ios-blue active:opacity-60 transition"
							>
								{checkedIds.size === filteredMemos.length && filteredMemos.length > 0
									? 'Deselect All'
									: 'Select All'}
							</button>
							<span className="text-ios-footnote text-[#8e8e93] tabular-nums">
								{checkedIds.size > 0 ? `${checkedIds.size} Selected` : 'Select'}
							</span>
							<button
								type="button"
								onClick={handleDeleteChecked}
								disabled={checkedIds.size === 0}
								className="text-ios-body font-medium text-ios-red disabled:opacity-35 active:opacity-60 transition"
							>
								Delete
							</button>
						</div>
					) : (
						<div>
							{/* Expanded live recording sheet */}
							{isRecordingActive && (
								<div className="mb-4 flex flex-col items-center">
									<div
										aria-hidden="true"
										className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20 mb-3"
									/>
									<div className="flex items-center gap-2">
										<span
											aria-hidden="true"
											className={`w-2 h-2 rounded-full bg-ios-red ${
												recordingState === 'recording' ? 'animate-pulse' : 'opacity-45'
											}`}
										/>
										<p className="text-ios-headline text-black dark:text-white truncate max-w-[260px]">
											{recordingTitle}
										</p>
									</div>
									<p className="mt-0.5 font-mono text-[22px] font-medium tabular-nums tracking-tight text-ios-red">
										{formatRecordTimer(recordingElapsedMs)}
									</p>
									{recordingMode === 'simulated' && (
										<p className="mt-1 flex items-center gap-1.5 text-ios-caption1 text-[#8e8e93]">
											<MicOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
											<span>Mic unavailable — recording simulated waveform</span>
										</p>
									)}

									{/* Live scrolling red waveform */}
									<div
										aria-label="Live audio waveform"
										className="relative mt-3 w-full h-16 flex items-center justify-end gap-[2.5px] overflow-hidden rounded-xl bg-black/[0.04] dark:bg-white/[0.05] px-3"
									>
										<div
											aria-hidden="true"
											className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-black/8 dark:bg-white/10"
										/>
										{Array.from({ length: LIVE_VISIBLE_BARS }, (_, slotIdx) => {
											const offset = LIVE_VISIBLE_BARS - livePeaks.length;
											const sampleIdx = slotIdx - offset;
											const peak =
												sampleIdx >= 0 ? (livePeaks[sampleIdx] ?? MIN_PEAK) : null;
											return (
												<div
													key={slotIdx}
													aria-hidden="true"
													className="flex-1 flex items-center justify-center h-full"
												>
													{peak !== null ? (
														<span
															className="w-full max-w-[3px] rounded-full bg-ios-red transition-[height] duration-75"
															style={{
																height: `${Math.max(10, Math.round(clampPeak(peak) * 92))}%`,
															}}
														/>
													) : (
														<span className="w-full max-w-[2px] h-[2px] rounded-full bg-black/10 dark:bg-white/12" />
													)}
												</div>
											);
										})}
									</div>
								</div>
							)}

							{/* Iconic iOS 26 Record / Stop outer ring + morphing red button */}
							<div className="flex items-center justify-center relative min-h-[66px]">
								{isRecordingActive && (
									<button
										type="button"
										onClick={togglePauseRecording}
										aria-label={
											recordingState === 'paused' ? 'Resume recording' : 'Pause recording'
										}
										className="absolute left-0 px-3.5 py-1.5 rounded-full text-ios-subhead font-medium bg-black/8 dark:bg-white/12 text-black dark:text-white active:scale-[0.96] transition flex items-center gap-1.5"
									>
										{recordingState === 'paused' ? (
											<>
												<Mic className="w-4 h-4 text-ios-red" aria-hidden="true" />
												<span>Resume</span>
											</>
										) : (
											<>
												<Pause className="w-4 h-4" aria-hidden="true" />
												<span>Pause</span>
											</>
										)}
									</button>
								)}

								<button
									type="button"
									onClick={() => {
										if (isRecordingActive) {
											void stopAndSaveRecording();
										} else {
											void startRecording();
										}
									}}
									disabled={isFinalizingRecording}
									aria-label={isRecordingActive ? 'Stop recording' : 'Start recording'}
									className="w-[62px] h-[62px] rounded-full border-[3.5px] border-[#8e8e93] dark:border-white/75 p-[3px] flex items-center justify-center active:scale-[0.95] transition-transform disabled:opacity-50"
								>
									<span
										aria-hidden="true"
										className={`bg-ios-red transition-all duration-200 ease-out ${
											isRecordingActive
												? 'w-6 h-6 rounded-[6px]'
												: 'w-full h-full rounded-full'
										}`}
									/>
								</button>

								{isRecordingActive && (
									<button
										type="button"
										onClick={() => {
											void stopAndSaveRecording();
										}}
										disabled={isFinalizingRecording}
										className="absolute right-0 px-3 py-1.5 text-ios-headline text-ios-blue active:opacity-60 transition disabled:opacity-40"
									>
										Done
									</button>
								)}
							</div>
						</div>
					)}
				</div>
			</div>
		);
	};

	const renderFoldersView = () => (
		<div
			key="folders"
			className="ios-push-left flex-1 min-h-0 flex flex-col bg-[#f2f2f7] dark:bg-black @xl:hidden"
		>
			<header className="shrink-0 px-4 pt-3 pb-2.5">
				<div className="min-h-[28px]" aria-hidden="true" />
				<h1 className="text-ios-large-title text-black dark:text-white tracking-tight">
					Voice Memos
				</h1>
			</header>

			<div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-[max(env(safe-area-inset-bottom),2rem)]">
				<nav
					aria-label="Voice Memos folders"
					className="rounded-[14px] bg-white dark:bg-[#1c1c1e] divide-y divide-[#c6c6c8]/55 dark:divide-[#38383a] overflow-hidden"
				>
					<button
						type="button"
						onClick={() => openFolder('all')}
						className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-black/5 dark:active:bg-white/10 transition"
					>
						<span className="flex items-center gap-3 min-w-0">
							<AudioLines className="w-5 h-5 shrink-0 text-ios-blue" aria-hidden="true" />
							<span className="text-ios-body text-black dark:text-white truncate">
								All Recordings
							</span>
						</span>
						<span className="flex items-center gap-1.5 shrink-0 text-[#8e8e93]">
							<span className="text-ios-body tabular-nums">{memos.length}</span>
							<ChevronRight
								className="w-4 h-4 text-[#c7c7cc] dark:text-[#48484a]"
								aria-hidden="true"
							/>
						</span>
					</button>

					<button
						type="button"
						onClick={() => openFolder('favorites')}
						className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-black/5 dark:active:bg-white/10 transition"
					>
						<span className="flex items-center gap-3 min-w-0">
							<Heart className="w-5 h-5 shrink-0 text-ios-blue" aria-hidden="true" />
							<span className="text-ios-body text-black dark:text-white truncate">
								Favorites
							</span>
						</span>
						<span className="flex items-center gap-1.5 shrink-0 text-[#8e8e93]">
							<span className="text-ios-body tabular-nums">{favoriteMemos.length}</span>
							<ChevronRight
								className="w-4 h-4 text-[#c7c7cc] dark:text-[#48484a]"
								aria-hidden="true"
							/>
						</span>
					</button>

					<button
						type="button"
						onClick={() => openFolder('deleted')}
						className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-black/5 dark:active:bg-white/10 transition"
					>
						<span className="flex items-center gap-3 min-w-0">
							<Trash2 className="w-5 h-5 shrink-0 text-ios-blue" aria-hidden="true" />
							<span className="text-ios-body text-black dark:text-white truncate">
								Recently Deleted
							</span>
						</span>
						<span className="flex items-center gap-1.5 shrink-0 text-[#8e8e93]">
							<span className="text-ios-body tabular-nums">{deletedMemos.length}</span>
							<ChevronRight
								className="w-4 h-4 text-[#c7c7cc] dark:text-[#48484a]"
								aria-hidden="true"
							/>
						</span>
					</button>
				</nav>
			</div>
		</div>
	);

	const renderListRows = () => {
		if (filteredMemos.length === 0) {
			const emptyTitle =
				searchQuery.trim().length > 0
					? 'No Matching Recordings'
					: activeFolder === 'favorites'
						? 'No Favorites'
						: activeFolder === 'deleted'
							? 'No Recently Deleted Recordings'
							: 'No Recordings';
			const emptyHint =
				searchQuery.trim().length > 0
					? 'Try a different title in search.'
					: activeFolder === 'favorites'
						? 'Mark a recording as Favorite from its actions menu.'
						: activeFolder === 'deleted'
							? 'Recordings you delete during this session appear here.'
							: 'Tap the red Record button below to capture a voice memo.';

			return (
				<div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center">
					<div className="w-12 h-12 rounded-2xl bg-black/5 dark:bg-white/8 flex items-center justify-center mb-3 text-[#8e8e93]">
						{activeFolder === 'favorites' ? (
							<Heart className="w-6 h-6" aria-hidden="true" />
						) : activeFolder === 'deleted' ? (
							<Trash2 className="w-6 h-6" aria-hidden="true" />
						) : (
							<Mic className="w-6 h-6" aria-hidden="true" />
						)}
					</div>
					<p className="text-ios-headline text-black dark:text-white">{emptyTitle}</p>
					<p className="mt-1 text-ios-subhead text-[#8e8e93] max-w-[240px]">{emptyHint}</p>
				</div>
			);
		}

		return (
			<ul className="divide-y divide-black/10 dark:divide-white/12">
				{filteredMemos.map(memo => {
					const isSelected = selectedMemo?.id === memo.id;
					const isChecked = checkedIds.has(memo.id);
					const isRenamingThis = renamingId === memo.id && renameTarget === 'list';
					const isMenuOpen = menuOpenForId === memo.id;
					const isFavorite = favoriteIds.has(memo.id);
					const activeCurrentSec = playingId === memo.id ? playheadSec : 0;
					const isExpandedMobile =
						isSelected && !isEditingList && activeFolder !== 'deleted';

					return (
						<li
							key={memo.id}
							className={`transition-colors ${
								isSelected
									? 'bg-[#f2f2f7]/80 dark:bg-[#1c1c1e]/90'
									: 'bg-white dark:bg-black hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
							}`}
						>
							<div className="px-4 py-3">
								<div className="flex items-start gap-3">
									{isEditingList && activeFolder !== 'deleted' && (
										<button
											type="button"
											onClick={() => handleSelectMemo(memo.id)}
											aria-label={
												isChecked ? `Deselect ${memo.title}` : `Select ${memo.title}`
											}
											aria-pressed={isChecked}
											className={`mt-1 w-[22px] h-[22px] shrink-0 rounded-full border flex items-center justify-center transition ${
												isChecked
													? 'bg-ios-blue border-ios-blue text-white'
													: 'border-black/25 dark:border-white/30'
											}`}
										>
											{isChecked && (
												<Check className="w-3.5 h-3.5" strokeWidth={2.75} aria-hidden="true" />
											)}
										</button>
									)}

									<div className="min-w-0 flex-1">
										{isRenamingThis ? (
											<form
												onSubmit={e => {
													e.preventDefault();
													commitRename();
												}}
												className="flex items-center gap-2"
											>
												<input
													ref={renameInputRef}
													type="text"
													value={renameDraft}
													onChange={e => setRenameDraft(e.target.value)}
													onBlur={commitRename}
													onKeyDown={e => {
														if (e.key === 'Escape') {
															setRenamingId(null);
														}
													}}
													aria-label="Recording title"
													className="w-full rounded-md bg-black/5 dark:bg-white/10 px-2 py-0.5 text-ios-headline text-black dark:text-white outline-none ring-1 ring-ios-blue"
												/>
											</form>
										) : (
											<button
												type="button"
												onClick={() => {
													handleSelectMemo(memo.id);
												}}
												className="w-full text-left block"
											>
												<div className="flex items-baseline justify-between gap-3">
													<span className="text-ios-headline text-black dark:text-white truncate">
														{memo.title}
													</span>
													<span
														className={`shrink-0 text-ios-footnote tabular-nums text-[#8e8e93] ${
															isExpandedMobile ? 'hidden @xl:inline' : ''
														}`}
													>
														{formatMemoDuration(memo.durationSec)}
													</span>
												</div>
												<div className="mt-0.5 flex items-center justify-between gap-2 text-ios-footnote text-[#8e8e93]">
													<span className="flex items-center gap-1.5 min-w-0">
														<span>{formatMemoDate(memo.createdAt)}</span>
														{isFavorite && (
															<Heart
																className="w-3 h-3 text-ios-red fill-current shrink-0"
																aria-label="Favorited"
															/>
														)}
														{copiedMemoId === memo.id && (
															<span className="text-[11px] font-medium text-ios-blue">
																Copied
															</span>
														)}
													</span>
													{memo.audioDataUrl && !isExpandedMobile && (
														<span className="text-ios-caption2 uppercase tracking-wide text-ios-red font-medium">
															Audio
														</span>
													)}
												</div>
											</button>
										)}
									</div>

									{/* Top-right blue ••• button on mobile expanded row */}
									{isExpandedMobile && !isRenamingThis && (
										<div
											ref={isMenuOpen ? menuContainerRef : null}
											className="relative shrink-0 @xl:hidden"
										>
											<button
												ref={isMenuOpen ? menuTriggerRef : null}
												type="button"
												onClick={e => {
													e.stopPropagation();
													setMenuOpenForId(prev =>
														prev === memo.id ? null : memo.id
													);
												}}
												aria-label={`More actions for ${memo.title}`}
												aria-haspopup="menu"
												aria-expanded={isMenuOpen}
												className="ios-glass-circle w-8 h-8 rounded-full flex items-center justify-center text-ios-blue active:scale-[0.94] transition"
											>
												<MoreHorizontal className="w-4 h-4" aria-hidden="true" />
											</button>

											{isMenuOpen && (
												<div
													role="menu"
													aria-label={`Actions for ${memo.title}`}
													className="motion-fast-enter absolute right-0 top-9 z-30 w-44 rounded-2xl border border-black/10 dark:border-white/15 bg-white/95 dark:bg-[#2c2c2e]/95 backdrop-blur-2xl shadow-xl py-1"
												>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															startRename(memo, 'list');
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>Rename</span>
														<Pencil className="w-3.5 h-3.5 text-[#8e8e93]" aria-hidden="true" />
													</button>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															handleDuplicateMemo(memo);
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>Duplicate</span>
														<Copy className="w-3.5 h-3.5 text-[#8e8e93]" aria-hidden="true" />
													</button>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															handleToggleFavorite(memo.id);
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>{isFavorite ? 'Unfavorite' : 'Favorite'}</span>
														<Heart
															className={`w-3.5 h-3.5 ${
																isFavorite
																	? 'text-ios-red fill-current'
																	: 'text-[#8e8e93]'
															}`}
															aria-hidden="true"
														/>
													</button>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															handleCopyInfo(memo);
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>Copy Info</span>
														<Copy className="w-3.5 h-3.5 text-[#8e8e93]" aria-hidden="true" />
													</button>
												</div>
											)}
										</div>
									)}
								</div>

								{/* Mobile (< @xl) authentic iOS 26 expanded waveform scrubber & playback controls */}
								{isExpandedMobile && (
									<div className="mt-2.5 @xl:hidden">
										<WaveformScrubber
											peaks={memo.peaks}
											durationSec={memo.durationSec}
											currentSec={activeCurrentSec}
											onSeek={sec => handleSeek(memo, sec)}
											darkMode={darkMode}
											large={false}
											memoTitle={memo.title}
										/>
										{renderTransportControls(memo, 'compact')}
									</div>
								)}

								{/* Recently Deleted row actions when selected */}
								{isSelected && activeFolder === 'deleted' && (
									<div className="mt-2.5 pt-2 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
										<button
											type="button"
											onClick={e => {
												e.stopPropagation();
												handleRestoreMemo(memo.id);
											}}
											className="text-ios-subhead font-medium text-ios-blue active:opacity-60 transition"
										>
											Recover
										</button>
										<button
											type="button"
											onClick={e => {
												e.stopPropagation();
												handleEraseDeletedMemo(memo.id);
											}}
											className="text-ios-subhead font-medium text-ios-red active:opacity-60 transition"
										>
											Delete Permanently
										</button>
									</div>
								)}
							</div>
						</li>
					);
				})}
			</ul>
		);
	};

	const renderBanners = () => (
		<>
			{storageCorrupted && (
				<div
					role="alert"
					className="mx-4 mb-2 px-3 py-2 rounded-xl bg-ios-orange/15 text-[12px] text-[#9a5700] dark:text-[#ffb340] flex items-start gap-2"
				>
					<AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
					<span>
						Saved recordings could not be parsed. Showing defaults without overwriting stored
						data.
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
		<div className="voicememos-app @container w-full h-full flex flex-col overflow-hidden font-sans select-none bg-white dark:bg-black text-black dark:text-white">
			<div className="flex-1 min-h-0 flex flex-col @xl:flex-row">
				{/* Mobile (< @xl) Folders View */}
				{mobileView === 'folders' && renderFoldersView()}

				{/* Left / Primary Column (iOS single-column view, macOS sidebar at @xl) */}
				<div
					key={`list-${activeFolder}`}
					className={`${
						mobileView === 'folders' ? 'hidden @xl:flex' : 'ios-push-right flex'
					} relative flex-1 min-h-0 flex-col @xl:flex-none @xl:w-[330px] @xl:border-r @xl:border-black/10 @xl:dark:border-white/12 bg-white dark:bg-black`}
				>
					{/* Top Header */}
					<header className="shrink-0 px-4 pt-3 pb-2.5">
						<div className="flex items-center justify-between min-h-[28px]">
							<button
								type="button"
								onClick={() => {
									setIsEditingList(false);
									setCheckedIds(new Set());
									setMenuOpenForId(null);
									setOptionsOpenForId(null);
									setMobileView('folders');
								}}
								disabled={isRecordingActive}
								className="@xl:hidden inline-flex items-center -ml-1.5 text-ios-blue text-[17px] font-normal active:opacity-60 transition disabled:opacity-35"
							>
								<ChevronLeft className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
								<span>Folders</span>
							</button>

							{activeFolder !== 'deleted' && (
								<button
									type="button"
									onClick={toggleEditMode}
									disabled={isRecordingActive || folderMemos.length === 0}
									className="ml-auto text-ios-body text-ios-blue font-normal active:opacity-60 transition disabled:opacity-35"
								>
									{isEditingList ? 'Done' : 'Edit'}
								</button>
							)}
						</div>

						<h1 className="text-ios-large-title text-black dark:text-white tracking-tight">
							{folderTitle}
						</h1>

						{/* iOS Search bar */}
						<div className="mt-2.5 relative flex items-center">
							<Search
								className="pointer-events-none absolute left-2.5 w-4 h-4 text-[#8e8e93]"
								aria-hidden="true"
							/>
							<input
								type="search"
								value={searchQuery}
								onChange={e => setSearchQuery(e.target.value)}
								placeholder="Search"
								aria-label="Search recordings"
								className="w-full h-9 pl-8 pr-8 rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24 text-[17px] @xl:text-[14px] text-black dark:text-white placeholder:text-[#8e8e93] outline-none appearance-none [&::-webkit-search-cancel-button]:hidden"
							/>
							{searchQuery.length > 0 && (
								<button
									type="button"
									onClick={() => setSearchQuery('')}
									aria-label="Clear search"
									className="absolute right-2 w-5 h-5 rounded-full bg-[#8e8e93]/35 text-white flex items-center justify-center hover:bg-[#8e8e93]/55"
								>
									<X className="w-3 h-3" aria-hidden="true" />
								</button>
							)}
						</div>
					</header>

					{renderBanners()}

					{/* Hairline List */}
					<div className="flex-1 min-h-0 overflow-y-auto border-t border-black/10 dark:border-white/12 pb-36 @xl:pb-4">
						{renderListRows()}
					</div>

					{/* Mobile (< @xl) Floating Liquid Glass Record Dock */}
					<div className="@xl:hidden">{renderRecordDock(true)}</div>

					{/* Desktop (@xl) Edit-mode batch footer on left pane */}
					{isEditingList && (
						<div className="hidden @xl:flex shrink-0 items-center justify-between px-4 py-3 border-t border-black/10 dark:border-white/12 bg-[#f2f2f7] dark:bg-[#1c1c1e]">
							<button
								type="button"
								onClick={() => {
									if (checkedIds.size === filteredMemos.length && filteredMemos.length > 0) {
										setCheckedIds(new Set());
									} else {
										setCheckedIds(new Set(filteredMemos.map(m => m.id)));
									}
								}}
								className="text-ios-footnote text-ios-blue"
							>
								{checkedIds.size === filteredMemos.length && filteredMemos.length > 0
									? 'Deselect All'
									: 'Select All'}
							</button>
							<button
								type="button"
								onClick={handleDeleteChecked}
								disabled={checkedIds.size === 0}
								className="text-ios-footnote font-medium text-ios-red disabled:opacity-35"
							>
								Delete{checkedIds.size > 0 ? ` (${checkedIds.size})` : ''}
							</button>
						</div>
					)}
				</div>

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
														setRenamingId(null);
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
										{renderTransportControls(selectedMemo, 'large')}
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
							<p className="text-ios-title3 text-black dark:text-white">
								No Recording Selected
							</p>
							<p className="mt-1 text-ios-subhead text-[#8e8e93]">
								Select a memo from the sidebar or start a new recording below.
							</p>
						</div>
					)}

					{/* Desktop Bottom Record Dock */}
					{!isEditingList && renderRecordDock(false)}
				</section>
			</div>
		</div>
	);
}
