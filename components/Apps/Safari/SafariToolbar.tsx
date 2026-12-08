'use client';

import {
	Bookmark,
	ChevronLeft,
	ChevronRight,
	Copy,
	LoaderCircle,
	Lock,
	Plus,
	RotateCw,
	Share,
	X,
} from 'lucide-react';
import { currentUrl, displayHost, type BrowserTab } from './browsing';

interface SafariToolbarProps {
	tabs: BrowserTab[];
	active: BrowserTab | null;
	url: string | null;
	editing: boolean;
	addressText: string;
	loading: boolean;
	saved: boolean;
	tabCount: number;
	setAddressText: (text: string) => void;
	setEditing: (editing: boolean) => void;
	onNavigate: (raw: string) => void;
	onReload: () => void;
	onGoBack: () => void;
	onGoForward: () => void;
	onOpenExternal: () => void;
	onToggleBookmark: () => void;
	onOpenTab: (id: string) => void;
	onCloseTab: (id: string) => void;
	onAddTab: () => void;
	onShowOverview: () => void;
}

export function SafariToolbar({
	tabs,
	active,
	url,
	editing,
	addressText,
	loading,
	saved,
	tabCount,
	setAddressText,
	setEditing,
	onNavigate,
	onReload,
	onGoBack,
	onGoForward,
	onOpenExternal,
	onToggleBookmark,
	onOpenTab,
	onCloseTab,
	onAddTab,
	onShowOverview,
}: SafariToolbarProps) {
	const isSecure = Boolean(url && url.startsWith('https://'));

	return (
		<div className="absolute bottom-0 inset-x-0 z-20 pointer-events-none shrink-0 order-last @xl:static @xl:inset-auto @xl:z-auto @xl:pointer-events-auto @xl:order-first flex flex-col bg-transparent @xl:border-b @xl:bg-[#f5f5f7]/90 @xl:dark:bg-[#1c1c1e]/90 @xl:border-black/10 @xl:dark:border-white/10">
			<div className="pb-[max(env(safe-area-inset-bottom),22px)] px-3 pt-1.5 @xl:p-0 flex flex-col gap-2 @xl:flex-row @xl:items-center @xl:gap-2 @xl:px-3 @xl:py-2">
				{/* Address pill: iOS 26/27 Liquid Glass floating pill on mobile, centered in desktop Safari bar */}
				<div className="pointer-events-auto shrink-0 @xl:p-0 @xl:order-2 @xl:flex-1 @xl:max-w-xl @xl:mx-auto flex items-center gap-2">
					<div className="ios-glass-pill @xl:bg-none! @xl:backdrop-blur-none! @xl:shadow-none! flex-1 flex items-center rounded-full @xl:rounded-lg px-4 @xl:px-3 h-[46px] @xl:h-8 @xl:bg-white/95! @xl:dark:bg-[#2c2c2e]/95! @xl:border-black/10! @xl:dark:border-white/15! min-w-0">
						{editing ? (
							<>
								<input
									id="safari-address-input"
									name="safari-address-input"
									type="text"
									value={addressText}
									onChange={e => setAddressText(e.target.value)}
									onBlur={() => setEditing(false)}
									onKeyDown={e => {
										if (e.key === 'Enter') onNavigate(addressText);
										if (e.key === 'Escape') setEditing(false);
									}}
									placeholder="Search or enter website"
									aria-label="Address"
									autoFocus
									className="flex-1 bg-transparent border-none outline-none text-[16px] @xl:text-xs placeholder-gray-500 dark:placeholder-gray-400 min-w-0"
								/>
								{addressText && (
									<button
										type="button"
										onMouseDown={e => e.preventDefault()}
										onClick={() => setAddressText('')}
										aria-label="Clear URL"
										className="ml-1.5 text-gray-500 dark:text-gray-400 active:opacity-50 shrink-0"
									>
										<X aria-hidden="true" size={14} />
									</button>
								)}
							</>
						) : (
							<>
								<button
									type="button"
									onClick={() => {
										setAddressText(url ?? '');
										setEditing(true);
									}}
									aria-label={url ? `Address: ${url}. Tap to edit.` : 'Search or enter website'}
									className="flex-1 flex items-center justify-center gap-1.5 text-[16px] @xl:text-xs truncate text-center active:opacity-60 transition-opacity min-w-0"
								>
									{isSecure && (
										<Lock
											aria-hidden="true"
											size={11}
											className="text-gray-500 dark:text-gray-400 shrink-0"
										/>
									)}
									<span className="truncate">
										{url ? (
											displayHost(url)
										) : (
											<span className="text-gray-500 dark:text-gray-400">
												Search or enter website
											</span>
										)}
									</span>
								</button>
								{loading ? (
									<LoaderCircle
										aria-hidden="true"
										size={15}
										className="text-gray-500 dark:text-gray-400 ml-2 animate-spin shrink-0"
									/>
								) : (
									url && (
										<button
											type="button"
											onClick={onReload}
											aria-label="Reload page"
											className="ml-2 shrink-0 active:opacity-50 transition-opacity"
										>
											<RotateCw
												aria-hidden="true"
												size={14}
												className="text-gray-500 dark:text-gray-400"
											/>
										</button>
									)
								)}
							</>
						)}
					</div>
					{editing && (
						<button
							type="button"
							onMouseDown={e => e.preventDefault()}
							onClick={() => setEditing(false)}
							className="text-ios-blue text-[15px] @xl:text-xs font-medium shrink-0 px-1 active:opacity-50 transition-opacity"
						>
							Cancel
						</button>
					)}
				</div>

				{/* Action controls: iOS 26/27 floating Liquid Glass pill on mobile, split left/right on macOS */}
				<div className="ios-glass-pill pointer-events-auto shrink-0 h-[48px] rounded-full flex items-center justify-around px-3 @xl:contents">
					<div className="contents @xl:flex @xl:items-center @xl:gap-0.5 @xl:order-1">
						<button
							type="button"
							onClick={onGoBack}
							disabled={!active || active.hi < 0}
							aria-label="Go back"
							className="relative w-11 h-11 @xl:w-8 @xl:h-8 @xl:rounded-md @xl:hover:bg-black/5 @xl:dark:hover:bg-white/10 text-ios-blue @xl:text-inherit flex items-center justify-center active:opacity-50 transition-opacity disabled:opacity-30 after:absolute after:-inset-2 @xl:after:inset-0 after:content-['']"
						>
							<ChevronLeft aria-hidden="true" size={22} className="@xl:w-4 @xl:h-4" />
						</button>
						<button
							type="button"
							onClick={onGoForward}
							disabled={!active || active.hi >= active.history.length - 1}
							aria-label="Go forward"
							className="relative w-11 h-11 @xl:w-8 @xl:h-8 @xl:rounded-md @xl:hover:bg-black/5 @xl:dark:hover:bg-white/10 text-ios-blue @xl:text-inherit flex items-center justify-center active:opacity-50 transition-opacity disabled:opacity-30 after:absolute after:-inset-2 @xl:after:inset-0 after:content-['']"
						>
							<ChevronRight aria-hidden="true" size={22} className="@xl:w-4 @xl:h-4" />
						</button>
					</div>

					<div className="contents @xl:flex @xl:items-center @xl:gap-0.5 @xl:order-3">
						<button
							type="button"
							onClick={onOpenExternal}
							disabled={!url}
							aria-label="Open in browser"
							className="relative w-11 h-11 @xl:w-8 @xl:h-8 @xl:rounded-md @xl:hover:bg-black/5 @xl:dark:hover:bg-white/10 text-ios-blue @xl:text-inherit flex items-center justify-center active:opacity-50 transition-opacity disabled:opacity-30 after:absolute after:-inset-2 @xl:after:inset-0 after:content-['']"
						>
							<Share aria-hidden="true" size={20} className="@xl:w-4 @xl:h-4" />
						</button>
						<button
							type="button"
							onClick={onToggleBookmark}
							disabled={!url}
							aria-label={saved ? 'Remove bookmark' : 'Add bookmark'}
							aria-pressed={saved}
							className="relative w-11 h-11 @xl:w-8 @xl:h-8 @xl:rounded-md @xl:hover:bg-black/5 @xl:dark:hover:bg-white/10 text-ios-blue @xl:text-inherit flex items-center justify-center active:opacity-50 transition-opacity disabled:opacity-30 after:absolute after:-inset-2 @xl:after:inset-0 after:content-['']"
						>
							<Bookmark
								aria-hidden="true"
								size={20}
								className={`@xl:w-4 @xl:h-4 ${saved ? 'text-ios-blue' : ''}`}
								fill={saved ? 'currentColor' : 'none'}
							/>
						</button>
						<button
							type="button"
							onClick={onShowOverview}
							aria-label={`Show ${tabCount} tabs`}
							className="relative w-11 h-11 @xl:w-8 @xl:h-8 @xl:rounded-md @xl:hover:bg-black/5 @xl:dark:hover:bg-white/10 text-ios-blue @xl:text-inherit flex items-center justify-center active:opacity-50 transition-opacity after:absolute after:-inset-2 @xl:after:inset-0 after:content-['']"
						>
							<Copy aria-hidden="true" size={20} className="@xl:w-4 @xl:h-4" />
						</button>
					</div>
				</div>
			</div>

			{/* Desktop horizontal Tab Strip */}
			<div className="hidden @xl:flex items-center gap-1 px-2 pb-1.5 pt-0.5 border-t border-black/5 dark:border-white/5 overflow-x-auto scrollbar-hide">
				{tabs.map(t => {
					const tabUrl = currentUrl(t);
					const label = tabUrl ? displayHost(tabUrl) : 'Start Page';
					const isActiveTab = active !== null && t.id === active.id;
					return (
						<div
							key={t.id}
							className={`group flex items-center gap-1.5 pl-2.5 pr-1.5 h-7 rounded-md text-xs max-w-[180px] min-w-[96px] flex-1 transition-colors border ${
								isActiveTab
									? 'bg-white dark:bg-[#2c2c2e] border-black/10 dark:border-white/15 font-medium shadow-2xs'
									: 'bg-black/[0.03] dark:bg-white/[0.04] border-transparent text-gray-500 dark:text-gray-400 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
							}`}
						>
							<button
								type="button"
								onClick={() => onOpenTab(t.id)}
								className="flex-1 truncate text-left"
							>
								{label}
							</button>
							<button
								type="button"
								onClick={e => {
									e.stopPropagation();
									onCloseTab(t.id);
								}}
								aria-label={`Close ${label} tab`}
								className="w-4 h-4 rounded-sm flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-black/10 dark:hover:bg-white/15 opacity-70 group-hover:opacity-100 shrink-0"
							>
								<X aria-hidden="true" size={11} />
							</button>
						</div>
					);
				})}
				<button
					type="button"
					onClick={onAddTab}
					aria-label="Open new browser tab"
					className="w-7 h-7 rounded-md flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all shrink-0"
				>
					<Plus aria-hidden="true" size={14} />
				</button>
			</div>
		</div>
	);
}
