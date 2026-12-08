'use client';

import { useState, useCallback, useMemo, useEffect, useRef, memo } from 'react';
import { Delete, History, Sigma, X } from 'lucide-react';
import {
	abs,
	calculateResult,
	cbrt,
	cos,
	cube,
	exp,
	factorial,
	formatCalcNumber,
	formatOperatorSymbol,
	ln,
	loadCalcHistoryResult,
	log10,
	MAX_CALC_HISTORY_ENTRIES,
	reciprocal,
	saveCalcHistory,
	sin,
	sqrt,
	square,
	tan,
	tenPow,
	twoPow,
	type AngleMode,
	type CalcHistoryEntry,
	type CalcResult,
} from './Calculator/calculate';
import { useSettingsStore } from '../../stores/settings';
import { useWindowsStore } from '../../stores/windows';
import { triggerHaptic } from '../../utils/haptic';
import { useFocusTrap, useRestoreFocus } from '../../utils/hooks';

interface LastOperation {
	op: string;
	operand: number;
}

function isEditableElement(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	const tag = target.tagName;
	return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function Calculator() {
	const [display, setDisplay] = useState('0');
	const [previousValue, setPreviousValue] = useState<number | null>(null);
	const [operation, setOperation] = useState<string | null>(null);
	const [waitingForNewValue, setWaitingForNewValue] = useState(false);
	const [calculationHistory, setCalculationHistory] = useState<string>('');
	const [lastOperation, setLastOperation] = useState<LastOperation | null>(null);
	const [angleMode, setAngleMode] = useState<AngleMode>('deg');
	const [history, setHistory] = useState<CalcHistoryEntry[]>([]);
	const [storageError, setStorageError] = useState<string | null>(null);
	const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
	const [mobileScientific, setMobileScientific] = useState(false);

	const { darkMode } = useSettingsStore();
	const rootRef = useRef<HTMLDivElement>(null);
	const historySheetRef = useRef<HTMLDivElement>(null);
	const historyRef = useRef<CalcHistoryEntry[]>([]);
	const nextHistoryIdRef = useRef(0);

	useFocusTrap(mobileHistoryOpen, historySheetRef);
	useRestoreFocus(mobileHistoryOpen, historySheetRef);

	useEffect(() => {
		const loaded = loadCalcHistoryResult();
		if (loaded.status === 'valid') {
			historyRef.current = loaded.data;
			setHistory(loaded.data);
			let maxId = 0;
			for (const entry of loaded.data) {
				const match = /^calc-(\d+)$/.exec(entry.id);
				const suffix = match?.[1];
				if (suffix) {
					const parsed = Number(suffix);
					if (Number.isSafeInteger(parsed) && parsed > maxId) maxId = parsed;
				}
			}
			nextHistoryIdRef.current = Math.max(nextHistoryIdRef.current, maxId);
		} else if (loaded.status === 'corrupted') {
			setStorageError(
				'Stored calculation history is corrupted. New calculations will not overwrite it.'
			);
		}
	}, []);

	// Format display value
	const formattedDisplay = useMemo(() => {
		return formatCalcNumber(display);
	}, [display]);

	const appendHistory = useCallback((expression: string, result: number) => {
		nextHistoryIdRef.current += 1;
		const id = `calc-${nextHistoryIdRef.current}`;
		const next = [{ id, expression, result }, ...historyRef.current].slice(
			0,
			MAX_CALC_HISTORY_ENTRIES
		);
		historyRef.current = next;
		setHistory(next);
		if (!saveCalcHistory(next)) {
			setStorageError('Could not save calculation history. Storage may be full or unavailable.');
		} else {
			setStorageError(null);
		}
	}, []);

	const inputNumber = useCallback(
		(num: string) => {
			triggerHaptic('light');
			setLastOperation(null);
			if (waitingForNewValue || display === 'Error') {
				setDisplay(num === '.' ? '0.' : num);
				setWaitingForNewValue(false);
			} else {
				if (num === '.' && display.includes('.')) return;
				if (num === '.' && display === '0') {
					setDisplay('0.');
				} else {
					setDisplay(display === '0' ? num : display + num);
				}
			}
		},
		[display, waitingForNewValue]
	);

	const calculate = useCallback((): CalcResult => {
		if (previousValue === null) return parseFloat(display);
		return calculateResult(previousValue, parseFloat(display), operation ?? '');
	}, [previousValue, display, operation]);

	const inputOperation = useCallback(
		(op: string) => {
			triggerHaptic('medium');
			if (display === 'Error') return;
			setLastOperation(null);
			const symbol = formatOperatorSymbol(op);

			// Swap operator without re-evaluating when user taps two operators in a row.
			if (waitingForNewValue && previousValue !== null) {
				setOperation(op);
				setCalculationHistory(`${formatCalcNumber(previousValue)} ${symbol}`);
				return;
			}

			const inputValue = parseFloat(display);

			if (previousValue === null) {
				setPreviousValue(inputValue);
				setCalculationHistory(`${formatCalcNumber(display)} ${symbol}`);
			} else if (operation) {
				const result = calculate();
				if (result === 'Error') {
					setDisplay('Error');
					setPreviousValue(null);
					setOperation(null);
					setCalculationHistory('');
					setWaitingForNewValue(true);
					return;
				}
				setDisplay(String(result));
				setPreviousValue(result);
				setCalculationHistory(`${formatCalcNumber(result)} ${symbol}`);
			} else {
				setCalculationHistory(`${formatCalcNumber(display)} ${symbol}`);
			}

			setWaitingForNewValue(true);
			setOperation(op);
		},
		[display, previousValue, operation, waitingForNewValue, calculate]
	);

	const performCalculation = useCallback(() => {
		triggerHaptic('medium');
		if (display === 'Error') return;

		if (operation && previousValue !== null) {
			const currentOperand = parseFloat(display);
			const result = calculate();
			const symbol = formatOperatorSymbol(operation);
			if (result === 'Error') {
				setDisplay('Error');
				setCalculationHistory('');
				setLastOperation(null);
			} else {
				const expression = `${formatCalcNumber(previousValue)} ${symbol} ${formatCalcNumber(currentOperand)} =`;
				setDisplay(String(result));
				setCalculationHistory(expression);
				setLastOperation({ op: operation, operand: currentOperand });
				appendHistory(expression, result);
			}
			setPreviousValue(null);
			setOperation(null);
			setWaitingForNewValue(true);
		} else if (lastOperation) {
			const currentVal = parseFloat(display);
			const result = calculateResult(currentVal, lastOperation.operand, lastOperation.op);
			const symbol = formatOperatorSymbol(lastOperation.op);
			if (result === 'Error') {
				setDisplay('Error');
				setCalculationHistory('');
				setLastOperation(null);
			} else {
				const expression = `${formatCalcNumber(currentVal)} ${symbol} ${formatCalcNumber(lastOperation.operand)} =`;
				setDisplay(String(result));
				setCalculationHistory(expression);
				appendHistory(expression, result);
			}
			setWaitingForNewValue(true);
		}
	}, [display, operation, previousValue, calculate, lastOperation, appendHistory]);

	const applyUnaryScientific = useCallback(
		(compute: (value: number) => CalcResult, formatLabel: (operand: string) => string) => {
			triggerHaptic('light');
			if (display === 'Error') return;
			const currentValue = parseFloat(display);
			const result = compute(currentValue);
			setLastOperation(null);

			if (result === 'Error') {
				setDisplay('Error');
				setPreviousValue(null);
				setOperation(null);
				setCalculationHistory('');
				setWaitingForNewValue(true);
				return;
			}

			const operandLabel = formatLabel(formatCalcNumber(currentValue));
			setDisplay(String(result));

			if (previousValue !== null && operation) {
				const symbol = formatOperatorSymbol(operation);
				setCalculationHistory(`${formatCalcNumber(previousValue)} ${symbol} ${operandLabel}`);
				setWaitingForNewValue(false);
			} else {
				setCalculationHistory(`${operandLabel} =`);
				setWaitingForNewValue(true);
			}
		},
		[display, previousValue, operation]
	);

	const insertConstant = useCallback(
		(value: number) => {
			triggerHaptic('light');
			setLastOperation(null);
			setDisplay(String(value));
			setWaitingForNewValue(previousValue === null);
		},
		[previousValue]
	);

	const toggleAngleMode = useCallback(() => {
		triggerHaptic('light');
		setAngleMode(prev => (prev === 'deg' ? 'rad' : 'deg'));
	}, []);

	const recallHistoryEntry = useCallback((entry: CalcHistoryEntry) => {
		triggerHaptic('light');
		setDisplay(String(entry.result));
		setPreviousValue(null);
		setOperation(null);
		setLastOperation(null);
		setCalculationHistory(entry.expression);
		setWaitingForNewValue(true);
	}, []);

	const clearHistory = useCallback(() => {
		triggerHaptic('light');
		historyRef.current = [];
		setHistory([]);
		if (!saveCalcHistory([])) {
			setStorageError('Could not clear saved history. Storage may be full or unavailable.');
		} else {
			setStorageError(null);
		}
	}, []);

	const clear = useCallback(() => {
		triggerHaptic('light');
		if (display !== '0') {
			setDisplay('0');
			setWaitingForNewValue(false);
			return;
		}
		setDisplay('0');
		setPreviousValue(null);
		setOperation(null);
		setWaitingForNewValue(false);
		setCalculationHistory('');
		setLastOperation(null);
	}, [display]);

	const handlePercentage = useCallback(() => {
		triggerHaptic('light');
		if (display === 'Error') return;
		const currentValue = parseFloat(display);
		const result = currentValue / 100;
		setDisplay(String(result));
	}, [display]);

	const handlePlusMinus = useCallback(() => {
		triggerHaptic('light');
		if (display === 'Error') return;
		const currentValue = parseFloat(display);
		const result = currentValue * -1;
		setDisplay(String(result));
	}, [display]);

	const backspace = useCallback(() => {
		triggerHaptic('light');
		if (display === 'Error') {
			setDisplay('0');
		} else if (display.length > 1) {
			const next = display.slice(0, -1);
			setDisplay(next === '-' ? '0' : next);
		} else {
			setDisplay('0');
		}
	}, [display]);

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.metaKey || e.ctrlKey || e.altKey) return;
			if (isEditableElement(e.target) || isEditableElement(document.activeElement)) return;

			const { windows } = useWindowsStore.getState();
			if (windows.length > 0) {
				const isCalcActive = windows.some(
					w => w.appId === 'calculator' && w.isFocused && !w.isMinimized
				);
				if (!isCalcActive) return;
			} else {
				const root = rootRef.current;
				if (!root) return;
				const rect = root.getBoundingClientRect();
				if (rect.width === 0 && rect.height === 0) return;
			}

			if (e.key >= '0' && e.key <= '9') {
				e.preventDefault();
				inputNumber(e.key);
			} else if (e.key === '.') {
				e.preventDefault();
				inputNumber('.');
			} else if (
				e.key === '+' ||
				e.key === '-' ||
				e.key === '*' ||
				e.key === '/' ||
				e.key === '^'
			) {
				e.preventDefault();
				inputOperation(e.key);
			} else if (e.key === 'Enter' || e.key === '=') {
				e.preventDefault();
				performCalculation();
			} else if (e.key === 'Backspace') {
				e.preventDefault();
				backspace();
			} else if (e.key === 'Escape') {
				e.preventDefault();
				if (mobileHistoryOpen) {
					setMobileHistoryOpen(false);
				} else {
					clear();
				}
			} else if (e.key === '%') {
				e.preventDefault();
				handlePercentage();
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [
		inputNumber,
		inputOperation,
		performCalculation,
		backspace,
		clear,
		handlePercentage,
		mobileHistoryOpen,
	]);

	// Authentic iOS 18 dark keypad on mobile (< @xl); theme-aware macOS keypad on desktop (@xl+)
	const btnBase = `${
		mobileScientific ? 'h-12' : 'aspect-square'
	} @xl:aspect-auto @xl:h-12 @3xl:h-14 rounded-full flex items-center justify-center font-normal leading-none @xl:font-medium select-none active:scale-95 @xl:active:scale-[0.96] transition-[transform,background-color,color,filter] duration-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] @xl:shadow-xs`;
	const btnNumber = darkMode
		? `${mobileScientific ? 'text-[24px]' : 'text-[34px]'} @xl:text-lg @3xl:text-xl bg-[#333333] text-white active:bg-[#555555] @xl:bg-[#2c2c2e]/90 @xl:border @xl:border-white/10 @xl:hover:bg-[#3a3a3d] @xl:active:bg-white/30`
		: `${mobileScientific ? 'text-[24px]' : 'text-[34px]'} @xl:text-lg @3xl:text-xl bg-[#333333] text-white active:bg-[#555555] @xl:bg-white @xl:text-black @xl:border @xl:border-black/5 @xl:hover:bg-gray-50 @xl:active:bg-gray-200`;
	const btnFunction = darkMode
		? `${mobileScientific ? 'text-[20px]' : 'text-[28px]'} @xl:text-lg @3xl:text-xl bg-[#5c5c5f] text-white active:bg-[#7c7c80] @xl:bg-[#505054]/80 @xl:border @xl:border-white/15 @xl:hover:bg-[#606066] @xl:active:bg-white/40`
		: `${mobileScientific ? 'text-[20px]' : 'text-[28px]'} @xl:text-lg @3xl:text-xl bg-[#5c5c5f] text-white active:bg-[#7c7c80] @xl:bg-[#d2d2d7]/80 @xl:text-black @xl:border @xl:border-black/5 @xl:hover:bg-[#c8c8ce] @xl:active:bg-gray-300`;
	const btnOperator =
		`${mobileScientific ? 'text-[26px]' : 'text-[36px]'} @xl:text-lg @3xl:text-xl bg-[#ff9f0a] text-white active:bg-[#ffb84d] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] @xl:shadow-xs @xl:border @xl:border-white/20 @xl:hover:brightness-105 @xl:active:brightness-110 @xl:active:bg-[#ff9f0a]`;
	const btnOperatorActive = darkMode
		? `${mobileScientific ? 'text-[26px]' : 'text-[36px]'} @xl:text-lg @3xl:text-xl bg-white text-[#ff9f0a] @xl:border @xl:border-white/30`
		: `${mobileScientific ? 'text-[26px]' : 'text-[36px]'} @xl:text-lg @3xl:text-xl bg-white text-[#ff9f0a] @xl:ring-2 @xl:ring-ios-orange @xl:bg-ios-orange/15 @xl:text-ios-orange`;
	const btnSciBase =
		'h-10 @xl:h-12 @3xl:h-14 rounded-full flex items-center justify-center font-medium text-xs @3xl:text-sm select-none whitespace-nowrap active:scale-[0.96] transition-all duration-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] @xl:shadow-xs';
	const btnSci = darkMode
		? 'bg-[#242426] hover:bg-[#323236] text-white/90 border border-white/[0.08]'
		: 'bg-[#242426] text-white/90 border border-white/[0.08] @xl:bg-[#dcdce2] @xl:hover:bg-[#d0d0d8] @xl:text-black/90 @xl:border-black/5';
	const btnSciActive = darkMode
		? 'bg-white/20 text-white border border-white/35'
		: 'bg-white/20 text-white border border-white/35 @xl:bg-black/15 @xl:text-black @xl:border-black/25';
	const displaySizeClass =
		formattedDisplay.length > 14
			? 'text-[2rem]'
			: formattedDisplay.length > 8
				? 'text-[2.5rem] @xl:text-[2.25rem]'
				: formattedDisplay.length > 5
					? 'text-[3.5rem] @xl:text-[3rem]'
					: 'text-[4.5rem] @xl:text-[3.75rem]';

	return (
		<div
			ref={rootRef}
			className="calculator-app @container w-full h-full overflow-hidden select-none font-sans"
		>
			<div
				className={`relative flex flex-col @xl:flex-row w-full h-full overflow-hidden bg-black text-white ${
					darkMode
						? '@xl:bg-[#1e1e20] @xl:text-white'
						: '@xl:bg-[#ececef] @xl:text-black'
				}`}
			>
				{/* Left History Sidebar (@2xl+) */}
				<aside
					aria-label="Calculation history"
					className={`hidden @2xl:flex w-[250px] shrink-0 flex-col border-r ${
						darkMode
							? 'border-white/10 bg-[#161618]'
							: 'border-black/10 bg-[#e4e4e9]'
					}`}
				>
					<div
						className={`flex items-center justify-between px-4 py-3.5 border-b ${
							darkMode ? 'border-white/10' : 'border-black/10'
						}`}
					>
						<h2
							className={`text-sm font-semibold tracking-tight ${
								darkMode ? 'text-white/90' : 'text-black/85'
							}`}
						>
							History
						</h2>
						{history.length > 0 && (
							<button
								type="button"
								onClick={clearHistory}
								className={`text-xs font-medium px-2 py-0.5 rounded-md transition-colors active:scale-[0.96] ${
									darkMode
										? 'text-[#ff9f0a] hover:bg-white/10'
										: 'text-ios-orange hover:bg-black/5'
								}`}
							>
								Clear
							</button>
						)}
					</div>

					<div className="flex-1 overflow-y-auto px-2.5 py-2">
						{history.length === 0 ? (
							<div className="h-full flex items-center justify-center px-4 text-center">
								<p
									className={`text-sm ${
										darkMode ? 'text-white/40' : 'text-black/45'
									}`}
								>
									No calculations yet
								</p>
							</div>
						) : (
							<ul className="flex flex-col gap-1">
								{history.map(entry => (
									<li key={entry.id}>
										<button
											type="button"
											onClick={() => recallHistoryEntry(entry)}
											className={`w-full text-right px-3 py-2.5 rounded-xl transition-colors active:scale-[0.98] ${
												darkMode
													? 'hover:bg-white/[0.07]'
													: 'hover:bg-black/[0.05]'
											}`}
										>
											<div
												className={`text-xs truncate tabular-nums ${
													darkMode ? 'text-white/45' : 'text-black/50'
												}`}
											>
												{entry.expression}
											</div>
											<div
												className={`text-lg font-medium truncate tabular-nums mt-0.5 ${
													darkMode ? 'text-white' : 'text-black'
												}`}
											>
												{formatCalcNumber(entry.result)}
											</div>
										</button>
									</li>
								))}
							</ul>
						)}
					</div>
				</aside>

				{/* Main Calculator Area */}
				<div className="flex-1 min-w-0 flex flex-col justify-between @xl:justify-center @xl:items-center overflow-y-auto px-4 pt-3 pb-[max(env(safe-area-inset-bottom),2rem)] @xl:p-6 @2xl:p-8">
					{/* Mobile Top Controls: History + Scientific Mode Toggle */}
					<div className="@xl:hidden flex items-center justify-between w-full max-w-[360px] mx-auto pb-2 shrink-0">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setMobileHistoryOpen(true);
							}}
							aria-label="Open calculation history"
							className="ios-glass-circle-dark w-10 h-10 rounded-full flex items-center justify-center text-[#ff9f0a] transition active:scale-[0.94]"
						>
							<History className="w-4.5 h-4.5" aria-hidden="true" />
						</button>

						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setMobileScientific(prev => !prev);
							}}
							aria-label={
								mobileScientific
									? 'Switch to basic calculator'
									: 'Switch to scientific calculator'
							}
							aria-pressed={mobileScientific}
							className={`ios-glass-pill-dark inline-flex items-center gap-1.5 h-10 rounded-full px-3.5 text-[12px] font-semibold transition active:scale-[0.95] ${
								mobileScientific ? 'text-[#ff9f0a]' : 'text-white/90'
							}`}
						>
							<Sigma className="w-3.5 h-3.5" aria-hidden="true" />
							<span>{mobileScientific ? 'Basic' : 'Scientific'}</span>
						</button>
					</div>

					<div className="flex flex-col flex-1 @xl:flex-initial justify-end w-full max-w-[360px] @xl:max-w-[680px] mx-auto pb-6 @xl:pb-0">
						{storageError && (
							<div
								role="alert"
								className={`mb-2 px-3 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 border ${
									darkMode
										? 'bg-red-500/15 border-red-500/25 text-red-300'
										: 'bg-red-500/15 border-red-500/25 text-red-300 @xl:text-red-700'
								}`}
							>
								<span className="truncate">{storageError}</span>
								<button
									type="button"
									onClick={() => setStorageError(null)}
									aria-label="Dismiss storage alert"
									className="p-0.5 rounded hover:bg-red-500/20 transition-colors shrink-0"
								>
									<X className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							</div>
						)}
						{/* Display Area */}
						<div className="flex-1 @xl:flex-initial min-h-[72px] @xl:min-h-[96px] flex flex-col justify-end items-end px-3 @xl:px-2 mb-4 @xl:mb-5 w-full">
							<div className="flex items-center justify-between w-full mb-1 min-h-[24px]">
								<span
									className={`${
										mobileScientific ? 'inline-flex' : 'hidden'
									} @xl:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider ${
										darkMode
											? 'bg-white/10 text-white/70'
											: 'bg-white/10 text-white/70 @xl:bg-black/10 @xl:text-black/65'
									}`}
								>
									{angleMode}
								</span>
								{calculationHistory && (
									<div
										className={`ml-auto text-lg font-normal tracking-tight tabular-nums truncate text-[#8e8e93] ${
											darkMode ? '@xl:text-gray-400' : '@xl:text-gray-500'
										}`}
									>
										{calculationHistory}
									</div>
								)}
							</div>
							<div
								className={`text-right font-light tracking-tighter leading-none overflow-x-auto w-full scrollbar-hide tabular-nums ${displaySizeClass}`}
							>
								{formattedDisplay}
							</div>
						</div>

						{/* Keypad Container: 4-col compact (or sci+std when toggled), 8-col wide */}
						<div className="w-full shrink-0 flex flex-col gap-2.5 @xl:grid @xl:grid-cols-2 @xl:gap-2 @3xl:gap-3">
							{/* Scientific Pad (desktop always visible, mobile toggleable) */}
							<div
								className={`${
									mobileScientific ? 'grid' : 'hidden'
								} @xl:grid grid-cols-4 gap-1.5 @3xl:gap-2.5`}
								aria-label="Scientific functions"
							>
								{/* Row 1 */}
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(square, x => `(${x})²`)}
									aria-label="Square"
								>
									x²
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(cube, x => `(${x})³`)}
									aria-label="Cube"
								>
									x³
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${operation === '^' ? btnSciActive : btnSci}`}
									onClick={() => inputOperation('^')}
									aria-label="Power"
									aria-pressed={operation === '^'}
								>
									xʸ
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(exp, x => `e^(${x})`)}
									aria-label="e to the power of x"
								>
									eˣ
								</button>

								{/* Row 2 */}
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(reciprocal, x => `1/(${x})`)}
									aria-label="Reciprocal"
								>
									1/x
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(sqrt, x => `√(${x})`)}
									aria-label="Square root"
								>
									√x
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(ln, x => `ln(${x})`)}
									aria-label="Natural logarithm"
								>
									ln
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(log10, x => `log₁₀(${x})`)}
									aria-label="Base-10 logarithm"
								>
									log₁₀
								</button>

								{/* Row 3 */}
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() =>
										applyUnaryScientific(
											v => sin(v, angleMode),
											x => `sin(${x})`
										)
									}
									aria-label="Sine"
								>
									sin
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() =>
										applyUnaryScientific(
											v => cos(v, angleMode),
											x => `cos(${x})`
										)
									}
									aria-label="Cosine"
								>
									cos
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() =>
										applyUnaryScientific(
											v => tan(v, angleMode),
											x => `tan(${x})`
										)
									}
									aria-label="Tangent"
								>
									tan
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(factorial, x => `(${x})!`)}
									aria-label="Factorial"
								>
									x!
								</button>

								{/* Row 4 */}
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(tenPow, x => `10^(${x})`)}
									aria-label="10 to the power of x"
								>
									10ˣ
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(cbrt, x => `∛(${x})`)}
									aria-label="Cube root"
								>
									∛x
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(twoPow, x => `2^(${x})`)}
									aria-label="2 to the power of x"
								>
									2ˣ
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => applyUnaryScientific(abs, x => `|${x}|`)}
									aria-label="Absolute value"
								>
									|x|
								</button>

								{/* Row 5 */}
								<button
									type="button"
									className={`${btnSciBase} ${angleMode === 'rad' ? btnSciActive : btnSci}`}
									onClick={toggleAngleMode}
									aria-label={
										angleMode === 'deg'
											? 'Switch to radians'
											: 'Switch to degrees'
									}
									aria-pressed={angleMode === 'rad'}
								>
									{angleMode === 'deg' ? 'Deg' : 'Rad'}
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => insertConstant(Math.PI)}
									aria-label="Pi"
								>
									π
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => insertConstant(Math.E)}
									aria-label="Euler's number"
								>
									e
								</button>
								<button
									type="button"
									className={`${btnSciBase} ${btnSci}`}
									onClick={() => insertConstant(Math.random())}
									aria-label="Random number"
								>
									Rand
								</button>
							</div>

							{/* Standard 4-Col Keypad Grid */}
							<div className="grid grid-cols-4 gap-3 @xl:gap-1.5 @3xl:gap-2.5 w-full">
								{/* Row 1 */}
								<button
									type="button"
									className={`${btnBase} ${btnFunction}`}
									onClick={backspace}
									aria-label="Backspace"
								>
									<Delete
										aria-hidden="true"
										className="w-7 h-7 @xl:w-5 @xl:h-5"
										strokeWidth={1.75}
									/>
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnFunction}`}
									onClick={clear}
									aria-label={display !== '0' ? 'Clear' : 'All clear'}
								>
									{display !== '0' ? 'C' : 'AC'}
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnFunction}`}
									onClick={handlePercentage}
									aria-label="Percent"
								>
									%
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '/' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('/')}
									aria-label="Divide"
									aria-pressed={operation === '/'}
								>
									÷
								</button>

								{/* Row 2 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('7')}
								>
									7
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('8')}
								>
									8
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('9')}
								>
									9
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '*' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('*')}
									aria-label="Multiply"
									aria-pressed={operation === '*'}
								>
									×
								</button>

								{/* Row 3 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('4')}
								>
									4
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('5')}
								>
									5
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('6')}
								>
									6
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '-' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('-')}
									aria-label="Subtract"
									aria-pressed={operation === '-'}
								>
									−
								</button>

								{/* Row 4 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('1')}
								>
									1
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('2')}
								>
									2
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('3')}
								>
									3
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '+' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('+')}
									aria-label="Add"
									aria-pressed={operation === '+'}
								>
									+
								</button>

								{/* Row 5 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={handlePlusMinus}
									aria-label="Toggle sign"
								>
									±
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('0')}
								>
									0
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('.')}
									aria-label="Decimal point"
								>
									.
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnOperator}`}
									onClick={performCalculation}
									aria-label="Equals"
								>
									=
								</button>
							</div>
						</div>
					</div>
				</div>

				{/* Mobile Slide-Over History Sheet */}
				{mobileHistoryOpen && (
					<div
						className="motion-smooth-fade @xl:hidden absolute inset-0 z-40 flex bg-black/55 backdrop-blur-sm"
						onClick={() => setMobileHistoryOpen(false)}
					>
						<div
							ref={historySheetRef}
							role="dialog"
							aria-modal="true"
							aria-label="Calculation history"
							onClick={e => e.stopPropagation()}
							className="motion-smooth-sheet w-[82%] max-w-[300px] h-full flex flex-col bg-[#1c1c1e]/95 backdrop-blur-2xl border-r border-white/15 text-white shadow-2xl"
						>
							<div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
								<h2 className="text-[17px] font-semibold tracking-tight text-white">
									History
								</h2>
								<div className="flex items-center gap-2">
									{history.length > 0 && (
										<button
											type="button"
											onClick={clearHistory}
											className="text-[13px] font-semibold px-2.5 py-1 rounded-full text-[#ff9f0a] hover:bg-white/10 transition active:scale-[0.95]"
										>
											Clear
										</button>
									)}
									<button
										type="button"
										onClick={() => setMobileHistoryOpen(false)}
										aria-label="Close history"
										className="ios-glass-circle-dark w-8 h-8 rounded-full flex items-center justify-center text-white transition active:scale-[0.94]"
									>
										<X className="w-4 h-4" aria-hidden="true" />
									</button>
								</div>
							</div>

							<div className="flex-1 overflow-y-auto px-3 py-2.5 pb-safe ios-floating-dock-inset">
								{history.length === 0 ? (
									<div className="h-full flex flex-col items-center justify-center px-4 text-center gap-2">
										<History className="w-7 h-7 text-white/25" aria-hidden="true" />
										<p className="text-[14px] text-white/50">No calculations yet</p>
									</div>
								) : (
									<ul className="flex flex-col gap-1.5">
										{history.map(entry => (
											<li key={entry.id}>
												<button
													type="button"
													onClick={() => {
														recallHistoryEntry(entry);
														setMobileHistoryOpen(false);
													}}
													className="w-full text-right px-3.5 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.07] transition active:scale-[0.98]"
												>
													<div className="text-[12px] truncate tabular-nums text-white/55">
														{entry.expression}
													</div>
													<div className="text-[20px] font-medium truncate tabular-nums mt-0.5 text-white">
														{formatCalcNumber(entry.result)}
													</div>
												</button>
											</li>
										))}
									</ul>
								)}
							</div>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

export default memo(Calculator);
