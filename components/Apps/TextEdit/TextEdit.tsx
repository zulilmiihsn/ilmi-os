'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	AlertCircle,
	Check,
	FilePlus,
	FileText,
	Minus,
	PanelLeft,
	Plus,
	Save,
	X,
} from 'lucide-react';
import {
	createFile,
	getBreadcrumbs,
	getItemsInFolder,
	loadFileSystem,
	subscribeFileSystemChanged,
	updateFileContent,
	type FileItem,
} from '@/utils/fileSystem';
import {
	consumePendingTextEditFile,
	getDocumentStats,
	getEditableTextFiles,
	makeUniqueFilename,
	normalizeDocumentFilename,
	subscribeTextEditOpen,
} from './textEditBridge';

const DEFAULT_FONT_SIZE = 14;
const MIN_FONT_SIZE = 11;
const MAX_FONT_SIZE = 28;
const DOCUMENTS_FOLDER_ID = 'folder-documents';
const WELCOME_FILE_ID = 'file-welcome';

type FontFamily = 'sans' | 'mono';

interface TextEditSnapshot {
	files: FileItem[];
	folderLabels: Map<string, string>;
}

function readTextEditSnapshot(): TextEditSnapshot {
	const fs = loadFileSystem();
	const files = getEditableTextFiles(fs.items);
	const folderLabels = new Map<string, string>();

	for (const file of files) {
		if (!file.parentId) {
			folderLabels.set(file.id, 'Home');
			continue;
		}
		const crumbs = getBreadcrumbs(file.parentId);
		const lastCrumb = crumbs[crumbs.length - 1];
		folderLabels.set(file.id, lastCrumb ? lastCrumb.name : 'Home');
	}

	return { files, folderLabels };
}

function resolveDefaultFileId(files: readonly FileItem[]): string | null {
	const welcome = files.find(file => file.id === WELCOME_FILE_ID);
	if (welcome) return welcome.id;
	return files[0]?.id ?? null;
}

function resolveDocumentsFolderId(): string | null {
	const fs = loadFileSystem();
	const docsFolder = fs.items.find(
		item => item.id === DOCUMENTS_FOLDER_ID && item.type === 'folder'
	);
	return docsFolder ? docsFolder.id : null;
}

