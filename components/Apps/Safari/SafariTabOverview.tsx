'use client';

import { Plus, X } from 'lucide-react';
import { currentUrl, displayHost, type BrowserTab } from './browsing';

interface SafariTabOverviewProps {
	tabs: BrowserTab[];
	active: BrowserTab | null;
	onDone: () => void;
	onOpenTab: (id: string) => void;
	onCloseTab: (id: string) => void;
	onAddTab: () => void;
}

export function SafariTabOverview({
	tabs,
	active,
	onDone,
	onOpenTab,
	onCloseTab,
	onAddTab,
}: SafariTabOverviewProps) {
	const tabCountLabel = `${tabs.length} ${tabs.length === 1 ? 'Tab' : 'Tabs'}`;

	return (
		<div className="motion-fast-enter absolute inset-0 flex flex-col overflow-hidden bg-[#f2f2f7] dark:bg-black @xl:bg-[#f5f5f7] @xl:dark:bg-[#1e1e20]">
			{/* macOS Desktop Top Header */}
			<div className="hidden @xl:flex shrink-0 items-center justify-between px-6 pt-5 pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
				<h1 className="text-[22px] font-bold tracking-[-0.015em] text-gray-900 dark:text-white">
					{tabCountLabel}
				</h1>
				<div className="flex items-center gap-3">
					<button
						type="button"
						onClick={onAddTab}
						aria-label="New tab"
						className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/[0.05] dark:bg-white/[0.1] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] text-xs font-medium text-ios-blue active:scale-[0.97] transition-all"
					>
						<Plus aria-hidden="true" size={14} />
						<span>New Tab</span>
					</button>
					<button
						type="button"
						onClick={onDone}
						aria-label="Done viewing tabs"
						className="text-ios-blue text-sm font-semibold px-1 active:opacity-50 transition-opacity"
					>
						Done
					</button>
				</div>
			</div>

			{/* Scrollable Tab Cards Grid */}
			<div className="flex-1 overflow-y-auto px-4 @xl:px-6 pt-4 @xl:pt-5 pb-28 @xl:pb-6">
				<div className="max-w-3xl mx-auto">
					<div className="grid grid-cols-2 @lg:grid-cols-3 gap-3.5">
						{tabs.map(t => {
							const u = currentUrl(t);
							const isActive = active !== null && t.id === active.id;
							return (
								<div
									key={t.id}
									className={`relative rounded-2xl border overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.06)] transition-colors ${
										isActive
											? 'border-ios-blue ring-1 ring-ios-blue/30'
											: 'border-black/[0.06] dark:border-white/10'
									} bg-white dark:bg-[#1c1c1e] @xl:dark:bg-[#2a2a2c]`}
								>
									<button
										type="button"
										onClick={() => onOpenTab(t.id)}
										aria-label={u ? `Open ${displayHost(u)}` : 'Open empty tab'}
										className="w-full p-3.5 pr-10 text-left active:opacity-60 transition-opacity"
									>
										<span
											aria-hidden="true"
											className="w-10 h-10 rounded-xl bg-ios-blue/12 text-ios-blue text-lg font-semibold flex items-center justify-center mb-3"
										>
											{u ? displayHost(u).charAt(0).toUpperCase() : '+'}
										</span>
										<span className="block text-sm font-semibold truncate text-gray-900 dark:text-white">
											{u ? displayHost(u) : 'Start Page'}
										</span>
										<span className="block text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
											{u ?? 'No page open'}
										</span>
									</button>
									<button
										type="button"
										onClick={() => onCloseTab(t.id)}
										aria-label={u ? `Close ${displayHost(u)}` : 'Close tab'}
										className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-black/[0.08] dark:bg-white/[0.14] hover:bg-black/[0.15] dark:hover:bg-white/[0.22] text-gray-700 dark:text-gray-200 flex items-center justify-center active:scale-90 transition-all after:absolute after:-inset-2 after:content-['']"
									>
										<X aria-hidden="true" size={14} strokeWidth={2.4} />
									</button>
								</div>
							);
						})}
					</div>
				</div>
			</div>

			{/* iOS 26/27 Liquid Glass Floating Bottom Tab Overview Pill */}
			<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-4 pt-1.5 select-none">
				<div className="ios-glass-pill pointer-events-auto h-[52px] rounded-full grid grid-cols-3 items-center px-5">
					<button
						type="button"
						onClick={onAddTab}
						aria-label="New tab"
						className="justify-self-start w-9 h-9 -ml-1.5 flex items-center justify-center rounded-full text-ios-blue active:scale-90 transition-transform"
					>
						<Plus aria-hidden="true" size={22} strokeWidth={2} />
					</button>
					<h1 className="justify-self-center text-[15px] font-semibold tracking-tight text-gray-900 dark:text-white">
						{tabCountLabel}
					</h1>
					<button
						type="button"
						onClick={onDone}
						aria-label="Done viewing tabs"
						className="justify-self-end text-ios-blue text-[16px] font-semibold active:opacity-50 transition-opacity"
					>
						Done
					</button>
				</div>
			</div>
		</div>
	);
}
