'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { ExternalLink, Globe, Search } from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import { triggerHaptic } from '@/utils/haptic';
import {
	DEFAULT_FAVORITES,
	currentUrl,
	displayHost,
	extractSearchQuery,
	isLikelyFrameBlocked,
	loadBookmarksResult,
	loadHistoryResult,
	measureNativeScrollbarWidth,
	navigateTab,
	newTab,
	normalizeUrl,
	recordVisit,
	resolveEmbeddableUrl,
	saveBookmarks,
	saveHistory,
	toggleBookmark,
	type BrowserTab,
	type HistoryEntry,
} from './browsing';
import { SafariTabOverview } from './SafariTabOverview';
import { SafariStartPage } from './SafariStartPage';
import { SafariToolbar } from './SafariToolbar';
import { SafariSearchView } from './SafariSearchView';

export default function Safari() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const [tabs, setTabs] = useState<BrowserTab[]>(() => [newTab()]);
	const [activeId, setActiveId] = useState<string | null>(null);
	const [overview, setOverview] = useState(false);
	const [editing, setEditing] = useState(false);
	const [addressText, setAddressText] = useState('');
	const [loading, setLoading] = useState(false);
	const [reloadKey, setReloadKey] = useState(0);
	const [bookmarks, setBookmarks] = useState<string[]>([]);
	const [history, setHistory] = useState<HistoryEntry[]>([]);
	const [persistError, setPersistError] = useState(false);
	const [nativeScrollbarWidth, setNativeScrollbarWidth] = useState(0);
	const bookmarksCorruptedRef = useRef(false);
	const historyCorruptedRef = useRef(false);

	useEffect(() => {
		setNativeScrollbarWidth(measureNativeScrollbarWidth());
	}, []);

	useEffect(() => {
		const bookmarksRes = loadBookmarksResult();
		const historyRes = loadHistoryResult();
		bookmarksCorruptedRef.current = bookmarksRes.corrupted;
		historyCorruptedRef.current = historyRes.corrupted;
		setBookmarks(bookmarksRes.data);
		setHistory(historyRes.data);
		if (bookmarksRes.corrupted || historyRes.corrupted) setPersistError(true);
	}, []);

	const active = tabs.find(t => t.id === (activeId ?? tabs[0]?.id)) ?? tabs[0] ?? null;
	const url = active ? currentUrl(active) : null;

	const updateTab = (id: string, next: BrowserTab) => {
		setTabs(prev => prev.map(t => (t.id === id ? next : t)));
	};

	const navigate = (raw: string) => {
		const target = normalizeUrl(raw);
		if (!target || !active) return;
		triggerHaptic('medium');
		updateTab(active.id, navigateTab(active, target));
		const nextHistory = recordVisit(history, target);
		setHistory(nextHistory);
		if (historyCorruptedRef.current || !saveHistory(nextHistory)) setPersistError(true);
		setLoading(!isLikelyFrameBlocked(target));
		setEditing(false);
	};

	const goBack = () => {
		if (!active || active.hi < 0) return;
		triggerHaptic('light');
		const nextHi = active.hi - 1;
		const nextUrl = nextHi >= 0 ? (active.history[nextHi] ?? null) : null;
		updateTab(active.id, { ...active, hi: nextHi });
		setLoading(nextUrl !== null && !isLikelyFrameBlocked(nextUrl));
	};

	const goForward = () => {
		if (!active || active.hi >= active.history.length - 1) return;
		triggerHaptic('light');
		const nextHi = active.hi + 1;
		const nextUrl = active.history[nextHi] ?? null;
		updateTab(active.id, { ...active, hi: nextHi });
		setLoading(nextUrl !== null && !isLikelyFrameBlocked(nextUrl));
	};

	const reload = () => {
		if (!url || frameBlocked) return;
		triggerHaptic('light');
		setLoading(true);
		setReloadKey(k => k + 1);
	};

	const openExternal = () => {
		if (!url) return;
		triggerHaptic('light');
		window.open(url, '_blank', 'noopener,noreferrer');
	};

	const toggleCurrentBookmark = () => {
		if (!url) return;
		triggerHaptic('light');
		const next = toggleBookmark(bookmarks, url);
		setBookmarks(next);
		if (bookmarksCorruptedRef.current || !saveBookmarks(next)) setPersistError(true);
	};

	const openTab = (id: string) => {
		triggerHaptic('light');
		const target = tabs.find(t => t.id === id);
		if (!target || currentUrl(target) === null) {
			setLoading(false);
		}
		setActiveId(id);
		setOverview(false);
		setEditing(false);
	};

	const closeTab = (id: string) => {
		triggerHaptic('medium');
		const rest = tabs.filter(t => t.id !== id);
		const kept = rest.length > 0 ? rest : [newTab()];
		setTabs(kept);
		if (activeId === id || !rest.some(t => t.id === activeId)) {
			const nextActive = kept[0] ?? null;
			setActiveId(nextActive?.id ?? null);
			if (!nextActive || currentUrl(nextActive) === null) {
				setLoading(false);
			}
		}
	};

	const addTab = () => {
		triggerHaptic('light');
		const tab = newTab();
		setTabs(prev => [...prev, tab]);
		setActiveId(tab.id);
		setLoading(false);
		setOverview(false);
		setEditing(false);
	};

	const clearHistory = () => {
		triggerHaptic('medium');
		setHistory([]);
		if (historyCorruptedRef.current || !saveHistory([])) setPersistError(true);
	};

	const handleSearchLoaded = useCallback(() => setLoading(false), []);
	const searchQuery = url ? extractSearchQuery(url) : null;
	const embedUrl = url && !searchQuery ? resolveEmbeddableUrl(url) : null;
	const frameBlocked = url && !searchQuery && !embedUrl ? isLikelyFrameBlocked(url) : false;
	const iframeSrc = embedUrl ?? url;
	const isSameOriginFrame = (() => {
		if (!iframeSrc || typeof window === 'undefined') return false;
		try {
			return new URL(iframeSrc).origin === window.location.origin;
		} catch {
			return false;
		}
	})();

	const favorites = [
		...DEFAULT_FAVORITES,
		...bookmarks.filter(b => !DEFAULT_FAVORITES.includes(b)),
	];
	const saved = url !== null && bookmarks.includes(url);

	return (
		<div
			className={`safari-app @container relative w-full h-full flex flex-col overflow-hidden font-sans select-none ${
				darkMode ? 'bg-black text-white' : 'bg-[#f2f2f7] @xl:bg-white text-black'
			}`}
		>
			{persistError && (
				<div
					role="alert"
					className="shrink-0 mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
				>
					Could not save browsing data. Storage may be unavailable — changes will be lost on reload.
				</div>
			)}

			{/* Web area / start page / search / overview */}
			<div className="flex-1 min-h-0 relative overflow-hidden flex flex-col">
				{overview ? (
					<SafariTabOverview
						tabs={tabs}
						active={active}
						onDone={() => setOverview(false)}
						onOpenTab={openTab}
						onCloseTab={closeTab}
						onAddTab={addTab}
					/>
				) : url === null ? (
					<SafariStartPage
						favorites={favorites}
						history={history}
						darkMode={darkMode}
						onNavigate={navigate}
						onClearHistory={clearHistory}
					/>
				) : searchQuery ? (
					<SafariSearchView
						key={`${active?.id ?? 'none'}:${searchQuery}:${reloadKey}`}
						query={searchQuery}
						darkMode={darkMode}
						onNavigate={navigate}
						onLoaded={handleSearchLoaded}
					/>
				) : frameBlocked ? (
					<div
						className={`motion-fast-enter flex-1 flex items-center justify-center p-6 pb-32 @xl:pb-6 ${
							darkMode
								? 'bg-black @xl:bg-[#1c1c1e] text-white'
								: 'bg-[#f2f2f7] @xl:bg-[#f5f5f7] text-black'
						}`}
					>
						<div
							className={`w-full max-w-sm rounded-2xl p-6 text-center border shadow-lg space-y-4 ${
								darkMode
									? 'bg-[#1c1c1e] @xl:bg-[#2c2c2e]/85 border-white/10'
									: 'bg-white border-black/[0.06]'
							}`}
						>
							<div className="w-12 h-12 mx-auto rounded-2xl bg-ios-blue/12 text-ios-blue flex items-center justify-center">
								<Globe aria-hidden="true" size={24} />
							</div>
							<div className="space-y-1">
								<h2 className="text-base font-semibold tracking-tight">{displayHost(url)}</h2>
								<p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
									{displayHost(url)} blocks embedded previews in web browsers for security.
								</p>
							</div>
							<div className="flex flex-col gap-2 pt-1">
								<button
									type="button"
									onClick={openExternal}
									className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-ios-blue hover:brightness-110 text-white text-xs font-semibold py-2.5 px-4 active:scale-[0.98] transition-all"
								>
									<span>Open in New Tab</span>
									<ExternalLink aria-hidden="true" size={13} />
								</button>
								<button
									type="button"
									onClick={() => {
										const topic = displayHost(url).split('.')[0] || displayHost(url);
										navigate(topic);
									}}
									className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-black/[0.06] dark:bg-white/[0.1] hover:bg-black/[0.1] dark:hover:bg-white/[0.16] text-xs font-medium py-2 px-4 active:scale-[0.98] transition-all"
								>
									<Search aria-hidden="true" size={12} />
									<span>
										Search &ldquo;{displayHost(url).split('.')[0] || displayHost(url)}&rdquo; in
										Safari
									</span>
								</button>
							</div>
						</div>
					</div>
				) : (
					<div
						className={`flex-1 min-h-0 relative overscroll-contain touch-pan-x touch-pan-y ${
							nativeScrollbarWidth > 0 ? 'overflow-hidden' : 'overflow-auto scrollbar-hide'
						}`}
						style={{ WebkitOverflowScrolling: 'touch' }}
					>
						<iframe
							key={`${active?.id ?? 'none'}:${iframeSrc}:${reloadKey}`}
							src={iframeSrc ?? undefined}
							title="Browser"
							scrolling="yes"
							sandbox={
								isSameOriginFrame
									? 'allow-scripts allow-forms allow-popups allow-downloads'
									: 'allow-scripts allow-same-origin allow-forms allow-popups allow-downloads allow-presentation'
							}
							allow={
								embedUrl
									? 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen'
									: undefined
							}
							allowFullScreen={Boolean(embedUrl)}
							style={{
								width: nativeScrollbarWidth > 0 ? `calc(100% + ${nativeScrollbarWidth}px)` : '100%',
								colorScheme: darkMode ? 'dark' : 'light',
							}}
							className="block h-full border-0 bg-white"
							onLoad={() => setLoading(false)}
						/>
					</div>
				)}
			</div>

			{!overview && (
				<SafariToolbar
					tabs={tabs}
					active={active}
					url={url}
					editing={editing}
					addressText={addressText}
					loading={loading}
					saved={saved}
					tabCount={tabs.length}
					setAddressText={setAddressText}
					setEditing={setEditing}
					onNavigate={navigate}
					onReload={reload}
					onGoBack={goBack}
					onGoForward={goForward}
					onOpenExternal={openExternal}
					onToggleBookmark={toggleCurrentBookmark}
					onOpenTab={openTab}
					onCloseTab={closeTab}
					onAddTab={addTab}
					onShowOverview={() => {
						triggerHaptic('light');
						setOverview(true);
					}}
				/>
			)}
		</div>
	);
}
