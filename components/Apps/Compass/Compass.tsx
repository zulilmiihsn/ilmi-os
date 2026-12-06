'use client';

import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	type KeyboardEvent,
	type PointerEvent,
} from 'react';
import { LocateFixed, Lock, X } from 'lucide-react';
import { triggerHaptic } from '../../../utils/haptic';
import {
	DEFAULT_COMPASS_LOCATION,
	clampTilt,
	formatDms,
	getCardinalDirection,
	isLevel,
	normalizeHeading,
	shortestAngleDelta,
	type CompassLocation,
} from './compassMath';
import { CompassDial } from './CompassDial';

type CompassMode = 'compass' | 'level';
type SensorPermissionState = 'prompt' | 'granted' | 'denied' | 'auto';

const TAP_THRESHOLD_PX = 6;
const SWIPE_THRESHOLD_PX = 40;
const LONG_PRESS_MS = 550;
const MAX_CROSSHAIR_OFFSET = 22;

function getOrientationPermissionRequester(): (() => Promise<string>) | null {
	if (typeof window === 'undefined' || typeof window.DeviceOrientationEvent === 'undefined') {
		return null;
	}
	const candidate: unknown = Reflect.get(window.DeviceOrientationEvent, 'requestPermission');
	if (typeof candidate !== 'function') {
		return null;
	}
	return () => Promise.resolve(candidate.call(window.DeviceOrientationEvent)).then(String);
}

function extractHeadingFromOrientation(event: DeviceOrientationEvent): number | null {
	const webkitHeading: unknown = Reflect.get(event, 'webkitCompassHeading');
	if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
		return normalizeHeading(webkitHeading);
	}
	if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
		return normalizeHeading(360 - event.alpha);
	}
	return null;
}

