import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
	CALC_HISTORY_STORAGE_KEY,
	MAX_CALC_HISTORY_ENTRIES,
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
	pow,
	reciprocal,
	saveCalcHistory,
	sin,
	sqrt,
	square,
	tan,
	tenPow,
	twoPow,
} from './calculate';

describe('calculateResult', () => {
	it('computes the four operations and exponentiation', () => {
		expect(calculateResult(2, 3, '+')).toBe(5);
		expect(calculateResult(5, 8, '-')).toBe(-3);
		expect(calculateResult(4, 2.5, '*')).toBe(10);
		expect(calculateResult(7, 2, '/')).toBe(3.5);
		expect(calculateResult(2, 10, '^')).toBe(1024);
	});

	it('returns Error on division by zero like iOS', () => {
		expect(calculateResult(5, 0, '/')).toBe('Error');
		expect(calculateResult(0, 0, '/')).toBe('Error');
	});

	it('returns the current value for unknown operations', () => {
		expect(calculateResult(5, 3, '')).toBe(3);
	});
});

describe('scientific operations', () => {
	it('computes powers, roots, exponentials, and absolute value', () => {
		expect(square(5)).toBe(25);
		expect(square(-4)).toBe(16);
		expect(cube(3)).toBe(27);
		expect(cube(-2)).toBe(-8);
		expect(pow(3, 4)).toBe(81);
		expect(pow(9, 0.5)).toBe(3);
		expect(exp(0)).toBe(1);
		expect(exp(1)).toBeCloseTo(Math.E, 10);
		expect(tenPow(3)).toBe(1000);
		expect(twoPow(8)).toBe(256);
		expect(sqrt(16)).toBe(4);
		expect(sqrt(0)).toBe(0);
		expect(cbrt(27)).toBe(3);
		expect(cbrt(-8)).toBe(-2);
		expect(abs(-42)).toBe(42);
	});

	it('computes reciprocal and rejects zero', () => {
		expect(reciprocal(4)).toBe(0.25);
		expect(reciprocal(-2)).toBe(-0.5);
		expect(reciprocal(0)).toBe('Error');
	});

	it('computes logarithms and rejects non-positive inputs', () => {
		expect(ln(1)).toBe(0);
		expect(ln(Math.E)).toBeCloseTo(1, 10);
		expect(ln(0)).toBe('Error');
		expect(ln(-5)).toBe('Error');

		expect(log10(1)).toBe(0);
		expect(log10(1000)).toBe(3);
		expect(log10(0)).toBe('Error');
		expect(log10(-10)).toBe('Error');
	});

	it('computes trig functions in both degree and radian modes', () => {
		expect(sin(0, 'deg')).toBe(0);
		expect(sin(30, 'deg')).toBeCloseTo(0.5, 10);
		expect(sin(90, 'deg')).toBe(1);
		expect(sin(180, 'deg')).toBe(0);
		expect(sin(Math.PI / 2, 'rad')).toBe(1);
		expect(sin(Math.PI, 'rad')).toBe(0);

		expect(cos(0, 'deg')).toBe(1);
		expect(cos(60, 'deg')).toBeCloseTo(0.5, 10);
		expect(cos(90, 'deg')).toBe(0);
		expect(cos(180, 'deg')).toBe(-1);
		expect(cos(Math.PI / 2, 'rad')).toBe(0);
		expect(cos(Math.PI, 'rad')).toBe(-1);

		expect(tan(0, 'deg')).toBe(0);
		expect(tan(45, 'deg')).toBeCloseTo(1, 10);
		expect(tan(180, 'deg')).toBe(0);
		expect(tan(Math.PI / 4, 'rad')).toBeCloseTo(1, 10);
	});

	it('returns Error on trig asymptotes and domain errors', () => {
		expect(tan(90, 'deg')).toBe('Error');
		expect(tan(270, 'deg')).toBe('Error');
		expect(tan(-90, 'deg')).toBe('Error');
		expect(tan(Math.PI / 2, 'rad')).toBe('Error');

		expect(sqrt(-1)).toBe('Error');
		expect(pow(-2, 0.5)).toBe('Error');
		expect(pow(0, -1)).toBe('Error');
		expect(exp(1000)).toBe('Error');
	});

	it('computes factorial and rejects negative, fractional, or overflowing inputs', () => {
		expect(factorial(0)).toBe(1);
		expect(factorial(1)).toBe(1);
		expect(factorial(5)).toBe(120);
		expect(factorial(10)).toBe(3628800);
		expect(factorial(-1)).toBe('Error');
		expect(factorial(3.5)).toBe('Error');
		expect(factorial(171)).toBe('Error');
	});
});