export default function TextEdit() {
	const [mounted, setMounted] = useState(false);
	const [files, setFiles] = useState<FileItem[]>([]);
	const [folderLabels, setFolderLabels] = useState<Map<string, string>>(() => new Map());
	const [activeFileId, setActiveFileId] = useState<string | null>(null);
	const [draftsByFileId, setDraftsByFileId] = useState<Record<string, string>>({});
	const [sidebarToggled, setSidebarToggled] = useState(false);
	const [isWideContainer, setIsWideContainer] = useState(true);
	const [fontFamily, setFontFamily] = useState<FontFamily>('sans');
	const [fontSize, setFontSize] = useState<number>(DEFAULT_FONT_SIZE);
	const [errorBanner, setErrorBanner] = useState<string | null>(null);
	const [justSaved, setJustSaved] = useState(false);
	const [tabCaptureDisabled, setTabCaptureDisabled] = useState(false);

	// Inline new document creation bar state
	const [isCreatingFile, setIsCreatingFile] = useState(false);
	const [newFileName, setNewFileName] = useState('');
	const [createError, setCreateError] = useState<string | null>(null);

	const containerRef = useRef<HTMLDivElement | null>(null);
	const textareaRef = useRef<HTMLTextAreaElement | null>(null);
	const newFileInputRef = useRef<HTMLInputElement | null>(null);
	const saveFlashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const refreshFromFileSystem = useCallback((preferredFileId?: string | null) => {
		const snapshot = readTextEditSnapshot();
		setFiles(snapshot.files);
		setFolderLabels(snapshot.folderLabels);

		setActiveFileId(currentId => {
			if (preferredFileId && snapshot.files.some(file => file.id === preferredFileId)) {
				return preferredFileId;
			}
			if (currentId && snapshot.files.some(file => file.id === currentId)) {
				return currentId;
			}
			return resolveDefaultFileId(snapshot.files);
		});
	}, []);

	// Initial hydration + pending Finder file open + live FS/bridge subscriptions
	useEffect(() => {
		setMounted(true);
		const pendingId = consumePendingTextEditFile();
		refreshFromFileSystem(pendingId);

		const stopFsSync = subscribeFileSystemChanged(() => {
			refreshFromFileSystem();
		});

		const stopBridge = subscribeTextEditOpen(requestedFileId => {
			// Clear pending slot so a future remount does not replay this open request
			consumePendingTextEditFile();
			refreshFromFileSystem(requestedFileId);
			setErrorBanner(null);
		});

		return () => {
			stopFsSync();
			stopBridge();
			if (saveFlashTimeoutRef.current !== null) {
				clearTimeout(saveFlashTimeoutRef.current);
			}
		};
	}, [refreshFromFileSystem]);

	// Track whether the container is at/above Tailwind @xl (36rem = 576px)
	// so aria-pressed always matches actual sidebar visibility.
	useEffect(() => {
		if (!mounted) return;
		const el = containerRef.current;
		if (!el) return;
		const syncWidth = (width: number) => {
			setIsWideContainer(width >= 576);
		};
		syncWidth(el.getBoundingClientRect().width);
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(entries => {
			const entry = entries[0];
			if (entry) {
				syncWidth(entry.contentRect.width);
			}
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, [mounted]);

	const isSidebarVisible = isWideContainer ? !sidebarToggled : sidebarToggled;

	// Close narrow mobile sidebar drawer on Escape
	useEffect(() => {
		if (isWideContainer || !sidebarToggled || isCreatingFile) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				setSidebarToggled(false);
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [isWideContainer, sidebarToggled, isCreatingFile]);

	// Focus inline filename input when opening the new-document bar
	useEffect(() => {
		if (isCreatingFile) {
			newFileInputRef.current?.focus();
			newFileInputRef.current?.select();
		}
	}, [isCreatingFile]);

	const activeFile = useMemo(
		() => files.find(file => file.id === activeFileId) ?? null,
		[files, activeFileId]
	);

	const persistedContent = activeFile?.content ?? '';
	const hasUnsavedDraft =
		activeFile !== null && Object.prototype.hasOwnProperty.call(draftsByFileId, activeFile.id);
	const currentDraft =
		activeFile !== null && hasUnsavedDraft
			? (draftsByFileId[activeFile.id] ?? persistedContent)
			: persistedContent;
	const isDirty = activeFile !== null && currentDraft !== persistedContent;

	const stats = useMemo(() => getDocumentStats(currentDraft), [currentDraft]);

	const handleSelectFile = useCallback((fileId: string) => {
		setActiveFileId(fileId);
		setErrorBanner(null);
		setJustSaved(false);
	}, []);

	const handleContentChange = useCallback(
		(nextValue: string) => {
			if (!activeFile) return;
			setErrorBanner(null);
			setJustSaved(false);

			setDraftsByFileId(prev => {
				if (nextValue === (activeFile.content ?? '')) {
					if (!Object.prototype.hasOwnProperty.call(prev, activeFile.id)) {
						return prev;
					}
					const next = { ...prev };
					delete next[activeFile.id];
					return next;
				}
				return { ...prev, [activeFile.id]: nextValue };
			});
		},
		[activeFile]
	);

	const handleSave = useCallback(() => {
		if (!activeFile) return;

		const saved = updateFileContent(activeFile.id, currentDraft);
		if (!saved) {
			setErrorBanner(
				`Could not save "${activeFile.name}". Browser storage may be full or unavailable — your unsaved draft is preserved.`
			);
			setJustSaved(false);
			return;
		}

		setErrorBanner(null);
		setDraftsByFileId(prev => {
			if (!Object.prototype.hasOwnProperty.call(prev, activeFile.id)) {
				return prev;
			}
			const next = { ...prev };
			delete next[activeFile.id];
			return next;
		});
		refreshFromFileSystem(activeFile.id);

		setJustSaved(true);
		if (saveFlashTimeoutRef.current !== null) {
			clearTimeout(saveFlashTimeoutRef.current);
		}
		saveFlashTimeoutRef.current = setTimeout(() => {
			setJustSaved(false);
		}, 2000);
	}, [activeFile, currentDraft, refreshFromFileSystem]);

	const handleOpenNewFileBar = useCallback(() => {
		setIsCreatingFile(true);
		setNewFileName('Untitled.txt');
		setCreateError(null);
	}, []);

	const handleCancelNewFile = useCallback(() => {
		setIsCreatingFile(false);
		setNewFileName('');
		setCreateError(null);
	}, []);

	const handleCreateFileSubmit = useCallback(
		(event: React.FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			const normalized = normalizeDocumentFilename(newFileName);
			if (!normalized) {
				setCreateError('Enter a valid file name.');
				return;
			}

			const targetFolderId = resolveDocumentsFolderId();
			const siblingNames = getItemsInFolder(targetFolderId).map(item => item.name);
			const uniqueName = makeUniqueFilename(normalized, siblingNames);

			const created = createFile(uniqueName, targetFolderId, '');
			if (!created) {
				setCreateError(`Could not create "${uniqueName}". Storage may be unavailable or full.`);
				return;
			}

			setIsCreatingFile(false);
			setNewFileName('');
			setCreateError(null);
			setErrorBanner(null);
			setJustSaved(false);
			refreshFromFileSystem(created.id);

			requestAnimationFrame(() => {
				textareaRef.current?.focus();
			});
		},
		[newFileName, refreshFromFileSystem]
	);

	const handleContainerKeyDown = useCallback(
		(event: React.KeyboardEvent<HTMLDivElement>) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
				event.preventDefault();
				handleSave();
			}
		},
		[handleSave]
	);

	const handleTextareaKeyDown = useCallback(
		(event: React.KeyboardEvent<HTMLTextAreaElement>) => {
			if (event.key === 'Escape') {
				if (!isWideContainer && sidebarToggled) {
					event.preventDefault();
					event.stopPropagation();
					setSidebarToggled(false);
					return;
				}
				if (!tabCaptureDisabled) {
					event.preventDefault();
					event.stopPropagation();
					setTabCaptureDisabled(true);
				}
				return;
			}

			if (
				event.key !== 'Tab' ||
				tabCaptureDisabled ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey ||
				!activeFile
			) {
				if (tabCaptureDisabled && event.key !== 'Tab' && event.key !== 'Shift') {
					setTabCaptureDisabled(false);
				}
				return;
			}

			event.preventDefault();
			const target = event.currentTarget;
			const selectionStart = target.selectionStart;
			const selectionEnd = target.selectionEnd;

			if (event.shiftKey) {
				// Outdent the current line by one leading tab or up to 2 spaces
				const lineStart = currentDraft.lastIndexOf('\n', selectionStart - 1) + 1;
				const linePrefix = currentDraft.slice(lineStart, selectionStart);
				let removeCount = 0;
				if (currentDraft[lineStart] === '\t') {
					removeCount = 1;
				} else if (currentDraft.slice(lineStart, lineStart + 2) === '  ') {
					removeCount = 2;
				} else if (currentDraft[lineStart] === ' ') {
					removeCount = 1;
				}

				if (removeCount === 0) return;

				const nextValue =
					currentDraft.slice(0, lineStart) + currentDraft.slice(lineStart + removeCount);
				const nextStart =
					linePrefix.length > 0
						? Math.max(lineStart, selectionStart - removeCount)
						: selectionStart;
				const nextEnd = Math.max(nextStart, selectionEnd - removeCount);
				handleContentChange(nextValue);

				requestAnimationFrame(() => {
					textareaRef.current?.setSelectionRange(nextStart, nextEnd);
				});
				return;
			}

			const nextValue =
				currentDraft.slice(0, selectionStart) + '\t' + currentDraft.slice(selectionEnd);
			const nextCursor = selectionStart + 1;
			handleContentChange(nextValue);

			requestAnimationFrame(() => {
				textareaRef.current?.setSelectionRange(nextCursor, nextCursor);
			});
		},
		[
			activeFile,
			currentDraft,
			handleContentChange,
			isWideContainer,
			sidebarToggled,
			tabCaptureDisabled,
		]
	);

	const decreaseFontSize = useCallback(() => {
		setFontSize(size => Math.max(MIN_FONT_SIZE, size - 1));
	}, []);

	const increaseFontSize = useCallback(() => {
		setFontSize(size => Math.min(MAX_FONT_SIZE, size + 1));
	}, []);

	if (!mounted) return null;

	return (
		<div
			ref={containerRef}
			className="textedit-app @container relative flex flex-col w-full h-full overflow-hidden font-sans bg-white dark:bg-[#1e1e20] text-[#1d1d1f] dark:text-[#f5f5f7]"
			onKeyDown={handleContainerKeyDown}
		>
			{/* macOS Toolbar */}
			<header className="h-[44px] shrink-0 border-b border-black/10 dark:border-white/10 bg-[#f6f6f6] dark:bg-[#262628] px-2.5 flex items-center justify-between gap-2 select-none">
				{/* Left: Sidebar Toggle + Document Dropdown + New */}
				<div className="flex items-center gap-1.5 min-w-0 shrink-0">
					<button
						type="button"
						onClick={() => setSidebarToggled(prev => !prev)}
						aria-label="Toggle document sidebar"
						aria-pressed={isSidebarVisible}
						title="Toggle document sidebar"
						className="h-7 w-7 rounded-md flex items-center justify-center text-[#3a3a3c] dark:text-[#d1d1d6] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] active:scale-[0.98] transition-all"
					>
						<PanelLeft className="w-4 h-4" aria-hidden="true" />
					</button>

					<label className="sr-only" htmlFor="textedit-doc-select">
						Select document
					</label>
					<select
						id="textedit-doc-select"
						value={activeFile?.id ?? ''}
						onChange={event => {
							if (event.target.value) {
								handleSelectFile(event.target.value);
							}
						}}
						disabled={files.length === 0}
						aria-label="Select document"
						className="h-7 max-w-[130px] @lg:max-w-[160px] rounded-md px-2 text-xs bg-white dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-[#f5f5f7] border border-black/10 dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-[#007aff]/50 disabled:opacity-50"
					>
						{files.length === 0 ? (
							<option value="">No documents</option>
						) : (
							files.map(file => (
								<option key={file.id} value={file.id}>
									{file.name}
								</option>
							))
						)}
					</select>

					<button
						type="button"
						onClick={handleOpenNewFileBar}
						className="h-7 px-2 rounded-md inline-flex items-center gap-1 text-xs font-medium bg-white dark:bg-white/[0.08] text-[#1d1d1f] dark:text-[#f5f5f7] border border-black/10 dark:border-white/12 hover:bg-black/[0.04] dark:hover:bg-white/[0.14] active:scale-[0.98] transition-all"
					>
						<FilePlus className="w-3.5 h-3.5" aria-hidden="true" />
						<span className="hidden @sm:inline">New</span>
					</button>
				</div>

				{/* Center: Active Filename + Edited indicator */}
				<div className="hidden @md:flex items-center justify-center gap-1.5 min-w-0 flex-1 px-2">
					<span className="text-[13px] font-medium truncate text-[#1d1d1f] dark:text-[#f5f5f7]">
						{activeFile ? activeFile.name : 'No Document'}
					</span>
					{isDirty && (
						<span
							className="inline-flex items-center gap-1 text-[11px] text-[#6e6e73] dark:text-[#98989d] shrink-0"
							title="Unsaved changes"
						>
							<span className="w-1.5 h-1.5 rounded-full bg-[#ff9f0a]" aria-hidden="true" />
							<span className="hidden @lg:inline">Edited</span>
						</span>
					)}
				</div>

				{/* Right: Font Family + Font Size + Save */}
				<div className="flex items-center gap-1.5 shrink-0">
					<div
						role="group"
						aria-label="Font family"
						className="inline-flex items-center h-7 rounded-md p-0.5 bg-black/[0.06] dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08]"
					>
						<button
							type="button"
							onClick={() => setFontFamily('sans')}
							aria-pressed={fontFamily === 'sans'}
							className={`h-6 px-2 rounded-[5px] text-[11px] font-medium transition-colors ${
								fontFamily === 'sans'
									? 'bg-white dark:bg-[#3a3a3c] text-[#1d1d1f] dark:text-white shadow-xs'
									: 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-white'
							}`}
						>
							Sans
						</button>
						<button
							type="button"
							onClick={() => setFontFamily('mono')}
							aria-pressed={fontFamily === 'mono'}
							className={`h-6 px-2 rounded-[5px] text-[11px] font-mono font-medium transition-colors ${
								fontFamily === 'mono'
									? 'bg-white dark:bg-[#3a3a3c] text-[#1d1d1f] dark:text-white shadow-xs'
									: 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-white'
							}`}
						>
							Mono
						</button>
					</div>

					<div
						role="group"
						aria-label="Font size"
						className="hidden @lg:inline-flex items-center h-7 rounded-md bg-white dark:bg-white/[0.08] border border-black/10 dark:border-white/12 overflow-hidden"
					>
						<button
							type="button"
							onClick={decreaseFontSize}
							disabled={fontSize <= MIN_FONT_SIZE}
							aria-label="Decrease font size"
							className="h-full px-1.5 flex items-center justify-center text-[#3a3a3c] dark:text-[#d1d1d6] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] disabled:opacity-40 transition-colors"
						>
							<Minus className="w-3 h-3" aria-hidden="true" />
						</button>
						<span className="px-1.5 text-[11px] tabular-nums text-[#3a3a3c] dark:text-[#d1d1d6] border-x border-black/[0.08] dark:border-white/10">
							{fontSize}px
						</span>
						<button
							type="button"
							onClick={increaseFontSize}
							disabled={fontSize >= MAX_FONT_SIZE}
							aria-label="Increase font size"
							className="h-full px-1.5 flex items-center justify-center text-[#3a3a3c] dark:text-[#d1d1d6] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] disabled:opacity-40 transition-colors"
						>
							<Plus className="w-3 h-3" aria-hidden="true" />
						</button>
					</div>

					<button
						type="button"
						onClick={handleSave}
						disabled={!activeFile}
						title="Save document (Cmd+S)"
						className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium active:scale-[0.98] transition-all disabled:opacity-40 ${
							isDirty
								? 'bg-[#007aff] text-white hover:bg-[#0066d6] shadow-xs'
								: 'bg-white dark:bg-white/[0.08] text-[#1d1d1f] dark:text-[#f5f5f7] border border-black/10 dark:border-white/12 hover:bg-black/[0.04] dark:hover:bg-white/[0.14]'
						}`}
					>
						<Save className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Save</span>
						<span className="hidden @xl:inline text-[10px] opacity-75">⌘S</span>
					</button>
				</div>
			</header>

			{/* Inline New Document Bar */}
			{isCreatingFile && (
				<form
					onSubmit={handleCreateFileSubmit}
					onKeyDown={event => {
						if (event.key === 'Escape') {
							event.preventDefault();
							event.stopPropagation();
							handleCancelNewFile();
						}
					}}
					className="shrink-0 border-b border-black/10 dark:border-white/10 bg-[#ededf0] dark:bg-[#222224] px-3 py-2 flex flex-wrap items-center gap-2"
				>
					<label
						htmlFor="textedit-new-filename"
						className="text-xs font-medium text-[#3a3a3c] dark:text-[#d1d1d6]"
					>
						New file in Documents:
					</label>
					<input
						ref={newFileInputRef}
						id="textedit-new-filename"
						type="text"
						value={newFileName}
						onChange={event => {
							setNewFileName(event.target.value);
							setCreateError(null);
						}}
						placeholder="Untitled.txt"
						className="h-7 flex-1 min-w-[160px] max-w-[260px] rounded-md px-2.5 text-xs bg-white dark:bg-[#1c1c1e] text-[#1d1d1f] dark:text-[#f5f5f7] border border-black/15 dark:border-white/15 focus:outline-none focus:ring-2 focus:ring-[#007aff]/60"
					/>
					<button
						type="submit"
						className="h-7 px-3 rounded-md text-xs font-medium bg-[#007aff] text-white hover:bg-[#0066d6] active:scale-[0.98] transition-all"
					>
						Create
					</button>
					<button
						type="button"
						onClick={handleCancelNewFile}
						className="h-7 px-2.5 rounded-md text-xs font-medium text-[#6e6e73] dark:text-[#a1a1a6] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
					>
						Cancel
					</button>
					{createError && (
						<span role="alert" className="text-xs text-red-600 dark:text-red-400">
							{createError}
						</span>
					)}
				</form>
			)}

			{/* Observable Persistence Error Banner */}
			{errorBanner && (
				<div
					role="alert"
					className="shrink-0 px-3 py-2 border-b border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-300 text-xs flex items-center justify-between gap-2"
				>
					<div className="flex items-center gap-2 min-w-0">
						<AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
						<span className="truncate">{errorBanner}</span>
					</div>
					<button
						type="button"
						onClick={() => setErrorBanner(null)}
						aria-label="Dismiss error"
						className="p-0.5 rounded hover:bg-red-500/15 transition-colors shrink-0"
					>
						<X className="w-3.5 h-3.5" aria-hidden="true" />
					</button>
				</div>
			)}

			{/* Main Split Workspace: Document Drawer + Editor */}
			<div className="relative flex-1 flex min-h-0 overflow-hidden">
				{/* Narrow-window backdrop when drawer is open */}
				{sidebarToggled && (
					<button
						type="button"
						aria-label="Close document sidebar"
						onClick={() => setSidebarToggled(false)}
						className="absolute inset-0 z-10 bg-black/25 @xl:hidden"
					/>
				)}

				{/* Left Document Drawer */}
				<aside
					aria-label="Documents"
					className={`${
						sidebarToggled
							? 'flex absolute inset-y-0 left-0 z-20 shadow-xl @xl:hidden'
							: 'hidden @xl:flex'
					} w-[210px] shrink-0 flex-col border-r border-black/10 dark:border-white/10 bg-[#f5f5f7] dark:bg-[#161618] overflow-hidden select-none`}
				>
					<div className="px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.06] flex items-center justify-between">
						<span className="text-[11px] font-semibold uppercase tracking-wider text-[#6e6e73] dark:text-[#8e8e93]">
							Documents
						</span>
						<span className="text-[11px] tabular-nums text-[#8e8e93] dark:text-[#636366]">
							{files.length}
						</span>
					</div>

					<div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
						{files.length === 0 ? (
							<div className="px-2.5 py-6 text-center">
								<p className="text-xs text-[#6e6e73] dark:text-[#8e8e93] mb-2.5">
									No text files found.
								</p>
								<button
									type="button"
									onClick={handleOpenNewFileBar}
									className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#007aff] text-white hover:bg-[#0066d6] active:scale-[0.98] transition-all"
								>
									New Document
								</button>
							</div>
						) : (
							files.map(file => {
								const isSelected = file.id === activeFile?.id;
								const fileDraft = draftsByFileId[file.id];
								const fileDirty = fileDraft !== undefined && fileDraft !== (file.content ?? '');
								const folderName = folderLabels.get(file.id) ?? 'Home';

								return (
									<button
										key={file.id}
										type="button"
										onClick={() => {
											handleSelectFile(file.id);
											if (sidebarToggled) {
												setSidebarToggled(false);
											}
										}}
										aria-current={isSelected ? 'true' : undefined}
										className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start gap-2 transition-colors ${
											isSelected
												? 'bg-[#007aff] text-white'
												: 'text-[#1d1d1f] dark:text-[#e5e5ea] hover:bg-black/[0.05] dark:hover:bg-white/[0.06]'
										}`}
									>
										<FileText
											className={`w-4 h-4 mt-0.5 shrink-0 ${
												isSelected ? 'text-white/90' : 'text-[#6e6e73] dark:text-[#8e8e93]'
											}`}
											aria-hidden="true"
										/>
										<div className="min-w-0 flex-1">
											<div className="flex items-center gap-1.5">
												<span className="text-xs font-medium truncate">{file.name}</span>
												{fileDirty && (
													<span
														className={`w-1.5 h-1.5 rounded-full shrink-0 ${
															isSelected ? 'bg-white' : 'bg-[#ff9f0a]'
														}`}
														aria-label="Unsaved changes"
													/>
												)}
											</div>
											<div
												className={`text-[10px] truncate mt-0.5 ${
													isSelected ? 'text-white/75' : 'text-[#6e6e73] dark:text-[#8e8e93]'
												}`}
											>
												{folderName}
											</div>
										</div>
									</button>
								);
							})
						)}
					</div>
				</aside>

				{/* Main Editor Surface */}
				<main className="flex-1 min-w-0 flex flex-col bg-white dark:bg-[#1e1e20] overflow-hidden">
					{activeFile ? (
						<div className="flex-1 min-h-0 w-full overflow-y-auto">
							<div className="max-w-[760px] mx-auto w-full min-h-full flex flex-col px-6 @md:px-8 py-6">
								<textarea
									ref={textareaRef}
									aria-label={`Document editor for ${activeFile.name}`}
									value={currentDraft}
									onChange={event => handleContentChange(event.target.value)}
									onKeyDown={handleTextareaKeyDown}
									onBlur={() => setTabCaptureDisabled(false)}
									spellCheck={fontFamily === 'sans'}
									placeholder="Start writing..."
									style={{
										fontSize: `${fontSize}px`,
										tabSize: 4,
									}}
									className={`flex-1 w-full min-h-[320px] resize-none bg-transparent text-[#1d1d1f] dark:text-[#f5f5f7] placeholder:text-[#8e8e93] dark:placeholder:text-[#636366] leading-relaxed focus:outline-none ${
										fontFamily === 'mono' ? 'font-mono' : 'font-sans'
									}`}
								/>
							</div>
						</div>
					) : (
						<div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
							<FileText
								className="w-10 h-10 text-[#c7c7cc] dark:text-[#48484a] mb-3"
								aria-hidden="true"
							/>
							<p className="text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
								No Document Selected
							</p>
							<p className="text-xs text-[#6e6e73] dark:text-[#8e8e93] mt-1 mb-4 max-w-[260px]">
								Create a new document in Documents or pick a text file from the sidebar.
							</p>
							<button
								type="button"
								onClick={handleOpenNewFileBar}
								className="h-8 px-3.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium bg-[#007aff] text-white hover:bg-[#0066d6] active:scale-[0.98] transition-all"
							>
								<FilePlus className="w-3.5 h-3.5" aria-hidden="true" />
								<span>New Document</span>
							</button>
						</div>
					)}
				</main>
			</div>

			{/* Bottom Status Bar */}
			<footer className="shrink-0 border-t border-black/10 dark:border-white/10 bg-[#f6f6f6] dark:bg-[#262628] px-3 pb-safe @xl:pb-0 text-[11px] text-[#6e6e73] dark:text-[#98989d] select-none">
				<div className="h-[26px] flex items-center justify-between gap-3">
					<div className="flex items-center gap-3 tabular-nums">
						<span>Words: {stats.words}</span>
						<span>Characters: {stats.characters}</span>
						<span>Lines: {stats.lines}</span>
					</div>

					<div className="flex items-center gap-1.5 shrink-0">
						{tabCaptureDisabled && (
							<span className="text-[10px] text-[#007aff] dark:text-[#0a84ff] mr-1">
								Tab moves focus
							</span>
						)}
						{activeFile ? (
							isDirty ? (
								<>
									<span className="w-1.5 h-1.5 rounded-full bg-[#ff9f0a]" aria-hidden="true" />
									<span>Unsaved changes</span>
								</>
							) : (
								<>
									<Check
										className={`w-3 h-3 ${
											justSaved
												? 'text-emerald-600 dark:text-emerald-400'
												: 'text-[#8e8e93] dark:text-[#636366]'
										}`}
										aria-hidden="true"
									/>
									<span>Saved</span>
								</>
							)
						) : (
							<span>Ready</span>
						)}
					</div>
				</div>
			</footer>
		</div>
	);
}
