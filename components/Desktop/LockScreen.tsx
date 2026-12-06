'use client';

import { useState, useEffect, useRef, useCallback, type FormEvent } from 'react';
import Image from 'next/image';
import { ArrowRight, Camera, Lock } from 'lucide-react';
import { isImageWallpaper, isSafeAvatar, useSettingsStore } from '../../stores/settings';
import { useControlCenterStore } from '../../stores/controlCenter';
import { triggerHaptic } from '../../utils/haptic';
import { useFocusTrap } from '../../utils/hooks/useFocusTrap';
import { useRestoreFocus } from '../../utils/hooks/useRestoreFocus';

interface LockScreenProps {
	isOpen: boolean;
	wallpaper: string;
	onUnlock: () => void;
	variant?: 'macos' | 'ios';
}

const PASSCODE_LENGTH = 4;

const LOCKSCREEN_CLOCK_FONT =
	"-apple-system, 'SF Pro Display', 'SF Pro Rounded', var(--font-geist-sans), sans-serif";

const IOS_KEYPAD_KEYS: readonly { digit: string; letters: string }[] = [
	{ digit: '1', letters: '' },
	{ digit: '2', letters: 'ABC' },
	{ digit: '3', letters: 'DEF' },
	{ digit: '4', letters: 'GHI' },
	{ digit: '5', letters: 'JKL' },
	{ digit: '6', letters: 'MNO' },
	{ digit: '7', letters: 'PQRS' },
	{ digit: '8', letters: 'TUV' },
	{ digit: '9', letters: 'WXYZ' },
];

// Tracks whether the initial boot/reload auto-lock check has already run in this
// browser tab session so resizing between Desktop and HomeScreen after unlocking
// does not unexpectedly re-lock the user.
let bootAutoLockConsumed = false;

/** True when a passcode is active and this tab session has not yet consumed its boot lock. */
export function consumeBootAutoLock(): boolean {
	if (bootAutoLockConsumed) return false;
	if (!useSettingsStore.persist.hasHydrated()) return false;
	bootAutoLockConsumed = true;
	return useSettingsStore.getState().passcodeHash !== null;
}

function formatLockTime(date: Date): { hours: string; minutes: string; dateLabel: string } {
	const hours = String(date.getHours()).padStart(2, '0');
	const minutes = String(date.getMinutes()).padStart(2, '0');
	const dateLabel = new Intl.DateTimeFormat('en-US', {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
	}).format(date);
	return { hours, minutes, dateLabel };
}