describe('formatCalcNumber', () => {
	it('preserves Error without turning it into NaN', () => {
		expect(formatCalcNumber('Error')).toBe('Error');
	});

	it('formats leading decimals safely without NaN', () => {
		expect(formatCalcNumber('.')).toBe('0.');
		expect(formatCalcNumber('.5')).toBe('0.5');
		expect(formatCalcNumber('-.5')).toBe('-0.5');
		expect(formatCalcNumber('1234.50')).toBe('1,234.50');
	});

	it('formats exponential results cleanly', () => {
		expect(formatCalcNumber('3.0414093201713376e+64')).toBe('3.041409e+64');
		expect(formatCalcNumber(1e-8)).toBe('1e-8');
	});

	it('formats operator symbols for display', () => {
		expect(formatOperatorSymbol('*')).toBe('×');
		expect(formatOperatorSymbol('/')).toBe('÷');
		expect(formatOperatorSymbol('-')).toBe('−');
		expect(formatOperatorSymbol('+')).toBe('+');
		expect(formatOperatorSymbol('^')).toBe('^');
	});
});

function installMemoryStorage() {
	const store = new Map<string, string>();
	const storage: Storage = {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => {
			store.set(key, value);
		},
		removeItem: (key: string) => {
			store.delete(key);
		},
		clear: () => {
			store.clear();
		},
		key: (index: number) => Array.from(store.keys())[index] ?? null,
		get length() {
			return store.size;
		},
	};
	vi.stubGlobal('localStorage', storage);
	vi.stubGlobal('window', { localStorage: storage });
	return store;
}

describe('calculator history persistence', () => {
	let backing: Map<string, string>;

	beforeEach(() => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		backing = installMemoryStorage();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('distinguishes absent and valid-empty history', () => {
		expect(loadCalcHistoryResult()).toEqual({ status: 'absent', data: [] });

		expect(saveCalcHistory([])).toBe(true);
		expect(loadCalcHistoryResult()).toEqual({ status: 'valid', data: [] });
	});

	it('round-trips valid entries and caps persistence at 50 entries', () => {
		const entries = Array.from({ length: MAX_CALC_HISTORY_ENTRIES + 12 }, (_, idx) => ({
			id: `calc-${idx + 1}`,
			expression: `${idx} + 1 =`,
			result: idx + 1,
		}));

		expect(saveCalcHistory(entries)).toBe(true);
		const loaded = loadCalcHistoryResult();
		expect(loaded.status).toBe('valid');
		expect(loaded.data).toHaveLength(MAX_CALC_HISTORY_ENTRIES);
		expect(loaded.data[0]).toEqual({ id: 'calc-1', expression: '0 + 1 =', result: 1 });
		expect(loaded.data[MAX_CALC_HISTORY_ENTRIES - 1]?.id).toBe(
			`calc-${MAX_CALC_HISTORY_ENTRIES}`
		);
	});

	it('locks writes and preserves corrupted storage payloads untouched', () => {
		const invalidPayloads = [
			'{broken',
			JSON.stringify({ id: 'calc-1', expression: '1 + 1 =', result: 2 }),
			JSON.stringify([{ id: '', expression: '1 + 1 =', result: 2 }]),
			JSON.stringify([{ id: 'calc-1', expression: '   ', result: 2 }]),
			JSON.stringify([{ id: 'calc-1', expression: '1 + 1 =', result: '2' }]),
			JSON.stringify([{ id: 'calc-1', expression: '1 / 0 =', result: null }]),
		];

		for (const raw of invalidPayloads) {
			backing.set(CALC_HISTORY_STORAGE_KEY, raw);
			expect(loadCalcHistoryResult()).toEqual({ status: 'corrupted', data: [] });
			expect(
				saveCalcHistory([{ id: 'calc-9', expression: '2 + 2 =', result: 4 }])
			).toBe(false);
			expect(backing.get(CALC_HISTORY_STORAGE_KEY)).toBe(raw);
		}
	});

	it('handles unavailable or quota-throwing storage safely', () => {
		vi.stubGlobal('window', undefined);
		expect(loadCalcHistoryResult()).toEqual({ status: 'unavailable', data: [] });
		expect(saveCalcHistory([])).toBe(false);

		installMemoryStorage();
		vi.spyOn(globalThis.localStorage, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota exceeded', 'QuotaExceededError');
		});
		expect(saveCalcHistory([{ id: 'calc-1', expression: '2 × 3 =', result: 6 }])).toBe(false);
	});
});
