'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { RotateCcw, TriangleAlert } from 'lucide-react';
import { CameraMode, FILTER_LABELS, FilterType, ZOOM_LEVELS, ZoomLevel } from './Camera/types';
import { useCameraStream } from './Camera/useCameraStream';
import { CameraTopControls } from './Camera/CameraTopControls';
import { CameraBottomControls } from './Camera/CameraBottomControls';
import { CameraModeSelector } from './Camera/CameraModeSelector';
import { PhotoBoothControls } from './Camera/PhotoBoothControls';
import { getNextFilter, getVideoStyle } from './Camera/cameraFilters';
import { useCameraCapture } from './Camera/useCameraCapture';
import { triggerHaptic } from '../../utils/haptic';

function formatRecordingDuration(totalSeconds: number): string {
	const mins = Math.floor(totalSeconds / 60);
	const secs = totalSeconds % 60;
	return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function Camera() {
	const [mode, setMode] = useState<CameraMode>('PHOTO');
	const { videoRef, stream, error, setError, hasMultipleCameras, flipCamera, retryCamera } =
		useCameraStream({ mode });

	const [flashEnabled, setFlashEnabled] = useState(false);
	const [hdrEnabled, setHdrEnabled] = useState(false);
	const [timerSeconds, setTimerSeconds] = useState<0 | 3 | 10>(0);
	const [rotation, setRotation] = useState(0);
	const [currentFilter, setCurrentFilter] = useState<FilterType>('none');
	const [zoom, setZoom] = useState<ZoomLevel>(1);
	const [recordingSeconds, setRecordingSeconds] = useState(0);
	const [showEffects, setShowEffects] = useState(false);

	const toggleFlash = useCallback(() => {
		setFlashEnabled(prev => !prev);
	}, []);

	const toggleHdr = useCallback(() => {
		setHdrEnabled(prev => !prev);
	}, []);

	const toggleTimer = useCallback(() => {
		setTimerSeconds(prev => {
			if (prev === 0) return 3;
			if (prev === 3) return 10;
			return 0;
		});
	}, []);

	const toggleFilter = useCallback(() => {
		setCurrentFilter(getNextFilter);
	}, []);

	const toggleEffects = useCallback(() => {
		setShowEffects(prev => !prev);
	}, []);

	const rotateCamera = useCallback(() => {
		setRotation(prev => (prev + 90) % 360);
	}, []);

	const {
		canvasRef,
		countdown,
		stripShotIndex,
		isFlashing,
		lastPhoto,
		isRecording,
		handleShutterClick,
	} = useCameraCapture({
			mode,
			videoRef,
			stream,
			setError,
			flashEnabled,
			hdrEnabled,
			timerSeconds,
			rotation,
			currentFilter,
			zoom,
		});

	useEffect(() => {
		if (!isRecording) {
			setRecordingSeconds(0);
			return;
		}
		const interval = setInterval(() => {
			setRecordingSeconds(prev => prev + 1);
		}, 1000);
		return () => clearInterval(interval);
	}, [isRecording]);

	return (
		<div className="camera-app @container w-full h-full overflow-hidden font-sans select-none">
			<div className="flex flex-col h-full w-full bg-black @xl:bg-[#141416] text-white overflow-hidden relative">
				<CameraTopControls
					flashEnabled={flashEnabled}
					toggleFlash={toggleFlash}
					hdrEnabled={hdrEnabled}
					toggleHdr={toggleHdr}
					timerSeconds={timerSeconds}
					toggleTimer={toggleTimer}
					currentFilter={currentFilter}
					toggleFilter={toggleFilter}
					rotateCamera={rotateCamera}
				/>

				{/* Active Filter Badge Pill */}
				{currentFilter !== 'none' && !isRecording && (
					<div className="absolute top-[64px] md:top-[68px] @xl:top-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
						<span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-semibold tracking-wide text-[#ffd60a]">
							{FILTER_LABELS[currentFilter]}
						</span>
					</div>
				)}

				{/* Flash Effect Overlay */}
				{isFlashing && (
					<div className="absolute inset-0 bg-white z-30 pointer-events-none animate-in fade-out duration-200" />
				)}

				{/* Countdown Overlay */}
				{countdown !== null && (
					<div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/50 pointer-events-none gap-2">
						{stripShotIndex !== null && (
							<span className="px-3 py-1 rounded-full bg-black/70 border border-white/20 text-xs font-semibold tracking-wider uppercase text-[#ffd60a]">
								Photo Booth · Shot {stripShotIndex} / 4
							</span>
						)}
						<div className="text-9xl font-bold text-white animate-pulse">{countdown}</div>
					</div>
				)}

				{/* Live Recording Timer Pill */}
				{isRecording && (
					<div
						role="status"
						aria-live="polite"
						className="absolute top-[64px] md:top-[68px] @xl:top-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-ios-red px-3.5 py-1 rounded-full shadow-lg"
					>
						<div className="w-2 h-2 bg-white rounded-full animate-pulse" />
						<span className="text-xs font-semibold text-white tracking-wider tabular-nums">
							{formatRecordingDuration(recordingSeconds)}
						</span>
					</div>
				)}

				{/* Camera Preview */}
				<div className="flex-1 min-h-0 flex items-center justify-center bg-black @xl:bg-[#141416] @xl:p-3 overflow-hidden relative">
					<div className="w-full h-full flex items-center justify-center bg-black @xl:rounded-xl @xl:border @xl:border-white/10 overflow-hidden relative">
						{/* SQUARE Mode - Black Bars Overlay (mobile iOS) */}
						<div
							className="@xl:hidden absolute top-0 left-0 right-0 bg-black z-10 pointer-events-none transition-all duration-300 ease-out"
							style={{ height: mode === 'SQUARE' ? '10%' : '0%' }}
						/>
						<div
							className="@xl:hidden absolute bottom-0 left-0 right-0 bg-black z-10 pointer-events-none transition-all duration-300 ease-out"
							style={{ height: mode === 'SQUARE' ? '15%' : '0%' }}
						/>

						{error ? (
							<div className="flex flex-col items-center justify-center gap-3 px-6 text-center text-white/75">
								<TriangleAlert aria-hidden="true" size={36} className="text-[#ffd60a]" />
								<p className="text-sm max-w-xs">{error}</p>
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										retryCamera();
									}}
									className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold active:scale-95 transition-all"
								>
									<RotateCcw aria-hidden="true" size={14} />
									<span>Retry</span>
								</button>
							</div>
						) : (
							<video
								ref={videoRef}
								autoPlay
								playsInline
								muted
								className="transition-all duration-300"
								style={getVideoStyle(mode, rotation, currentFilter, zoom, hdrEnabled)}
							/>
						)}

						{/* Lens Zoom Pill (0.5x / 1x / 2x) - Mobile iPhone Only */}
						{!error && (
							<div className="@xl:hidden absolute bottom-3 left-0 right-0 z-20 flex justify-center pointer-events-none">
								<div
									role="group"
									aria-label="Camera zoom"
									className="flex items-center gap-1 p-1 rounded-full bg-black/45 backdrop-blur-md ring-1 ring-white/10 pointer-events-auto"
								>
									{ZOOM_LEVELS.map(level => {
										const active = zoom === level;
										const label = level === 0.5 ? '.5' : String(level);
										return (
											<button
												key={level}
												type="button"
												onClick={() => {
													triggerHaptic('light');
													setZoom(level);
												}}
												aria-label={`Zoom ${level}x`}
												aria-pressed={active}
												className={`rounded-full flex items-center justify-center tabular-nums transition-all duration-150 active:scale-90 ${
													active
														? 'w-8 h-8 bg-white/[0.18] text-[#ffd60a] font-semibold text-[11.5px]'
														: 'w-7 h-7 text-[11px] font-medium text-white/85 hover:text-white'
												}`}
											>
												{active ? `${label}×` : label}
											</button>
										);
									})}
								</div>
							</div>
						)}
					</div>
				</div>

				<canvas ref={canvasRef} className="hidden" />

				<CameraModeSelector mode={mode} setMode={setMode} />

				<CameraBottomControls
					mode={mode}
					isRecording={isRecording}
					lastPhoto={lastPhoto}
					onShutterClick={handleShutterClick}
					flipCamera={flipCamera}
				/>

				<PhotoBoothControls
					mode={mode}
					setMode={setMode}
					isRecording={isRecording}
					lastPhoto={lastPhoto}
					currentFilter={currentFilter}
					setCurrentFilter={setCurrentFilter}
					showEffects={showEffects}
					toggleEffects={toggleEffects}
					hasMultipleCameras={hasMultipleCameras}
					onShutterClick={handleShutterClick}
					flipCamera={flipCamera}
				/>
			</div>
		</div>
	);
}
