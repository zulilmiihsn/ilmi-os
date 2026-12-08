'use client';

import { memo, useState, useEffect, useRef, useCallback, type FormEvent } from 'react';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import LockScreenClock from '@/components/Shell/LockScreenClock';
import { isImageWallpaper, isSafeAvatar, useSettingsStore } from '@/stores/settings';
import { triggerHaptic } from '@/utils/haptic';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';

interface MacosLockScreenProps {
	isOpen: boolean;
	wallpaper: string;
	onUnlock: () => void;
}

const PASSCODE_LENGTH = 4;

function MacosLockScreen({ isOpen, wallpaper, onUnlock }: MacosLockScreenProps) {
	const userName = useSettingsStore(state => state.userName);
	const userAvatar = useSettingsStore(state => state.userAvatar);
	const passcodeHash = useSettingsStore(state => state.passcodeHash);
	const verifyPasscode = useSettingsStore(state => state.verifyPasscode);
	const hasPasscode = passcodeHash !== null;

	const [now, setNow] = useState<Date>(() => new Date());
	// Start visible immediately when mounted already open (boot auto-lock) so the
	// underlying desktop never flashes for a frame before locking.
	const [isVisible, setIsVisible] = useState(isOpen);
	const [isUnlocking, setIsUnlocking] = useState(false);
	const [passcodeInput, setPasscodeInput] = useState('');
	const [passcodeError, setPasscodeError] = useState<string | null>(null);
	const [shakeCount, setShakeCount] = useState(0);

	const dialogRef = useRef<HTMLDivElement>(null);
	const unlockButtonRef = useRef<HTMLButtonElement>(null);
	const passcodeInputRef = useRef<HTMLInputElement>(null);
	const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const clearErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

	useEffect(() => {
		if (!isOpen) {
			setIsVisible(false);
			setIsUnlocking(false);
			setPasscodeInput('');
			setPasscodeError(null);
			setShakeCount(0);
			clearPendingErrorReset();
			return;
		}
		setNow(new Date());
		const raf = requestAnimationFrame(() => {
			setIsVisible(true);
			if (hasPasscode) {
				passcodeInputRef.current?.focus({ preventScroll: true });
			} else {
				unlockButtonRef.current?.focus({ preventScroll: true });
			}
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
	}, [clearPendingErrorReset, hasPasscode, isOpen]);

	// Desktop non-passcode lock screen: Enter / Space / Escape unlocks.
	useEffect(() => {
		if (!isOpen || hasPasscode) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				triggerUnlock();
			}
		};
		window.addEventListener('keydown', onKeyDown, true);
		return () => window.removeEventListener('keydown', onKeyDown, true);
	}, [hasPasscode, isOpen, triggerUnlock]);

	if (!isOpen) return null;

	const showAvatarImage = isSafeAvatar(userAvatar);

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
					<Image src={wallpaper} alt="" fill priority className="object-cover" unoptimized />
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
			<LockScreenClock now={now} variant="macos" showLockIcon={hasPasscode} />

			{/* Bottom-centered macOS user avatar + unlock cue / passcode pill */}
			<div className="mb-2 flex flex-col items-center gap-3">
				<div className="relative w-14 h-14 rounded-full overflow-hidden bg-white/15 backdrop-blur-2xl border border-white/25 shadow-[0_8px_24px_rgba(0,0,0,0.3)] flex items-center justify-center">
					{showAvatarImage ? (
						<Image src={userAvatar} alt={userName} fill className="object-cover" unoptimized />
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

export default memo(MacosLockScreen);