export default function Compass() {
	const [mode, setMode] = useState<CompassMode>('compass');
	const [heading, setHeading] = useState<number>(0);
	const [lockedHeading, setLockedHeading] = useState<number | null>(null);
	const [tilt, setTilt] = useState<number>(0);
	const [pitch, setPitch] = useState<number>(0);
	const [location, setLocation] = useState<CompassLocation>(DEFAULT_COMPASS_LOCATION);
	const [hasLiveGps, setHasLiveGps] = useState<boolean>(false);
	const [sensorPermission, setSensorPermission] = useState<SensorPermissionState>('auto');
	const [sensorPromptDismissed, setSensorPromptDismissed] = useState<boolean>(false);

	const dialRef = useRef<HTMLDivElement | null>(null);
	const headingRef = useRef<number>(heading);
	const tiltRef = useRef<number>(tilt);
	const isDraggingDialRef = useRef<boolean>(false);
	const isDraggingLevelRef = useRef<boolean>(false);
	const wasLevelRef = useRef<boolean>(true);
	const rafHeadingRef = useRef<number | null>(null);
	const pendingHeadingRef = useRef<number | null>(null);
	const rafTiltRef = useRef<number | null>(null);
	const pendingTiltRef = useRef<number | null>(null);
	const rafPitchRef = useRef<number | null>(null);
	const pendingPitchRef = useRef<number | null>(null);
	const longPressTimerRef = useRef<number | null>(null);
	const didLongPressRef = useRef<boolean>(false);
	const didPagerSwipeRef = useRef<boolean>(false);

	const pagerSwipeRef = useRef<{
		pointerId: number | null;
		startX: number;
		startY: number;
	}>({
		pointerId: null,
		startX: 0,
		startY: 0,
	});

	const dragStateRef = useRef<{
		pointerId: number | null;
		startX: number;
		startY: number;
		lastX: number;
		lastAngle: number | null;
		movedDist: number;
	}>({
		pointerId: null,
		startX: 0,
		startY: 0,
		lastX: 0,
		lastAngle: null,
		movedDist: 0,
	});

	const levelDragRef = useRef<{
		pointerId: number | null;
		startX: number;
		startTilt: number;
	}>({
		pointerId: null,
		startX: 0,
		startTilt: 0,
	});

	headingRef.current = heading;
	tiltRef.current = tilt;

	const scheduleHeadingUpdate = useCallback((nextHeading: number) => {
		const normalized = normalizeHeading(nextHeading);
		headingRef.current = normalized;
		pendingHeadingRef.current = normalized;
		if (rafHeadingRef.current !== null) {
			return;
		}
		rafHeadingRef.current = window.requestAnimationFrame(() => {
			rafHeadingRef.current = null;
			if (pendingHeadingRef.current !== null) {
				setHeading(pendingHeadingRef.current);
				pendingHeadingRef.current = null;
			}
		});
	}, []);

	const scheduleTiltUpdate = useCallback((nextTilt: number) => {
		const clamped = clampTilt(nextTilt);
		const nowLevel = isLevel(clamped);
		if (nowLevel && !wasLevelRef.current) {
			triggerHaptic('success');
		}
		wasLevelRef.current = nowLevel;
		tiltRef.current = clamped;
		pendingTiltRef.current = clamped;
		if (rafTiltRef.current !== null) {
			return;
		}
		rafTiltRef.current = window.requestAnimationFrame(() => {
			rafTiltRef.current = null;
			if (pendingTiltRef.current !== null) {
				setTilt(pendingTiltRef.current);
				pendingTiltRef.current = null;
			}
		});
	}, []);

	const schedulePitchUpdate = useCallback((nextPitch: number) => {
		const clamped = clampTilt(nextPitch);
		pendingPitchRef.current = clamped;
		if (rafPitchRef.current !== null) {
			return;
		}
		rafPitchRef.current = window.requestAnimationFrame(() => {
			rafPitchRef.current = null;
			if (pendingPitchRef.current !== null) {
				setPitch(pendingPitchRef.current);
				pendingPitchRef.current = null;
			}
		});
	}, []);

	// Cancel pending RAF frames and long-press timer on unmount.
	useEffect(() => {
		return () => {
			if (rafHeadingRef.current !== null) {
				window.cancelAnimationFrame(rafHeadingRef.current);
			}
			if (rafTiltRef.current !== null) {
				window.cancelAnimationFrame(rafTiltRef.current);
			}
			if (rafPitchRef.current !== null) {
				window.cancelAnimationFrame(rafPitchRef.current);
			}
			if (longPressTimerRef.current !== null) {
				window.clearTimeout(longPressTimerRef.current);
			}
		};
	}, []);

	// Detect iOS Safari DeviceOrientation permission requirement on mount.
	useEffect(() => {
		if (getOrientationPermissionRequester() !== null) {
			setSensorPermission('prompt');
		}
	}, []);

	// Listen to physical deviceorientation events when available and allowed.
	useEffect(() => {
		if (
			typeof window === 'undefined' ||
			typeof window.DeviceOrientationEvent === 'undefined' ||
			sensorPermission === 'prompt' ||
			sensorPermission === 'denied'
		) {
			return;
		}

		const handleOrientation = (event: DeviceOrientationEvent) => {
			const nextHeading = extractHeadingFromOrientation(event);
			if (nextHeading !== null && !isDraggingDialRef.current) {
				scheduleHeadingUpdate(nextHeading);
			}

			if (
				typeof event.gamma === 'number' &&
				Number.isFinite(event.gamma) &&
				!isDraggingLevelRef.current
			) {
				scheduleTiltUpdate(event.gamma);
			}

			if (typeof event.beta === 'number' && Number.isFinite(event.beta)) {
				schedulePitchUpdate(event.beta);
			}
		};

		window.addEventListener('deviceorientation', handleOrientation, true);
		return () => {
			window.removeEventListener('deviceorientation', handleOrientation, true);
		};
	}, [sensorPermission, scheduleHeadingUpdate, scheduleTiltUpdate, schedulePitchUpdate]);

	const requestGeolocation = useCallback(() => {
		if (typeof navigator === 'undefined' || !navigator.geolocation) {
			return;
		}
		try {
			navigator.geolocation.getCurrentPosition(
				position => {
					const { latitude, longitude, altitude } = position.coords;
					if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
						return;
					}
					setHasLiveGps(true);
					setLocation({
						lat: latitude,
						lon: longitude,
						elevationM:
							typeof altitude === 'number' && Number.isFinite(altitude)
								? Math.round(altitude)
								: null,
						locationLabel: 'Current Location',
					});
				},
				() => {
					// Stay silently on offline Samarinda defaults if denied or unavailable.
				},
				{ enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
			);
		} catch {
			// Ignore geolocation errors in restricted sandboxes.
		}
	}, []);

	// Passively upgrade coordinates if geolocation permission is already granted.
	useEffect(() => {
		if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
			return;
		}
		let cancelled = false;
		navigator.permissions
			.query({ name: 'geolocation' })
			.then(status => {
				if (!cancelled && status.state === 'granted') {
					requestGeolocation();
				}
			})
			.catch(() => {
				// Permissions API unsupported for geolocation; keep offline defaults.
			});
		return () => {
			cancelled = true;
		};
	}, [requestGeolocation]);

	const handleEnableSensor = useCallback(async () => {
		triggerHaptic('light');
		const requestPermission = getOrientationPermissionRequester();
		if (!requestPermission) {
			setSensorPermission('auto');
			return;
		}
		try {
			const result = await requestPermission();
			setSensorPermission(result === 'granted' ? 'granted' : 'denied');
		} catch {
			setSensorPermission('denied');
		}
	}, []);

	const toggleBearingLock = useCallback(() => {
		triggerHaptic('light');
		setLockedHeading(prev =>
			prev === null ? normalizeHeading(Math.round(headingRef.current)) : null
		);
	}, []);

	const switchMode = useCallback((nextMode: CompassMode) => {
		setMode(prev => {
			if (prev === nextMode) {
				return prev;
			}
			triggerHaptic('light');
			return nextMode;
		});
	}, []);

	const clearLongPressTimer = useCallback(() => {
		if (longPressTimerRef.current !== null) {
			window.clearTimeout(longPressTimerRef.current);
			longPressTimerRef.current = null;
		}
	}, []);

	const handleCoordsPointerDown = useCallback(() => {
		clearLongPressTimer();
		didLongPressRef.current = false;
		longPressTimerRef.current = window.setTimeout(() => {
			longPressTimerRef.current = null;
			didLongPressRef.current = true;
			triggerHaptic('medium');
			requestGeolocation();
		}, LONG_PRESS_MS);
	}, [clearLongPressTimer, requestGeolocation]);

	const handleOpenMaps = useCallback(() => {
		if (didLongPressRef.current) {
			didLongPressRef.current = false;
			return;
		}
		if (didPagerSwipeRef.current) {
			didPagerSwipeRef.current = false;
			return;
		}
		triggerHaptic('light');
		window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'maps' }));
	}, []);

	const handlePagerSwipeDown = useCallback((event: PointerEvent<HTMLElement>) => {
		didPagerSwipeRef.current = false;
		pagerSwipeRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
		};
	}, []);

	const handlePagerSwipeUp = useCallback(
		(event: PointerEvent<HTMLElement>) => {
			const swipe = pagerSwipeRef.current;
			if (swipe.pointerId !== event.pointerId) {
				return;
			}
			pagerSwipeRef.current.pointerId = null;

			const dx = event.clientX - swipe.startX;
			const dy = event.clientY - swipe.startY;
			if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 1.3) {
				clearLongPressTimer();
				didPagerSwipeRef.current = true;
				if (dx < 0) {
					switchMode('level');
				} else {
					switchMode('compass');
				}
			}
		},
		[clearLongPressTimer, switchMode]
	);

	const handlePagerSwipeCancel = useCallback((event: PointerEvent<HTMLElement>) => {
		if (pagerSwipeRef.current.pointerId === event.pointerId) {
			pagerSwipeRef.current.pointerId = null;
		}
	}, []);

	// Compass dial pointer interaction (circular drag + horizontal fallback + tap-to-lock).
	const handleDialPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
		const el = dialRef.current;
		if (!el) return;

		el.setPointerCapture(event.pointerId);
		isDraggingDialRef.current = true;

		const rect = el.getBoundingClientRect();
		const cx = rect.left + rect.width / 2;
		const cy = rect.top + rect.height / 2;
		const dx = event.clientX - cx;
		const dy = event.clientY - cy;
		const distFromCenter = Math.hypot(dx, dy);

		dragStateRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			lastX: event.clientX,
			lastAngle: distFromCenter > 22 ? (Math.atan2(dy, dx) * 180) / Math.PI : null,
			movedDist: 0,
		};
	}, []);

	const handleDialPointerMove = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			const drag = dragStateRef.current;
			if (!isDraggingDialRef.current || drag.pointerId !== event.pointerId) {
				return;
			}
			const el = dialRef.current;
			if (!el) return;

			const stepDist = Math.hypot(
				event.clientX - drag.startX,
				event.clientY - drag.startY
			);
			drag.movedDist = Math.max(drag.movedDist, stepDist);

			const rect = el.getBoundingClientRect();
			const cx = rect.left + rect.width / 2;
			const cy = rect.top + rect.height / 2;
			const dx = event.clientX - cx;
			const dy = event.clientY - cy;
			const distFromCenter = Math.hypot(dx, dy);

			if (distFromCenter > 22 && drag.lastAngle !== null) {
				const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
				const angleDelta = shortestAngleDelta(drag.lastAngle, angle);
				drag.lastAngle = angle;
				drag.lastX = event.clientX;
				// Dragging dial clockwise decreases the heading under the fixed 12 o'clock hairline.
				scheduleHeadingUpdate(headingRef.current - angleDelta);
			} else {
				const deltaX = event.clientX - drag.lastX;
				drag.lastX = event.clientX;
				drag.lastAngle = distFromCenter > 22 ? (Math.atan2(dy, dx) * 180) / Math.PI : null;
				scheduleHeadingUpdate(headingRef.current - deltaX * 0.65);
			}
		},
		[scheduleHeadingUpdate]
	);

	const handleDialPointerUp = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			const drag = dragStateRef.current;
			if (drag.pointerId !== event.pointerId) {
				return;
			}
			const el = dialRef.current;
			if (el?.hasPointerCapture(event.pointerId)) {
				el.releasePointerCapture(event.pointerId);
			}
			const wasTap = drag.movedDist < TAP_THRESHOLD_PX;
			isDraggingDialRef.current = false;
			drag.pointerId = null;

			if (wasTap) {
				toggleBearingLock();
			}
		},
		[toggleBearingLock]
	);

	const handleDialKeyDown = useCallback(
		(event: KeyboardEvent<HTMLDivElement>) => {
			const step = event.shiftKey ? 15 : 1;
			if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
				event.preventDefault();
				scheduleHeadingUpdate(headingRef.current + step);
			} else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
				event.preventDefault();
				scheduleHeadingUpdate(headingRef.current - step);
			} else if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				toggleBearingLock();
			}
		},
		[scheduleHeadingUpdate, toggleBearingLock]
	);

	// Level surface drag handlers (horizontal drag tilts horizon smoothly, snaps cleanly near 0°).
	const handleLevelPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		isDraggingLevelRef.current = true;
		levelDragRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startTilt: tiltRef.current,
		};
	}, []);

	const handleLevelPointerMove = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			const drag = levelDragRef.current;
			if (!isDraggingLevelRef.current || drag.pointerId !== event.pointerId) {
				return;
			}
			const deltaX = event.clientX - drag.startX;
			const raw = clampTilt(drag.startTilt + deltaX * 0.28);
			const snapped = Math.abs(raw) < 0.7 ? 0 : raw;
			scheduleTiltUpdate(snapped);
		},
		[scheduleTiltUpdate]
	);

	const handleLevelPointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
		const drag = levelDragRef.current;
		if (drag.pointerId !== event.pointerId) {
			return;
		}
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		isDraggingLevelRef.current = false;
		drag.pointerId = null;
	}, []);

	const handleLevelKeyDown = useCallback(
		(event: KeyboardEvent<HTMLDivElement>) => {
			const step = event.shiftKey ? 5 : 1;
			if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
				event.preventDefault();
				scheduleTiltUpdate(tiltRef.current + step);
			} else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
				event.preventDefault();
				scheduleTiltUpdate(tiltRef.current - step);
			} else if (event.key === '0') {
				event.preventDefault();
				scheduleTiltUpdate(0);
			}
		},
		[scheduleTiltUpdate]
	);

	const displayHeading = normalizeHeading(Math.round(heading));
	const cardinal = getCardinalDirection(displayHeading);
	const levelActive = isLevel(tilt);
	const roundedTilt = Math.round(tilt);
	const displayTilt = roundedTilt === 0 ? 0 : roundedTilt;

	const formattedLat = formatDms(location.lat, 'lat');
	const formattedLon = formatDms(location.lon, 'lon');

	const isLevelGreen = mode === 'level' && levelActive;

	const { crosshairOffsetX, crosshairOffsetY, isCrosshairCentered } = useMemo(() => {
		const rawX = Math.abs(tilt) < 0.7 ? 0 : (tilt / 45) * 20;
		const rawY = Math.abs(pitch) < 0.7 ? 0 : (pitch / 45) * 20;
		const dist = Math.hypot(rawX, rawY);
		if (dist === 0) {
			return { crosshairOffsetX: 0, crosshairOffsetY: 0, isCrosshairCentered: true };
		}
		const scale = dist > MAX_CROSSHAIR_OFFSET ? MAX_CROSSHAIR_OFFSET / dist : 1;
		return {
			crosshairOffsetX: rawX * scale,
			crosshairOffsetY: rawY * scale,
			isCrosshairCentered: false,
		};
	}, [tilt, pitch]);

	const pagerIndicator = (
		<nav
			aria-label="Compass view switcher"
			className="flex items-center justify-center gap-1"
		>
			<button
				type="button"
				aria-label="Compass mode"
				aria-pressed={mode === 'compass'}
				onClick={() => switchMode('compass')}
				className="p-2 flex items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
			>
				<span
					aria-hidden="true"
					className={`block w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
						mode === 'compass'
							? 'bg-white'
							: isLevelGreen
								? 'bg-white/40'
								: 'bg-white/30'
					}`}
				/>
			</button>
			<button
				type="button"
				aria-label="Level mode"
				aria-pressed={mode === 'level'}
				onClick={() => switchMode('level')}
				className="p-2 flex items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
			>
				<span
					aria-hidden="true"
					className={`block w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
						mode === 'level' ? 'bg-white' : 'bg-white/30'
					}`}
				/>
			</button>
		</nav>
	);

	return (
		<div className="compass-app w-full h-full bg-black text-white flex flex-col justify-between overflow-hidden font-sans select-none relative">
			{/* Full-bleed Spirit Level Rotating Horizon Background + Aligned Notches */}
			{mode === 'level' && (
				<div
					aria-hidden="true"
					className={`pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
						isLevelGreen ? 'bg-[#30d158]' : 'bg-black'
					}`}
				>
					<div
						className="w-[220vmax] h-[220vmax] flex flex-col"
						style={{ transform: `rotate(${tilt}deg)` }}
					>
						<div
							className={`flex-1 transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
								isLevelGreen ? 'bg-[#30d158]' : 'bg-black'
							}`}
						/>
						<div className="h-[2px] w-full bg-white/95" />
						<div
							className={`flex-1 transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
								isLevelGreen ? 'bg-[#30d158]' : 'bg-[#1c1c1e]'
							}`}
						/>
					</div>

					{/* Fixed Left & Right White Alignment Notches on the exact horizon centerline */}
					<div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-between px-4">
						<div className="w-7 h-[2px] rounded-full bg-white shadow-xs" />
						<div className="w-7 h-[2px] rounded-full bg-white shadow-xs" />
					</div>
				</div>
			)}

			{/* Subtle floating iOS Safari-only sensor permission pill (never shown on desktop/Android) */}
			{sensorPermission === 'prompt' && !sensorPromptDismissed && (
				<div className="absolute top-[max(env(safe-area-inset-top),12px)] right-4 z-20 inline-flex items-center rounded-full bg-white/10 backdrop-blur-md">
					<button
						type="button"
						onClick={handleEnableSensor}
						aria-label="Enable compass sensor"
						className="whitespace-nowrap pl-2.5 pr-1.5 py-1 text-[11px] font-medium text-white/85 hover:text-white transition-colors active:scale-[0.98]"
					>
						Enable Sensor
					</button>
					<button
						type="button"
						onClick={() => setSensorPromptDismissed(true)}
						aria-label="Dismiss sensor prompt"
						className="pr-2 pl-1 py-1 text-white/50 hover:text-white/85 transition-colors"
					>
						<X aria-hidden="true" size={11} strokeWidth={2.2} />
					</button>
				</div>
			)}

			{mode === 'compass' ? (
				<>
					{/* Compass Rose Centerpiece — pure OLED black void above */}
					<main className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 pt-[max(env(safe-area-inset-top),28px)]">
						<CompassDial
							dialRef={dialRef}
							heading={heading}
							displayHeading={displayHeading}
							cardinal={cardinal}
							lockedHeading={lockedHeading}
							crosshairOffsetX={crosshairOffsetX}
							crosshairOffsetY={crosshairOffsetY}
							isCrosshairCentered={isCrosshairCentered}
							onPointerDown={handleDialPointerDown}
							onPointerMove={handleDialPointerMove}
							onPointerUp={handleDialPointerUp}
							onKeyDown={handleDialKeyDown}
						/>
					</main>

					{/* Bottom Telemetry Readout + Classic 2-Dot Pager (horizontal swipe switches to Level) */}
					<footer
						onPointerDown={handlePagerSwipeDown}
						onPointerUp={handlePagerSwipeUp}
						onPointerCancel={handlePagerSwipeCancel}
						className="relative z-10 shrink-0 flex flex-col items-center text-center px-5 pb-[max(env(safe-area-inset-bottom),20px)]"
					>
						<div
							className="tabular-nums tracking-tight leading-none text-white"
							style={{ fontSize: '56px', fontWeight: 300 }}
							aria-live="polite"
						>
							{displayHeading}° {cardinal}
						</div>

						<div className="mt-2 min-h-[24px] flex items-center justify-center">
							{lockedHeading !== null && (
								<button
									type="button"
									onClick={toggleBearingLock}
									aria-label={`Unlock bearing locked at ${lockedHeading} degrees`}
									className="inline-flex items-center gap-1.5 rounded-full bg-[#ff3b30]/22 border border-[#ff3b30]/40 px-3 py-0.5 text-[12px] font-medium text-[#ff6961] transition-all hover:bg-[#ff3b30]/30 active:scale-[0.98]"
								>
									<Lock aria-hidden="true" size={11} strokeWidth={2.4} />
									<span>Locked {lockedHeading}°</span>
								</button>
							)}
						</div>

						<div className="mt-2 flex flex-col items-center gap-0.5">
							<div className="inline-flex items-center gap-1">
								<button
									type="button"
									onClick={handleOpenMaps}
									onPointerDown={handleCoordsPointerDown}
									onPointerUp={clearLongPressTimer}
									onPointerLeave={clearLongPressTimer}
									onPointerCancel={clearLongPressTimer}
									aria-label="Open coordinates in Maps"
									className="inline-flex items-center gap-3 rounded-lg px-2 py-0.5 text-[15px] font-normal text-white/92 tabular-nums tracking-tight transition-all hover:text-white active:opacity-65 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
								>
									<span>{formattedLat}</span>
									<span>{formattedLon}</span>
								</button>
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										requestGeolocation();
									}}
									aria-label={
										hasLiveGps
											? 'Refresh GPS location'
											: 'Update with current GPS location'
									}
									title={hasLiveGps ? 'GPS Active' : 'Update with GPS'}
									className={`inline-flex items-center justify-center rounded-full p-1 transition-all active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60 ${
										hasLiveGps
											? 'text-[#0a84ff] hover:text-[#409cff]'
											: 'text-white/40 hover:text-white/75'
									}`}
								>
									<LocateFixed aria-hidden="true" size={13} strokeWidth={2} />
								</button>
							</div>
							<div className="text-[15px] font-medium text-white/85">
								{location.locationLabel}
							</div>
							<div className="text-[14px] text-white/55 tabular-nums">
								{location.elevationM !== null
									? `${location.elevationM} m Elevation`
									: 'Elevation Unavailable'}
							</div>
						</div>

						<div className="mt-4">{pagerIndicator}</div>
					</footer>
				</>
			) : (
				/* Authentic Apple Spirit Level Mode */
				<div
					role="slider"
					tabIndex={0}
					aria-label="Spirit level tilt angle"
					aria-valuemin={-90}
					aria-valuemax={90}
					aria-valuenow={displayTilt}
					aria-valuetext={`${displayTilt} degrees${levelActive ? ', level' : ''}`}
					onPointerDown={handleLevelPointerDown}
					onPointerMove={handleLevelPointerMove}
					onPointerUp={handleLevelPointerUp}
					onPointerCancel={handleLevelPointerUp}
					onKeyDown={handleLevelKeyDown}
					className="flex-1 relative z-10 flex flex-col justify-between touch-none cursor-ew-resize overflow-hidden focus-visible:outline-none"
				>
					{/* Centered Giant Tilt Readout */}
					<div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pt-[max(env(safe-area-inset-top),28px)]">
						<div
							className="tabular-nums tracking-tight leading-none text-white drop-shadow-[0_1px_12px_rgba(0,0,0,0.28)]"
							style={{ fontSize: '72px', fontWeight: 200 }}
							aria-live="polite"
						>
							{displayTilt}°
						</div>
					</div>

					{/* Bottom Interactive Tilt Slider Control + 2-Dot Pager */}
					<div
						className="relative z-20 shrink-0 px-6 pb-[max(env(safe-area-inset-bottom),20px)] flex flex-col items-center gap-3"
						onPointerDown={event => event.stopPropagation()}
					>
						<div className="w-full max-w-[300px] flex items-center gap-3">
							<span className="text-[11px] tabular-nums text-white/60 w-8 text-right">
								-90°
							</span>
							<input
								type="range"
								min={-90}
								max={90}
								step={0.5}
								value={tilt}
								aria-label="Adjust level tilt angle"
								onChange={event => {
									const next = Number(event.target.value);
									scheduleTiltUpdate(Math.abs(next) < 0.7 ? 0 : next);
								}}
								className="flex-1 h-1.5 rounded-full appearance-none bg-white/25 accent-white cursor-pointer"
							/>
							<span className="text-[11px] tabular-nums text-white/60 w-8">90°</span>
						</div>

						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								scheduleTiltUpdate(0);
							}}
							disabled={levelActive}
							className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-all active:scale-[0.98] ${
								levelActive
									? 'bg-black/15 text-white/80 cursor-default'
									: 'bg-white/15 hover:bg-white/25 text-white'
							}`}
						>
							{levelActive ? 'Aligned 0°' : 'Reset to 0°'}
						</button>

						<div
							onPointerDown={handlePagerSwipeDown}
							onPointerUp={handlePagerSwipeUp}
							onPointerCancel={handlePagerSwipeCancel}
							className="mt-1 w-full flex justify-center"
						>
							{pagerIndicator}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
