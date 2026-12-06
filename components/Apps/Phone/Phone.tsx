'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useSettingsStore } from '../../../stores/settings';
import { triggerHaptic } from '../../../utils/haptic';
import {
	addCallLog,
	addFavorite,
	formatCallDuration,
	formatCallTime,
	loadFavoritesResult,
	loadRecentsResult,
	removeFavorite,
	saveFavorites,
	saveRecents,
	type CallLogEntry,
	type FavoriteEntry,
} from './recents';
import { ContactsTab, FavoritesTab, RecentsTab, VoicemailTab } from './PhoneTabs';
import KeypadView from './KeypadView';
import ActiveCallOverlay from './ActiveCallOverlay';

const MAX_DIGITS = 20;

type Tab = 'favorites' | 'recents' | 'contacts' | 'keypad' | 'voicemail';
type SidebarTab = Exclude<Tab, 'keypad'>;

const PHONE_TABS: readonly { id: Tab; label: string }[] = [
	{ id: 'favorites', label: 'Favorites' },
	{ id: 'recents', label: 'Recents' },
	{ id: 'contacts', label: 'Contacts' },
	{ id: 'keypad', label: 'Keypad' },
	{ id: 'voicemail', label: 'Voicemail' },
];

function renderPhoneTabIcon(id: Tab, isActive: boolean) {
	switch (id) {
		case 'favorites':
			return isActive ? (
				<svg aria-hidden="true" className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
					<path d="M12 2.6l2.86 5.8 6.4.93-4.63 4.51 1.09 6.37L12 17.2l-5.72 3.01 1.09-6.37-4.63-4.51 6.4-.93L12 2.6Z" />
				</svg>
			) : (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.65"
					strokeLinejoin="round"
				>
					<path d="M12 3.1l2.7 5.48 6.05.88-4.38 4.26 1.03 6.02L12 16.9l-5.4 2.84 1.03-6.02L3.25 9.46l6.05-.88L12 3.1Z" />
				</svg>
			);
		case 'recents':
			return isActive ? (
				<svg aria-hidden="true" className="w-6 h-6" viewBox="0 0 24 24" fill="none">
					<defs>
						<mask id="phone-tab-recents-mask">
							<rect width="24" height="24" fill="white" />
							<path
								d="M12 7v5.2l3.4 2"
								stroke="black"
								strokeWidth="2.1"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</mask>
					</defs>
					<circle cx="12" cy="12" r="9.5" fill="currentColor" mask="url(#phone-tab-recents-mask)" />
				</svg>
			) : (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.65"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<circle cx="12" cy="12" r="9.25" />
					<path d="M12 7.2V12l3.2 1.9" />
				</svg>
			);
		case 'contacts':
			return isActive ? (
				<svg aria-hidden="true" className="w-6 h-6" viewBox="0 0 24 24" fill="none">
					<defs>
						<mask id="phone-tab-contacts-mask">
							<rect width="24" height="24" fill="white" />
							<circle cx="12" cy="9.2" r="3.1" fill="black" />
							<path d="M6.4 18.6c.9-2.8 3-4.3 5.6-4.3s4.7 1.5 5.6 4.3" fill="black" />
						</mask>
					</defs>
					<circle cx="12" cy="12" r="9.5" fill="currentColor" mask="url(#phone-tab-contacts-mask)" />
				</svg>
			) : (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.65"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<circle cx="12" cy="12" r="9.25" />
					<circle cx="12" cy="9.2" r="2.8" />
					<path d="M6.8 18.7c1-2.5 2.9-3.9 5.2-3.9s4.2 1.4 5.2 3.9" />
				</svg>
			);
		case 'keypad':
			return (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill={isActive ? 'currentColor' : 'none'}
					stroke={isActive ? 'none' : 'currentColor'}
					strokeWidth={isActive ? 0 : 1.5}
				>
					{[5.5, 11.2, 16.9].map(cy =>
						[6.2, 12, 17.8].map(cx => (
							<circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={isActive ? 2.15 : 1.8} />
						))
					)}
					<circle cx="12" cy="21.4" r={isActive ? 1.85 : 1.55} />
				</svg>
			);
		case 'voicemail':
			return (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth={isActive ? '2.15' : '1.65'}
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<circle cx="6.5" cy="12" r="3.75" fill={isActive ? 'currentColor' : 'none'} fillOpacity={isActive ? '0.2' : '0'} />
					<circle cx="17.5" cy="12" r="3.75" fill={isActive ? 'currentColor' : 'none'} fillOpacity={isActive ? '0.2' : '0'} />
					<line x1="6.5" y1="15.75" x2="17.5" y2="15.75" />
				</svg>
			);
	}
}

