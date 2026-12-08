'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowsStore } from '@/stores/windows';
import { triggerHaptic } from '@/utils/haptic';
import {
	calculateResult,
	formatCalcNumber,
	formatOperatorSymbol,
	loadCalcHistoryResult,
	MAX_CALC_HISTORY_ENTRIES,
	saveCalcHistory,
	type AngleMode,
	type CalcHistoryEntry,
	type CalcResult,
} from './calculate';

interface LastOperation {
	op: string;
	operand: number;
}

function isEditableElement(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	const tag = target.tagName;
	return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useCalculator() {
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

	const rootRef = useRef<HTMLDivElement>(null);
	const historyRef = useRef<CalcHistoryEntry[]>([]);
	const nextHistoryIdRef = useRef(0);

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

	const formattedDisplay = useMemo(() => formatCalcNumber(display), [display]);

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

	return {
		rootRef,
		display,
		formattedDisplay,
		operation,
		calculationHistory,
		angleMode,
		history,
		storageError,
		setStorageError,
		mobileHistoryOpen,
		setMobileHistoryOpen,
		mobileScientific,
		setMobileScientific,
		inputNumber,
		inputOperation,
		performCalculation,
		applyUnaryScientific,
		insertConstant,
		toggleAngleMode,
		recallHistoryEntry,
		clearHistory,
		clear,
		handlePercentage,
		handlePlusMinus,
		backspace,
	};
}
