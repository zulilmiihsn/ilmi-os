/** Pure arithmetic, scientific math & formatting core, extracted from Calculator.tsx for unit testing (no React). */

export type CalcResult = number | 'Error';
export type AngleMode = 'deg' | 'rad';

const TRIG_ZERO_EPSILON = 1e-12;
const MAX_FACTORIAL_INPUT = 170;

function sanitizeResult(value: number): CalcResult {
	if (Number.isNaN(value) || !Number.isFinite(value)) return 'Error';
	return Object.is(value, -0) ? 0 : value;
}

function toRadians(value: number, mode: AngleMode): number {
	return mode === 'deg' ? (value * Math.PI) / 180 : value;
}

function snapTrigZero(value: number): number {
	return Math.abs(value) < TRIG_ZERO_EPSILON ? 0 : value;
}

export function pow(base: number, exponent: number): CalcResult {
	return sanitizeResult(Math.pow(base, exponent));
}

export function square(value: number): CalcResult {
	return sanitizeResult(value * value);
}

export function cube(value: number): CalcResult {
	return sanitizeResult(value * value * value);
}

export function exp(value: number): CalcResult {
	return sanitizeResult(Math.exp(value));
}

export function tenPow(value: number): CalcResult {
	return sanitizeResult(Math.pow(10, value));
}

export function twoPow(value: number): CalcResult {
	return sanitizeResult(Math.pow(2, value));
}

export function reciprocal(value: number): CalcResult {
	if (value === 0) return 'Error';
	return sanitizeResult(1 / value);
}

export function sqrt(value: number): CalcResult {
	if (value < 0) return 'Error';
	return sanitizeResult(Math.sqrt(value));
}

export function cbrt(value: number): CalcResult {
	return sanitizeResult(Math.cbrt(value));
}

export function abs(value: number): CalcResult {
	return sanitizeResult(Math.abs(value));
}

export function ln(value: number): CalcResult {
	if (value <= 0) return 'Error';
	return sanitizeResult(Math.log(value));
}

export function log10(value: number): CalcResult {
	if (value <= 0) return 'Error';
	return sanitizeResult(Math.log10(value));
}

export function sin(value: number, mode: AngleMode = 'deg'): CalcResult {
	if (Number.isNaN(value) || !Number.isFinite(value)) return 'Error';
	return sanitizeResult(snapTrigZero(Math.sin(toRadians(value, mode))));
}

export function cos(value: number, mode: AngleMode = 'deg'): CalcResult {
	if (Number.isNaN(value) || !Number.isFinite(value)) return 'Error';
	return sanitizeResult(snapTrigZero(Math.cos(toRadians(value, mode))));
}

export function tan(value: number, mode: AngleMode = 'deg'): CalcResult {
	if (Number.isNaN(value) || !Number.isFinite(value)) return 'Error';
	const radians = toRadians(value, mode);
	if (Math.abs(Math.cos(radians)) < TRIG_ZERO_EPSILON) return 'Error';
	return sanitizeResult(snapTrigZero(Math.tan(radians)));
}

export function factorial(value: number): CalcResult {
	if (Number.isNaN(value) || !Number.isFinite(value)) return 'Error';
	if (value < 0 || !Number.isInteger(value) || value > MAX_FACTORIAL_INPUT) return 'Error';
	let result = 1;
	for (let i = 2; i <= value; i += 1) {
		result *= i;
	}
	return sanitizeResult(result);
}

export function calculateResult(previous: number, current: number, operation: string): CalcResult {
	switch (operation) {
		case '+':
			return sanitizeResult(previous + current);
		case '-':
			return sanitizeResult(previous - current);
		case '*':
			return sanitizeResult(previous * current);
		case '/':
			return current !== 0 ? sanitizeResult(previous / current) : 'Error';
		case '^':
			return pow(previous, current);
		default:
			return sanitizeResult(current);
	}
}

export function formatOperatorSymbol(operation: string): string {
	switch (operation) {
		case '*':
			return '×';
		case '/':
			return '÷';
		case '-':
			return '−';
		case '^':
			return '^';
		default:
			return operation;
	}
}

function formatExponential(value: number): string {
	return value.toExponential(6).replace(/\.?0+e/, 'e');
}