export default function LockScreen({
	isOpen,
	wallpaper,
	onUnlock,
	variant = 'macos',
}: LockScreenProps) {
	const userName = useSettingsStore(state => state.userName);
	const userAvatar = useSettingsStore(state => state.userAvatar);
	const passcodeHash = useSettingsStore(state => state.passcodeHash);
	const verifyPasscode = useSettingsStore(state => state.verifyPasscode);
	const flashlight = useControlCenterStore(state => state.flashlight);
	const toggleFlashlight = useControlCenterStore(state => state.toggleFlashlight);
	const hasPasscode = passcodeHash !== null;
	const isIos = variant === 'ios';

	const [now, setNow] = useState<Date>(() => new Date());
	// Start visible immediately when mounted already open (boot auto-lock) so the
	// underlying desktop/home screen never flashes for a frame before locking.
	const [isVisible, setIsVisible] = useState(isOpen);
	const [isUnlocking, setIsUnlocking] = useState(false);
	// Authentic iOS 2-stage flow: sharp Lock Screen first, swipe up / tap -> blurred Passcode sheet.
	const [iosPasscodeStep, setIosPasscodeStep] = useState(false);
	const [iosSwipeOffset, setIosSwipeOffset] = useState(0);
	const [passcodeInput, setPasscodeInput] = useState('');
	const [passcodeError, setPasscodeError] = useState<string | null>(null);
	const [shakeCount, setShakeCount] = useState(0);

	const dialogRef = useRef<HTMLDivElement>(null);
	const unlockButtonRef = useRef<HTMLButtonElement>(null);
	const passcodeInputRef = useRef<HTMLInputElement>(null);
	const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const clearErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const swipeStartYRef = useRef<number | null>(null);

	useFocusTrap(isOpen, dialogRef);
	useRestoreFocus(isOpen, dialogRef);

	const clearPendingErrorReset = useCallback(() => {
		if (clearErrorTimerRef.current !== null) {
			clearTimeout(clearErrorTimerRef.current);
			clearErrorTimerRef.current = null;
		}
	}, []);

	const triggerUnlock = useCallback(() => {
		if (isUnlocking) return;
		clearPendingErrorReset();
		setIsUnlocking(true);
		setIsVisible(false);
		unlockTimerRef.current = setTimeout(() => {
			unlockTimerRef.current = null;
			setIsUnlocking(false);
			onUnlock();
		}, 180);
	}, [clearPendingErrorReset, isUnlocking, onUnlock]);

	const handleIosSwipeAction = useCallback(() => {
		if (isUnlocking) return;
		triggerHaptic('light');
		if (hasPasscode) {
			setIosPasscodeStep(true);
		} else {
			triggerUnlock();
		}
	}, [hasPasscode, isUnlocking, triggerUnlock]);

	const attemptUnlock = useCallback(
		(candidate: string) => {
			if (isUnlocking) return;
			clearPendingErrorReset();
			if (verifyPasscode(candidate)) {
				setPasscodeInput('');
				setPasscodeError(null);
				triggerUnlock();
				return;
			}
			triggerHaptic('medium');
			setPasscodeError('Incorrect passcode');
			setShakeCount(count => count + 1);
			clearErrorTimerRef.current = setTimeout(() => {
				clearErrorTimerRef.current = null;
				setPasscodeInput('');
			}, 360);
			passcodeInputRef.current?.focus({ preventScroll: true });
		},
		[clearPendingErrorReset, isUnlocking, triggerUnlock, verifyPasscode]
	);

	const handlePasscodeChange = useCallback(
		(raw: string) => {
			if (isUnlocking) return;
			clearPendingErrorReset();
			const digits = raw.replace(/\D/g, '').slice(0, PASSCODE_LENGTH);
			setPasscodeInput(digits);
			if (passcodeError) setPasscodeError(null);
			if (digits.length === PASSCODE_LENGTH) {
				attemptUnlock(digits);
			}
		},
		[attemptUnlock, clearPendingErrorReset, isUnlocking, passcodeError]
	);

	const handlePasscodeSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			attemptUnlock(passcodeInput);
		},
		[attemptUnlock, passcodeInput]
	);

	const handleKeypadDigit = useCallback(
		(digit: string) => {
			if (isUnlocking) return;
			triggerHaptic('light');
			const base = clearErrorTimerRef.current !== null ? '' : passcodeInput;
			handlePasscodeChange(`${base}${digit}`);
		},
		[handlePasscodeChange, isUnlocking, passcodeInput]
	);

	const handleKeypadDeleteOrCancel = useCallback(() => {
		if (isUnlocking) return;
		triggerHaptic('light');
		clearPendingErrorReset();
		if (passcodeInput.length > 0) {
			setPasscodeError(null);
			setPasscodeInput(prev => prev.slice(0, -1));
			return;
		}
		setPasscodeError(null);
		setIosPasscodeStep(false);
	}, [clearPendingErrorReset, isUnlocking, passcodeInput.length]);

	useEffect(() => {
		if (!isOpen) {
			setIsVisible(false);
			setIsUnlocking(false);
			setIosPasscodeStep(false);
			setIosSwipeOffset(0);
			setPasscodeInput('');
			setPasscodeError(null);
			setShakeCount(0);
			clearPendingErrorReset();
			return;
		}
		setNow(new Date());
		const raf = requestAnimationFrame(() => {
			setIsVisible(true);
			if (hasPasscode && !isIos) {
				passcodeInputRef.current?.focus({ preventScroll: true });
			} else if (isIos) {
				dialogRef.current?.focus({ preventScroll: true });
			} else if (!hasPasscode) {
				unlockButtonRef.current?.focus({ preventScroll: true });
			}
		});
		const interval = setInterval(() => {
			setNow(new Date());
		}, 1000);
		return () => {
			cancelAnimationFrame(raf);
			clearInterval(interval);
			if (unlockTimerRef.current !== null) {
				clearTimeout(unlockTimerRef.current);
				unlockTimerRef.current = null;
			}
			clearPendingErrorReset();
		};
	}, [clearPendingErrorReset, hasPasscode, isIos, isOpen]);

	// Desktop non-passcode lock screen OR iOS Stage 1 Lock Screen: Enter / Space advances.
	useEffect(() => {
		if (!isOpen) return;
		if (!isIos && hasPasscode) return;
		if (isIos && iosPasscodeStep) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Enter' || e.key === ' ' || (!hasPasscode && e.key === 'Escape')) {
				e.preventDefault();
				e.stopPropagation();
				if (isIos) handleIosSwipeAction();
				else triggerUnlock();
			}
		};
		window.addEventListener('keydown', onKeyDown, true);
		return () => window.removeEventListener('keydown', onKeyDown, true);
	}, [handleIosSwipeAction, hasPasscode, iosPasscodeStep, isIos, isOpen, triggerUnlock]);

	// iOS Stage 2 Passcode Screen accepts physical keyboard digits, Backspace, Enter, and Escape (Cancel).
	useEffect(() => {
		if (!isOpen || !isIos || !iosPasscodeStep) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			if (/^[0-9]$/.test(e.key)) {
				e.preventDefault();
				handleKeypadDigit(e.key);
			} else if (e.key === 'Backspace') {
				e.preventDefault();
				if (passcodeInput.length > 0) handleKeypadDeleteOrCancel();
			} else if (e.key === 'Escape') {
				e.preventDefault();
				setPasscodeInput('');
				setPasscodeError(null);
				setIosPasscodeStep(false);
			} else if (e.key === 'Enter') {
				e.preventDefault();
				attemptUnlock(passcodeInput);
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [
		attemptUnlock,
		handleKeypadDeleteOrCancel,
		handleKeypadDigit,
		iosPasscodeStep,
		isIos,
		isOpen,
		passcodeInput,
	]);

	// iOS Stage 1 swipe-up gesture handlers (works on touch + mouse pointer)
	const startIosSwipe = (clientY: number, target: EventTarget | null) => {
		if (iosPasscodeStep || isUnlocking) return;
		if (target instanceof HTMLElement && target.closest('button[data-ios-lock-pod]')) return;
		swipeStartYRef.current = clientY;
	};

	const moveIosSwipe = (clientY: number) => {
		if (swipeStartYRef.current === null || iosPasscodeStep) return;
		const deltaUp = Math.max(0, swipeStartYRef.current - clientY);
		setIosSwipeOffset(Math.min(120, deltaUp * 0.65));
	};

	const endIosSwipe = (clientY: number) => {
		if (swipeStartYRef.current === null) return;
		const deltaUp = swipeStartYRef.current - clientY;
		swipeStartYRef.current = null;
		setIosSwipeOffset(0);
		if (deltaUp >= 45) {
			handleIosSwipeAction();
		}
	};

	if (!isOpen) return null;

	const { hours, minutes, dateLabel } = formatLockTime(now);
	const showAvatarImage = isSafeAvatar(userAvatar);

	/* ============================================================================
	 * iOS 18 AUTHENTIC 2-STAGE LOCK SCREEN (Sharp Lock Screen -> Blurred Passcode)
	 * ============================================================================ */
	if (isIos) {
		const isBlurredBackdrop = iosPasscodeStep;
		return (
			<div
				ref={dialogRef}
				tabIndex={-1}
				role="dialog"
				aria-modal={true}
				aria-label="Lock Screen"
				onTouchStart={e => {
					const t = e.touches[0];
					if (t) startIosSwipe(t.clientY, e.target);
				}}
				onTouchMove={e => {
					const t = e.touches[0];
					if (t) moveIosSwipe(t.clientY);
				}}
				onTouchEnd={e => {
					const t = e.changedTouches[0];
					if (t) endIosSwipe(t.clientY);
					else {
						swipeStartYRef.current = null;
						setIosSwipeOffset(0);
					}
				}}
				onPointerDown={e => {
					if (e.pointerType === 'touch') return;
					startIosSwipe(e.clientY, e.target);
				}}
				onPointerMove={e => {
					if (e.pointerType === 'touch') return;
					moveIosSwipe(e.clientY);
				}}
				onPointerUp={e => {
					if (e.pointerType === 'touch') return;
					endIosSwipe(e.clientY);
				}}
				className={`fixed inset-0 z-[10050] bg-[#141418] select-none overflow-hidden flex flex-col justify-between focus:outline-none transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
					isVisible ? 'opacity-100' : 'opacity-0'
				}`}
			>
				{/* Wallpaper: sharp on Lock Screen, smoothly blurs when Passcode sheet appears */}
				<div
					className={`absolute inset-0 -z-20 pointer-events-none transition-[filter,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
						isBlurredBackdrop ? 'blur-2xl scale-110' : 'blur-0 scale-100'
					}`}
				>
					{isImageWallpaper(wallpaper) ? (
						<Image
							src={wallpaper}
							alt=""
							fill
							priority
							className="object-cover"
							unoptimized
						/>
					) : (
						<div className="w-full h-full" style={{ background: wallpaper }} />
					)}
				</div>

				{/* Vignette / Passcode dark wash */}
				<div
					aria-hidden="true"
					className={`absolute inset-0 -z-10 pointer-events-none transition-colors duration-300 ${
						isBlurredBackdrop
							? 'bg-black/45'
							: 'bg-gradient-to-b from-black/25 via-transparent to-black/40'
					}`}
				/>

				{iosPasscodeStep && hasPasscode ? (
					/* Stage 2: Authentic iOS 18 Passcode Screen (clean, spacious, no giant clock) */
					<div
						className="w-full h-full flex flex-col items-center justify-between pt-[max(env(safe-area-inset-top),4.25rem)] pb-[max(env(safe-area-inset-bottom),2.25rem)] px-6 animate-in fade-in zoom-in-95 duration-200"
						onClick={e => e.stopPropagation()}
					>
						<div className="flex flex-col items-center gap-4 mt-4">
							<Lock
								aria-hidden="true"
								size={18}
								strokeWidth={2.2}
								className="text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.4)]"
							/>
							<p
								role={passcodeError ? 'alert' : undefined}
								className={`text-[20px] font-medium tracking-[-0.015em] drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)] ${
									passcodeError ? 'text-rose-200 font-semibold' : 'text-white'
								}`}
							>
								{passcodeError ?? 'Enter Passcode'}
							</p>
							<div
								key={shakeCount}
								aria-label={`Passcode: ${passcodeInput.length} of ${PASSCODE_LENGTH} digits entered`}
								className={`flex items-center gap-5 pt-0.5 ${
									shakeCount > 0 ? 'animate-macos-shake' : ''
								}`}
							>
								{[0, 1, 2, 3].map(idx => {
									const filled = idx < passcodeInput.length;
									return (
										<span
											key={idx}
											aria-hidden="true"
											className={`w-3.5 h-3.5 rounded-full border-[1.5px] border-white/90 transition-colors duration-150 ${
												filled ? 'bg-white' : 'bg-transparent'
											}`}
										/>
									);
								})}
							</div>
						</div>

						{/* Spacious iOS 3x4 circular translucent keypad */}
						<div className="grid grid-cols-3 gap-x-6 gap-y-4 place-items-center">
							{IOS_KEYPAD_KEYS.map(({ digit, letters }) => (
								<button
									key={digit}
									type="button"
									aria-label={digit}
									onClick={() => handleKeypadDigit(digit)}
									style={{ width: 78, height: 78, paddingBottom: 2 }}
									className="rounded-full bg-white/15 hover:bg-white/25 active:bg-white/40 active:scale-[0.95] backdrop-blur-xl flex flex-col items-center justify-center text-white transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
								>
									<span
										style={{ fontSize: '36px', lineHeight: 0.96, letterSpacing: '-0.02em' }}
										className="font-normal tabular-nums"
									>
										{digit}
									</span>
									<span
										aria-hidden="true"
										style={{
											fontSize: '9.5px',
											lineHeight: 1.1,
											letterSpacing: '0.12em',
											paddingLeft: '0.12em',
											marginTop: '1px',
										}}
										className={letters ? 'font-bold text-white/95' : 'invisible font-bold'}
									>
										{letters || '\u00A0'}
									</span>
								</button>
							))}

							<div aria-hidden="true" style={{ width: 78, height: 78 }} />

							<button
								type="button"
								aria-label="0"
								onClick={() => handleKeypadDigit('0')}
								style={{ width: 78, height: 78, fontSize: '36px', lineHeight: 1 }}
								className="rounded-full bg-white/15 hover:bg-white/25 active:bg-white/40 active:scale-[0.95] backdrop-blur-xl flex items-center justify-center text-white font-normal tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
							>
								0
							</button>

							<div aria-hidden="true" style={{ width: 78, height: 78 }} />
						</div>

						{/* Authentic iOS Passcode bottom row: Emergency (left) + Cancel / Delete (right) */}
						<div className="w-full max-w-[276px] flex items-center justify-between px-2">
							<span className="text-[16px] font-medium text-white/55 select-none">Emergency</span>
							<button
								type="button"
								onClick={handleKeypadDeleteOrCancel}
								aria-label={passcodeInput.length > 0 ? 'Delete digit' : 'Cancel'}
								className="text-[16px] font-medium text-white active:opacity-50 transition-opacity py-1 px-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
							>
								{passcodeInput.length > 0 ? 'Delete' : 'Cancel'}
							</button>
						</div>
					</div>
				) : (
					/* Stage 1: Authentic iPhone iOS 18 Lock Screen (Clock + Flashlight/Camera + Swipe up to unlock) */
					<div
						className="w-full h-full flex flex-col items-center justify-between pt-[max(env(safe-area-inset-top),3.5rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)] px-8"
						style={{
							transform: iosSwipeOffset > 0 ? `translate3d(0, -${iosSwipeOffset}px, 0)` : undefined,
							transition:
								iosSwipeOffset === 0 ? 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
						}}
					>
						{/* Top Lock Icon + Date + Authentic iOS 18 Vibrancy Clock */}
						<div className="mt-2 flex flex-col items-center text-center pointer-events-none">
							<Lock
								aria-hidden="true"
								size={17}
								strokeWidth={2.2}
								style={{ color: 'rgba(255, 255, 255, 0.84)' }}
								className="mb-2"
							/>
							<div
								style={{
									color: 'rgba(255, 255, 255, 0.88)',
									textShadow: '0 1px 10px rgba(0, 0, 0, 0.14)',
								}}
								className="text-[19px] font-semibold tracking-[-0.015em]"
							>
								{dateLabel}
							</div>
							<div
								style={{
									fontFamily: LOCKSCREEN_CLOCK_FONT,
									fontFeatureSettings: '"case" 1, "tnum" 1',
									color: 'rgba(255, 255, 255, 0.84)',
									textShadow: '0 2px 18px rgba(0, 0, 0, 0.14)',
									transform: 'scale(0.92, 1.04)',
								}}
								className="mt-1 flex items-center justify-center text-[92px] font-bold leading-none tracking-[-0.04em] tabular-nums"
								aria-live="off"
							>
								<span>{hours}</span>
								<span
									aria-hidden="true"
									style={{ margin: '0 0.07em', gap: '0.19em' }}
									className="inline-flex flex-col items-center justify-center"
								>
									<span
										style={{ width: '0.115em', height: '0.115em' }}
										className="block rounded-full bg-current"
									/>
									<span
										style={{ width: '0.115em', height: '0.115em' }}
										className="block rounded-full bg-current"
									/>
								</span>
								<span>{minutes}</span>
							</div>
						</div>

						{/* Bottom iOS Lock Screen Controls: Flashlight + Camera Pods + Swipe up cue + Home Bar */}
						<div className="w-full flex flex-col items-center">
							<div className="w-full flex items-center justify-between px-3 mb-5">
								<button
									type="button"
									data-ios-lock-pod="true"
									onClick={e => {
										e.stopPropagation();
										triggerHaptic('medium');
										toggleFlashlight();
									}}
									aria-label="Toggle Flashlight"
									aria-pressed={flashlight}
									style={{ width: 50, height: 50 }}
									className={`rounded-full flex items-center justify-center backdrop-blur-2xl border active:scale-90 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
										flashlight
											? 'bg-white text-black border-white'
											: 'bg-black/35 text-white border-white/15 hover:bg-black/45'
									}`}
								>
									<svg
										aria-hidden="true"
										width="22"
										height="22"
										viewBox="0 0 24 24"
										fill="currentColor"
									>
										<path d="M7 2v3l2 3v14h6V8l2-3V2H7zm5 11c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z" />
									</svg>
								</button>

								<button
									type="button"
									data-ios-lock-pod="true"
									onClick={e => {
										e.stopPropagation();
										handleIosSwipeAction();
									}}
									aria-label="Camera"
									style={{ width: 50, height: 50 }}
									className="rounded-full bg-black/35 text-white border border-white/15 hover:bg-black/45 flex items-center justify-center backdrop-blur-2xl active:scale-90 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
								>
									<Camera aria-hidden="true" size={22} strokeWidth={2} />
								</button>
							</div>

							<button
								ref={unlockButtonRef}
								type="button"
								onClick={handleIosSwipeAction}
								className="flex flex-col items-center gap-2.5 pb-1 px-6 bg-transparent border-0 cursor-pointer active:opacity-70 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-xl"
							>
								<span className="text-[13px] font-medium tracking-tight text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
									Swipe up to unlock
								</span>
								<span
									aria-hidden="true"
									className="block w-36 h-[5px] rounded-full bg-white/85 shadow-sm"
								/>
							</button>
						</div>
					</div>
				)}
			</div>
		);
	}

	/* ============================================================================
	 * macOS SEQUOIA LOCK SCREEN (Desktop — Avatar + Username + Glass PIN Pill)
	 * ============================================================================ */
	return (
		<div
			ref={dialogRef}
			role="dialog"
			aria-modal={true}
			aria-label="Lock Screen"
			onClick={hasPasscode ? undefined : triggerUnlock}
			className={`fixed inset-0 z-[10050] select-none overflow-hidden flex flex-col items-center justify-between py-14 px-6 ${
				hasPasscode ? 'cursor-default' : 'cursor-pointer'
			} transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
				isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.02]'
			}`}
		>
			{/* Blurred wallpaper backdrop */}
			<div className="absolute inset-0 -z-20 scale-105 blur-md pointer-events-none">
				{isImageWallpaper(wallpaper) ? (
					<Image
						src={wallpaper}
						alt=""
						fill
						priority
						className="object-cover"
						unoptimized
					/>
				) : (
					<div className="w-full h-full" style={{ background: wallpaper }} />
				)}
			</div>

			{/* Dark vignette */}
			<div
				aria-hidden="true"
				className="absolute inset-0 -z-10 pointer-events-none bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.18)_0%,rgba(0,0,0,0.58)_100%)]"
			/>

			{/* Top-centered Sequoia date + vibrancy clock */}
			<div className="mt-4 flex flex-col items-center text-center pointer-events-none">
				{hasPasscode && (
					<div
						style={{ color: 'rgba(255, 255, 255, 0.84)' }}
						className="mb-2 flex items-center justify-center"
					>
						<Lock aria-hidden="true" size={15} strokeWidth={2.2} />
					</div>
				)}
				<div
					style={{
						color: 'rgba(255, 255, 255, 0.88)',
						textShadow: '0 1px 10px rgba(0, 0, 0, 0.14)',
					}}
					className="text-[clamp(1.05rem,2vw,1.35rem)] font-semibold tracking-[-0.015em]"
				>
					{dateLabel}
				</div>
				<div
					style={{
						fontFamily: LOCKSCREEN_CLOCK_FONT,
						fontFeatureSettings: '"case" 1, "tnum" 1',
						color: 'rgba(255, 255, 255, 0.84)',
						textShadow: '0 2px 20px rgba(0, 0, 0, 0.14)',
						transform: 'scale(0.92, 1.04)',
					}}
					className="mt-1.5 flex items-center justify-center text-[clamp(4.75rem,11vw,7.75rem)] font-bold leading-none tracking-[-0.04em] tabular-nums"
					aria-live="off"
				>
					<span>{hours}</span>
					<span
						aria-hidden="true"
						style={{ margin: '0 0.07em', gap: '0.19em' }}
						className="inline-flex flex-col items-center justify-center"
					>
						<span
							style={{ width: '0.115em', height: '0.115em' }}
							className="block rounded-full bg-current"
						/>
						<span
							style={{ width: '0.115em', height: '0.115em' }}
							className="block rounded-full bg-current"
						/>
					</span>
					<span>{minutes}</span>
				</div>
			</div>

			{/* Bottom-centered macOS user avatar + unlock cue / passcode pill */}
			<div className="mb-2 flex flex-col items-center gap-3">
				<div className="relative w-14 h-14 rounded-full overflow-hidden bg-white/15 backdrop-blur-2xl border border-white/25 shadow-[0_8px_24px_rgba(0,0,0,0.3)] flex items-center justify-center">
					{showAvatarImage ? (
						<Image
							src={userAvatar}
							alt={userName}
							fill
							className="object-cover"
							unoptimized
						/>
					) : (
						<svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							className="w-7 h-7 text-white/90"
						>
							<circle cx="12" cy="8.5" r="3.75" fill="currentColor" />
							<path
								d="M5 19.25C5.65 15.95 8.45 14 12 14C15.55 14 18.35 15.95 19 19.25"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
							/>
						</svg>
					)}
				</div>
				<div className="text-[15px] font-semibold tracking-tight text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
					{userName}
				</div>
				{hasPasscode ? (
					<form
						onSubmit={handlePasscodeSubmit}
						onClick={e => e.stopPropagation()}
						className="flex flex-col items-center gap-2"
					>
						<div
							key={shakeCount}
							style={{ width: 212 }}
							className={`relative flex items-center h-9 rounded-full bg-white/15 backdrop-blur-2xl border border-white/25 shadow-[0_6px_24px_rgba(0,0,0,0.28)] focus-within:ring-2 focus-within:ring-white/80 ${
								shakeCount > 0 ? 'animate-macos-shake' : ''
							}`}
						>
							<input
								ref={passcodeInputRef}
								type="password"
								inputMode="numeric"
								pattern="[0-9]*"
								maxLength={PASSCODE_LENGTH}
								autoComplete="off"
								autoFocus
								value={passcodeInput}
								onChange={e => handlePasscodeChange(e.target.value)}
								placeholder="Enter Passcode"
								aria-label="Enter Passcode"
								aria-invalid={passcodeError ? true : undefined}
								className={`w-full h-full bg-transparent pl-4 pr-10 rounded-full text-[13.5px] font-medium text-white placeholder:text-white/70 placeholder:font-normal placeholder:tracking-normal focus:outline-none ${
									passcodeInput.length > 0 ? 'tracking-[0.3em]' : 'tracking-normal'
								}`}
							/>
							<button
								type="submit"
								aria-label="Unlock"
								className={`absolute right-1.5 w-6 h-6 rounded-full flex items-center justify-center border border-white/25 transition-all duration-150 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
									passcodeInput.length > 0
										? 'bg-white/30 hover:bg-white/40 text-white'
										: 'bg-white/10 hover:bg-white/20 text-white/70'
								}`}
							>
								<ArrowRight aria-hidden="true" size={13} strokeWidth={2.4} />
							</button>
						</div>
						<div className="min-h-[18px] flex items-center justify-center">
							{passcodeError ? (
								<div
									role="alert"
									className="text-[12.5px] font-semibold text-rose-200 drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]"
								>
									{passcodeError}
								</div>
							) : (
								<span className="text-[11.5px] font-medium text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
									Enter 4-digit PIN to unlock
								</span>
							)}
						</div>
					</form>
				) : (
					<button
						ref={unlockButtonRef}
						type="button"
						onClick={e => {
							e.stopPropagation();
							triggerUnlock();
						}}
						className="px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 active:scale-[0.98] backdrop-blur-2xl border border-white/20 text-[12px] font-medium text-white/90 shadow-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
					>
						Click or Press Enter to Unlock
					</button>
				)}
			</div>
		</div>
	);
}
