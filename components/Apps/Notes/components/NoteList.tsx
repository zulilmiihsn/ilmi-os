'use client';

import type { Note } from '../types';
import type { SharedNoteRecord } from '../../../../utils/ilmiCloud/protocol';
import NoteItem from './NoteItem';
import { CircleX, ListChecks, Pin, Plus, SquarePen, Trash2, Users } from 'lucide-react';
import { triggerHaptic } from '../../../../utils/haptic';

interface NoteListProps {
	notes: Note[];
	todayNotes: Note[];
	previousNotes: Note[];
	sharedNotes?: readonly SharedNoteRecord[];
	activeSharedNoteId?: string | null;
	cloudConfigured?: boolean;
	activeNoteId?: string | null;
	searchQuery: string;
	setSearchQuery: (q: string) => void;
	selectionMode: boolean;
	toggleSelectionMode: () => void;
	selectedCount: number;
	handleNoteClick: (note: Note) => void;
	onSharedNoteClick?: (note: SharedNoteRecord) => void;
	onCreateSharedNote?: () => void;
	createNewNote: () => void;
	deleteSelectedNotes: () => void;
}

export default function NoteList({
	notes,
	todayNotes,
	previousNotes,
	sharedNotes = [],
	activeSharedNoteId = null,
	cloudConfigured = false,
	activeNoteId = null,
	searchQuery,
	setSearchQuery,
	selectionMode,
	toggleSelectionMode,
	selectedCount,
	handleNoteClick,
	onSharedNoteClick,
	onCreateSharedNote,
	createNewNote,
	deleteSelectedNotes,
}: NoteListProps) {
	return (
		<div className="relative flex flex-col h-full select-none bg-[#f2f2f7] dark:bg-black @xl:bg-[#f5f5f7] dark:@xl:bg-[#161618] text-black dark:text-white">
			{/* Sticky Header */}
			<div className="px-4 pt-3 pb-2 @xl:px-3 @xl:pt-2.5 @xl:pb-2 shrink-0 bg-[#f2f2f7] dark:bg-black @xl:bg-[#f5f5f7] dark:@xl:bg-[#161618]">
				{/* Mobile iOS Header */}
				<div className="@xl:hidden">
					<div className="flex justify-end items-center mb-2">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								toggleSelectionMode();
							}}
							className="relative text-[#c98a00] dark:text-ios-yellow font-medium text-base active:opacity-50 transition-opacity after:absolute after:-inset-y-2.5 after:content-['']"
						>
							{selectionMode ? 'Done' : 'Select'}
						</button>
					</div>

					{/* Large Title */}
					<h1 className="text-ios-large-title mb-3">
						{selectionMode ? `${selectedCount} Selected` : 'Notes'}
					</h1>
				</div>

				{/* Desktop macOS Notes Top Bar */}
				<div className="hidden @xl:flex items-center justify-between gap-2 mb-2 px-1 h-8">
					<div className="flex items-center gap-2 min-w-0">
						<h1 className="text-[15px] font-semibold tracking-[-0.01em] text-black dark:text-white truncate">
							{selectionMode ? `${selectedCount} Selected` : 'Notes'}
						</h1>
						{!selectionMode && (
							<span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-black/[0.06] dark:bg-white/10 text-gray-500 dark:text-gray-400 tabular-nums shrink-0">
								{notes.length}
							</span>
						)}
					</div>

					<div className="flex items-center gap-1 shrink-0">
						{selectionMode ? (
							<>
								<button
									type="button"
									onClick={() => {
										triggerHaptic('medium');
										deleteSelectedNotes();
									}}
									disabled={selectedCount === 0}
									aria-label={`Delete (${selectedCount})`}
									title="Delete selected notes"
									className={`inline-flex items-center gap-1 px-2 h-7 rounded-md text-xs font-medium transition-colors ${
										selectedCount > 0
											? 'text-ios-red hover:bg-red-500/10 active:scale-95'
											: 'text-red-300 dark:text-red-400/40 pointer-events-none'
									}`}
								>
									<Trash2 aria-hidden="true" size={13} />
									<span>Delete ({selectedCount})</span>
								</button>
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										toggleSelectionMode();
									}}
									className="px-2 h-7 rounded-md text-xs font-semibold text-[#c98a00] dark:text-[#e5b324] hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all"
								>
									Done
								</button>
							</>
						) : (
							<>
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										toggleSelectionMode();
									}}
									aria-label="Select"
									title="Select notes"
									className="w-7 h-7 rounded-md flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all"
								>
									<ListChecks aria-hidden="true" size={15} />
								</button>
								<button
									type="button"
									onClick={() => {
										triggerHaptic('light');
										createNewNote();
									}}
									aria-label="New Note"
									title="New Note"
									className="w-7 h-7 rounded-md flex items-center justify-center text-[#c98a00] dark:text-[#e5b324] hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all"
								>
									<SquarePen aria-hidden="true" size={15} />
								</button>
							</>
						)}
					</div>
				</div>

				{/* Search Bar Capsule (Borderless iOS 18 on Mobile, macOS on Desktop) */}
				<div className="relative mb-2 @xl:mb-1">
					<div className="flex items-center h-9 @xl:h-auto rounded-[10px] @xl:rounded-lg px-2.5 @xl:py-1.5 border-0 @xl:border bg-[#767680]/12 dark:bg-[#767680]/24 @xl:bg-black/[0.06] dark:@xl:bg-white/[0.08] @xl:border-black/8 dark:@xl:border-white/10 @xl:focus-within:border-[#c98a00]/50 dark:@xl:focus-within:border-[#e5b324]/50 transition-colors">
						<svg
							aria-hidden="true"
							className="h-4 w-4 @xl:h-3.5 @xl:w-3.5 text-[#3c3c43]/60 dark:text-[#ebebf5]/60 @xl:text-gray-400 mr-2 shrink-0"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2.5}
								d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
							/>
						</svg>
						<input
							type="search"
							autoComplete="off"
							className="flex-1 min-w-0 bg-transparent border-none outline-none text-[17px] @xl:text-[13px] leading-tight placeholder-[#3c3c43]/60 dark:placeholder-[#ebebf5]/60 @xl:placeholder-gray-400 appearance-none [&::-webkit-search-cancel-button]:hidden"
							placeholder="Search"
							aria-label="Search notes"
							value={searchQuery}
							onChange={e => setSearchQuery(e.target.value)}
						/>
						{searchQuery && (
							<button
								type="button"
								onClick={() => setSearchQuery('')}
								aria-label="Clear search"
								className="relative text-[#3c3c43]/60 dark:text-[#ebebf5]/60 @xl:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs after:absolute after:-inset-2.5 after:content-['']"
							>
								<CircleX aria-hidden="true" size={16} className="@xl:w-3 @xl:h-3" />
							</button>
						)}
					</div>
				</div>
			</div>

			{/* Note List Items */}
			<div className="flex-1 overflow-y-auto px-4 pb-24 @xl:px-2.5 @xl:pb-3 space-y-4 @xl:space-y-3">
				{!selectionMode && (sharedNotes.length > 0 || !searchQuery) && onCreateSharedNote && (
					<div>
						<div className="flex items-center justify-between mb-1.5 ml-2 mr-1 @xl:ml-2.5">
							<h2 className="text-xs @xl:text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider inline-flex items-center gap-1">
								<Users aria-hidden="true" size={11} />
								<span>Shared</span>
							</h2>
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									onCreateSharedNote();
								}}
								aria-label="New Shared Note"
								title="Create a live collaborative note"
								className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-semibold text-[#c98a00] dark:text-ios-yellow hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all"
							>
								<Plus aria-hidden="true" size={11} />
								<span>Shared</span>
							</button>
						</div>
						{sharedNotes.length === 0 ? (
							<div className="px-3 py-2.5 rounded-xl @xl:rounded-lg bg-white/70 dark:bg-[#1C1C1E]/80 @xl:bg-black/[0.03] dark:@xl:bg-white/[0.04] border border-black/5 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400">
								{cloudConfigured
									? 'Loading live shared notes…'
									: 'Live collaborative notes activate when Supabase keys are set.'}
							</div>
						) : (
							<div className="bg-white dark:bg-[#1C1C1E] rounded-xl overflow-hidden shadow-xs border border-black/5 dark:border-white/10 divide-y divide-gray-200 dark:divide-white/10 @xl:divide-y-0 @xl:bg-transparent dark:@xl:bg-transparent @xl:rounded-none @xl:shadow-none @xl:border-none @xl:overflow-visible @xl:space-y-0.5">
								{sharedNotes.map(sn => {
									const isSelected = activeSharedNoteId === sn.id;
									const snippet =
										sn.content
											.replace(/^#+\s*/gm, '')
											.replace(/\s+/g, ' ')
											.trim() || 'Empty shared note';
									return (
										<button
											key={sn.id}
											type="button"
											onClick={() => {
												triggerHaptic('light');
												onSharedNoteClick?.(sn);
											}}
											className={`w-full text-left px-4 py-3 @xl:px-2.5 @xl:py-2 @xl:rounded-lg transition-colors active:bg-gray-200 dark:active:bg-[#2C2C2E] ${
												isSelected
													? '@xl:bg-[#ffe69c]/60 dark:@xl:bg-[#e5b324]/20 bg-[#ffe69c]/30 dark:bg-[#e5b324]/15 text-black dark:text-white'
													: '@xl:hover:bg-black/[0.04] dark:@xl:hover:bg-white/[0.05]'
											}`}
										>
											<div className="flex items-center justify-between gap-1.5">
												<span className="text-[14px] @xl:text-[13px] font-semibold truncate inline-flex items-center gap-1 min-w-0">
													{sn.isPinned && (
														<Pin
															aria-hidden="true"
															size={11}
															className="text-[#c98a00] dark:text-ios-yellow shrink-0"
														/>
													)}
													<span className="truncate">{sn.title || 'Untitled Shared Note'}</span>
												</span>
												<span className="text-[10px] font-mono text-gray-500 dark:text-gray-400 shrink-0">
													@{sn.updatedByHandle}
												</span>
											</div>
											<p className="text-[12px] @xl:text-[11px] text-gray-500 dark:text-gray-400 truncate mt-0.5">
												{snippet}
											</p>
										</button>
									);
								})}
							</div>
						)}
					</div>
				)}

				{notes.length === 0 ? (
					<div className="flex flex-col items-center justify-center h-64 text-gray-500 dark:text-gray-400">
						<svg
							aria-hidden="true"
							className="w-14 h-14 mb-3 text-gray-300 dark:text-gray-700 opacity-60"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={1.5}
								d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
							/>
						</svg>
						<p className="text-sm font-medium">No Notes</p>
					</div>
				) : (
					<>
						{todayNotes.length > 0 && (
							<div>
								<h2 className="text-xs @xl:text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1.5 ml-2 @xl:ml-2.5 tracking-wider">
									Today
								</h2>
								<div className="bg-white dark:bg-[#1C1C1E] rounded-xl overflow-hidden shadow-xs border border-black/5 dark:border-white/10 @xl:bg-transparent dark:@xl:bg-transparent @xl:rounded-none @xl:shadow-none @xl:border-none @xl:overflow-visible @xl:space-y-0.5 transition-colors">
									{todayNotes.map((note, index) => (
										<NoteItem
											key={note.id}
											note={note}
											onClick={handleNoteClick}
											selectionMode={selectionMode}
											isActive={activeNoteId === note.id}
											isLast={index === todayNotes.length - 1}
										/>
									))}
								</div>
							</div>
						)}

						{previousNotes.length > 0 && (
							<div>
								<h2 className="text-xs @xl:text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1.5 ml-2 @xl:ml-2.5 tracking-wider">
									Previous
								</h2>
								<div className="bg-white dark:bg-[#1C1C1E] rounded-xl overflow-hidden shadow-xs border border-black/5 dark:border-white/10 @xl:bg-transparent dark:@xl:bg-transparent @xl:rounded-none @xl:shadow-none @xl:border-none @xl:overflow-visible @xl:space-y-0.5 transition-colors">
									{previousNotes.map((note, index) => (
										<NoteItem
											key={note.id}
											note={note}
											onClick={handleNoteClick}
											selectionMode={selectionMode}
											isActive={activeNoteId === note.id}
											isLast={index === previousNotes.length - 1}
										/>
									))}
								</div>
							</div>
						)}
					</>
				)}
			</div>

			{/* iOS 26/27 Liquid Glass Floating Bottom Toolbar */}
			<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-4 pt-1.5 select-none">
				<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full px-5 flex items-center justify-between">
					{selectionMode ? (
						<>
							<span className="text-[12px] text-gray-500 dark:text-gray-400">Batch select</span>
							<button
								type="button"
								className={`text-[17px] font-normal transition-opacity ${
									selectedCount > 0
										? 'text-ios-red active:scale-95'
										: 'text-red-300 dark:text-red-400/40 pointer-events-none'
								}`}
								onClick={() => {
									triggerHaptic('medium');
									deleteSelectedNotes();
								}}
								disabled={selectedCount === 0}
							>
								Delete ({selectedCount})
							</button>
						</>
					) : (
						<>
							<div className="w-8" />
							<div className="text-[12px] text-gray-500 dark:text-gray-400 font-medium">
								{notes.length} {notes.length === 1 ? 'Note' : 'Notes'}
							</div>
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									createNewNote();
								}}
								className="relative w-8 h-8 flex items-center justify-end text-[#c98a00] dark:text-ios-yellow active:scale-95 transition-transform after:absolute after:-inset-2 after:content-['']"
								aria-label="New Note"
							>
								<SquarePen aria-hidden="true" size={22} />
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