export function formatCalcNumber(num: string | number): string {
	if (num === 'Error') return 'Error';
	if (typeof num === 'string') {
		if (num === '' || num === '-') return '0';
		if (num === '.') return '0.';
		if (num === '-.') return '-0.';
		if (/[eE]/.test(num)) {
			const parsedExp = parseFloat(num);
			if (Number.isNaN(parsedExp) || !Number.isFinite(parsedExp)) return 'Error';
			return formatExponential(parsedExp);
		}
		if (num.includes('.')) {
			const [integerRaw, decimal = ''] = num.split('.');
			const isNeg = integerRaw?.startsWith('-') ?? false;
			const digits = isNeg ? (integerRaw ?? '').slice(1) : (integerRaw ?? '');
			const parsedInt = digits === '' ? 0 : parseFloat(digits);
			if (Number.isNaN(parsedInt)) return 'Error';
			return `${isNeg ? '-' : ''}${parsedInt.toLocaleString('en-US')}.${decimal}`;
		}
		const parsed = parseFloat(num);
		if (Number.isNaN(parsed) || !Number.isFinite(parsed)) return 'Error';
		if (Math.abs(parsed) >= 1e12) return formatExponential(parsed);
		return parsed.toLocaleString('en-US', { maximumFractionDigits: 10 });
	}
	if (Number.isNaN(num) || !Number.isFinite(num)) return 'Error';
	if (Math.abs(num) >= 1e12 || (num !== 0 && Math.abs(num) < 1e-6)) {
		return formatExponential(num);
	}
	return num.toLocaleString('en-US', { maximumFractionDigits: 10 });
}

export const CALC_HISTORY_STORAGE_KEY = 'ilmi:calc-history:v1';
export const MAX_CALC_HISTORY_ENTRIES = 50;

export interface CalcHistoryEntry {
	id: string;
	expression: string;
	result: number;
}

export type CalcHistoryLoadStatus = 'absent' | 'valid' | 'corrupted' | 'unavailable';

export interface LoadCalcHistoryResult {
	status: CalcHistoryLoadStatus;
	data: CalcHistoryEntry[];
}

function getCalcStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		if (!storage) return null;
		return storage;
	} catch {
		return null;
	}
}

function isValidCalcHistoryEntry(value: unknown): value is CalcHistoryEntry {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
	const record = value as Record<string, unknown>;
	if (typeof record.id !== 'string' || record.id.trim().length === 0) return false;
	if (typeof record.expression !== 'string' || record.expression.trim().length === 0) return false;
	if (typeof record.result !== 'number' || !Number.isFinite(record.result)) return false;
	return true;
}

export function isValidCalcHistory(value: unknown): value is CalcHistoryEntry[] {
	return Array.isArray(value) && value.every(isValidCalcHistoryEntry);
}

export function loadCalcHistoryResult(): LoadCalcHistoryResult {
	const storage = getCalcStorage();
	if (!storage) {
		return { status: 'unavailable', data: [] };
	}

	try {
		const raw = storage.getItem(CALC_HISTORY_STORAGE_KEY);
		if (raw === null) {
			return { status: 'absent', data: [] };
		}
		const parsed: unknown = JSON.parse(raw);
		if (!isValidCalcHistory(parsed)) {
			console.warn('[calculator] stored history failed validation, using in-memory defaults');
			return { status: 'corrupted', data: [] };
		}
		return {
			status: 'valid',
			data: parsed.slice(0, MAX_CALC_HISTORY_ENTRIES).map(entry => ({
				id: entry.id,
				expression: entry.expression,
				result: entry.result,
			})),
		};
	} catch (error) {
		if (error instanceof SyntaxError) {
			console.warn('[calculator] corrupted history payload, using in-memory defaults');
			return { status: 'corrupted', data: [] };
		}
		console.warn('[calculator] storage unavailable while reading history', error);
		return { status: 'unavailable', data: [] };
	}
}

export function saveCalcHistory(entries: readonly CalcHistoryEntry[]): boolean {
	const inspected = loadCalcHistoryResult();
	if (inspected.status === 'corrupted') {
		console.warn('[calculator] refusing to overwrite corrupted stored history');
		return false;
	}
	if (inspected.status === 'unavailable') {
		return false;
	}

	const storage = getCalcStorage();
	if (!storage) return false;

	const payload = entries.slice(0, MAX_CALC_HISTORY_ENTRIES).map(entry => ({
		id: entry.id,
		expression: entry.expression,
		result: entry.result,
	}));
	if (!isValidCalcHistory(payload)) {
		return false;
	}

	try {
		storage.setItem(CALC_HISTORY_STORAGE_KEY, JSON.stringify(payload));
		return true;
	} catch (error) {
		console.warn('[calculator] failed to persist history', error);
		return false;
	}
}
