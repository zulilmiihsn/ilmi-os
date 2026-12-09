'use client';

import { Mic, MicOff, Pause } from 'lucide-react';
import { MIN_PEAK, clampPeak, formatRecordTimer } from './memosStorage';
import { LIVE_VISIBLE_BARS, type RecordingMode, type RecordingState } from './useVoiceRecorder';
import type { FolderKey } from './MemoListPane';

interface RecordDockProps {
	isMobile: boolean;
	activeFolder: FolderKey;
	isEditingList: boolean;
	isRecordingActive: boolean;
	recordingState: RecordingState;
	recordingMode: RecordingMode;
	recordingTitle: string;
	recordingElapsedMs: number;
	livePeaks: number[];
	isFinalizingRecording: boolean;
	deletedCount: number;
	checkedCount: number;
	filteredCount: number;
	onRestoreAllDeleted: () => void;
	onEraseAllDeleted: () => void;
	onToggleSelectAll: () => void;
	onDeleteChecked: () => void;
	onTogglePauseRecording: () => void;
	onStartRecording: () => void;
	onStopAndSaveRecording: () => void;
}

export function RecordDock({
	isMobile,
	activeFolder,
	isEditingList,
	isRecordingActive,
	recordingState,
	recordingMode,
	recordingTitle,
	recordingElapsedMs,
	livePeaks,
	isFinalizingRecording,
	deletedCount,
	checkedCount,
	filteredCount,
	onRestoreAllDeleted,
	onEraseAllDeleted,
	onToggleSelectAll,
	onDeleteChecked,
	onTogglePauseRecording,
	onStartRecording,
	onStopAndSaveRecording,
}: RecordDockProps) {
	const isActionPill = activeFolder === 'deleted' || isEditingList;
	const isMobileIdleFab = isMobile && !isRecordingActive && !isActionPill;
	const wrapperClass = isMobile
		? 'absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-1.5 flex justify-center'
		: 'shrink-0 border-t border-black/8 dark:border-white/12 bg-[#f2f2f7]/92 dark:bg-[#1c1c1e]/92 backdrop-blur-2xl py-3 px-5';

	const innerClass = isMobile
		? isRecordingActive
			? 'motion-smooth-sheet ios-glass-pill pointer-events-auto w-full max-w-md rounded-[28px] px-5 py-4'
			: isActionPill
				? 'ios-glass-pill pointer-events-auto w-full max-w-md rounded-full px-5 h-[52px] flex items-center'
				: 'ios-glass-circle pointer-events-auto w-[68px] h-[68px] flex items-center justify-center rounded-full'
		: 'w-full';

	return (
		<div className={wrapperClass}>
			<div className={innerClass}>
				{activeFolder === 'deleted' ? (
					<div className="w-full flex items-center justify-between">
						<button
							type="button"
							onClick={onRestoreAllDeleted}
							disabled={deletedCount === 0}
							className="text-ios-body text-ios-blue disabled:opacity-35 active:opacity-60 transition"
						>
							Recover All
						</button>
						<button
							type="button"
							onClick={onEraseAllDeleted}
							disabled={deletedCount === 0}
							className="text-ios-body font-medium text-ios-red disabled:opacity-35 active:opacity-60 transition"
						>
							Delete All
						</button>
					</div>
				) : isEditingList ? (
					<div className="w-full flex items-center justify-between">
						<button
							type="button"
							onClick={onToggleSelectAll}
							className="text-ios-body text-ios-blue active:opacity-60 transition"
						>
							{checkedCount === filteredCount && filteredCount > 0 ? 'Deselect All' : 'Select All'}
						</button>
						<span className="text-ios-footnote text-[#8e8e93] tabular-nums">
							{checkedCount > 0 ? `${checkedCount} Selected` : 'Select'}
						</span>
						<button
							type="button"
							onClick={onDeleteChecked}
							disabled={checkedCount === 0}
							className="text-ios-body font-medium text-ios-red disabled:opacity-35 active:opacity-60 transition"
						>
							Delete
						</button>
					</div>
				) : (
					<div className={isMobileIdleFab ? 'w-full h-full' : undefined}>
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
										const peak = sampleIdx >= 0 ? (livePeaks[sampleIdx] ?? MIN_PEAK) : null;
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

						{/* Iconic iOS 26 Record / Stop button (single clean glass pod when idle on mobile; ringed button when recording or desktop) */}
						<div
							className={`flex items-center justify-center relative ${
								isMobileIdleFab ? 'w-full h-full' : isRecordingActive ? 'min-h-[66px]' : ''
							}`}
						>
							{isRecordingActive && (
								<button
									type="button"
									onClick={onTogglePauseRecording}
									aria-label={recordingState === 'paused' ? 'Resume recording' : 'Pause recording'}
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
										onStopAndSaveRecording();
									} else {
										onStartRecording();
									}
								}}
								disabled={isFinalizingRecording}
								aria-label={isRecordingActive ? 'Stop recording' : 'Start recording'}
								className={
									isMobileIdleFab
										? 'w-full h-full rounded-full p-[6px] flex items-center justify-center active:scale-[0.94] transition-transform disabled:opacity-50'
										: 'w-[62px] h-[62px] shrink-0 rounded-full border-[3px] border-[#8e8e93] dark:border-white/75 p-[3px] flex items-center justify-center active:scale-[0.95] transition-transform disabled:opacity-50'
								}
							>
								<span
									aria-hidden="true"
									className={`bg-ios-red transition-all duration-200 ease-out ${
										isRecordingActive ? 'w-6 h-6 rounded-[6px]' : 'w-full h-full rounded-full'
									}`}
								/>
							</button>

							{isRecordingActive && (
								<button
									type="button"
									onClick={onStopAndSaveRecording}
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
}
