'use client';

import { memo, useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import { Camera, Lock } from 'lucide-react';
import LockScreenClock from '@/components/Shell/LockScreenClock';
import { isImageWallpaper, useSettingsStore } from '@/stores/settings';
import { useControlCenterStore } from '@/stores/controlCenter';
import { triggerHaptic } from '@/utils/haptic';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';

interface IosLockScreenProps {
	isOpen: boolean;
	wallpaper: string;
	onUnlock: () => void;
}

const PASSCODE_LENGTH = 4;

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

function IosLockScreen({ isOpen, wallpaper, onUnlock }: IosLockScreenProps) {
	const passcodeHash = useSettingsStore(state => state.passcodeHash);
	const verifyPasscode = useSettingsStore(state => state.verifyPasscode);
	const flashlight = useControlCenterStore(state => state.flashlight);
	const toggleFlashlight = useControlCenterStore(state => state.toggleFlashlight);
	const hasPasscode = passcodeHash !== null;

	const [now, setNow] = useState<Date>(() => new Date());
	// Start visible immediately when mounted already open (boot auto-lock) so the
	// underlying home screen never flashes for a frame before locking.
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
			dialogRef.current?.focus({ preventScroll: true });
		});
		const interval = setInterval(() => {
			setNow(new Date());
		}, 15000);
		return () => {
			cancelAnimationFrame(raf);
			clearInterval(interval);
			if (unlockTimerRef.current !== null) {
				clearTimeout(unlockTimerRef.current);
				unlockTimerRef.current = null;
			}
			clearPendingErrorReset();
		};
	}, [clearPendingErrorReset, isOpen]);

	// iOS Stage 1 Lock Screen: Enter / Space (and Escape when no passcode) advances.
	useEffect(() => {
		if (!isOpen || iosPasscodeStep) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Enter' || e.key === ' ' || (!hasPasscode && e.key === 'Escape')) {
				e.preventDefault();
				e.stopPropagation();
				handleIosSwipeAction();
			}
		};
		window.addEventListener('keydown', onKeyDown, true);
		return () => window.removeEventListener('keydown', onKeyDown, true);
	}, [handleIosSwipeAction, hasPasscode, iosPasscodeStep, isOpen]);

	// iOS Stage 2 Passcode Screen accepts physical keyboard digits, Backspace, Enter, and Escape (Cancel).
	useEffect(() => {
		if (!isOpen || !iosPasscodeStep) return;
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

	const cancelIosSwipe = () => {
		swipeStartYRef.current = null;
		setIosSwipeOffset(0);
	};

	if (!isOpen) return null;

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
				else cancelIosSwipe();
			}}
			onTouchCancel={cancelIosSwipe}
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
			onPointerCancel={e => {
				if (e.pointerType === 'touch') return;
				cancelIosSwipe();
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
					<Image src={wallpaper} alt="" fill priority className="object-cover" unoptimized />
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
					<LockScreenClock now={now} variant="ios" showLockIcon={true} />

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

export default memo(IosLockScreen);
