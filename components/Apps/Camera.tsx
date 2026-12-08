'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { RotateCcw, TriangleAlert } from 'lucide-react';
import {
	CAMERA_OVERLAYS,
	CameraMode,
	CameraOverlayType,
	FILTER_LABELS,
	FILTER_TYPES,
	FilterType,
	STRIP_THEMES,
	StripTheme,
	ZOOM_LEVELS,
	ZoomLevel,
} from './Camera/types';
import { useCameraStream } from './Camera/useCameraStream';
import { CameraTopControls } from './Camera/CameraTopControls';
import { CameraBottomControls } from './Camera/CameraBottomControls';
import { CameraModeSelector } from './Camera/CameraModeSelector';
import { PhotoBoothControls } from './Camera/PhotoBoothControls';
import { formatDigicamDate, getCssFilter, getVideoStyle } from './Camera/cameraFilters';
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
	const [overlay, setOverlay] = useState<CameraOverlayType>('none');
	const [stripTheme, setStripTheme] = useState<StripTheme>('film');
	const [zoom, setZoom] = useState<ZoomLevel>(1);
	const [recordingSeconds, setRecordingSeconds] = useState(0);
	const [showEffects, setShowEffects] = useState(false);
	const [showMobileDrawer, setShowMobileDrawer] = useState(false);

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
		setShowMobileDrawer(prev => !prev);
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
			overlay,
			stripTheme,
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
					showMobileDrawer={showMobileDrawer}
					toggleFilter={toggleFilter}
					rotateCamera={rotateCamera}
				/>

				{/* Active Filter Badge Pill (smooth fade/scale in & out) */}
				<div
					aria-hidden={
						!(
							(currentFilter !== 'none' || (overlay !== 'none' && overlay !== 'polaroid')) &&
							!isRecording
						)
					}
					className="absolute top-[calc(max(env(safe-area-inset-top),48px)+56px)] @xl:top-5 left-1/2 z-20 pointer-events-none flex items-center gap-1.5 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
					style={{
						opacity:
							(currentFilter !== 'none' || (overlay !== 'none' && overlay !== 'polaroid')) &&
							!isRecording
								? 1
								: 0,
						transform:
							(currentFilter !== 'none' || (overlay !== 'none' && overlay !== 'polaroid')) &&
							!isRecording
								? 'translate3d(-50%, 0, 0) scale(1)'
								: 'translate3d(-50%, -6px, 0) scale(0.95)',
					}}
				>
					{currentFilter !== 'none' && (
						<span className="ios-glass-pill-dark px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide text-[#ffd60a]">
							{FILTER_LABELS[currentFilter]}
						</span>
					)}
					{overlay !== 'none' && overlay !== 'polaroid' && (
						<span className="ios-glass-pill-dark px-2.5 py-1 rounded-full text-[10px] font-medium tracking-wide text-white/90">
							{CAMERA_OVERLAYS.find(o => o.id === overlay)?.label}
						</span>
					)}
				</div>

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
						className="absolute top-[calc(max(env(safe-area-inset-top),48px)+56px)] @xl:top-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-ios-red px-3.5 py-1 rounded-full shadow-lg"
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
							<>
								<video
									ref={videoRef}
									autoPlay
									playsInline
									muted
									className="transition-[filter,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
									style={getVideoStyle(mode, rotation, currentFilter, zoom, hdrEnabled)}
								/>

								{/* Subtle Live Viewfinder Overlay Previews (always mounted for smooth fade/scale in & out) */}
								<div
									aria-hidden="true"
									className={`pointer-events-none absolute right-4 z-15 font-mono text-[13px] font-bold tracking-wider text-[#ff9f1c] drop-shadow-[0_0_8px_rgba(255,115,0,0.85)] transition-[bottom,opacity,transform] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] ${
										showMobileDrawer
											? 'bottom-44 @xl:bottom-4'
											: mode === 'STRIP'
												? 'bottom-28 @xl:bottom-4'
												: 'bottom-16 @xl:bottom-4'
									}`}
									style={{
										opacity:
											overlay === 'date' ||
											(overlay === 'none' &&
												(currentFilter === 'ccd' || currentFilter === 'disposable'))
												? 1
												: 0,
										transform:
											overlay === 'date' ||
											(overlay === 'none' &&
												(currentFilter === 'ccd' || currentFilter === 'disposable'))
												? 'translate3d(0, 0, 0)'
												: 'translate3d(0, 6px, 0)',
									}}
								>
									{formatDigicamDate()}
								</div>

								<div
									aria-hidden="true"
									className="pointer-events-none absolute inset-4 z-15 flex flex-col justify-between font-mono text-[10px] text-white/85 transition-[opacity,transform] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)]"
									style={{
										opacity: overlay === 'viewfinder' ? 1 : 0,
										transform: overlay === 'viewfinder' ? 'scale(1)' : 'scale(0.98)',
									}}
								>
									<div className="flex justify-between">
										<span className="border-t-2 border-l-2 border-white/80 pl-1.5 pt-1">
											RAW · 4K 60
										</span>
										<span className="border-t-2 border-r-2 border-white/80 pr-1.5 pt-1">
											AF-C
										</span>
									</div>
									<div className="self-center w-5 h-5 relative opacity-80">
										<span className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-[#ffd60a]" />
										<span className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-[#ffd60a]" />
									</div>
									<div className="flex justify-between">
										<span className="border-b-2 border-l-2 border-white/80 pl-1.5 pb-1">
											ISO 200
										</span>
										<span className="border-b-2 border-r-2 border-white/80 pr-1.5 pb-1">
											iLmi OS CAM
										</span>
									</div>
								</div>

								<div
									aria-hidden="true"
									className="pointer-events-none absolute inset-2.5 z-15 border-[8px] border-b-[32px] border-[#f8f7f3]/95 rounded-[4px] shadow-inner flex items-end justify-between px-2.5 transition-[opacity,transform] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)]"
									style={{
										opacity: overlay === 'polaroid' ? 1 : 0,
										transform: overlay === 'polaroid' ? 'scale(1)' : 'scale(0.975)',
									}}
								>
									<span className="-mb-[25px] text-[10px] font-semibold text-zinc-800">
										iLmi Instant
									</span>
									<span className="-mb-[25px] font-mono text-[9.5px] text-zinc-500">
										{formatDigicamDate()}
									</span>
								</div>
							</>
						)}

						{/* Mobile iOS Collapsible Filter & Frame Drawer (smooth open & close) */}
						{!error && (
							<div
								role={showMobileDrawer ? 'region' : undefined}
								aria-label={showMobileDrawer ? 'Camera filters and frames' : undefined}
								aria-hidden={!showMobileDrawer}
								className="@xl:hidden ios-glass-pill-dark absolute bottom-14 inset-x-3 z-25 rounded-2xl p-2.5 space-y-2"
								style={{
									opacity: showMobileDrawer ? 1 : 0,
									transform: showMobileDrawer
										? 'translate3d(0, 0, 0) scale(1)'
										: 'translate3d(0, 12px, 0) scale(0.96)',
									visibility: showMobileDrawer ? 'visible' : 'hidden',
									pointerEvents: showMobileDrawer ? 'auto' : 'none',
									transition:
										'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
										(showMobileDrawer ? '0s' : '240ms'),
								}}
							>
								<div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
									{FILTER_TYPES.map(filter => {
										const active = currentFilter === filter;
										return (
											<button
												key={filter}
												type="button"
												tabIndex={showMobileDrawer ? 0 : -1}
												onClick={() => {
													triggerHaptic('light');
													setCurrentFilter(filter);
												}}
												aria-pressed={active}
												className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all duration-180 active:scale-95 ${
													active
														? 'bg-[#ffd60a] text-black font-semibold'
														: 'bg-white/12 text-white/85'
												}`}
											>
												<span
													aria-hidden="true"
													className="w-3 h-3 rounded-full bg-gradient-to-br from-[#d4a373] via-[#6b9080] to-[#3d5a80]"
													style={{ filter: getCssFilter(filter) }}
												/>
												<span>{FILTER_LABELS[filter]}</span>
											</button>
										);
									})}
								</div>
								<div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
									{CAMERA_OVERLAYS.map(item => {
										const active = overlay === item.id;
										return (
											<button
												key={item.id}
												type="button"
												tabIndex={showMobileDrawer ? 0 : -1}
												onClick={() => {
													triggerHaptic('light');
													setOverlay(item.id);
												}}
												aria-pressed={active}
												className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-medium transition-all duration-180 active:scale-95 ${
													active
														? 'bg-[#ffd60a] text-black font-semibold'
														: 'bg-white/10 text-white/75'
												}`}
											>
												{item.label}
											</button>
										);
									})}
								</div>
							</div>
						)}

						{/* Mobile Strip Theme Selector Pill (smooth crossfade with Filter Drawer) */}
						{!error && (
							<div
								role={mode === 'STRIP' && !showMobileDrawer ? 'group' : undefined}
								aria-label={mode === 'STRIP' && !showMobileDrawer ? 'Photo strip theme' : undefined}
								aria-hidden={!(mode === 'STRIP' && !showMobileDrawer)}
								className="@xl:hidden ios-glass-pill-dark absolute bottom-14 left-1/2 z-20 flex items-center gap-1 p-1 rounded-full max-w-[94%] overflow-x-auto no-scrollbar"
								style={{
									opacity: mode === 'STRIP' && !showMobileDrawer ? 1 : 0,
									transform:
										mode === 'STRIP' && !showMobileDrawer
											? 'translate3d(-50%, 0, 0) scale(1)'
											: 'translate3d(-50%, 10px, 0) scale(0.96)',
									visibility: mode === 'STRIP' && !showMobileDrawer ? 'visible' : 'hidden',
									pointerEvents: mode === 'STRIP' && !showMobileDrawer ? 'auto' : 'none',
									transition:
										'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
										(mode === 'STRIP' && !showMobileDrawer ? '0s' : '240ms'),
								}}
							>
								{STRIP_THEMES.map(item => {
									const active = stripTheme === item.id;
									return (
										<button
											key={item.id}
											type="button"
											tabIndex={mode === 'STRIP' && !showMobileDrawer ? 0 : -1}
											onClick={() => {
												triggerHaptic('light');
												setStripTheme(item.id);
											}}
											aria-pressed={active}
											className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-medium transition-all duration-180 active:scale-95 ${
												active
													? 'bg-[#ffd60a] text-black font-semibold'
													: 'text-white/80 hover:text-white'
											}`}
										>
											{item.label}
										</button>
									);
								})}
							</div>
						)}

						{/* Lens Zoom Pill (0.5x / 1x / 2x) - Mobile iPhone Only */}
						{!error && (
							<div className="@xl:hidden absolute bottom-3 left-0 right-0 z-20 flex justify-center pointer-events-none">
								<div
									role="group"
									aria-label="Camera zoom"
									className="ios-glass-pill-dark flex items-center gap-1 p-1 rounded-full pointer-events-auto"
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
					overlay={overlay}
					setOverlay={setOverlay}
					stripTheme={stripTheme}
					setStripTheme={setStripTheme}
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
