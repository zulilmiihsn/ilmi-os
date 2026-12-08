'use client';

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
	MIN_PEAK,
	WAVEFORM_BAR_COUNT,
	clampPeak,
	nextRecordingTitle,
	normalizePeaks,
	type VoiceMemo,
} from './memosStorage';

export type RecordingState = 'idle' | 'recording' | 'paused';
export type RecordingMode = 'mic' | 'simulated';

export const LIVE_SAMPLE_INTERVAL_MS = 65;
export const LIVE_VISIBLE_BARS = 56;
const MAX_AUDIO_BLOB_BYTES = 1_500_000;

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

export interface RecordedMemoPayload {
	title: string;
	durationSec: number;
	peaks: number[];
	audioDataUrl: string | null;
}

export interface UseVoiceRecorderOptions {
	memosRef: MutableRefObject<VoiceMemo[]>;
	onBeforeStart: () => void;
	onRecordingSaved: (payload: RecordedMemoPayload) => void;
}

export function useVoiceRecorder({
	memosRef,
	onBeforeStart,
	onRecordingSaved,
}: UseVoiceRecorderOptions) {
	const [recordingState, setRecordingState] = useState<RecordingState>('idle');
	const [recordingMode, setRecordingMode] = useState<RecordingMode>('mic');
	const [recordingTitle, setRecordingTitle] = useState('New Recording');
	const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
	const [livePeaks, setLivePeaks] = useState<number[]>([]);
	const [isFinalizingRecording, setIsFinalizingRecording] = useState(false);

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
	const isStartingRef = useRef(false);
	const unmountedRef = useRef(false);

	const onBeforeStartRef = useRef(onBeforeStart);
	const onRecordingSavedRef = useRef(onRecordingSaved);
	onBeforeStartRef.current = onBeforeStart;
	onRecordingSavedRef.current = onRecordingSaved;
	recordingStateRef.current = recordingState;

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

	// Full hardware cleanup on unmount
	useEffect(() => {
		unmountedRef.current = false;
		return () => {
			unmountedRef.current = true;
			isStartingRef.current = false;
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
	}, [teardownRecorderHardware]);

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
				return next.length > LIVE_VISIBLE_BARS ? next.slice(next.length - LIVE_VISIBLE_BARS) : next;
			});
		}, LIVE_SAMPLE_INTERVAL_MS);
	}, []);

	const startRecording = useCallback(async () => {
		if (isStartingRef.current || recordingStateRef.current !== 'idle' || isFinalizingRecording) {
			return;
		}
		isStartingRef.current = true;

		try {
			onBeforeStartRef.current();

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
			recordingStateRef.current = 'recording';
			setRecordingMode(mode);
			setRecordingState('recording');
			startSamplingLoop();
		} finally {
			isStartingRef.current = false;
		}
	}, [isFinalizingRecording, memosRef, startSamplingLoop, teardownRecorderHardware]);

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

		onRecordingSavedRef.current({
			title: titleToSave,
			durationSec,
			peaks,
			audioDataUrl,
		});

		setRecordingState('idle');
		setRecordingElapsedMs(0);
		setLivePeaks([]);
		allRecordedPeaksRef.current = [];
		audioChunksRef.current = [];
		recordAccumulatedMsRef.current = 0;
		setIsFinalizingRecording(false);
	}, [isFinalizingRecording, memosRef, recordingTitle, teardownRecorderHardware]);

	return {
		recordingState,
		recordingStateRef,
		recordingMode,
		recordingTitle,
		recordingElapsedMs,
		livePeaks,
		isFinalizingRecording,
		isRecordingActive: recordingState !== 'idle',
		startRecording,
		togglePauseRecording,
		stopAndSaveRecording,
	};
}
