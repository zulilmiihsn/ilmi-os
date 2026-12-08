'use client';

import { ChevronLeft, Ellipsis, Search, X } from 'lucide-react';

interface FilesHeaderProps {
	activeTab: 'recents' | 'shared' | 'browse';
	canGoBack: boolean;
	currentPathName: string;
	parentPathName: string;
	searchQuery: string;
	onSearchChange: (value: string) => void;
	onBack: () => void;
	onOpenActionMenu: () => void;
	theme: {
		headerBg: string;
		text: string;
		activeTab: string;
		searchBg: string;
		searchPlaceholder: string;
	};
}

export default function FilesHeader({
	activeTab,
	canGoBack,
	currentPathName,
	parentPathName,
	searchQuery,
	onSearchChange,
	onBack,
	onOpenActionMenu,
	theme,
}: FilesHeaderProps) {
	const title =
		activeTab === 'recents' ? 'Recents' : activeTab === 'shared' ? 'Shared' : currentPathName;

	return (
		<div className={`shrink-0 border-b transition-colors ${theme.headerBg}`}>
			{/* Top Navigation */}
			<div className="relative flex items-center justify-between px-4 pt-3 pb-1">
				{/* Left Side */}
				<div className="flex items-center min-h-8 min-w-0">
					{canGoBack ? (
						<button
							type="button"
							onClick={onBack}
							className="flex items-center text-ios-blue text-[17px] font-normal active:opacity-60 transition-opacity min-w-0"
						>
							<ChevronLeft aria-hidden="true" className="w-6 h-6 -ml-1.5 mr-0.5 shrink-0" />
							<span className="truncate max-w-[200px]">{parentPathName}</span>
						</button>
					) : null}
				</div>

				{/* Right Side */}
				<div className="flex items-center justify-end shrink-0">
					{activeTab !== 'shared' && (
						<button
							type="button"
							onClick={onOpenActionMenu}
							aria-label="More actions"
							className="ios-glass-circle relative w-8 h-8 rounded-full flex items-center justify-center active:scale-95 transition-transform after:absolute after:-inset-1.5 after:content-['']"
						>
							<Ellipsis aria-hidden="true" className={`w-4 h-4 ${theme.activeTab}`} />
						</button>
					)}
				</div>
			</div>

			{/* Apple Large Title */}
			<div className="px-4 pb-2">
				<h1 className={`text-ios-large-title truncate ${theme.text}`}>{title}</h1>
			</div>

			{/* Borderless iOS 18 Search Bar */}
			<div className="px-4 pb-3">
				<div className={`relative flex items-center h-9 rounded-[10px] px-2.5 ${theme.searchBg}`}>
					<Search
						aria-hidden="true"
						className="w-4 h-4 text-[#3c3c43]/60 dark:text-[#ebebf5]/60 mr-2 shrink-0"
					/>
					<input
						type="search"
						autoComplete="off"
						placeholder="Search"
						aria-label="Search files"
						value={searchQuery}
						onChange={e => onSearchChange(e.target.value)}
						className={`flex-1 min-w-0 bg-transparent border-none outline-none text-[17px] leading-tight appearance-none [&::-webkit-search-cancel-button]:hidden ${theme.text} ${theme.searchPlaceholder}`}
					/>
					{searchQuery && (
						<button
							type="button"
							onClick={() => onSearchChange('')}
							aria-label="Clear search"
							className="ml-2 p-0.5 rounded-full text-[#3c3c43]/60 dark:text-[#ebebf5]/60 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
						>
							<X aria-hidden="true" className="w-4 h-4" />
						</button>
					)}
				</div>
			</div>
		</div>
	);
}
