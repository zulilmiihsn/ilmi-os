export type BlockStyle = 'title' | 'heading' | 'subheading' | 'body';
export type InlineStyle = 'bold' | 'italic' | 'underline' | 'strike';
export type FormatAction = BlockStyle | InlineStyle;

export interface MarkdownEditResult {
	content: string;
	selectionStart: number;
	selectionEnd: number;
}

export interface MarkdownFormatResult extends MarkdownEditResult {
	blockStyle?: BlockStyle;
	inlineStyle?: InlineStyle;
}

export function detectBlockStyle(text: string, cursorPos: number): BlockStyle {
	const lineStart = text.lastIndexOf('\n', cursorPos - 1) + 1;
	const rawEnd = text.indexOf('\n', cursorPos);
	const lineEnd = rawEnd === -1 ? text.length : rawEnd;
	const line = text.slice(lineStart, lineEnd);
	if (line.startsWith('### ')) return 'subheading';
	if (line.startsWith('## ')) return 'heading';
	if (line.startsWith('# ')) return 'title';
	return 'body';
}

export function applyMarkdownFormat(
	text: string,
	selectionStart: number,
	selectionEnd: number,
	action: FormatAction
): MarkdownFormatResult {
	const start = selectionStart;
	const end = selectionEnd;
	let content = text;
	let anchor = start;
	let focus = end;

	const wrap = (before: string, after: string) => {
		if (start === end) {
			content = text.slice(0, start) + before + after + text.slice(end);
			anchor = focus = start + before.length;
		} else {
			const sel = text.slice(start, end);
			content = text.slice(0, start) + before + sel + after + text.slice(end);
			anchor = start + before.length;
			focus = anchor + sel.length;
		}
	};

	const prefixLine = (prefix: string) => {
		const lineStart = text.lastIndexOf('\n', start - 1) + 1;
		const rawEnd = text.indexOf('\n', start);
		const lineEnd = rawEnd === -1 ? text.length : rawEnd;
		const stripped = text.slice(lineStart, lineEnd).replace(/^#{1,3}\s+/, '');
		const newLine = prefix ? `${prefix}${stripped}` : stripped;
		content = text.slice(0, lineStart) + newLine + text.slice(lineEnd);
		anchor = focus = lineStart + newLine.length;
	};

	switch (action) {
		case 'bold':
			wrap('**', '**');
			return { content, selectionStart: anchor, selectionEnd: focus, inlineStyle: 'bold' };
		case 'italic':
			wrap('*', '*');
			return { content, selectionStart: anchor, selectionEnd: focus, inlineStyle: 'italic' };
		case 'underline':
			wrap('__', '__');
			return { content, selectionStart: anchor, selectionEnd: focus, inlineStyle: 'underline' };
		case 'strike':
			wrap('~~', '~~');
			return { content, selectionStart: anchor, selectionEnd: focus, inlineStyle: 'strike' };
		case 'title':
			prefixLine('# ');
			return { content, selectionStart: anchor, selectionEnd: focus, blockStyle: 'title' };
		case 'heading':
			prefixLine('## ');
			return { content, selectionStart: anchor, selectionEnd: focus, blockStyle: 'heading' };
		case 'subheading':
			prefixLine('### ');
			return { content, selectionStart: anchor, selectionEnd: focus, blockStyle: 'subheading' };
		case 'body':
			prefixLine('');
			return { content, selectionStart: anchor, selectionEnd: focus, blockStyle: 'body' };
	}
}

export function insertMarkdownChecklist(
	text: string,
	selectionStart: number,
	selectionEnd: number
): MarkdownEditResult {
	const needsNewline = selectionStart > 0 && text[selectionStart - 1] !== '\n';
	const prefix = needsNewline ? '\n- [ ] ' : '- [ ] ';
	const content = text.slice(0, selectionStart) + prefix + text.slice(selectionEnd);
	const cursor = selectionStart + prefix.length;
	return { content, selectionStart: cursor, selectionEnd: cursor };
}
