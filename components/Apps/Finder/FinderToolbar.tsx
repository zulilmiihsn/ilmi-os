'use client';

import React from 'react';
import { Search, X } from 'lucide-react';
import { FileItem } from '../../../utils/fileSystem';
import { DialogState } from './types';

interface FinderToolbarProps {
	isTrashView: boolean;
	isApplicationsView: boolean;
	goBack: () => void;
	goForward: () => void;
	historyIndex: number;
	historyLength: number;
	viewMode: 'grid' | 'list';
	setViewMode: (mode: 'grid' | 'list') => void;
	breadcrumbs: { id: string | null; name: string }[];
	selectedItem?: FileItem;
	searchQuery: string;
	setSearchQuery: (query: string) => void;
	setDialog: (state: DialogState) => void;
	setDialogInput: (input: string) => void;
}

export const FinderToolbar: React.FC<FinderToolbarProps> = ({
	isTrashView,
	isApplicationsView,
	goBack,
	goForward,
	historyIndex,
	historyLength,
	viewMode,
	setViewMode,
	breadcrumbs,
	selectedItem,
	searchQuery,
	setSearchQuery,
	setDialog,
	setDialogInput,
}) => {
	const currentFolderTitle = breadcrumbs[breadcrumbs.length - 1]?.name ?? 'Home';

	return (
		<div className="toolbar h-12 bg-[#f6f6f6]/90 dark:bg-[#28282a]/90 backdrop-blur-md border-b border-black/[0.08] dark:border-white/[0.08] flex flex-nowrap items-center justify-between px-3 shrink-0 gap-2 min-w-0">
			{/* Left: Borderless navigation arrows + bold 15px folder title */}
			<div className="flex items-center gap-1 min-w-0 flex-1">
				<div className="flex items-center shrink-0">
					<button
						type="button"
						className="relative w-7 h-7 flex items-center justify-center rounded-md text-gray-600 dark:text-gray-300 hover:bg-black/[0.06] dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors after:absolute after:-inset-y-2 after:content-['']"
						onClick={goBack}
						disabled={historyIndex === 0}
						title="Back"
						aria-label="Back"
					>
						<svg
							aria-hidden="true"
							className="w-4 h-4"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<polyline points="15 18 9 12 15 6" />
						</svg>
					</button>
					<button
						type="button"
						className="relative w-7 h-7 flex items-center justify-center rounded-md text-gray-600 dark:text-gray-300 hover:bg-black/[0.06] dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors after:absolute after:-inset-y-2 after:content-['']"
						onClick={goForward}
						disabled={historyIndex >= historyLength - 1}
						title="Forward"
						aria-label="Forward"
					>
						<svg
							aria-hidden="true"
							className="w-4 h-4"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2.2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<polyline points="9 18 15 12 9 6" />
						</svg>
					</button>
				</div>

				<h2 className="text-[15px] font-semibold tracking-[-0.01em] text-gray-900 dark:text-gray-100 truncate ml-1">
					{currentFolderTitle}
				</h2>
			</div>

			{/* Right: View toggle + Action icons + Search */}
			<div className="flex items-center gap-1.5 shrink-0">
				{/* View mode toggle */}
				<div className="flex items-center bg-black/[0.06] dark:bg-white/10 rounded-md p-0.5">
					<button
						type="button"
						className={`relative w-7 h-6 flex items-center justify-center rounded transition-colors after:absolute after:-inset-y-2 after:content-[''] ${
							viewMode === 'grid'
								? 'bg-white dark:bg-white/20 shadow-xs text-gray-900 dark:text-white'
								: 'text-gray-600 dark:text-gray-300 hover:bg-white/50 dark:hover:bg-white/15'
						}`}
						onClick={() => setViewMode('grid')}
						title="Icons View"
						aria-label="Icons View"
						aria-pressed={viewMode === 'grid'}
					>
						<svg
							aria-hidden="true"
							className="w-3.5 h-3.5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
						>
							<rect x="3" y="3" width="7" height="7" />
							<rect x="14" y="3" width="7" height="7" />
							<rect x="14" y="14" width="7" height="7" />
							<rect x="3" y="14" width="7" height="7" />
						</svg>
					</button>
					<button
						type="button"
						className={`relative w-7 h-6 flex items-center justify-center rounded transition-colors after:absolute after:-inset-y-2 after:content-[''] ${
							viewMode === 'list'
								? 'bg-white dark:bg-white/20 shadow-xs text-gray-900 dark:text-white'
								: 'text-gray-600 dark:text-gray-300 hover:bg-white/50 dark:hover:bg-white/15'
						}`}
						onClick={() => setViewMode('list')}
						title="List View"
						aria-label="List View"
						aria-pressed={viewMode === 'list'}
					>
						<svg
							aria-hidden="true"
							className="w-3.5 h-3.5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
						>
							<line x1="8" y1="6" x2="21" y2="6" />
							<line x1="8" y1="12" x2="21" y2="12" />
							<line x1="8" y1="18" x2="21" y2="18" />
							<line x1="3" y1="6" x2="3.01" y2="6" />
							<line x1="3" y1="12" x2="3.01" y2="12" />
							<line x1="3" y1="18" x2="3.01" y2="18" />
						</svg>
					</button>
				</div>

				{!isTrashView && !isApplicationsView && (
					<>
						<button
							type="button"
							className="relative w-7 h-7 rounded-md text-gray-600 dark:text-gray-300 hover:bg-black/[0.06] dark:hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center after:absolute after:-inset-y-2 after:content-['']"
							onClick={() => {
								setDialogInput('New Folder');
								setDialog({ type: 'createFolder' });
							}}
							title="New Folder"
							aria-label="New Folder"
						>
							<svg
								aria-hidden="true"
								className="w-4 h-4"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.8"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
								<line x1="12" y1="11" x2="12" y2="17" />
								<line x1="9" y1="14" x2="15" y2="14" />
							</svg>
						</button>

						<button
							type="button"
							className="relative w-7 h-7 rounded-md text-gray-600 dark:text-gray-300 hover:bg-black/[0.06] dark:hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center after:absolute after:-inset-y-2 after:content-['']"
							onClick={() => {
								setDialogInput('untitled.txt');
								setDialog({ type: 'createFile' });
							}}
							title="New File"
							aria-label="New File"
						>
							<svg
								aria-hidden="true"
								className="w-4 h-4"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.8"
								strokeLinecap="round"
								strokeLinejoin="round"
							>
								<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
								<polyline points="14 2 14 8 20 8" />
								<line x1="12" y1="18" x2="12" y2="12" />
								<line x1="9" y1="15" x2="15" y2="15" />
							</svg>
						</button>
					</>
				)}

				{selectedItem && !isApplicationsView && (
					<>
						{!isTrashView && (
							<button
								type="button"
								className="relative w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 active:scale-95 transition-all after:absolute after:-inset-y-2 after:content-['']"
								onClick={() => {
									setDialogInput(selectedItem.name);
									setDialog({ type: 'rename', targetItem: selectedItem });
								}}
								title="Rename"
								aria-label="Rename"
							>
								<svg
									aria-hidden="true"
									className="w-4 h-4"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.8"
								>
									<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
									<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
								</svg>
							</button>
						)}

						<button
							type="button"
							className="relative w-7 h-7 rounded-md flex items-center justify-center hover:bg-red-500/10 text-ios-red active:scale-95 transition-all after:absolute after:-inset-y-2 after:content-['']"
							onClick={() => setDialog({ type: 'delete', targetItem: selectedItem })}
							title={isTrashView ? 'Delete Permanently' : 'Move to Trash'}
							aria-label={isTrashView ? 'Delete Permanently' : 'Move to Trash'}
						>
							<svg
								aria-hidden="true"
								className="w-4 h-4"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.8"
							>
								<polyline points="3 6 5 6 21 6" />
								<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
							</svg>
						</button>
					</>
				)}

				{/* Search Bar */}
				<div className="relative w-28 sm:w-36 shrink-0">
					<Search
						aria-hidden="true"
						className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
					/>
					<input
						type="text"
						placeholder="Search"
						aria-label="Search Finder"
						value={searchQuery}
						onChange={e => setSearchQuery(e.target.value)}
						className="w-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/10 rounded-md pl-7 pr-6 py-1 text-xs outline-none focus:bg-white dark:focus:bg-white/12 focus:border-ios-blue transition-colors"
					/>
					{searchQuery && (
						<button
							type="button"
							onClick={() => setSearchQuery('')}
							className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-0.5"
							aria-label="Clear search"
						>
							<X aria-hidden="true" className="w-3 h-3" />
						</button>
					)}
				</div>
			</div>
		</div>
	);
};
