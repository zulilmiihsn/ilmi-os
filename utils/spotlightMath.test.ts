import { describe, it, expect } from 'vitest';
import { evaluateMathExpression } from './spotlightMath';

describe('evaluateMathExpression', () => {
	it('evaluates basic binary arithmetic operations', () => {
		expect(evaluateMathExpression('24 * 15')).toEqual({
			expression: '24 * 15',
			formatted: '360',
			value: 360,
		});
		expect(evaluateMathExpression('10 + 5')).toEqual({
			expression: '10 + 5',
			formatted: '15',
			value: 15,
		});
		expect(evaluateMathExpression('100 - 42')).toEqual({
			expression: '100 - 42',
			formatted: '58',
			value: 58,
		});
		expect(evaluateMathExpression('15 / 4')).toEqual({
			expression: '15 / 4',
			formatted: '3.75',
			value: 3.75,
		});
		expect(evaluateMathExpression('17 % 5')).toEqual({
			expression: '17 % 5',
			formatted: '2',
			value: 2,
		});
	});

	it('supports unicode multiplication, division, and minus symbols', () => {
		expect(evaluateMathExpression('12 × 8')?.formatted).toBe('96');
		expect(evaluateMathExpression('81 ÷ 9')?.formatted).toBe('9');
		expect(evaluateMathExpression('20 − 7')?.formatted).toBe('13');
	});

	it('respects operator precedence, parentheses, and right-associative exponentiation', () => {
		expect(evaluateMathExpression('2 + 3 * 4')?.value).toBe(14);
		expect(evaluateMathExpression('(10 + 5) / 3')?.value).toBe(5);
		expect(evaluateMathExpression('((2 + 3) * (4 - 1)) / 5')?.value).toBe(3);
		expect(evaluateMathExpression('2 ^ 3 ^ 2')?.value).toBe(512);
		expect(evaluateMathExpression('2 + 3 ^ 2 * 2')?.value).toBe(20);
	});

	it('handles unary plus and minus operators correctly', () => {
		expect(evaluateMathExpression('-5 + 12')?.value).toBe(7);
		expect(evaluateMathExpression('10 * -3')?.value).toBe(-30);
		expect(evaluateMathExpression('10 + +5')?.value).toBe(15);
		expect(evaluateMathExpression('-2 ^ 2')?.value).toBe(-4);
		expect(evaluateMathExpression('(-2) ^ 2')?.value).toBe(4);
		expect(evaluateMathExpression('2 ^ -3')?.value).toBe(0.125);
		expect(evaluateMathExpression('10 - -5')?.value).toBe(15);
	});

	it('strips floating point noise cleanly and normalizes negative zero', () => {
		expect(evaluateMathExpression('0.1 + 0.2')).toEqual({
			expression: '0.1 + 0.2',
			formatted: '0.3',
			value: 0.3,
		});
		expect(evaluateMathExpression('0.3 - 0.1')?.formatted).toBe('0.2');
		expect(evaluateMathExpression('.5 + .25')?.formatted).toBe('0.75');
		expect(evaluateMathExpression('0 * -5')).toEqual({
			expression: '0 * -5',
			formatted: '0',
			value: 0,
		});
	});

	it('requires at least one binary operator', () => {
		expect(evaluateMathExpression('123')).toBeNull();
		expect(evaluateMathExpression('-42')).toBeNull();
		expect(evaluateMathExpression('(99)')).toBeNull();
		expect(evaluateMathExpression('3.14')).toBeNull();
	});

	it('rejects invalid syntax, division/modulo by zero, overflow, and non-math input', () => {
		expect(evaluateMathExpression('')).toBeNull();
		expect(evaluateMathExpression('   ')).toBeNull();
		expect(evaluateMathExpression('10 / 0')).toBeNull();
		expect(evaluateMathExpression('10 % 0')).toBeNull();
		expect(evaluateMathExpression('10 ^ 1000')).toBeNull();
		expect(evaluateMathExpression('(-1) ^ 0.5')).toBeNull();
		expect(evaluateMathExpression('(1 + 2')).toBeNull();
		expect(evaluateMathExpression('1 + 2)')).toBeNull();
		expect(evaluateMathExpression('1 + * 2')).toBeNull();
		expect(evaluateMathExpression('1.2.3 + 4')).toBeNull();
		expect(evaluateMathExpression('. + 1')).toBeNull();
		expect(evaluateMathExpression('alert(1) + 2')).toBeNull();
		expect(evaluateMathExpression('Math.PI * 2')).toBeNull();
		expect(evaluateMathExpression('finder')).toBeNull();
	});

	it('rejects excessively long expressions and excessive nesting', () => {
		const overLimit = '1 + '.repeat(30) + '1';
		expect(overLimit.length).toBeGreaterThan(100);
		expect(evaluateMathExpression(overLimit)).toBeNull();

		const deepParens = '('.repeat(70) + '1+1' + ')'.repeat(70);
		expect(evaluateMathExpression(deepParens)).toBeNull();
	});
});
