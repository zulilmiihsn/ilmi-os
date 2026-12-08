'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import type { Note } from '../types';
import FormatToolbar, {
	type BlockStyle,
	type FormatAction,
	type InlineStyle,
} from './FormatToolbar';
import { ChevronLeft, ListChecks, Share2, SquarePen, Trash2 } from 'lucide-react';
import { triggerHaptic } from '../../../../utils/haptic';

interface NoteDetailProps {
	currentNote: Note | null;
	showFormatToolbar: boolean;
	setShowFormatToolbar: (show: boolean) => void;
	handleBack: () => void;
	updateCurrentNote: (updates: Partial<Note>) => void;
	onCreateNote?: () => void;
	onDeleteNote?: () => void;
	onShareNote?: (note: Note) => void;
	sharing?: boolean;
}

function detectBlockStyle(text: string, cursorPos: number): BlockStyle {
	const lineStart = text.lastIndexOf('\n', cursorPos - 1) + 1;
	const rawEnd = text.indexOf('\n', cursorPos);
	const lineEnd = rawEnd === -1 ? text.length : rawEnd;
	const line = text.slice(lineStart, lineEnd);
	if (line.startsWith('### ')) return 'subheading';
	if (line.startsWith('## ')) return 'heading';
	if (line.startsWith('# ')) return 'title';
	return 'body';
}

