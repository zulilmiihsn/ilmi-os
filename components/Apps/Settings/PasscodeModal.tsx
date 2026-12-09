'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Delete } from 'lucide-react';
import { triggerHaptic } from '@/utils/haptic';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';

interface PasscodeModalProps {
	open: boolean;
	darkMode: boolean;
	passcodeEnabled: boolean;
	portalTarget?: HTMLElement | null;
	onClose: () => void;
	onComplete: (pin: string) => void | Promise<void>;
}

const KEYPAD_ROWS: readonly (readonly { digit: string; letters: string }[])[] = [
	[
		{ digit: '1', letters: '' },
		{ digit: '2', letters: 'ABC' },
		{ digit: '3', letters: 'DEF' },
	],
	[
		{ digit: '4', letters: 'GHI' },
		{ digit: '5', letters: 'JKL' },
		{ digit: '6', letters: 'MNO' },
	],
	[
		{ digit: '7', letters: 'PQRS' },
		{ digit: '8', letters: 'TUV' },
		{ digit: '9', letters: 'WXYZ' },
	],
];

export function PasscodeModal({
	open,
	darkMode,
	passcodeEnabled,
	portalTarget,
	onClose,
	onComplete,
}: PasscodeModalProps) {
	const dialogRef = useRef<HTMLDivElement>(null);
	const advanceTimerRef = useRef<number | null>(null);
	const shakeTimerRef = useRef<number | null>(null);
	const closeTimerRef = useRef<number | null>(null);
	const mountedRef = useRef(true);

	const [step, setStep] = useState<'enter' | 'confirm'>('enter');
	const [firstPin, setFirstPin] = useState('');
	const [digits, setDigits] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [shaking, setShaking] = useState(false);
	const [saving, setSaving] = useState(false);
	const [closing, setClosing] = useState(false);

	useRestoreFocus(open, dialogRef);
	useFocusTrap(open, dialogRef);

	const clearTimers = useCallback(() => {
		if (advanceTimerRef.current !== null) {
			window.clearTimeout(advanceTimerRef.current);
			advanceTimerRef.current = null;
		}
		if (shakeTimerRef.current !== null) {
			window.clearTimeout(shakeTimerRef.current);
			shakeTimerRef.current = null;
		}
		if (closeTimerRef.current !== null) {
			window.clearTimeout(closeTimerRef.current);
			closeTimerRef.current = null;
		}
	}, []);

	const requestClose = useCallback(() => {
		if (closing) return;
		setClosing(true);
		closeTimerRef.current = window.setTimeout(() => {
			closeTimerRef.current = null;
			onClose();
		}, 180);
	}, [closing, onClose]);

	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
			clearTimers();
		};
	}, [clearTimers]);

	useEffect(() => {
		if (!open) {
			clearTimers();
			setStep('enter');
			setFirstPin('');
			setDigits('');
			setError(null);
			setShaking(false);
			setSaving(false);
			setClosing(false);
			return;
		}
		setClosing(false);
		const frame = window.requestAnimationFrame(() => {
			dialogRef.current?.focus({ preventScroll: true });
		});
		return () => window.cancelAnimationFrame(frame);
	}, [open, clearTimers]);

	const triggerMismatch = useCallback((message: string) => {
		triggerHaptic('heavy');
		setError(message);
		setShaking(true);
		if (shakeTimerRef.current !== null) {
			window.clearTimeout(shakeTimerRef.current);
		}
		shakeTimerRef.current = window.setTimeout(() => {
			shakeTimerRef.current = null;
			if (!mountedRef.current) return;
			setShaking(false);
			setStep('enter');
			setFirstPin('');
			setDigits('');
		}, 460);
	}, []);

	const handleDigit = useCallback(
		(digit: string) => {
			if (saving || shaking || digits.length >= 4 || advanceTimerRef.current !== null) return;
			triggerHaptic('light');
			setError(null);
			const next = `${digits}${digit}`;
			setDigits(next);

			if (next.length < 4) return;

			if (step === 'enter') {
				advanceTimerRef.current = window.setTimeout(() => {
					advanceTimerRef.current = null;
					if (!mountedRef.current) return;
					setFirstPin(next);
					setDigits('');
					setStep('confirm');
				}, 140);
				return;
			}

			if (next !== firstPin) {
				triggerMismatch('Passcodes did not match. Try again.');
				return;
			}

			try {
				const maybePromise = onComplete(next);
				if (maybePromise && typeof maybePromise.then === 'function') {
					setSaving(true);
					void (async () => {
						try {
							await maybePromise;
							if (!mountedRef.current) return;
							triggerHaptic('medium');
							requestClose();
						} catch (err) {
							if (!mountedRef.current) return;
							const msg = err instanceof Error ? err.message : 'Could not save passcode.';
							triggerMismatch(msg);
						} finally {
							if (mountedRef.current) setSaving(false);
						}
					})();
					return;
				}
				triggerHaptic('medium');
				requestClose();
			} catch (err) {
				const msg = err instanceof Error ? err.message : 'Could not save passcode.';
				triggerMismatch(msg);
			}
		},
		[digits, firstPin, onComplete, requestClose, saving, shaking, step, triggerMismatch]
	);

	const handleBackspace = useCallback(() => {
		if (saving || shaking || digits.length === 0) return;
		if (advanceTimerRef.current !== null) {
			window.clearTimeout(advanceTimerRef.current);
			advanceTimerRef.current = null;
		}
		triggerHaptic('light');
		setDigits(prev => prev.slice(0, -1));
	}, [digits.length, saving, shaking]);

	useEffect(() => {
		if (!open) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				if (!saving) requestClose();
				return;
			}
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			if (e.key >= '0' && e.key <= '9') {
				e.preventDefault();
				handleDigit(e.key);
				return;
			}
			if (e.key === 'Backspace') {
				e.preventDefault();
				handleBackspace();
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [open, saving, requestClose, handleDigit, handleBackspace]);

	if (!open) return null;

	const title = passcodeEnabled ? 'Change Passcode' : 'Set Passcode';
	const prompt =
		step === 'enter'
			? passcodeEnabled
				? 'Enter a new passcode'
				: 'Enter a passcode'
			: 'Re-enter your passcode';

	const keySurface = darkMode
		? 'bg-white/[0.11] hover:bg-white/[0.17] active:bg-white/[0.26] text-white border border-white/[0.12] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.22)]'
		: 'bg-white/90 hover:bg-white active:bg-black/[0.08] text-black border border-black/[0.06] shadow-[0_1px_3px_rgba(0,0,0,0.06),inset_0_0.5px_0_rgba(255,255,255,0.95)]';

	const modalContent = (
		<div
			className={`${
				closing ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'
			} absolute inset-0 z-50 flex items-end @xl:items-center justify-center bg-black/45 backdrop-blur-md p-0 @xl:p-4`}
			onClick={e => {
				if (e.target === e.currentTarget && !saving) requestClose();
			}}
		>
			<div
				ref={dialogRef}
				tabIndex={-1}
				role="dialog"
				aria-modal="true"
				aria-labelledby="passcode-modal-title"
				className={`${
					closing ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'
				} outline-none w-full @xl:max-w-[360px] rounded-t-[28px] @xl:rounded-[24px] overflow-hidden border shadow-2xl pb-[max(env(safe-area-inset-bottom),20px)] @xl:pb-6 transition-colors ${
					darkMode
						? 'bg-[#1c1c1e]/96 border-white/[0.12] text-white'
						: 'bg-[#f2f2f7]/96 border-black/[0.08] text-black'
				}`}
			>
				{/* Drag grabber (mobile sheet cue) */}
				<div className="flex @xl:hidden justify-center pt-2.5 pb-1">
					<span aria-hidden="true" className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20" />
				</div>

				{/* Sheet Top Bar */}
				<div className="relative flex items-center justify-center h-12 px-4">
					<button
						type="button"
						disabled={saving || closing}
						onClick={() => {
							triggerHaptic('light');
							requestClose();
						}}
						className="absolute left-3 inline-flex items-center justify-center h-8 px-3 rounded-full text-[15px] leading-none font-medium text-ios-blue active:opacity-55 transition-opacity disabled:opacity-40"
					>
						Cancel
					</button>
					<h2 id="passcode-modal-title" className="text-[16px] font-semibold tracking-[-0.015em]">
						{title}
					</h2>
				</div>

				{/* Prompt & 4 Passcode Dots */}
				<div className="px-6 pt-3 pb-5 flex flex-col items-center">
					<p className="text-[17px] font-medium tracking-[-0.015em] text-center">{prompt}</p>
					<p className="text-[12px] text-[#8e8e93] mt-1 text-center">
						{step === 'enter'
							? 'Used to unlock both macOS and iOS Lock Screen.'
							: 'Enter the same 4 digits to confirm.'}
					</p>

					<div
						role="status"
						aria-live="polite"
						aria-label={`Passcode digits entered: ${digits.length} of 4`}
						className={`mt-5 flex items-center gap-4 ${shaking ? 'animate-macos-shake' : ''}`}
					>
						{[0, 1, 2, 3].map(idx => {
							const filled = idx < digits.length;
							return (
								<span
									key={idx}
									aria-hidden="true"
									className={`w-3.5 h-3.5 rounded-full border-[1.5px] transition-all duration-150 ${
										filled
											? darkMode
												? 'bg-white border-white scale-110'
												: 'bg-black border-black scale-110'
											: darkMode
												? 'bg-transparent border-white/45'
												: 'bg-transparent border-black/30'
									}`}
								/>
							);
						})}
					</div>

					<div className="min-h-[20px] mt-2.5 flex items-center justify-center">
						{error && (
							<p role="alert" className="text-[12px] font-medium text-ios-red text-center">
								{error}
							</p>
						)}
					</div>

					{/* Authentic iOS Circular Numpad */}
					<div className="mt-2 grid grid-cols-3 gap-x-5 gap-y-3.5 w-full max-w-[258px] justify-items-center">
						{KEYPAD_ROWS.flat().map(({ digit, letters }) => (
							<button
								key={digit}
								type="button"
								disabled={saving}
								aria-label={digit}
								onClick={() => handleDigit(digit)}
								className={`w-[68px] h-[68px] rounded-full flex flex-col items-center justify-center transition-transform duration-100 active:scale-[0.92] select-none disabled:opacity-45 ${keySurface}`}
							>
								<span className="text-[28px] font-normal leading-none tracking-tight">{digit}</span>
								<span className="text-[9px] font-semibold tracking-[0.14em] mt-0.5 opacity-65 min-h-[11px]">
									{letters}
								</span>
							</button>
						))}

						{/* Bottom row: empty | 0 | Delete */}
						<div aria-hidden="true" className="w-[68px] h-[68px]" />
						<button
							type="button"
							disabled={saving}
							aria-label="0"
							onClick={() => handleDigit('0')}
							className={`w-[68px] h-[68px] rounded-full flex items-center justify-center transition-transform duration-100 active:scale-[0.92] select-none disabled:opacity-45 ${keySurface}`}
						>
							<span className="text-[28px] font-normal leading-none">0</span>
						</button>
						<button
							type="button"
							disabled={saving || digits.length === 0}
							aria-label="Delete digit"
							onClick={handleBackspace}
							className="w-[68px] h-[68px] rounded-full flex items-center justify-center text-[#8e8e93] hover:text-black dark:hover:text-white active:scale-90 transition-all disabled:opacity-25"
						>
							<Delete aria-hidden="true" size={24} strokeWidth={1.75} />
						</button>
					</div>
				</div>
			</div>
		</div>
	);

	return portalTarget ? createPortal(modalContent, portalTarget) : modalContent;
}