const SIDEBAR_TABS: readonly { id: SidebarTab; label: string }[] = [
	{ id: 'recents', label: 'Recents' },
	{ id: 'contacts', label: 'Contacts' },
	{ id: 'favorites', label: 'Favorites' },
	{ id: 'voicemail', label: 'Voicemail' },
];

export default function Phone() {
	const { darkMode } = useSettingsStore();
	const [tab, setTab] = useState<Tab>('keypad');
	const [number, setNumber] = useState('');
	const [recents, setRecents] = useState<CallLogEntry[]>([]);
	const [favorites, setFavorites] = useState<FavoriteEntry[]>([]);
	const [contactQuery, setContactQuery] = useState('');
	const [persistError, setPersistError] = useState(false);
	const [activeCall, setActiveCall] = useState<{ number: string; startedAt: number } | null>(null);
	const [elapsed, setElapsed] = useState(0);
	const recentsCorruptedRef = useRef(false);
	const favoritesCorruptedRef = useRef(false);

	useEffect(() => {
		const recentsRes = loadRecentsResult();
		const favoritesRes = loadFavoritesResult();
		recentsCorruptedRef.current = recentsRes.corrupted;
		favoritesCorruptedRef.current = favoritesRes.corrupted;
		setRecents(recentsRes.data);
		setFavorites(favoritesRes.data);
		if (recentsRes.corrupted || favoritesRes.corrupted) setPersistError(true);
	}, []);

	useEffect(() => {
		if (!activeCall) return;
		setElapsed(0);
		const timer = setInterval(() => {
			setElapsed(Math.floor((Date.now() - activeCall.startedAt) / 1000));
		}, 1000);
		return () => clearInterval(timer);
	}, [activeCall]);

	const inputDigit = (digit: string) => {
		triggerHaptic('light');
		setNumber(prev => (prev.length >= MAX_DIGITS ? prev : prev + digit));
	};

	const backspace = () => {
		triggerHaptic('light');
		setNumber(prev => prev.slice(0, -1));
	};

	const startCall = (to: string) => {
		const target = to.trim();
		if (!target) return;
		triggerHaptic('medium');
		setActiveCall({ number: target, startedAt: Date.now() });
	};

	const endCall = () => {
		if (!activeCall) return;
		triggerHaptic('medium');
		const durationSec = Math.floor((Date.now() - activeCall.startedAt) / 1000);
		const next = addCallLog(recents, {
			number: activeCall.number,
			startedAt: new Date(activeCall.startedAt).toISOString(),
			durationSec,
		});
		setRecents(next);
		if (recentsCorruptedRef.current || !saveRecents(next)) setPersistError(true);
		setActiveCall(null);
		setNumber('');
	};

	const handleAddNumber = () => {
		const target = number.trim();
		if (!target) return;
		triggerHaptic('medium');
		const next = addFavorite(favorites, target);
		setFavorites(next);
		if (favoritesCorruptedRef.current || !saveFavorites(next)) setPersistError(true);
		setNumber('');
	};

	const handleRemoveFavorite = (target: string) => {
		triggerHaptic('medium');
		const next = removeFavorite(favorites, target);
		setFavorites(next);
		if (favoritesCorruptedRef.current || !saveFavorites(next)) setPersistError(true);
	};

	const handleClearRecents = () => {
		triggerHaptic('medium');
		setRecents([]);
		if (recentsCorruptedRef.current || !saveRecents([])) setPersistError(true);
	};

	const handleRedialLast = () => {
		const latest = recents[0];
		if (!latest) return;
		triggerHaptic('light');
		setNumber(latest.number);
	};

	// Contacts are derived from real activity: favorited and dialed numbers.
	const contacts = useMemo(() => {
		const seen = new Set<string>();
		const list: { number: string; sub: string }[] = [];
		for (const f of favorites) {
			if (!seen.has(f.number)) {
				seen.add(f.number);
				list.push({ number: f.number, sub: `Added ${formatCallTime(f.addedAt)}` });
			}
		}
		for (const r of recents) {
			if (!seen.has(r.number)) {
				seen.add(r.number);
				list.push({
					number: r.number,
					sub: `${formatCallTime(r.startedAt)} · ${formatCallDuration(r.durationSec)}`,
				});
			}
		}
		const q = contactQuery.trim().toLowerCase();
		return q ? list.filter(c => c.number.toLowerCase().includes(q)) : list;
	}, [favorites, recents, contactQuery]);

	const sidebarTab: SidebarTab = tab === 'keypad' ? 'recents' : tab;

	return (
		<div
			className={`phone-app @container relative w-full h-full overflow-hidden font-sans select-none transition-colors duration-300 ${
				darkMode ? 'bg-black md:bg-[#1e1e20] text-white' : 'bg-white md:bg-[#f5f5f7] text-black'
			}`}
		>
			<div className="w-full h-full flex flex-col overflow-hidden">
				{/* Compact desktop macOS segmented control bar (md+ and < @xl) */}
				<div
					role="tablist"
					aria-label="Phone sections"
					className={`hidden md:flex @xl:hidden shrink-0 h-[44px] px-2.5 items-center border-b ${
						darkMode ? 'bg-[#18181a] border-white/10' : 'bg-[#ececef] border-black/10'
					}`}
				>
					<div
						className={`w-full flex items-center gap-0.5 p-0.5 rounded-[8px] ${
							darkMode ? 'bg-white/[0.07]' : 'bg-black/[0.06]'
						}`}
					>
						{PHONE_TABS.map(({ id, label }) => {
							const active = tab === id;
							return (
								<button
									key={id}
									type="button"
									role="tab"
									aria-selected={active}
									aria-label={label}
									onClick={() => {
										triggerHaptic('light');
										setTab(id);
									}}
									className={`flex-1 min-w-0 px-1.5 py-1 rounded-[6px] text-[11px] font-medium truncate transition-all duration-150 active:scale-[0.98] ${
										active
											? darkMode
												? 'bg-[#3a3a3d] text-white shadow-xs'
												: 'bg-white text-black shadow-xs'
											: darkMode
												? 'text-[#98989d] hover:text-white'
												: 'text-[#6e6e73] hover:text-black'
									}`}
								>
									{label}
								</button>
							);
						})}
					</div>
				</div>

				{persistError && (
					<div
						role="alert"
						className="shrink-0 mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
					>
						Could not save call history. Storage may be unavailable — changes will be lost on reload.
					</div>
				)}

				{/* Main body: single-pane on < @xl, macOS Tahoe 2-pane split on @xl+ */}
				<div className="flex-1 min-h-0 flex flex-col @xl:flex-row overflow-hidden">
					{/* Left sidebar (always visible on @xl+, active list on < @xl when not on keypad) */}
					<div
						className={`${
							tab === 'keypad' ? 'hidden @xl:flex' : 'flex'
						} flex-1 @xl:flex-none @xl:w-[310px] @xl:shrink-0 min-h-0 flex-col @xl:border-r ${
							darkMode
								? '@xl:bg-[#161618] @xl:border-white/10'
								: '@xl:bg-[#f5f5f7] @xl:border-black/10'
						}`}
					>
						{/* Wide desktop sidebar segmented tab strip (@xl+ only) */}
						<div
							role="tablist"
							aria-label="Phone sections"
							className={`hidden @xl:flex shrink-0 h-[48px] px-3 items-center border-b ${
								darkMode ? 'border-white/10' : 'border-black/10'
							}`}
						>
							<div
								className={`w-full flex items-center gap-0.5 p-0.5 rounded-[8px] ${
									darkMode ? 'bg-white/[0.07]' : 'bg-black/[0.06]'
								}`}
							>
								{SIDEBAR_TABS.map(({ id, label }) => {
									const active = sidebarTab === id;
									return (
										<button
											key={id}
											type="button"
											role="tab"
											aria-selected={active}
											aria-label={label}
											onClick={() => {
												triggerHaptic('light');
												setTab(id);
											}}
											className={`flex-1 min-w-0 px-1.5 py-1 rounded-[6px] text-[11px] font-medium truncate transition-all duration-150 active:scale-[0.98] ${
												active
													? darkMode
														? 'bg-[#3a3a3d] text-white shadow-xs'
														: 'bg-white text-black shadow-xs'
													: darkMode
														? 'text-[#98989d] hover:text-white'
														: 'text-[#6e6e73] hover:text-black'
											}`}
										>
											{label}
										</button>
									);
								})}
							</div>
						</div>

						{sidebarTab === 'favorites' && (
							<FavoritesTab
								favorites={favorites}
								darkMode={darkMode}
								onCall={startCall}
								onRemoveFavorite={handleRemoveFavorite}
							/>
						)}

						{sidebarTab === 'recents' && (
							<RecentsTab
								recents={recents}
								darkMode={darkMode}
								onCall={startCall}
								onClearRecents={handleClearRecents}
							/>
						)}

						{sidebarTab === 'contacts' && (
							<ContactsTab
								contacts={contacts}
								contactQuery={contactQuery}
								darkMode={darkMode}
								onContactQueryChange={setContactQuery}
								onCall={startCall}
							/>
						)}

						{sidebarTab === 'voicemail' && <VoicemailTab />}
					</div>

					{/* Right dialer pane (always visible on @xl+, full view on < @xl when tab === 'keypad') */}
					<div
						className={`${
							tab === 'keypad' ? 'flex' : 'hidden @xl:flex'
						} flex-1 min-h-0 flex-col @xl:items-center @xl:justify-center @xl:overflow-y-auto @xl:p-8 ${
							darkMode ? '@xl:bg-[#1e1e20]' : '@xl:bg-white'
						}`}
					>
						<KeypadView
							number={number}
							lastRecentNumber={recents[0]?.number ?? null}
							darkMode={darkMode}
							onAddNumber={handleAddNumber}
							onInputDigit={inputDigit}
							onCall={startCall}
							onRedialLast={handleRedialLast}
							onBackspace={backspace}
						/>
					</div>
				</div>

				{/* iOS 26/27 Liquid Glass Floating Pill Tab Bar */}
				<div
					role="tablist"
					aria-label="Phone sections"
					className="md:hidden @xl:hidden ios-floating-dock-inset shrink-0 px-3 pt-1.5 select-none"
				>
					<div className="ios-glass-pill h-[58px] rounded-full p-[4px] flex items-center gap-0.5">
						{PHONE_TABS.map(({ id, label }) => {
							const isActive = tab === id;
							return (
								<button
									key={id}
									type="button"
									role="tab"
									aria-selected={isActive}
									aria-label={label}
									onClick={() => {
										triggerHaptic('light');
										setTab(id);
									}}
									className={`relative flex-1 min-w-0 h-full rounded-full flex flex-col items-center justify-center gap-[2px] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
										isActive ? 'ios-glass-tab-active text-ios-blue' : 'text-ios-gray'
									}`}
								>
									{renderPhoneTabIcon(id, isActive)}
									<span className="text-[10px] font-medium leading-[12px] tracking-tight truncate max-w-full px-0.5">
										{label}
									</span>
								</button>
							);
						})}
					</div>
				</div>
			</div>

			<ActiveCallOverlay activeCall={activeCall} elapsed={elapsed} onEndCall={endCall} />
		</div>
	);
}