export default function NoteDetail({
	currentNote,
	showFormatToolbar,
	setShowFormatToolbar,
	handleBack,
	updateCurrentNote,
	onCreateNote,
	onDeleteNote,
	onShareNote,
	sharing = false,
}: NoteDetailProps) {
	const titleRef = useRef<HTMLInputElement | null>(null);
	const bodyRef = useRef<HTMLTextAreaElement | null>(null);
	const [activeStyle, setActiveStyle] = useState<BlockStyle>('body');
	const [activeInline, setActiveInline] = useState<InlineStyle | null>(null);

	useEffect(() => {
		setActiveStyle('body');
		setActiveInline(null);
	}, [currentNote?.id]);

	const syncStyleFromCursor = useCallback(() => {
		const el = bodyRef.current;
		if (!el) return;
		setActiveStyle(detectBlockStyle(el.value, el.selectionStart));
	}, []);

	// Plain-text markdown formatting on the current selection (or cursor).
	// Colors have no plain-text equivalent, so the toolbar omits them.
	const applyFormat = (action: FormatAction) => {
		const text = currentNote?.content ?? '';
		const el = bodyRef.current;
		const start = el?.selectionStart ?? text.length;
		const end = el?.selectionEnd ?? text.length;
		let next = text;
		let anchor = start;
		let focus = end;

		const wrap = (before: string, after: string) => {
			if (start === end) {
				next = text.slice(0, start) + before + after + text.slice(end);
				anchor = focus = start + before.length;
			} else {
				const sel = text.slice(start, end);
				next = text.slice(0, start) + before + sel + after + text.slice(end);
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
			next = text.slice(0, lineStart) + newLine + text.slice(lineEnd);
			anchor = focus = lineStart + newLine.length;
		};

		switch (action) {
			case 'bold':
				wrap('**', '**');
				setActiveInline(prev => (prev === 'bold' ? null : 'bold'));
				break;
			case 'italic':
				wrap('*', '*');
				setActiveInline(prev => (prev === 'italic' ? null : 'italic'));
				break;
			case 'underline':
				wrap('__', '__');
				setActiveInline(prev => (prev === 'underline' ? null : 'underline'));
				break;
			case 'strike':
				wrap('~~', '~~');
				setActiveInline(prev => (prev === 'strike' ? null : 'strike'));
				break;
			case 'title':
				prefixLine('# ');
				setActiveStyle('title');
				break;
			case 'heading':
				prefixLine('## ');
				setActiveStyle('heading');
				break;
			case 'subheading':
				prefixLine('### ');
				setActiveStyle('subheading');
				break;
			case 'body':
				prefixLine('');
				setActiveStyle('body');
				break;
		}
		updateCurrentNote({ content: next });
		requestAnimationFrame(() => {
			el?.focus();
			el?.setSelectionRange(anchor, focus);
		});
	};

	const insertChecklist = () => {
		const text = currentNote?.content ?? '';
		const el = bodyRef.current;
		const start = el?.selectionStart ?? text.length;
		const end = el?.selectionEnd ?? text.length;
		const needsNewline = start > 0 && text[start - 1] !== '\n';
		const prefix = needsNewline ? '\n- [ ] ' : '- [ ] ';
		const next = text.slice(0, start) + prefix + text.slice(end);
		const cursor = start + prefix.length;
		updateCurrentNote({ content: next });
		requestAnimationFrame(() => {
			el?.focus();
			el?.setSelectionRange(cursor, cursor);
		});
	};

	const finishEditing = () => {
		titleRef.current?.blur();
		bodyRef.current?.blur();
		if (document.activeElement instanceof HTMLElement) {
			document.activeElement.blur();
		}
		setShowFormatToolbar(false);
	};

	if (!currentNote) {
		return (
			<div className="flex flex-col items-center justify-center h-full bg-white dark:bg-black @xl:bg-white dark:@xl:bg-[#1e1e20] text-gray-500 dark:text-gray-400 px-6 text-center select-none">
				<p className="text-sm font-medium mb-3">Select a note to view or edit</p>
				{onCreateNote && (
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onCreateNote();
						}}
						className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#c98a00] dark:bg-ios-yellow text-white dark:text-black text-xs font-semibold active:scale-95 transition-transform"
					>
						<SquarePen aria-hidden="true" size={14} />
						<span>Create Note</span>
					</button>
				)}
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full relative bg-white dark:bg-black @xl:bg-white dark:@xl:bg-[#1e1e20] text-black dark:text-white transition-colors">
			{/* Detail Header */}
			<div className="flex items-center justify-between px-4 pt-3 pb-2 @xl:h-11 @xl:px-5 @xl:py-0 border-b border-gray-100 dark:border-white/10 @xl:border-black/8 dark:@xl:border-white/10 sticky top-0 backdrop-blur-xl z-10 bg-white/90 dark:bg-black/90 @xl:bg-white/90 dark:@xl:bg-[#1e1e20]/90">
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						handleBack();
					}}
					className="@xl:hidden relative flex items-center text-[#c98a00] dark:text-ios-yellow font-normal text-[17px] active:opacity-50 transition-opacity after:absolute after:-inset-y-2.5 after:content-['']"
				>
					<ChevronLeft aria-hidden="true" size={22} className="-ml-1.5 mr-0.5" />
					<span>Notes</span>
				</button>
				<div className="hidden @xl:flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 font-medium">
					<span>{currentNote.folder}</span>
				</div>
				<div className="flex items-center gap-3 @xl:gap-1.5">
					{onShareNote && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								onShareNote(currentNote);
							}}
							disabled={sharing}
							aria-label="Share note publicly"
							title="Publish to Shared Notes"
							className="relative inline-flex items-center justify-center gap-1 w-9 h-9 @xl:w-auto @xl:px-2 @xl:h-7 rounded-full @xl:rounded-md text-xs font-medium text-[#c98a00] dark:text-ios-yellow hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all disabled:opacity-40 after:absolute after:-inset-1 @xl:after:inset-0 after:content-['']"
						>
							<Share2 aria-hidden="true" className="w-[18px] h-[18px] @xl:w-3.5 @xl:h-3.5" />
							<span className="hidden @2xl:inline">{sharing ? 'Sharing…' : 'Share'}</span>
						</button>
					)}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setShowFormatToolbar(!showFormatToolbar);
						}}
						className={`hidden @xl:inline-flex items-center justify-center w-7 h-7 rounded-md text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all ${
							showFormatToolbar
								? 'bg-[#c98a00]/15 dark:bg-ios-yellow/15 text-[#c98a00] dark:text-[#e5b324]'
								: ''
						}`}
						title="Format Text"
						aria-label="Format text"
						aria-expanded={showFormatToolbar}
					>
						<span
							aria-hidden="true"
							className="text-[14px] font-medium leading-none tracking-tight"
						>
							Aa
						</span>
					</button>
					{onDeleteNote && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('medium');
								onDeleteNote();
							}}
							aria-label="Delete note"
							title="Delete note"
							className="hidden @xl:inline-flex items-center justify-center w-7 h-7 rounded-md text-gray-500 dark:text-gray-400 hover:text-ios-red dark:hover:text-ios-red hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all"
						>
							<Trash2 aria-hidden="true" size={15} />
						</button>
					)}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							finishEditing();
						}}
						className="@xl:hidden relative text-[#c98a00] dark:text-ios-yellow text-[17px] font-semibold active:opacity-50 transition-opacity after:absolute after:-inset-y-2.5 after:content-['']"
					>
						Done
					</button>
				</div>
			</div>

			{/* Detail Content */}
			<div
				className={`flex-1 overflow-y-auto px-5 py-4 @xl:px-8 @xl:py-5 flex flex-col ${
					showFormatToolbar ? 'pb-52 @xl:pb-40' : 'pb-24 @xl:pb-6'
				}`}
			>
				<div className="mb-4">
					<span className="text-gray-500 dark:text-gray-400 text-xs font-medium block text-center mb-3">
						{currentNote.date
							? `${new Date(currentNote.date).toLocaleDateString([], {
									month: 'long',
									day: 'numeric',
								})} at ${new Date(currentNote.date).toLocaleTimeString([], {
									hour: 'numeric',
									minute: '2-digit',
								})}`
							: ''}
					</span>
					<input
						ref={titleRef}
						type="text"
						value={currentNote.title || ''}
						onChange={e => updateCurrentNote({ title: e.target.value })}
						placeholder="Title"
						aria-label="Note title"
						className="text-ios-title1 @xl:text-[22px] @xl:leading-snug @xl:font-bold @xl:tracking-[-0.015em] mb-2 w-full border-none outline-none placeholder-gray-400 bg-transparent text-black dark:text-white"
					/>
				</div>
				<textarea
					ref={bodyRef}
					value={currentNote.content || ''}
					onChange={e => {
						updateCurrentNote({ content: e.target.value });
						setActiveStyle(detectBlockStyle(e.target.value, e.target.selectionStart));
					}}
					onSelect={syncStyleFromCursor}
					onKeyUp={syncStyleFromCursor}
					onClick={syncStyleFromCursor}
					placeholder="Type something..."
					aria-label="Note content"
					className="w-full flex-1 resize-none border-none outline-none text-[16px] @xl:text-[15px] leading-relaxed bg-transparent placeholder-gray-400 text-gray-800 dark:text-gray-200"
				/>
			</div>

			{/* Formatting Toolbar Floating Glass Capsule */}
			{showFormatToolbar && (
				<FormatToolbar
					activeStyle={activeStyle}
					activeInline={activeInline}
					onClose={() => setShowFormatToolbar(false)}
					onFormat={applyFormat}
				/>
			)}

			{/* iOS 26/27 Liquid Glass Floating Editor Pill Toolbar */}
			<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-4 pt-1.5 select-none">
				<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full px-6 flex items-center justify-between">
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							insertChecklist();
						}}
						aria-label="Add checklist item"
						title="Add checklist item"
						className="relative w-9 h-9 flex items-center justify-center rounded-full text-[#c98a00] dark:text-ios-yellow active:scale-95 transition-transform after:absolute after:-inset-1 after:content-['']"
					>
						<ListChecks aria-hidden="true" size={22} />
					</button>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setShowFormatToolbar(!showFormatToolbar);
						}}
						aria-label="Format text"
						aria-expanded={showFormatToolbar}
						title="Format Text"
						className={`relative w-9 h-9 flex items-center justify-center rounded-full text-[#c98a00] dark:text-ios-yellow active:scale-95 transition-all after:absolute after:-inset-1 after:content-[''] ${
							showFormatToolbar ? 'bg-[#c98a00]/15 dark:bg-ios-yellow/15' : ''
						}`}
					>
						<span
							aria-hidden="true"
							className="text-[17px] font-medium leading-none tracking-tight"
						>
							Aa
						</span>
					</button>
					{onDeleteNote && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('medium');
								onDeleteNote();
							}}
							aria-label="Delete note"
							title="Delete note"
							className="relative w-9 h-9 flex items-center justify-center rounded-full text-[#c98a00] dark:text-ios-yellow active:scale-95 transition-transform after:absolute after:-inset-1 after:content-['']"
						>
							<Trash2 aria-hidden="true" size={21} />
						</button>
					)}
					{onCreateNote && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								onCreateNote();
							}}
							aria-label="New Note"
							title="New Note"
							className="relative w-9 h-9 flex items-center justify-center rounded-full text-[#c98a00] dark:text-ios-yellow active:scale-95 transition-transform after:absolute after:-inset-1 after:content-['']"
						>
							<SquarePen aria-hidden="true" size={21} />
						</button>
					)}
				</div>
			</div>
		</div>
	);
}
