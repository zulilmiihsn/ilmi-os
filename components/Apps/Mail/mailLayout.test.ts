import { describe, expect, it } from 'vitest';
import {
	DEFAULT_LIST_WIDTH,
	DEFAULT_MAILBOXES_WIDTH,
	MAX_LIST_WIDTH,
	MAX_MAILBOXES_WIDTH,
	MIN_DETAIL_WIDTH,
	MIN_LIST_WIDTH,
	MIN_MAILBOXES_WIDTH,
	clampListWidth,
	clampMailboxesWidth,
} from './mailLayout';

describe('mailLayout pane clamping', () => {
	it('clamps mailboxes sidebar within min/max bounds on wide containers', () => {
		expect(clampMailboxesWidth(50, DEFAULT_LIST_WIDTH, 1200)).toBe(MIN_MAILBOXES_WIDTH);
		expect(clampMailboxesWidth(999, DEFAULT_LIST_WIDTH, 1200)).toBe(MAX_MAILBOXES_WIDTH);
		expect(clampMailboxesWidth(240, DEFAULT_LIST_WIDTH, 1200)).toBe(240);
	});

	it('preserves minimum detail pane width when resizing mailboxes sidebar', () => {
		const containerWidth = 760;
		const listWidth = 300;
		const maxAllowed = containerWidth - listWidth - MIN_DETAIL_WIDTH;
		expect(clampMailboxesWidth(320, listWidth, containerWidth)).toBe(maxAllowed);
	});

	it('clamps message list within min/max bounds and preserves detail pane', () => {
		expect(clampListWidth(100, DEFAULT_MAILBOXES_WIDTH, 1200)).toBe(MIN_LIST_WIDTH);
		expect(clampListWidth(800, DEFAULT_MAILBOXES_WIDTH, 1200)).toBe(MAX_LIST_WIDTH);
		expect(clampListWidth(340, DEFAULT_MAILBOXES_WIDTH, 1200)).toBe(340);

		const containerWidth = 760;
		const mailboxesWidth = 200;
		expect(clampListWidth(450, mailboxesWidth, containerWidth)).toBe(
			containerWidth - mailboxesWidth - MIN_DETAIL_WIDTH
		);
	});

	it('falls back safely when requested width is non-finite', () => {
		expect(clampMailboxesWidth(Number.NaN, DEFAULT_LIST_WIDTH, 1200)).toBe(DEFAULT_MAILBOXES_WIDTH);
		expect(clampListWidth(Number.POSITIVE_INFINITY, DEFAULT_MAILBOXES_WIDTH, 1200)).toBe(
			DEFAULT_LIST_WIDTH
		);
	});
});
