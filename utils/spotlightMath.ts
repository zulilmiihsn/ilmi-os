export interface SpotlightMathResult {
	expression: string;
	formatted: string;
	value: number;
}

const MAX_EXPRESSION_LENGTH = 100;
const MAX_RECURSION_DEPTH = 64;

type Operator = '+' | '-' | '*' | '/' | '%' | '^';

type Token =
	| { type: 'number'; value: number }
	| { type: 'op'; value: Operator }
	| { type: 'lparen' }
	| { type: 'rparen' };

function tokenize(input: string): Token[] | null {
	const tokens: Token[] = [];
	let i = 0;

	while (i < input.length) {
		const ch = input[i];
		if (!ch) break;

		if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
			i += 1;
			continue;
		}

		if ((ch >= '0' && ch <= '9') || ch === '.') {
			const start = i;
			let dotCount = 0;
			let digitCount = 0;

			while (i < input.length) {
				const c = input[i];
				if (!c) break;
				if (c >= '0' && c <= '9') {
					digitCount += 1;
					i += 1;
				} else if (c === '.') {
					dotCount += 1;
					if (dotCount > 1) return null;
					i += 1;
				} else {
					break;
				}
			}

			if (digitCount === 0) return null;
			const raw = input.slice(start, i);
			const parsed = Number(raw);
			if (!Number.isFinite(parsed)) return null;
			tokens.push({ type: 'number', value: parsed });
			continue;
		}

		switch (ch) {
			case '+':
				tokens.push({ type: 'op', value: '+' });
				i += 1;
				break;
			case '-':
			case '\u2212':
				tokens.push({ type: 'op', value: '-' });
				i += 1;
				break;
			case '*':
			case '\u00d7':
				tokens.push({ type: 'op', value: '*' });
				i += 1;
				break;
			case '/':
			case '\u00f7':
				tokens.push({ type: 'op', value: '/' });
				i += 1;
				break;
			case '%':
				tokens.push({ type: 'op', value: '%' });
				i += 1;
				break;
			case '^':
				tokens.push({ type: 'op', value: '^' });
				i += 1;
				break;
			case '(':
				tokens.push({ type: 'lparen' });
				i += 1;
				break;
			case ')':
				tokens.push({ type: 'rparen' });
				i += 1;
				break;
			default:
				return null;
		}
	}

	return tokens;
}

class MathParser {
	private pos = 0;
	private depth = 0;
	public hasBinaryOp = false;

	constructor(private readonly tokens: Token[]) {}

	private peek(): Token | undefined {
		return this.tokens[this.pos];
	}

	private consume(): Token | undefined {
		const token = this.tokens[this.pos];
		this.pos += 1;
		return token;
	}

	public parse(): number | null {
		const value = this.parseExpression();
		if (value === null || this.pos !== this.tokens.length) return null;
		return value;
	}

	private parseExpression(): number | null {
		let left = this.parseTerm();
		if (left === null) return null;

		while (true) {
			const token = this.peek();
			if (!token || token.type !== 'op' || (token.value !== '+' && token.value !== '-')) {
				break;
			}
			this.consume();
			this.hasBinaryOp = true;
			const right = this.parseTerm();
			if (right === null) return null;
			left = token.value === '+' ? left + right : left - right;
			if (!Number.isFinite(left)) return null;
		}

		return left;
	}

	private parseTerm(): number | null {
		let left = this.parseUnary();
		if (left === null) return null;

		while (true) {
			const token = this.peek();
			if (
				!token ||
				token.type !== 'op' ||
				(token.value !== '*' && token.value !== '/' && token.value !== '%')
			) {
				break;
			}
			this.consume();
			this.hasBinaryOp = true;
			const right = this.parseUnary();
			if (right === null) return null;

			if (token.value === '*') {
				left = left * right;
			} else if (token.value === '/') {
				if (right === 0) return null;
				left = left / right;
			} else {
				if (right === 0) return null;
				left = left % right;
			}
			if (!Number.isFinite(left)) return null;
		}

		return left;
	}

	private parseUnary(): number | null {
		const token = this.peek();
		if (token && token.type === 'op' && (token.value === '+' || token.value === '-')) {
			if (this.depth >= MAX_RECURSION_DEPTH) return null;
			this.depth += 1;
			this.consume();
			const operand = this.parseUnary();
			this.depth -= 1;
			if (operand === null) return null;
			const result = token.value === '-' ? -operand : operand;
			return Number.isFinite(result) ? result : null;
		}
		return this.parsePower();
	}

	private parsePower(): number | null {
		const base = this.parsePrimary();
		if (base === null) return null;

		const token = this.peek();
		if (token && token.type === 'op' && token.value === '^') {
			if (this.depth >= MAX_RECURSION_DEPTH) return null;
			this.depth += 1;
			this.consume();
			this.hasBinaryOp = true;
			const exponent = this.parseUnary();
			this.depth -= 1;
			if (exponent === null) return null;
			const result = Math.pow(base, exponent);
			return Number.isFinite(result) ? result : null;
		}

		return base;
	}

	private parsePrimary(): number | null {
		const token = this.peek();
		if (!token) return null;

		if (token.type === 'number') {
			this.consume();
			return token.value;
		}

		if (token.type === 'lparen') {
			if (this.depth >= MAX_RECURSION_DEPTH) return null;
			this.depth += 1;
			this.consume();
			const inner = this.parseExpression();
			this.depth -= 1;
			if (inner === null) return null;
			const closing = this.peek();
			if (!closing || closing.type !== 'rparen') return null;
			this.consume();
			return inner;
		}

		return null;
	}
}

function cleanNumber(value: number): { value: number; formatted: string } | null {
	if (!Number.isFinite(value)) return null;
	const normalized = Object.is(value, -0) ? 0 : value;

	if (Number.isInteger(normalized) && Math.abs(normalized) <= Number.MAX_SAFE_INTEGER) {
		return { value: normalized, formatted: String(normalized) };
	}

	const cleaned = Number(normalized.toPrecision(12));
	if (!Number.isFinite(cleaned)) return null;
	const finalValue = Object.is(cleaned, -0) ? 0 : cleaned;
	return { value: finalValue, formatted: String(finalValue) };
}

/**
 * Safely evaluates an arithmetic expression using recursive descent without eval/Function.
 * Returns null unless the input is a valid finite expression containing at least one binary operator.
 */
export function evaluateMathExpression(input: string): SpotlightMathResult | null {
	const trimmed = input.trim();
	if (trimmed.length === 0 || trimmed.length > MAX_EXPRESSION_LENGTH) return null;

	const tokens = tokenize(trimmed);
	if (!tokens || tokens.length === 0) return null;

	const parser = new MathParser(tokens);
	const rawValue = parser.parse();
	if (rawValue === null || !parser.hasBinaryOp) return null;

	const cleaned = cleanNumber(rawValue);
	if (!cleaned) return null;

	return {
		expression: trimmed.replace(/\s+/g, ' '),
		formatted: cleaned.formatted,
		value: cleaned.value,
	};
}
