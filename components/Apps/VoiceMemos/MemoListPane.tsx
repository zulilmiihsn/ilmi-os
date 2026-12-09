'use client';

import type { ReactNode, RefObject } from 'react';
import {
	AudioLines,
	Check,
	ChevronLeft,
	ChevronRight,
	Copy,
	Heart,
	Mic,
	MoreHorizontal,
	Pencil,
	Search,
	Trash2,
	X,
} from 'lucide-react';
import { formatMemoDate, formatMemoDuration, type VoiceMemo } from './memosStorage';
import { WaveformScrubber } from './WaveformScrubbers';
import { TransportControls } from './TransportControls';

export type MobileView = 'list' | 'folders';
export type FolderKey = 'all' | 'favorites' | 'deleted';

interface MemoListPaneProps {
	darkMode: boolean;
	mobileView: MobileView;
	activeFolder: FolderKey;
	folderTitle: string;
	searchQuery: string;
	onSearchQueryChange: (value: string) => void;
	allMemosCount: number;
	favoriteMemosCount: number;
	deletedMemosCount: number;
	folderMemosCount: number;
	filteredMemos: VoiceMemo[];
	selectedMemoId: string | null;
	favoriteIds: Set<string>;
	isEditingList: boolean;
	checkedIds: Set<string>;
	isRecordingActive: boolean;
	renamingId: string | null;
	renameTarget: 'list' | 'detail';
	renameDraft: string;
	renameInputRef: RefObject<HTMLInputElement>;
	onRenameDraftChange: (value: string) => void;
	onCommitRename: () => void;
	onCancelRename: () => void;
	menuOpenForId: string | null;
	menuContainerRef: RefObject<HTMLDivElement>;
	menuTriggerRef: RefObject<HTMLButtonElement>;
	onToggleMenuForId: (memoId: string) => void;
	optionsOpenForId: string | null;
	onToggleOptionsForId: (memoId: string) => void;
	playingId: string | null;
	isPlaying: boolean;
	playheadSec: number;
	playbackRate: number;
	copiedMemoId: string | null;
	banners: ReactNode;
	mobileDock: ReactNode;
	onOpenFoldersView: () => void;
	onOpenFolder: (folder: FolderKey) => void;
	onToggleEditMode: () => void;
	onSelectMemo: (id: string) => void;
	onStartRename: (memo: VoiceMemo) => void;
	onDuplicateMemo: (memo: VoiceMemo) => void;
	onToggleFavorite: (id: string) => void;
	onCopyInfo: (memo: VoiceMemo) => void;
	onSeek: (memo: VoiceMemo, sec: number) => void;
	onSkip: (memo: VoiceMemo, deltaSec: number) => void;
	onTogglePlay: (memo: VoiceMemo) => void;
	onDeleteSingle: (id: string) => void;
	onChangePlaybackRate: (rate: number) => void;
	onRestoreMemo: (id: string) => void;
	onEraseDeletedMemo: (id: string) => void;
	onToggleSelectAll: () => void;
	onDeleteChecked: () => void;
}

const DESKTOP_FOLDERS: { key: FolderKey; label: string }[] = [
	{ key: 'all', label: 'All' },
	{ key: 'favorites', label: 'Favorites' },
	{ key: 'deleted', label: 'Deleted' },
];

