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
import { useCloudStore } from '@/stores/cloud';
import { useSettingsStore } from '@/stores/settings';
import type { SharedNoteRecord } from '@/utils/ilmiCloud/protocol';
import { triggerHaptic } from '@/utils/haptic';
import FormatToolbar from './FormatToolbar';
import {
	applyMarkdownFormat,
	insertMarkdownChecklist,
	type BlockStyle,
	type FormatAction,
	type InlineStyle,
} from '../markdownFormat';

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
	const saveSeqRef = useRef(0);
	const activeNoteIdRef = useRef(note.id);
	const pendingDraftRef = useRef<{ noteId: string; title: string; content: string } | null>(null);
	const mountedRef = useRef(true);
	const updateSharedNoteRef = useRef(updateSharedNote);
	updateSharedNoteRef.current = updateSharedNote;
	const lastSyncedAtRef = useRef(note.updatedAt);

	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
		};
	}, []);

	const flushPendingSave = useCallback(() => {
		if (saveTimerRef.current) {
			clearTimeout(saveTimerRef.current);
			saveTimerRef.current = null;
		}
		const pending = pendingDraftRef.current;
		pendingDraftRef.current = null;
		if (!dirtyRef.current || !pending) return;
		saveSeqRef.current += 1;
		void updateSharedNoteRef.current(pending.noteId, pending.title, pending.content);
	}, []);

	// Reset local draft when switching to a different shared note,
	// flushing any pending dirty debounced edits on note switch or unmount.
	useEffect(() => {
		activeNoteIdRef.current = note.id;
		saveSeqRef.current += 1;
		dirtyRef.current = false;
		pendingDraftRef.current = null;
		lastSyncedAtRef.current = note.updatedAt;
		setTitle(note.title);
		setContent(note.content);
		setSyncState('synced');
		setSaveError(null);
		setRemoteChanged(false);
		setActiveStyle('body');
		setActiveInline(null);

		return () => {
			flushPendingSave();
		};
		// Only reset/flush when switching note ID or unmounting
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

	const scheduleSave = useCallback(
		(nextTitle: string, nextContent: string) => {
			const targetNoteId = note.id;
			dirtyRef.current = true;
			pendingDraftRef.current = {
				noteId: targetNoteId,
				title: nextTitle,
				content: nextContent,
			};
			const seq = ++saveSeqRef.current;
			setSyncState('saving');
			setSaveError(null);
			broadcastSharedNoteEditing(targetNoteId);
			if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
			saveTimerRef.current = setTimeout(() => {
				saveTimerRef.current = null;
				pendingDraftRef.current = null;
				void (async () => {
					const res = await updateSharedNote(targetNoteId, nextTitle, nextContent);
					if (
						!mountedRef.current ||
						activeNoteIdRef.current !== targetNoteId ||
						saveSeqRef.current !== seq
					) {
						return;
					}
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
		saveSeqRef.current += 1;
		pendingDraftRef.current = null;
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
		const result = applyMarkdownFormat(content, start, end, action);
		if (result.inlineStyle) {
			const style = result.inlineStyle;
			setActiveInline(prev => (prev === style ? null : style));
		}
		if (result.blockStyle) {
			setActiveStyle(result.blockStyle);
		}
		handleContentChange(result.content);
		requestAnimationFrame(() => {
			el?.focus();
			el?.setSelectionRange(result.selectionStart, result.selectionEnd);
		});
	};

	const insertChecklist = () => {
		const el = bodyRef.current;
		const start = el?.selectionStart ?? content.length;
		const end = el?.selectionEnd ?? content.length;
		const result = insertMarkdownChecklist(content, start, end);
		handleContentChange(result.content);
		requestAnimationFrame(() => {
			el?.focus();
			el?.setSelectionRange(result.selectionStart, result.selectionEnd);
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
			if (saveTimerRef.current) {
				clearTimeout(saveTimerRef.current);
				saveTimerRef.current = null;
			}
			saveSeqRef.current += 1;
			pendingDraftRef.current = null;
			dirtyRef.current = false;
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
		onBack();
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
						className="@xl:hidden ios-glass-pill inline-flex items-center gap-0.5 h-[36px] pl-2 pr-3.5 rounded-full text-[15px] leading-none font-semibold text-[#c98a00] dark:text-ios-yellow active:scale-95 transition-transform"
					>
						<ChevronLeft aria-hidden="true" size={18} strokeWidth={2.4} className="-ml-0.5" />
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
								? `${activeEditors
										.slice(0, 2)
										.map(h => `@${h}`)
										.join(', ')} editing…`
								: syncState === 'error'
									? 'Sync failed'
									: `Edited by @${note.updatedByHandle}`}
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
							<Check
								aria-hidden="true"
								className="w-[18px] h-[18px] @xl:w-3.5 @xl:h-3.5 text-ios-green"
							/>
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
						<span
							aria-hidden="true"
							className="text-[14px] font-medium leading-none tracking-tight"
						>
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
					{activeEditors.length > 0 && (
						<span className="text-[11px] text-gray-500 dark:text-gray-400">
							@{activeEditors[0]} editing
						</span>
					)}
				</div>
			)}

			{/* Liquid Glass Floating Shared Editor Pill Toolbar */}
			<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-1.5 select-none">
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
					{activeEditors.length > 0 && (
						<span className="text-[11px] text-gray-500 dark:text-gray-400 truncate max-w-[130px]">
							@{activeEditors[0]} editing
						</span>
					)}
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
