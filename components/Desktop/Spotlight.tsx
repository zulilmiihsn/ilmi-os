'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { Calculator, Check, Clock, FileText, Folder, Search } from 'lucide-react';
import { useAppsStore } from '@/stores/apps';
import { isMacosApp } from '@/types';
import { searchItems } from '@/utils/fileSystem';
import { evaluateMathExpression, type SpotlightMathResult } from '@/utils/spotlightMath';
import {
	clearSpotlightRecentQueries,
	createEmptySpotlightUsage,
	loadSpotlightUsageResult,
	rankAppsByUsage,
	recordAppLaunch,
	recordSpotlightQuery,
	type SpotlightUsage,
} from '@/utils/spotlightHistory';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { preloadAppComponent } from '@/utils/appComponents';

interface SpotlightProps {
	isOpen: boolean;
	onClose: () => void;
}

interface SpotlightResult {
	id: string;
	title: string;
	subtitle: string;
	kind: 'calculator' | 'app' | 'folder' | 'file';
	icon?: string;
	componentName?: string;
	calc?: SpotlightMathResult;
	isTopHit?: boolean;
	onSelect: () => void;
}

export default function Spotlight({ isOpen, onClose }: SpotlightProps) {
	const [query, setQuery] = useState('');
	const [activeIndex, setActiveIndex] = useState(0);
	const [copied, setCopied] = useState(false);
	const [usage, setUsage] = useState<SpotlightUsage>(createEmptySpotlightUsage);
	const inputRef = useRef<HTMLInputElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const usageRef = useRef<SpotlightUsage>(usage);
	const queryRef = useRef(query);
	queryRef.current = query;
	const isOpenRef = useRef(isOpen);
	isOpenRef.current = isOpen;
	const allApps = useAppsStore(state => state.apps);
	useFocusTrap(isOpen, containerRef);
	useRestoreFocus(isOpen, containerRef);

	useEffect(() => {
		const initial = loadSpotlightUsageResult();
		if (initial.status === 'valid') {
			usageRef.current = initial.data;
			setUsage(initial.data);
		}
	}, []);

	useEffect(() => {
		const handleOpenApp = (event: Event) => {
			const detail = (event as CustomEvent<unknown>).detail;
			if (typeof detail !== 'string' || detail.trim().length === 0) return;
			const { usage: updated } = recordAppLaunch(detail, usageRef.current);
			usageRef.current = updated;
			setUsage(updated);
		};
		window.addEventListener('ilmi:open-app', handleOpenApp);
		return () => window.removeEventListener('ilmi:open-app', handleOpenApp);
	}, []);

	const clearCopyTimer = useCallback(() => {
		if (copyTimerRef.current !== null) {
			clearTimeout(copyTimerRef.current);
			copyTimerRef.current = null;
		}
	}, []);

	const persistCurrentQuery = useCallback(() => {
		const activeQuery = queryRef.current.trim();
		if (!activeQuery) return;
		const { usage: updated } = recordSpotlightQuery(activeQuery, usageRef.current);
		usageRef.current = updated;
		setUsage(updated);
	}, []);

	const openDesktopApp = useCallback(
		(appId: string) => {
			clearCopyTimer();
			setCopied(false);
			persistCurrentQuery();
			window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: appId }));
			onClose();
		},
		[clearCopyTimer, persistCurrentQuery, onClose]
	);

	const copyCalcResult = useCallback(
		async (formatted: string) => {
			clearCopyTimer();
			persistCurrentQuery();
			const clipboard = navigator.clipboard;
			if (!clipboard?.writeText) return;
			try {
				await clipboard.writeText(formatted);
			} catch {
				return;
			}
			if (!isOpenRef.current) return;
			setCopied(true);
			copyTimerRef.current = setTimeout(() => {
				copyTimerRef.current = null;
				setCopied(false);
				onClose();
			}, 450);
		},
		[clearCopyTimer, persistCurrentQuery, onClose]
	);

	const handleSelectRecentQuery = useCallback((recent: string) => {
		setQuery(recent);
		inputRef.current?.focus();
	}, []);

	const handleClearRecentQueries = useCallback(() => {
		const { usage: updated } = clearSpotlightRecentQueries(usageRef.current);
		usageRef.current = updated;
		setUsage(updated);
		inputRef.current?.focus();
	}, []);

	const frequentApps = useMemo(() => {
		const usedApps = allApps.filter(app => isMacosApp(app) && (usage.appCounts[app.id] ?? 0) > 0);
		return rankAppsByUsage(usedApps, usage.appCounts).slice(0, 4);
	}, [allApps, usage.appCounts]);

	const results = useMemo<SpotlightResult[]>(() => {
		const trimmed = query.trim().toLowerCase();
		if (!trimmed) return [];

		const calcMatch = evaluateMathExpression(query);
		const calcMatches: SpotlightResult[] = calcMatch
			? [
					{
						id: 'calc-result',
						title: calcMatch.formatted,
						subtitle: calcMatch.expression,
						kind: 'calculator',
						calc: calcMatch,
						onSelect: () => {
							void copyCalcResult(calcMatch.formatted);
						},
					},
				]
			: [];

		const matchingApps = allApps.filter(app => {
			if (!isMacosApp(app)) return false;
			const displayName =
				'macosName' in app && typeof app.macosName === 'string' ? app.macosName : app.name;
			return (
				app.name.toLowerCase().includes(trimmed) ||
				displayName.toLowerCase().includes(trimmed) ||
				app.id.toLowerCase().includes(trimmed)
			);
		});

		const appMatches: SpotlightResult[] = rankAppsByUsage(matchingApps, usage.appCounts, trimmed)
			.slice(0, 6)
			.map((app, index) => {
				const displayName =
					'macosName' in app && typeof app.macosName === 'string' ? app.macosName : app.name;
				const count = usage.appCounts[app.id] ?? 0;
				return {
					id: `app-${app.id}`,
					title: displayName,
					subtitle: displayName !== app.name ? `Application — ${app.name}` : 'Application',
					kind: 'app',
					icon: app.icon,
					componentName: app.component,
					isTopHit: index === 0 && count > 0,
					onSelect: () => openDesktopApp(app.id),
				};
			});

		const fileMatches: SpotlightResult[] = searchItems(trimmed)
			.slice(0, 6)
			.map(item => ({
				id: `fs-${item.id}`,
				title: item.name,
				subtitle: item.type === 'folder' ? 'Folder — Open in Finder' : 'File — Open in Finder',
				kind: item.type,
				onSelect: () => openDesktopApp('finder'),
			}));

		return [...calcMatches, ...appMatches, ...fileMatches];
	}, [query, allApps, usage.appCounts, openDesktopApp, copyCalcResult]);

	useEffect(() => {
		setActiveIndex(0);
		setCopied(false);
		clearCopyTimer();
	}, [query, clearCopyTimer]);

	useEffect(() => {
		if (!isOpen) return;
		const activeComponent = results[activeIndex]?.componentName;
		if (activeComponent) preloadAppComponent(activeComponent);
	}, [isOpen, results, activeIndex]);

	useEffect(() => {
		if (!isOpen) {
			clearCopyTimer();
			setCopied(false);
			return;
		}
		setQuery('');
		setActiveIndex(0);
		setCopied(false);
		const refreshed = loadSpotlightUsageResult();
		if (refreshed.status === 'valid') {
			usageRef.current = refreshed.data;
			setUsage(refreshed.data);
		}
		// Focus input when opened; clear the timer if closed quickly.
		const timer = setTimeout(() => {
			inputRef.current?.focus();
		}, 10);
		return () => {
			clearTimeout(timer);
			clearCopyTimer();
		};
	}, [isOpen, clearCopyTimer]);

	useEffect(() => {
		if (!isOpen) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				onClose();
			} else if (e.key === 'ArrowDown' && results.length > 0) {
				e.preventDefault();
				setActiveIndex(prev => (prev + 1) % results.length);
			} else if (e.key === 'ArrowUp' && results.length > 0) {
				e.preventDefault();
				setActiveIndex(prev => (prev - 1 + results.length) % results.length);
			} else if (e.key === 'Enter' && results.length > 0) {
				e.preventDefault();
				const picked = results[activeIndex] ?? results[0];
				picked?.onSelect();
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [isOpen, onClose, results, activeIndex]);

	return (
		<>
			{/* Backdrop - click to close. Always rendered but pointer-events managed. */}
			<div
				className={`fixed inset-0 z-[10000] bg-transparent transition-opacity duration-200 ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
				onClick={onClose}
			/>

			{/* Spotlight Bar */}
			<div
				ref={containerRef}
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label={isOpen ? 'Spotlight Search' : undefined}
				aria-hidden={!isOpen}
				className={`spotlight-container fixed top-[20%] left-1/2 w-[min(600px,calc(100vw-2rem))] z-[10001] ${
					isOpen ? 'pointer-events-auto will-change-[transform,opacity]' : 'pointer-events-none'
				}`}
				// Visibility (not just opacity) keeps the closed bar out of
				// keyboard focus. The delayed hide preserves the exit
				// animation, while showing flips immediately so that
				// programmatic focus is not swallowed by a hidden element.
				style={{
					opacity: isOpen ? 1 : 0,
					transform: isOpen
						? 'translate3d(-50%, 0, 0) scale(1)'
						: 'translate3d(-50%, -12px, 0) scale(0.94)',
					visibility: isOpen ? 'visible' : 'hidden',
					transition:
						'opacity 0.24s cubic-bezier(0.22,1,0.36,1), transform 0.26s cubic-bezier(0.22,1,0.36,1), visibility 0s linear ' +
						(isOpen ? '0s' : '0.26s'),
				}}
			>
				<div className="bg-white/70 dark:bg-[#1e1e20]/72 backdrop-blur-2xl saturate-150 rounded-2xl border border-black/10 dark:border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col">
					<div className="flex items-center px-4 h-16 gap-3">
						<Search
							aria-hidden="true"
							size={20}
							className="text-gray-600 dark:text-gray-300 opacity-80 shrink-0"
						/>
						<input
							ref={inputRef}
							id="spotlight-search"
							name="spotlight-search"
							type="text"
							value={query}
							onChange={e => setQuery(e.target.value)}
							placeholder="Spotlight Search"
							aria-label="Spotlight Search"
							className="flex-1 bg-transparent border-none outline-none text-[22px] text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 font-light h-full tracking-tight"
						/>
					</div>

					{/* Empty-Query Recent Searches & Frequent Apps */}
					{query.trim().length === 0 &&
						(usage.recentQueries.length > 0 || frequentApps.length > 0) && (
							<div className="border-t border-gray-400/20 px-4 py-3 space-y-2.5">
								{usage.recentQueries.length > 0 && (
									<div>
										<div className="flex items-center justify-between mb-1.5">
											<span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
												Recent Searches
											</span>
											<button
												type="button"
												onClick={handleClearRecentQueries}
												className="text-[11px] font-medium text-ios-blue hover:opacity-80 active:scale-[0.98] transition-opacity"
											>
												Clear
											</button>
										</div>
										<div className="flex flex-wrap gap-1.5">
											{usage.recentQueries.map(recent => (
												<button
													key={recent}
													type="button"
													onClick={() => handleSelectRecentQuery(recent)}
													className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] text-gray-800 dark:text-gray-100 active:scale-[0.98] transition-colors"
												>
													<Clock aria-hidden="true" size={11} className="opacity-65 shrink-0" />
													<span className="truncate max-w-[160px]">{recent}</span>
												</button>
											))}
										</div>
									</div>
								)}

								{frequentApps.length > 0 && (
									<div>
										<div className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
											Frequently Used
										</div>
										<div className="flex flex-wrap gap-1.5">
											{frequentApps.map(app => {
												const displayName =
													'macosName' in app && typeof app.macosName === 'string'
														? app.macosName
														: app.name;
												return (
													<button
														key={app.id}
														type="button"
														onClick={() => openDesktopApp(app.id)}
														className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] text-gray-800 dark:text-gray-100 active:scale-[0.98] transition-colors"
													>
														{app.icon.startsWith('/') && (
															<Image
																src={app.icon}
																alt=""
																width={16}
																height={16}
																className="object-contain rounded-[4px] shrink-0"
																unoptimized
															/>
														)}
														<span className="truncate max-w-[140px]">{displayName}</span>
													</button>
												);
											})}
										</div>
									</div>
								)}
							</div>
						)}

					{/* Results Area */}
					{query.trim().length > 0 && (
						<div className="border-t border-gray-400/20 max-h-[360px] overflow-y-auto p-2">
							{results.length === 0 ? (
								<div className="px-3 py-4 text-center text-xs text-gray-500 dark:text-gray-400">
									No results for &quot;{query.trim()}&quot;
								</div>
							) : (
								<div role="listbox" aria-label="Spotlight results" className="space-y-0.5">
									{results.map((item, idx) => {
										const isSelected = idx === activeIndex;
										const prevItem = idx > 0 ? results[idx - 1] : undefined;
										const showCalcHeader = item.kind === 'calculator' && idx === 0;
										const showAppsHeader =
											item.kind === 'app' && (idx === 0 || prevItem?.kind !== 'app');
										const showFilesHeader =
											(item.kind === 'folder' || item.kind === 'file') &&
											(idx === 0 || (prevItem?.kind !== 'folder' && prevItem?.kind !== 'file'));

										if (item.kind === 'calculator' && item.calc) {
											return (
												<div key={item.id}>
													{showCalcHeader && (
														<div className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
															Calculator
														</div>
													)}
													<button
														type="button"
														role="option"
														aria-selected={isSelected}
														onMouseEnter={() => setActiveIndex(idx)}
														onClick={item.onSelect}
														className={`w-full text-left px-3.5 py-3 rounded-xl flex items-center gap-3.5 transition-colors ${
															isSelected
																? 'bg-ios-blue text-white'
																: 'bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/10 text-gray-900 dark:text-white'
														}`}
													>
														<div
															className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
																isSelected
																	? 'bg-white/20 text-white'
																	: 'bg-amber-600/15 text-amber-600 dark:text-amber-400'
															}`}
														>
															<Calculator aria-hidden="true" size={20} />
														</div>
														<div className="min-w-0 flex-1">
															<div
																className={`text-[12px] font-medium leading-tight truncate ${
																	isSelected ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'
																}`}
															>
																{item.calc.expression}
															</div>
															<div className="text-[24px] font-light leading-tight tracking-tight tabular-nums truncate mt-0.5">
																= {item.calc.formatted}
															</div>
														</div>
														<div
															className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 ${
																copied
																	? isSelected
																		? 'bg-white/25 text-white'
																		: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
																	: isSelected
																		? 'bg-white/15 text-white/90'
																		: 'text-gray-500 dark:text-gray-400'
															}`}
														>
															{copied ? (
																<>
																	<Check aria-hidden="true" size={12} />
																	<span>Copied</span>
																</>
															) : (
																<span>Copy</span>
															)}
														</div>
													</button>
												</div>
											);
										}

										return (
											<div key={item.id}>
												{showAppsHeader && (
													<div
														className={`px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 ${
															idx > 0 ? 'pt-2.5' : 'pt-1'
														}`}
													>
														Applications
													</div>
												)}
												{showFilesHeader && (
													<div
														className={`px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 ${
															idx > 0 ? 'pt-2.5' : 'pt-1'
														}`}
													>
														Files
													</div>
												)}
												<button
													type="button"
													role="option"
													aria-selected={isSelected}
													onMouseEnter={() => setActiveIndex(idx)}
													onClick={item.onSelect}
													className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-3 transition-colors ${
														isSelected
															? 'bg-ios-blue text-white'
															: 'hover:bg-black/5 dark:hover:bg-white/10 text-gray-900 dark:text-white'
													}`}
												>
													{item.kind === 'app' && item.icon?.startsWith('/') ? (
														<div className="relative w-7 h-7 shrink-0">
															<Image
																src={item.icon}
																alt=""
																width={28}
																height={28}
																className="object-contain rounded-[6px]"
																unoptimized
															/>
														</div>
													) : (
														<div
															className={`w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 ${
																isSelected
																	? 'bg-white/20 text-white'
																	: 'bg-ios-blue/15 text-ios-blue'
															}`}
														>
															{item.kind === 'folder' ? (
																<Folder aria-hidden="true" size={15} />
															) : (
																<FileText aria-hidden="true" size={15} />
															)}
														</div>
													)}
													<div className="min-w-0 flex-1">
														<div className="text-[13px] font-medium leading-tight truncate">
															{item.title}
														</div>
														<div
															className={`text-[11px] leading-tight mt-0.5 truncate ${
																isSelected ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'
															}`}
														>
															{item.subtitle}
														</div>
													</div>
													{item.isTopHit && (
														<span
															className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wide ${
																isSelected
																	? 'bg-white/20 text-white'
																	: 'bg-ios-blue/12 text-ios-blue dark:bg-ios-blue/20'
															}`}
														>
															Top Hit
														</span>
													)}
												</button>
											</div>
										);
									})}
								</div>
							)}
						</div>
					)}
				</div>
			</div>
		</>
	);
}