export function MemoListPane({
	darkMode,
	mobileView,
	activeFolder,
	folderTitle,
	searchQuery,
	onSearchQueryChange,
	allMemosCount,
	favoriteMemosCount,
	deletedMemosCount,
	folderMemosCount,
	filteredMemos,
	selectedMemoId,
	favoriteIds,
	isEditingList,
	checkedIds,
	isRecordingActive,
	renamingId,
	renameTarget,
	renameDraft,
	renameInputRef,
	onRenameDraftChange,
	onCommitRename,
	onCancelRename,
	menuOpenForId,
	menuContainerRef,
	menuTriggerRef,
	onToggleMenuForId,
	optionsOpenForId,
	onToggleOptionsForId,
	playingId,
	isPlaying,
	playheadSec,
	playbackRate,
	copiedMemoId,
	banners,
	mobileDock,
	onOpenFoldersView,
	onOpenFolder,
	onToggleEditMode,
	onSelectMemo,
	onStartRename,
	onDuplicateMemo,
	onToggleFavorite,
	onCopyInfo,
	onSeek,
	onSkip,
	onTogglePlay,
	onDeleteSingle,
	onChangePlaybackRate,
	onRestoreMemo,
	onEraseDeletedMemo,
	onToggleSelectAll,
	onDeleteChecked,
}: MemoListPaneProps) {
	const folderCount = (folder: FolderKey) => {
		if (folder === 'favorites') return favoriteMemosCount;
		if (folder === 'deleted') return deletedMemosCount;
		return allMemosCount;
	};

	const renderListRows = () => {
		if (filteredMemos.length === 0) {
			const emptyTitle =
				searchQuery.trim().length > 0
					? 'No Matching Recordings'
					: activeFolder === 'favorites'
						? 'No Favorites'
						: activeFolder === 'deleted'
							? 'No Recently Deleted Recordings'
							: 'No Recordings';
			const emptyHint =
				searchQuery.trim().length > 0
					? 'Try a different title in search.'
					: activeFolder === 'favorites'
						? 'Mark a recording as Favorite from its actions menu. Favorites reset on reload.'
						: activeFolder === 'deleted'
							? 'Recordings you delete during this session appear here.'
							: 'Tap the red Record button below to capture a voice memo.';

			return (
				<div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center">
					<div className="w-12 h-12 rounded-2xl bg-black/5 dark:bg-white/8 flex items-center justify-center mb-3 text-[#8e8e93]">
						{activeFolder === 'favorites' ? (
							<Heart className="w-6 h-6" aria-hidden="true" />
						) : activeFolder === 'deleted' ? (
							<Trash2 className="w-6 h-6" aria-hidden="true" />
						) : (
							<Mic className="w-6 h-6" aria-hidden="true" />
						)}
					</div>
					<p className="text-ios-headline text-black dark:text-white">{emptyTitle}</p>
					<p className="mt-1 text-ios-subhead text-[#8e8e93] max-w-[240px]">{emptyHint}</p>
				</div>
			);
		}

		return (
			<ul className="divide-y divide-black/10 dark:divide-white/12">
				{filteredMemos.map(memo => {
					const isSelected = selectedMemoId === memo.id;
					const isChecked = checkedIds.has(memo.id);
					const isRenamingThis = renamingId === memo.id && renameTarget === 'list';
					const isMenuOpen = menuOpenForId === memo.id;
					const isFavorite = favoriteIds.has(memo.id);
					const activeCurrentSec = playingId === memo.id ? playheadSec : 0;
					const isExpandedMobile = isSelected && !isEditingList && activeFolder !== 'deleted';

					return (
						<li
							key={memo.id}
							className={`transition-colors ${
								isSelected
									? 'bg-[#f2f2f7]/80 dark:bg-[#1c1c1e]/90'
									: 'bg-white dark:bg-black hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
							}`}
						>
							<div className="px-4 py-3">
								<div className="flex items-start gap-3">
									{isEditingList && activeFolder !== 'deleted' && (
										<button
											type="button"
											onClick={() => onSelectMemo(memo.id)}
											aria-label={isChecked ? `Deselect ${memo.title}` : `Select ${memo.title}`}
											aria-pressed={isChecked}
											className={`mt-1 w-[22px] h-[22px] shrink-0 rounded-full border flex items-center justify-center transition ${
												isChecked
													? 'bg-ios-blue border-ios-blue text-white'
													: 'border-black/25 dark:border-white/30'
											}`}
										>
											{isChecked && (
												<Check className="w-3.5 h-3.5" strokeWidth={2.75} aria-hidden="true" />
											)}
										</button>
									)}

									<div className="min-w-0 flex-1">
										{isRenamingThis ? (
											<form
												onSubmit={e => {
													e.preventDefault();
													onCommitRename();
												}}
												className="flex items-center gap-2"
											>
												<input
													ref={renameInputRef}
													type="text"
													value={renameDraft}
													onChange={e => onRenameDraftChange(e.target.value)}
													onBlur={onCommitRename}
													onKeyDown={e => {
														if (e.key === 'Escape') {
															onCancelRename();
														}
													}}
													aria-label="Recording title"
													className="w-full rounded-md bg-black/5 dark:bg-white/10 px-2 py-0.5 text-ios-headline text-black dark:text-white outline-none ring-1 ring-ios-blue"
												/>
											</form>
										) : (
											<button
												type="button"
												onClick={() => onSelectMemo(memo.id)}
												className="w-full text-left block"
											>
												<div className="flex items-baseline justify-between gap-3">
													<span className="text-ios-headline text-black dark:text-white truncate">
														{memo.title}
													</span>
													<span
														className={`shrink-0 text-ios-footnote tabular-nums text-[#8e8e93] ${
															isExpandedMobile ? 'hidden @xl:inline' : ''
														}`}
													>
														{formatMemoDuration(memo.durationSec)}
													</span>
												</div>
												<div className="mt-0.5 flex items-center justify-between gap-2 text-ios-footnote text-[#8e8e93]">
													<span className="flex items-center gap-1.5 min-w-0">
														<span>{formatMemoDate(memo.createdAt)}</span>
														{isFavorite && (
															<span
																aria-label="Favorited"
																className="inline-flex items-center shrink-0"
															>
																<Heart
																	className="w-3 h-3 text-ios-red fill-current"
																	aria-hidden="true"
																/>
																<span className="sr-only">Favorited</span>
															</span>
														)}
														{copiedMemoId === memo.id && (
															<span className="text-[11px] font-medium text-ios-blue">Copied</span>
														)}
													</span>
													{memo.audioDataUrl && !isExpandedMobile && (
														<span className="text-ios-caption2 uppercase tracking-wide text-ios-red font-medium">
															Audio
														</span>
													)}
												</div>
											</button>
										)}
									</div>

									{/* Top-right blue more actions button on mobile expanded row */}
									{isExpandedMobile && !isRenamingThis && (
										<div
											ref={isMenuOpen ? menuContainerRef : null}
											className="relative shrink-0 @xl:hidden"
										>
											<button
												ref={isMenuOpen ? menuTriggerRef : null}
												type="button"
												onClick={e => {
													e.stopPropagation();
													onToggleMenuForId(memo.id);
												}}
												aria-label={`More actions for ${memo.title}`}
												aria-haspopup="menu"
												aria-expanded={isMenuOpen}
												className="ios-glass-circle w-8 h-8 rounded-full flex items-center justify-center text-ios-blue active:scale-[0.94] transition"
											>
												<MoreHorizontal className="w-4 h-4" aria-hidden="true" />
											</button>

											{isMenuOpen && (
												<div
													role="menu"
													aria-label={`Actions for ${memo.title}`}
													className="motion-fast-enter absolute right-0 top-9 z-30 w-44 rounded-2xl border border-black/10 dark:border-white/15 bg-white/95 dark:bg-[#2c2c2e]/95 backdrop-blur-2xl shadow-xl py-1"
												>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															onStartRename(memo);
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>Rename</span>
														<Pencil className="w-3.5 h-3.5 text-[#8e8e93]" aria-hidden="true" />
													</button>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															onDuplicateMemo(memo);
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>Duplicate</span>
														<Copy className="w-3.5 h-3.5 text-[#8e8e93]" aria-hidden="true" />
													</button>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															onToggleFavorite(memo.id);
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>{isFavorite ? 'Unfavorite' : 'Favorite'}</span>
														<Heart
															className={`w-3.5 h-3.5 ${
																isFavorite ? 'text-ios-red fill-current' : 'text-[#8e8e93]'
															}`}
															aria-hidden="true"
														/>
													</button>
													<button
														type="button"
														role="menuitem"
														onClick={e => {
															e.stopPropagation();
															onCopyInfo(memo);
														}}
														className="w-full px-3 py-2 text-left text-[14px] text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-between gap-2"
													>
														<span>Copy Info</span>
														<Copy className="w-3.5 h-3.5 text-[#8e8e93]" aria-hidden="true" />
													</button>
												</div>
											)}
										</div>
									)}
								</div>

								{/* Mobile (< @xl) authentic iOS 26 expanded waveform scrubber & playback controls */}
								{isExpandedMobile && (
									<div className="mt-2.5 @xl:hidden">
										<WaveformScrubber
											peaks={memo.peaks}
											durationSec={memo.durationSec}
											currentSec={activeCurrentSec}
											onSeek={sec => onSeek(memo, sec)}
											darkMode={darkMode}
											large={false}
											memoTitle={memo.title}
										/>
										<TransportControls
											memo={memo}
											size="compact"
											isThisPlaying={playingId === memo.id && isPlaying}
											isRecordingActive={isRecordingActive}
											showSpeedOptions={optionsOpenForId === memo.id}
											playbackRate={playbackRate}
											onToggleOptions={onToggleOptionsForId}
											onSkip={onSkip}
											onTogglePlay={onTogglePlay}
											onDelete={onDeleteSingle}
											onChangePlaybackRate={onChangePlaybackRate}
										/>
									</div>
								)}

								{/* Recently Deleted row actions when selected */}
								{isSelected && activeFolder === 'deleted' && (
									<div className="mt-2.5 pt-2 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
										<button
											type="button"
											onClick={e => {
												e.stopPropagation();
												onRestoreMemo(memo.id);
											}}
											className="text-ios-subhead font-medium text-ios-blue active:opacity-60 transition"
										>
											Recover
										</button>
										<button
											type="button"
											onClick={e => {
												e.stopPropagation();
												onEraseDeletedMemo(memo.id);
											}}
											className="text-ios-subhead font-medium text-ios-red active:opacity-60 transition"
										>
											Delete Permanently
										</button>
									</div>
								)}
							</div>
						</li>
					);
				})}
			</ul>
		);
	};

	return (
		<>
			{/* Mobile (< @xl) Folders View */}
			{mobileView === 'folders' && (
				<div
					key="folders"
					className="ios-push-left flex-1 min-h-0 flex flex-col overflow-x-hidden bg-[#f2f2f7] dark:bg-black @xl:hidden"
				>
					<header className="shrink-0 px-4 pt-3 pb-2.5">
						<div className="min-h-[28px]" aria-hidden="true" />
						<h1 className="text-ios-large-title text-black dark:text-white tracking-tight">
							Voice Memos
						</h1>
					</header>

					<div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 pt-2 pb-[max(env(safe-area-inset-bottom),2rem)]">
						<nav
							aria-label="Voice Memos folders"
							className="rounded-[14px] bg-white dark:bg-[#1c1c1e] divide-y divide-[#c6c6c8]/55 dark:divide-[#38383a] overflow-hidden"
						>
							<button
								type="button"
								onClick={() => onOpenFolder('all')}
								className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-black/5 dark:active:bg-white/10 transition"
							>
								<span className="flex items-center gap-3 min-w-0">
									<AudioLines className="w-5 h-5 shrink-0 text-ios-blue" aria-hidden="true" />
									<span className="text-ios-body text-black dark:text-white truncate">
										All Recordings
									</span>
								</span>
								<span className="flex items-center gap-1.5 shrink-0 text-[#8e8e93]">
									<span className="text-ios-body tabular-nums">{allMemosCount}</span>
									<ChevronRight
										className="w-4 h-4 text-[#c7c7cc] dark:text-[#48484a]"
										aria-hidden="true"
									/>
								</span>
							</button>

							<button
								type="button"
								onClick={() => onOpenFolder('favorites')}
								className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-black/5 dark:active:bg-white/10 transition"
							>
								<span className="flex items-center gap-3 min-w-0">
									<Heart className="w-5 h-5 shrink-0 text-ios-blue" aria-hidden="true" />
									<span className="text-ios-body text-black dark:text-white truncate">
										Favorites
									</span>
								</span>
								<span className="flex items-center gap-1.5 shrink-0 text-[#8e8e93]">
									<span className="text-ios-body tabular-nums">{favoriteMemosCount}</span>
									<ChevronRight
										className="w-4 h-4 text-[#c7c7cc] dark:text-[#48484a]"
										aria-hidden="true"
									/>
								</span>
							</button>

							<button
								type="button"
								onClick={() => onOpenFolder('deleted')}
								className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left active:bg-black/5 dark:active:bg-white/10 transition"
							>
								<span className="flex items-center gap-3 min-w-0">
									<Trash2 className="w-5 h-5 shrink-0 text-ios-blue" aria-hidden="true" />
									<span className="text-ios-body text-black dark:text-white truncate">
										Recently Deleted
									</span>
								</span>
								<span className="flex items-center gap-1.5 shrink-0 text-[#8e8e93]">
									<span className="text-ios-body tabular-nums">{deletedMemosCount}</span>
									<ChevronRight
										className="w-4 h-4 text-[#c7c7cc] dark:text-[#48484a]"
										aria-hidden="true"
									/>
								</span>
							</button>
						</nav>
					</div>
				</div>
			)}

			{/* Left / Primary Column (iOS single-column view, macOS sidebar at @xl) */}
			<div
				className={`${
					mobileView === 'folders' ? 'hidden @xl:flex' : 'ios-push-right flex'
				} relative flex-1 min-h-0 flex-col overflow-x-hidden @xl:flex-none @xl:w-[330px] @xl:border-r @xl:border-black/10 @xl:dark:border-white/12 bg-white dark:bg-black`}
			>
				{/* Top Header */}
				<header className="shrink-0 px-4 pt-3 pb-2.5">
					<div className="flex items-center justify-between min-h-[28px]">
						<button
							type="button"
							onClick={onOpenFoldersView}
							disabled={isRecordingActive}
							className="@xl:hidden inline-flex items-center -ml-1.5 text-ios-blue text-[17px] font-normal active:opacity-60 transition disabled:opacity-35"
						>
							<ChevronLeft className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
							<span>Folders</span>
						</button>

						{activeFolder !== 'deleted' && (
							<button
								type="button"
								onClick={onToggleEditMode}
								disabled={isRecordingActive || folderMemosCount === 0}
								className="ml-auto text-ios-body text-ios-blue font-normal active:opacity-60 transition disabled:opacity-35"
							>
								{isEditingList ? 'Done' : 'Edit'}
							</button>
						)}
					</div>

					<h1 className="text-ios-large-title text-black dark:text-white tracking-tight">
						{folderTitle}
					</h1>

					{/* Desktop (@xl) folder switcher so users can navigate between All / Favorites / Deleted */}
					<nav
						aria-label="Recording folders"
						className="hidden @xl:grid grid-cols-3 gap-1 mt-2 h-[30px] p-[3px] rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24"
					>
						{DESKTOP_FOLDERS.map(folder => {
							const isActive = activeFolder === folder.key;
							const count = folderCount(folder.key);
							return (
								<button
									key={folder.key}
									type="button"
									disabled={isRecordingActive}
									aria-pressed={isActive}
									onClick={() => onOpenFolder(folder.key)}
									className={`h-full px-2 rounded-[7px] text-[12px] leading-none font-medium flex items-center justify-center gap-1 transition disabled:opacity-40 ${
										isActive
											? 'bg-white dark:bg-[#2c2c2e] text-black dark:text-white shadow-xs'
											: 'text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white'
									}`}
								>
									<span className="truncate">{folder.label}</span>
									{count > 0 && (
										<span className="text-[11px] tabular-nums text-[#8e8e93]">{count}</span>
									)}
								</button>
							);
						})}
					</nav>

					{/* iOS Search bar */}
					<div className="mt-2.5 relative flex items-center">
						<Search
							className="pointer-events-none absolute left-2.5 w-4 h-4 text-[#8e8e93]"
							aria-hidden="true"
						/>
						<input
							type="search"
							value={searchQuery}
							onChange={e => onSearchQueryChange(e.target.value)}
							placeholder="Search"
							aria-label="Search recordings"
							className="w-full h-9 pl-8 pr-8 rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24 text-[17px] @xl:text-[14px] text-black dark:text-white placeholder:text-[#8e8e93] outline-none appearance-none [&::-webkit-search-cancel-button]:hidden"
						/>
						{searchQuery.length > 0 && (
							<button
								type="button"
								onClick={() => onSearchQueryChange('')}
								aria-label="Clear search"
								className="absolute right-2 w-5 h-5 rounded-full bg-[#8e8e93]/35 text-white flex items-center justify-center hover:bg-[#8e8e93]/55"
							>
								<X className="w-3 h-3" aria-hidden="true" />
							</button>
						)}
					</div>
				</header>

				{banners}

				{/* Hairline List */}
				<div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden border-t border-black/10 dark:border-white/12 pb-36 @xl:pb-4">
					<div key={activeFolder} className="motion-fast-enter @xl:animate-none">
						{renderListRows()}
					</div>
				</div>

				{/* Mobile (< @xl) Floating Liquid Glass Record Dock */}
				{mobileDock}

				{/* Desktop (@xl) Edit-mode batch footer on left pane */}
				{isEditingList && (
					<div className="hidden @xl:flex shrink-0 items-center justify-between px-4 py-3 border-t border-black/10 dark:border-white/12 bg-[#f2f2f7] dark:bg-[#1c1c1e]">
						<button
							type="button"
							onClick={onToggleSelectAll}
							className="text-ios-footnote text-ios-blue"
						>
							{checkedIds.size === filteredMemos.length && filteredMemos.length > 0
								? 'Deselect All'
								: 'Select All'}
						</button>
						<button
							type="button"
							onClick={onDeleteChecked}
							disabled={checkedIds.size === 0}
							className="text-ios-footnote font-medium text-ios-red disabled:opacity-35"
						>
							Delete{checkedIds.size > 0 ? ` (${checkedIds.size})` : ''}
						</button>
					</div>
				)}
			</div>
		</>
	);
}
