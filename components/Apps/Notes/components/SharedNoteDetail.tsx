'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
	Check,
	ChevronLeft,
	Copy,
	ListChecks,
	PenLine,
	Pin,
	RefreshCw,
	Trash2,
	Users,
} from 'lucide-react';
import { useCloudStore } from '../../../../stores/cloud';
import { useSettingsStore } from '../../../../stores/settings';
import type { SharedNoteRecord } from '../../../../utils/ilmiCloud/protocol';
import { triggerHaptic } from '../../../../utils/haptic';
import FormatToolbar, {
	type BlockStyle,
	type FormatAction,
	type InlineStyle,
} from './FormatToolbar';

const EMPTY_EDITORS: readonly string[] = [];

interface SharedNoteDetailProps {
	note: SharedNoteRecord;
	showFormatToolbar: boolean;
	setShowFormatToolbar: (show: boolean) => void;
	onBack: () => void;
	onCopyToLocal: (title: string, content: string) => void;
	onDeleted: () => void;
}

export default function SharedNoteDetail({
	note,
	showFormatToolbar,
	setShowFormatToolbar,
	onBack,
	onCopyToLocal,
	onDeleted,
}: SharedNoteDetailProps) {
	const myHandle = useCloudStore(s => s.handle);
	const updateSharedNote = useCloudStore(s => s.updateSharedNote);
	const deleteSharedNote = useCloudStore(s => s.deleteSharedNote);
	const broadcastSharedNoteEditing = useCloudStore(s => s.broadcastSharedNoteEditing);
	const activeEditors = useCloudStore(s => s.noteEditorsById[note.id] ?? EMPTY_EDITORS);
	const userName = useSettingsStore(s => s.userName);

	const [title, setTitle] = useState(note.title);
	const [content, setContent] = useState(note.content);
	const [syncState, setSyncState] = useState<'synced' | 'saving' | 'error'>('synced');
	const [saveError, setSaveError] = useState<string | null>(null);
	const [remoteChanged, setRemoteChanged] = useState(false);
	const [copiedLocal, setCopiedLocal] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [activeStyle, setActiveStyle] = useState<BlockStyle>('body');
	const [activeInline, setActiveInline] = useState<InlineStyle | null>(null);

	const titleRef = useRef<HTMLInputElement | null>(null);
	const bodyRef = useRef<HTMLTextAreaElement | null>(null);
	const dirtyRef = useRef(false);
	const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const lastSyncedAtRef = useRef(note.updatedAt);

	// Reset local draft when switching to a different shared note
	useEffect(() => {
		if (saveTimerRef.current) {
			clearTimeout(saveTimerRef.current);
			saveTimerRef.current = null;
		}
		dirtyRef.current = false;
		lastSyncedAtRef.current = note.updatedAt;
		setTitle(note.title);
		setContent(note.content);
		setSyncState('synced');
		setSaveError(null);
		setRemoteChanged(false);
		setActiveStyle('body');
		setActiveInline(null);
		// Only reset when switching note ID
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [note.id]);

	// Reconcile incoming realtime updates from other visitors
	useEffect(() => {
		if (note.updatedAt === lastSyncedAtRef.current) return;
		if (!dirtyRef.current) {
			lastSyncedAtRef.current = note.updatedAt;
			setTitle(note.title);
			setContent(note.content);
			setRemoteChanged(false);
		} else {
			setRemoteChanged(true);
		}
	}, [note.updatedAt, note.title, note.content]);

	useEffect(() => {
		return () => {
			if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
		};
	}, []);

	const scheduleSave = useCallback(
		(nextTitle: string, nextContent: string) => {
			dirtyRef.current = true;
			setSyncState('saving');
			setSaveError(null);
			broadcastSharedNoteEditing(note.id);
			if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
			saveTimerRef.current = setTimeout(() => {
				saveTimerRef.current = null;
				void (async () => {
					const res = await updateSharedNote(note.id, nextTitle, nextContent);
					if (!res.ok) {
						setSyncState('error');
						setSaveError(res.error ?? 'Could not sync shared note.');
						return;
					}
					if (res.record) {
						lastSyncedAtRef.current = res.record.updatedAt;
					}
					dirtyRef.current = false;
					setRemoteChanged(false);
					setSyncState('synced');
				})();
			}, 450);
		},
		[note.id, broadcastSharedNoteEditing, updateSharedNote]
	);

	const handleTitleChange = (val: string) => {
		setTitle(val);
		scheduleSave(val, content);
	};

	const handleContentChange = (val: string) => {
		setContent(val);
		scheduleSave(title, val);
	};

	const applyLatestRemote = () => {
		if (saveTimerRef.current) {
			clearTimeout(saveTimerRef.current);
			saveTimerRef.current = null;
		}
		dirtyRef.current = false;
		lastSyncedAtRef.current = note.updatedAt;
		setTitle(note.title);
		setContent(note.content);
		setRemoteChanged(false);
		setSyncState('synced');
	};

	const appendGuestbookSignature = () => {
		triggerHaptic('light');
		const label = userName.trim() || myHandle || 'Visitor';
		const handlePart = myHandle ? ` (@${myHandle})` : '';
		const prefix = content.endsWith('\n') || content.length === 0 ? '' : '\n';
		const entry = `${prefix}- **${label}**${handlePart}: `;
		const next = content + entry;
		handleContentChange(next);
		requestAnimationFrame(() => {
			const el = bodyRef.current;
			if (!el) return;
			el.focus();
			el.setSelectionRange(next.length, next.length);
			el.scrollTop = el.scrollHeight;
		});
	};

	const applyFormat = (action: FormatAction) => {
		const el = bodyRef.current;
		const start = el?.selectionStart ?? content.length;
		const end = el?.selectionEnd ?? content.length;
		let next = content;
		let anchor = start;
		let focus = end;

		const wrap = (before: string, after: string) => {
			if (start === end) {
				next = content.slice(0, start) + before + after + content.slice(end);
				anchor = focus = start + before.length;
			} else {
				const sel = content.slice(start, end);
				next = content.slice(0, start) + before + sel + after + content.slice(end);
				anchor = start + before.length;
				focus = anchor + sel.length;
			}
		};
		const prefixLine = (prefix: string) => {
			const lineStart = content.lastIndexOf('\n', start - 1) + 1;
			const rawEnd = content.indexOf('\n', start);
			const lineEnd = rawEnd === -1 ? content.length : rawEnd;
			const stripped = content.slice(lineStart, lineEnd).replace(/^#{1,3}\s+/, '');
			const newLine = prefix ? `${prefix}${stripped}` : stripped;
			next = content.slice(0, lineStart) + newLine + content.slice(lineEnd);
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
		handleContentChange(next);
		requestAnimationFrame(() => {
			el?.focus();
			el?.setSelectionRange(anchor, focus);
		});
	};

	const insertChecklist = () => {
		const el = bodyRef.current;
		const start = el?.selectionStart ?? content.length;
		const end = el?.selectionEnd ?? content.length;
		const needsNewline = start > 0 && content[start - 1] !== '\n';
		const prefix = needsNewline ? '\n- [ ] ' : '- [ ] ';
		const next = content.slice(0, start) + prefix + content.slice(end);
		const cursor = start + prefix.length;
		handleContentChange(next);
		requestAnimationFrame(() => {
			el?.focus();
			el?.setSelectionRange(cursor, cursor);
		});
	};

	const handleDelete = async () => {
		if (deleting) return;
		triggerHaptic('medium');
		setDeleting(true);
		setSaveError(null);
		try {
			const res = await deleteSharedNote(note.id);
			if (!res.ok) {
				setSaveError(res.error ?? 'Could not delete shared note.');
				return;
			}
			onDeleted();
		} finally {
			setDeleting(false);
		}
	};

	const finishEditing = () => {
		titleRef.current?.blur();
		bodyRef.current?.blur();
		if (document.activeElement instanceof HTMLElement) {
			document.activeElement.blur();
		}
		setShowFormatToolbar(false);
	};

	const canDelete = !note.isPinned && myHandle.toLowerCase() === note.ownerHandle.toLowerCase();
	const updatedLabel = (() => {
		const d = new Date(note.updatedAt);
		if (Number.isNaN(d.getTime())) return '';
		return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${d.toLocaleTimeString(
			[],
			{ hour: 'numeric', minute: '2-digit' }
		)}`;
	})();

	return (
		<div className="flex flex-col h-full relative bg-white dark:bg-black @xl:bg-white dark:@xl:bg-[#1e1e20] text-black dark:text-white transition-colors">
			{/* Header */}
			<div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 @xl:h-11 @xl:px-5 @xl:py-0 border-b border-gray-100 dark:border-white/10 @xl:border-black/8 dark:@xl:border-white/10 sticky top-0 backdrop-blur-xl z-10 bg-white/90 dark:bg-black/90 @xl:bg-white/90 dark:@xl:bg-[#1e1e20]/90">
				<div className="flex items-center gap-2 min-w-0">
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onBack();
						}}
						className="@xl:hidden relative flex items-center text-[#c98a00] dark:text-ios-yellow font-normal text-[17px] active:opacity-50 transition-opacity after:absolute after:-inset-y-2.5 after:content-['']"
					>
						<ChevronLeft aria-hidden="true" size={22} className="-ml-1.5 mr-0.5" />
						<span>Notes</span>
					</button>
					<div className="hidden @xl:flex items-center gap-2 min-w-0">
						<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#c98a00]/15 text-[#a67200] dark:bg-ios-yellow/15 dark:text-ios-yellow shrink-0">
							{note.isPinned ? (
								<Pin aria-hidden="true" size={11} />
							) : (
								<Users aria-hidden="true" size={11} />
							)}
							<span>Shared</span>
						</span>
						<span className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
							{activeEditors.length > 0
								? `${activeEditors.slice(0, 2).map(h => `@${h}`).join(', ')} editing…`
								: syncState === 'saving'
									? 'Syncing…'
									: syncState === 'error'
										? 'Sync failed'
										: `Live · edited by @${note.updatedByHandle}`}
						</span>
					</div>
				</div>

				<div className="flex items-center gap-2 @xl:gap-1.5 shrink-0">
					{note.id === 'guestbook' && (
						<button
							type="button"
							onClick={appendGuestbookSignature}
							className="relative inline-flex items-center gap-1 px-3 h-8 @xl:px-2.5 @xl:h-7 rounded-full bg-[#c98a00] dark:bg-ios-yellow text-white dark:text-black text-xs @xl:text-[11px] font-semibold hover:opacity-90 active:scale-95 transition-all after:absolute after:-inset-y-1.5 @xl:after:inset-0 after:content-['']"
						>
							<PenLine aria-hidden="true" size={12} />
							<span>Sign</span>
						</button>
					)}
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onCopyToLocal(title || 'Shared Note', content);
							setCopiedLocal(true);
							window.setTimeout(() => setCopiedLocal(false), 1800);
						}}
						aria-label="Save copy to My Notes"
						title="Save copy to My Notes"
						className="relative inline-flex items-center justify-center gap-1 w-9 h-9 @xl:w-auto @xl:px-2 @xl:h-7 rounded-full @xl:rounded-md text-xs text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all after:absolute after:-inset-1 @xl:after:inset-0 after:content-['']"
					>
						{copiedLocal ? (
							<Check aria-hidden="true" className="w-[18px] h-[18px] @xl:w-3.5 @xl:h-3.5 text-ios-green" />
						) : (
							<Copy aria-hidden="true" className="w-[18px] h-[18px] @xl:w-3.5 @xl:h-3.5" />
						)}
						<span className="hidden @2xl:inline">{copiedLocal ? 'Copied' : 'Copy'}</span>
					</button>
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
						<span aria-hidden="true" className="text-[14px] font-medium leading-none tracking-tight">
							Aa
						</span>
					</button>
					{canDelete && (
						<button
							type="button"
							onClick={() => void handleDelete()}
							disabled={deleting}
							aria-label="Delete shared note"
							title="Delete shared note"
							className="hidden @xl:inline-flex items-center justify-center w-7 h-7 rounded-md text-gray-500 dark:text-gray-400 hover:text-ios-red hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all disabled:opacity-40"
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

			{remoteChanged && (
				<div className="shrink-0 mx-4 mt-2 px-3 py-1.5 rounded-lg bg-[#c98a00]/15 text-[#9a6700] dark:text-ios-yellow text-xs flex items-center justify-between gap-2">
					<span>Updated by @{note.updatedByHandle} while you were editing.</span>
					<button
						type="button"
						onClick={applyLatestRemote}
						className="inline-flex items-center gap-1 font-semibold underline shrink-0"
					>
						<RefreshCw aria-hidden="true" size={11} />
						<span>Load latest</span>
					</button>
				</div>
			)}

			{saveError && (
				<div
					role="alert"
					className="shrink-0 mx-4 mt-2 px-3 py-1.5 rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 text-xs"
				>
					{saveError}
				</div>
			)}

			{/* Content */}
			<div
				className={`flex-1 overflow-y-auto px-5 py-4 @xl:px-8 @xl:py-5 flex flex-col ${
					showFormatToolbar ? 'pb-52 @xl:pb-40' : 'pb-24 @xl:pb-6'
				}`}
			>
				<div className="mb-4">
					<span className="text-gray-500 dark:text-gray-400 text-xs font-medium block text-center mb-3">
						{updatedLabel} · by {note.updatedByName} (@{note.updatedByHandle})
					</span>
					<input
						ref={titleRef}
						type="text"
						value={title}
						maxLength={120}
						onChange={e => handleTitleChange(e.target.value)}
						placeholder="Shared Note Title"
						aria-label="Shared note title"
						className="text-ios-title1 @xl:text-[22px] @xl:leading-snug @xl:font-bold @xl:tracking-[-0.015em] mb-2 w-full border-none outline-none placeholder-gray-400 dark:placeholder-gray-600 bg-transparent text-black dark:text-white"
					/>
				</div>

				<textarea
					ref={bodyRef}
					value={content}
					onChange={e => handleContentChange(e.target.value)}
					placeholder="Write together in real time…"
					aria-label="Shared note content"
					className="w-full flex-1 bg-transparent resize-none outline-none text-[16px] @xl:text-[15px] leading-relaxed placeholder-gray-400 dark:placeholder-gray-600 text-gray-800 dark:text-gray-200 min-h-[300px]"
				/>
			</div>

			{showFormatToolbar && (
				<FormatToolbar
					activeStyle={activeStyle}
					activeInline={activeInline}
					onFormat={applyFormat}
					onClose={() => setShowFormatToolbar(false)}
				/>
			)}

			{/* Desktop macOS Live Sync Footer */}
			{!showFormatToolbar && (
				<div className="hidden @xl:flex shrink-0 px-4 py-2 border-t border-black/5 dark:border-white/10 items-center justify-between text-xs text-gray-500 dark:text-gray-400">
					<button
						type="button"
						onClick={insertChecklist}
						aria-label="Insert checklist item"
						className="inline-flex items-center gap-1.5 text-[#c98a00] dark:text-ios-yellow font-medium active:opacity-60"
					>
						<ListChecks aria-hidden="true" size={16} />
						<span>Checklist</span>
					</button>
					<span className="text-[11px] font-mono">
						{activeEditors.length > 0
							? `@${activeEditors[0]} editing`
							: syncState === 'saving'
								? 'Syncing…'
								: 'Live sync active'}
					</span>
				</div>
			)}

			{/* iOS 26/27 Liquid Glass Floating Shared Editor Pill Toolbar */}
			<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-4 pt-1.5 select-none">
				<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full px-6 flex items-center justify-between gap-2">
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							insertChecklist();
						}}
						aria-label="Insert checklist item"
						title="Insert checklist item"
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
					<span className="text-[11px] font-mono text-gray-500 dark:text-gray-400 truncate max-w-[130px]">
						{activeEditors.length > 0
							? `@${activeEditors[0]} editing`
							: syncState === 'saving'
								? 'Syncing…'
								: 'Live sync'}
					</span>
					{canDelete && (
						<button
							type="button"
							onClick={() => void handleDelete()}
							disabled={deleting}
							aria-label="Delete shared note"
							title="Delete shared note"
							className="relative w-9 h-9 flex items-center justify-center rounded-full text-[#c98a00] dark:text-ios-yellow active:scale-95 transition-transform disabled:opacity-40 after:absolute after:-inset-1 after:content-['']"
						>
							<Trash2 aria-hidden="true" size={21} />
						</button>
					)}
				</div>
			</div>
		</div>
	);
}
