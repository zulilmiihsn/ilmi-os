'use client';

import { useEffect, useRef } from 'react';
import { Delete, Phone as PhoneIcon } from 'lucide-react';

const KEYS: { digit: string; letters: string; label: string }[] = [
	{ digit: '1', letters: '', label: '1' },
	{ digit: '2', letters: 'ABC', label: '2 ABC' },
	{ digit: '3', letters: 'DEF', label: '3 DEF' },
	{ digit: '4', letters: 'GHI', label: '4 GHI' },
	{ digit: '5', letters: 'JKL', label: '5 JKL' },
	{ digit: '6', letters: 'MNO', label: '6 MNO' },
	{ digit: '7', letters: 'PQRS', label: '7 PQRS' },
	{ digit: '8', letters: 'TUV', label: '8 TUV' },
	{ digit: '9', letters: 'WXYZ', label: '9 WXYZ' },
	{ digit: '*', letters: '', label: 'star' },
	{ digit: '0', letters: '+', label: '0 plus' },
	{ digit: '#', letters: '', label: 'hash' },
];

interface KeypadViewProps {
	number: string;
	lastRecentNumber: string | null;
	darkMode: boolean;
	onAddNumber: () => void;
	onInputDigit: (digit: string) => void;
	onCall: (number: string) => void;
	onRedialLast: () => void;
	onBackspace: () => void;
}

export default function KeypadView({
	number,
	lastRecentNumber,
	darkMode,
	onAddNumber,
	onInputDigit,
	onCall,
	onRedialLast,
	onBackspace,
}: KeypadViewProps) {
	const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const longPressedZeroRef = useRef(false);

	useEffect(() => {
		return () => {
			if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
		};
	}, []);

	const clearZeroHold = () => {
		if (holdTimerRef.current) {
			clearTimeout(holdTimerRef.current);
			holdTimerRef.current = null;
		}
	};

	const handleZeroPointerDown = () => {
		clearZeroHold();
		longPressedZeroRef.current = false;
		holdTimerRef.current = setTimeout(() => {
			longPressedZeroRef.current = true;
			onInputDigit('+');
			holdTimerRef.current = null;
		}, 450);
	};

	return (
		<div
			className={`flex-1 min-h-0 overflow-y-auto flex flex-col @xl:flex-none @xl:my-auto @xl:w-full @xl:max-w-[340px] @xl:rounded-3xl @xl:py-6 @xl:px-2 @xl:border @xl:shadow-sm ${
				darkMode
					? 'bg-black md:bg-[#1e1e20] @xl:bg-[#252528] @xl:border-white/[0.08]'
					: 'bg-white md:bg-[#f5f5f7] @xl:bg-[#f5f5f7] @xl:border-black/[0.06]'
			}`}
		>
			{/* Dialed number + Add Number grouped cleanly together like authentic iOS Phone */}
			<div className="flex-1 @xl:flex-none flex flex-col items-center justify-center px-6 pt-6 pb-3 @xl:pt-2 @xl:pb-4 min-h-[92px]">
				<div
					aria-live="polite"
					className={`${
						number.length > 16
							? 'text-2xl'
							: number.length > 12
								? 'text-3xl'
								: 'text-4xl'
					} font-light tracking-tight tabular-nums max-w-full text-center break-all leading-tight transition-[font-size] duration-150`}
				>
					{number || <span className="opacity-0 select-none">0</span>}
				</div>
				<div className="mt-1.5 h-7 flex items-center justify-center">
					{number && (
						<button
							type="button"
							onClick={onAddNumber}
							aria-label="Add number to favorites"
							className="text-ios-blue text-[15px] font-normal active:opacity-50 transition-opacity"
						>
							Add Number
						</button>
					)}
				</div>
			</div>

			{/* Keypad */}
			<div className="shrink-0 px-6 pb-3 @xl:px-6 @xl:pb-1">
				<div className="grid grid-cols-3 gap-x-5 gap-y-3 @xl:gap-x-6 @xl:gap-y-2.5 max-w-[280px] mx-auto justify-items-center">
					{KEYS.map(key => {
						const isZero = key.digit === '0';
						return (
							<button
								key={key.digit}
								type="button"
								onPointerDown={isZero ? handleZeroPointerDown : undefined}
								onPointerUp={isZero ? clearZeroHold : undefined}
								onPointerLeave={isZero ? clearZeroHold : undefined}
								onPointerCancel={isZero ? clearZeroHold : undefined}
								onClick={() => {
									if (isZero && longPressedZeroRef.current) {
										longPressedZeroRef.current = false;
										return;
									}
									onInputDigit(key.digit);
								}}
								aria-label={key.label}
								className="w-[74px] h-[74px] @xl:w-16 @xl:h-16 rounded-full bg-black/[0.06] dark:bg-white/[0.15] active:bg-black/15 dark:active:bg-white/25 transition-colors flex flex-col items-center justify-center select-none"
							>
								<span className="text-[34px] @xl:text-[28px] font-normal leading-[0.96] tabular-nums">
									{key.digit}
								</span>
								<span
									aria-hidden="true"
									className={`text-[9.5px] font-bold tracking-[0.12em] pl-[0.12em] leading-none mt-1 ${
										key.letters
											? 'text-gray-600 dark:text-gray-300'
											: 'invisible select-none'
									}`}
								>
									{key.letters || '\u00A0'}
								</span>
							</button>
						);
					})}
				</div>

				{/* Call row: green button centered, translucent backspace appears when digits exist */}
				<div className="grid grid-cols-3 gap-x-5 @xl:gap-x-6 max-w-[280px] mx-auto justify-items-center items-center mt-3 @xl:mt-2.5">
					<span aria-hidden="true" />
					<button
						type="button"
						onClick={() => {
							if (number.trim()) {
								onCall(number);
							} else if (lastRecentNumber) {
								onRedialLast();
							}
						}}
						aria-label={number ? `Call ${number}` : 'Call'}
						className="w-[74px] h-[74px] @xl:w-16 @xl:h-16 rounded-full bg-ios-green text-white flex items-center justify-center shadow-sm active:scale-95 transition-all"
					>
						<PhoneIcon aria-hidden="true" className="w-[30px] h-[30px] @xl:w-[26px] @xl:h-[26px]" />
					</button>
					{number ? (
						<button
							type="button"
							onClick={onBackspace}
							aria-label="Delete digit"
							className="w-14 h-14 rounded-full text-gray-500 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-all flex items-center justify-center"
						>
							<Delete aria-hidden="true" size={22} />
						</button>
					) : (
						<span aria-hidden="true" className="w-14 h-14" />
					)}
				</div>
			</div>
		</div>
	);
}
