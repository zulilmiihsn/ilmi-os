'use client';

import { displayHost, type HistoryEntry } from './browsing';

interface SafariStartPageProps {
	favorites: string[];
	history: HistoryEntry[];
	darkMode: boolean;
	onNavigate: (url: string) => void;
	onClearHistory: () => void;
}

export function SafariStartPage({
	favorites,
	history,
	darkMode,
	onNavigate,
	onClearHistory,
}: SafariStartPageProps) {
	return (
		<div
			className={`@container absolute inset-0 overflow-y-auto px-5 md:px-8 pt-4 md:pt-8 pb-6 ${
				darkMode ? 'bg-black md:bg-[#1e1e20]' : 'bg-[#f2f2f7] md:bg-[#f5f5f7]'
			}`}
		>
			<div className="max-w-4xl mx-auto">
				<h1 className="sr-only">Start Page</h1>
				<h2 className="text-[20px] md:text-[18px] font-bold tracking-tight mb-3 md:mb-4">
					Favorites
				</h2>
				<div className="grid grid-cols-4 @lg:grid-cols-6 @2xl:grid-cols-8 gap-3.5 md:gap-5 mb-7 md:mb-9">
					{favorites.map(f => (
						<button
							key={f}
							type="button"
							onClick={() => onNavigate(f)}
							aria-label={`Open ${displayHost(f)}`}
							className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
						>
							<span
								aria-hidden="true"
								className="w-14 h-14 md:w-16 md:h-16 rounded-[14px] md:rounded-[16px] bg-white dark:bg-[#1c1c1e] md:dark:bg-[#2a2a2c] shadow-[0_2px_8px_rgba(0,0,0,0.06)] border border-black/5 dark:border-white/10 text-ios-blue text-xl font-semibold flex items-center justify-center"
							>
								{displayHost(f).charAt(0).toUpperCase()}
							</span>
							<span className="text-[11px] md:text-xs font-medium truncate w-full text-center text-gray-800 dark:text-gray-200">
								{displayHost(f)}
							</span>
						</button>
					))}
				</div>
				<div className="flex items-center justify-between mb-2.5 md:mb-3">
					<h2 className="text-[20px] md:text-[18px] font-bold tracking-tight">History</h2>
					{history.length > 0 && (
						<button
							type="button"
							onClick={onClearHistory}
							aria-label="Clear history"
							className="text-xs text-ios-blue active:opacity-50 transition-opacity"
						>
							Clear
						</button>
					)}
				</div>
				{history.length === 0 ? (
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Pages you visit will appear here.
					</p>
				) : (
					<div
						className={`rounded-xl overflow-hidden border ${
							darkMode
								? 'bg-[#1c1c1e] md:bg-[#262628] border-white/10'
								: 'bg-white border-black/5 shadow-[0_1px_4px_rgba(0,0,0,0.04)]'
						}`}
					>
						{history.slice(0, 10).map((h, i, arr) => (
							<button
								key={`${h.url}-${h.at}`}
								onClick={() => onNavigate(h.url)}
								aria-label={`Revisit ${displayHost(h.url)}`}
								className={`w-full text-left px-4 py-2.5 active:bg-black/5 dark:active:bg-white/10 transition-colors ${
									i < arr.length - 1 ? 'border-b border-black/5 dark:border-white/10' : ''
								}`}
							>
								<span className="block text-sm font-normal truncate">{displayHost(h.url)}</span>
								<span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
									{h.url}
								</span>
							</button>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
