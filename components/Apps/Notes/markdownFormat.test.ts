import { describe, expect, it } from 'vitest';
import { applyMarkdownFormat, detectBlockStyle, insertMarkdownChecklist } from './markdownFormat';

describe('detectBlockStyle', () => {
	it('detects title, heading, subheading, and body for the cursor line', () => {
		const doc = '# Title\n## Heading\n### Subheading\nPlain text';
		expect(detectBlockStyle(doc, 0)).toBe('title');
		expect(detectBlockStyle(doc, 4)).toBe('title');
		expect(detectBlockStyle(doc, 9)).toBe('heading');
		expect(detectBlockStyle(doc, 22)).toBe('subheading');
		expect(detectBlockStyle(doc, doc.length)).toBe('body');
	});

	it('treats hashes without trailing space or >3 hashes as body', () => {
		expect(detectBlockStyle('#NoSpace', 2)).toBe('body');
		expect(detectBlockStyle('#### Level4', 5)).toBe('body');
		expect(detectBlockStyle('', 0)).toBe('body');
	});
});

describe('applyMarkdownFormat', () => {
	it('wraps selected text with inline markers and preserves inner selection', () => {
		expect(applyMarkdownFormat('hello world', 6, 11, 'bold')).toEqual({
			content: 'hello **world**',
			selectionStart: 8,
			selectionEnd: 13,
			inlineStyle: 'bold',
		});
		expect(applyMarkdownFormat('hello world', 0, 5, 'italic')).toEqual({
			content: '*hello* world',
			selectionStart: 1,
			selectionEnd: 6,
			inlineStyle: 'italic',
		});
		expect(applyMarkdownFormat('abc', 1, 2, 'underline')).toEqual({
			content: 'a__b__c',
			selectionStart: 3,
			selectionEnd: 4,
			inlineStyle: 'underline',
		});
		expect(applyMarkdownFormat('abc', 0, 3, 'strike')).toEqual({
			content: '~~abc~~',
			selectionStart: 2,
			selectionEnd: 5,
			inlineStyle: 'strike',
		});
	});

	it('inserts empty inline wrapper and centers cursor when selection is collapsed', () => {
		expect(applyMarkdownFormat('hello ', 6, 6, 'bold')).toEqual({
			content: 'hello ****',
			selectionStart: 8,
			selectionEnd: 8,
			inlineStyle: 'bold',
		});
		expect(applyMarkdownFormat('ab', 1, 1, 'italic')).toEqual({
			content: 'a**b',
			selectionStart: 2,
			selectionEnd: 2,
			inlineStyle: 'italic',
		});
	});

	it('applies and replaces block heading prefixes on the current line only', () => {
		const multi = 'First line\nSecond line\nThird line';
		const asTitle = applyMarkdownFormat(multi, 14, 14, 'title');
		expect(asTitle).toEqual({
			content: 'First line\n# Second line\nThird line',
			selectionStart: 24,
			selectionEnd: 24,
			blockStyle: 'title',
		});

		const asHeading = applyMarkdownFormat(asTitle.content, 15, 15, 'heading');
		expect(asHeading).toEqual({
			content: 'First line\n## Second line\nThird line',
			selectionStart: 25,
			selectionEnd: 25,
			blockStyle: 'heading',
		});

		const asSubheading = applyMarkdownFormat(asHeading.content, 15, 15, 'subheading');
		expect(asSubheading).toEqual({
			content: 'First line\n### Second line\nThird line',
			selectionStart: 26,
			selectionEnd: 26,
			blockStyle: 'subheading',
		});

		const backToBody = applyMarkdownFormat(asSubheading.content, 15, 15, 'body');
		expect(backToBody).toEqual({
			content: 'First line\nSecond line\nThird line',
			selectionStart: 22,
			selectionEnd: 22,
			blockStyle: 'body',
		});
	});

	it('handles block formatting on the first and empty lines', () => {
		expect(applyMarkdownFormat('', 0, 0, 'title')).toEqual({
			content: '# ',
			selectionStart: 2,
			selectionEnd: 2,
			blockStyle: 'title',
		});
		expect(applyMarkdownFormat('## Intro', 0, 0, 'body')).toEqual({
			content: 'Intro',
			selectionStart: 5,
			selectionEnd: 5,
			blockStyle: 'body',
		});
	});
});

describe('insertMarkdownChecklist', () => {
	it('inserts checklist without leading newline at start of doc or after newline', () => {
		expect(insertMarkdownChecklist('', 0, 0)).toEqual({
			content: '- [ ] ',
			selectionStart: 6,
			selectionEnd: 6,
		});
		expect(insertMarkdownChecklist('Line 1\n', 7, 7)).toEqual({
			content: 'Line 1\n- [ ] ',
			selectionStart: 13,
			selectionEnd: 13,
		});
	});

	it('prepends a newline when inserting mid-line or at end of non-empty line', () => {
		expect(insertMarkdownChecklist('Line 1', 6, 6)).toEqual({
			content: 'Line 1\n- [ ] ',
			selectionStart: 13,
			selectionEnd: 13,
		});
	});

	it('replaces selected text with the checklist prefix', () => {
		expect(insertMarkdownChecklist('Keep remove keep', 5, 11)).toEqual({
			content: 'Keep \n- [ ]  keep',
			selectionStart: 12,
			selectionEnd: 12,
		});
	});
});
