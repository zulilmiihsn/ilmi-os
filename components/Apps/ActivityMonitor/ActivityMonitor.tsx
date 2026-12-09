'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, XCircle } from 'lucide-react';
import { useWindowsStore } from '@/stores/windows';
import { useAppsStore } from '@/stores/apps';
import { subscribeFileSystemChanged } from '@/utils/fileSystem';
import { subscribePhotosChanged } from '@/utils/photoStorage';
import { useFocusTrap, useRestoreFocus } from '@/utils/hooks';
import {
	buildProcessRows,
	buildSparklinePaths,
	computeTelemetrySummary,
	filterProcesses,
	filterStorageEntries,
	formatStorageQuota,
	HISTORY_LENGTH,
	readStorageSnapshot,
	seedTelemetryHistory,
	sortProcesses,
	sortStorageEntries,
	type ActivityTab,
	type ProcessRow,
	type ProcessSortKey,
	type SortDirection,
	type StorageSnapshot,
	type StorageSortKey,
	type TelemetrySample,
} from './activityMetrics';
import { ActivityFooter } from './ActivityFooter';
import { ForceQuitDialog } from './ForceQuitDialog';
import { StorageTabPanel } from './StorageTabPanel';
import { ProcessTabPanel } from './ProcessTabPanel';

const TELEMETRY_INTERVAL_MS = 1500;
const SPARKLINE_WIDTH = 240;
const SPARKLINE_HEIGHT = 64;

const TABS: readonly { id: ActivityTab; label: string; defaultSort: ProcessSortKey }[] = [
	{ id: 'cpu', label: 'CPU', defaultSort: 'cpu' },
	{ id: 'memory', label: 'Memory', defaultSort: 'memoryMb' },
	{ id: 'storage', label: 'Storage', defaultSort: 'cpu' },
	{ id: 'energy', label: 'Energy', defaultSort: 'energyImpact' },
];

export default function ActivityMonitor() {
	const windows = useWindowsStore(state => state.windows);
	const apps = useAppsStore(state => state.apps);
	const runningApps = useAppsStore(state => state.runningApps);

	const [activeTab, setActiveTab] = useState<ActivityTab>('cpu');
	const [searchQuery, setSearchQuery] = useState('');
	const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null);
	const [sortKey, setSortKey] = useState<ProcessSortKey>('cpu');
	const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
	const [storageSortKey, setStorageSortKey] = useState<StorageSortKey>('bytes');
	const [storageSortDirection, setStorageSortDirection] = useState<SortDirection>('desc');
	const [tick, setTick] = useState(0);
	const [confirmQuitTarget, setConfirmQuitTarget] = useState<ProcessRow | null>(null);

	const [storageSnapshot, setStorageSnapshot] = useState<StorageSnapshot>(() =>
		readStorageSnapshot()
	);

	const dialogRef = useRef<HTMLDivElement>(null);
	const activeTabRef = useRef<ActivityTab>(activeTab);
	const tickRef = useRef(0);
	const tabRefs = useRef<Partial<Record<ActivityTab, HTMLButtonElement | null>>>({});
	const isDialogOpen = confirmQuitTarget !== null;
	useFocusTrap(isDialogOpen, dialogRef);
	useRestoreFocus(isDialogOpen, dialogRef);

	useEffect(() => {
		activeTabRef.current = activeTab;
	}, [activeTab]);

	const refreshStorage = useCallback(() => {
		setStorageSnapshot(readStorageSnapshot());
	}, []);

	const allProcesses = useMemo(
		() => buildProcessRows({ windows, runningApps, apps, tick }),
		[windows, runningApps, apps, tick]
	);

	const telemetry = useMemo(
		() => computeTelemetrySummary(allProcesses, windows.length),
		[allProcesses, windows.length]
	);

	// Maintain a rolling 30-sample history of live telemetry.
	const [history, setHistory] = useState<TelemetrySample[]>(() =>
		seedTelemetryHistory(telemetry, HISTORY_LENGTH)
	);
	const totalEnergyImpact = useMemo(
		() => Math.round(allProcesses.reduce((sum, proc) => sum + proc.energyImpact, 0) * 10) / 10,
		[allProcesses]
	);
	const [energyHistory, setEnergyHistory] = useState<number[]>(() =>
		Array.from({ length: HISTORY_LENGTH }, (_, idx) => {
			if (idx === HISTORY_LENGTH - 1) return totalEnergyImpact;
			const wave = 1 + Math.sin(idx * 0.42) * 0.14;
			return Math.max(0, Math.round(totalEnergyImpact * wave * 10) / 10);
		})
	);

	// Live 1.5s telemetry ticker + event-driven storage sync, cleaned up on unmount.
	useEffect(() => {
		const intervalId = window.setInterval(() => {
			const nextTick = tickRef.current + 1;
			tickRef.current = nextTick;

			const currentWindows = useWindowsStore.getState().windows;
			const { apps: currentApps, runningApps: currentRunningApps } = useAppsStore.getState();
			const nextProcesses = buildProcessRows({
				windows: currentWindows,
				runningApps: currentRunningApps,
				apps: currentApps,
				tick: nextTick,
			});
			const nextTelemetry = computeTelemetrySummary(nextProcesses, currentWindows.length);
			const nextEnergyImpact =
				Math.round(nextProcesses.reduce((sum, proc) => sum + proc.energyImpact, 0) * 10) / 10;
			const nextSample: TelemetrySample = {
				system: nextTelemetry.systemPercent,
				user: nextTelemetry.userPercent,
				memoryPercent: nextTelemetry.memoryPercent,
			};

			setTick(nextTick);
			setHistory(prev => {
				const trimmed =
					prev.length >= HISTORY_LENGTH ? prev.slice(prev.length - HISTORY_LENGTH + 1) : prev;
				return [...trimmed, nextSample];
			});
			setEnergyHistory(prev => {
				const trimmed =
					prev.length >= HISTORY_LENGTH ? prev.slice(prev.length - HISTORY_LENGTH + 1) : prev;
				return [...trimmed, nextEnergyImpact];
			});

			if (activeTabRef.current === 'storage') {
				setStorageSnapshot(readStorageSnapshot());
			}
		}, TELEMETRY_INTERVAL_MS);

		const unsubFs = subscribeFileSystemChanged(refreshStorage);
		const unsubPhotos = subscribePhotosChanged(refreshStorage);
		window.addEventListener('storage', refreshStorage);

		return () => {
			window.clearInterval(intervalId);
			unsubFs();
			unsubPhotos();
			window.removeEventListener('storage', refreshStorage);
		};
	}, [refreshStorage]);

	const visibleProcesses = useMemo(() => {
		const filtered = filterProcesses(allProcesses, searchQuery);
		return sortProcesses(filtered, sortKey, sortDirection);
	}, [allProcesses, searchQuery, sortKey, sortDirection]);

	const visibleStorageEntries = useMemo(() => {
		const filtered = filterStorageEntries(storageSnapshot.entries, searchQuery);
		return sortStorageEntries(filtered, storageSortKey, storageSortDirection);
	}, [storageSnapshot.entries, searchQuery, storageSortKey, storageSortDirection]);

	const selectedProcess = useMemo(
		() => allProcesses.find(proc => proc.id === selectedProcessId) ?? null,
		[allProcesses, selectedProcessId]
	);

	const canForceQuitSelected = Boolean(
		selectedProcess && selectedProcess.canForceQuit && activeTab !== 'storage'
	);

	const handleTabChange = (tabId: ActivityTab) => {
		setActiveTab(tabId);
		const tabConfig = TABS.find(t => t.id === tabId);
		if (tabId === 'storage') {
			refreshStorage();
		} else if (tabConfig) {
			setSortKey(tabConfig.defaultSort);
			setSortDirection('desc');
		}
	};

	const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		const currentIdx = TABS.findIndex(tab => tab.id === activeTab);
		if (currentIdx === -1) return;
		let nextIdx: number | null = null;
		if (event.key === 'ArrowRight') {
			nextIdx = (currentIdx + 1) % TABS.length;
		} else if (event.key === 'ArrowLeft') {
			nextIdx = (currentIdx - 1 + TABS.length) % TABS.length;
		} else if (event.key === 'Home') {
			nextIdx = 0;
		} else if (event.key === 'End') {
			nextIdx = TABS.length - 1;
		}
		if (nextIdx === null) return;
		const nextTab = TABS[nextIdx];
		if (!nextTab) return;
		event.preventDefault();
		handleTabChange(nextTab.id);
		tabRefs.current[nextTab.id]?.focus();
	};

	const handleProcessSort = (key: ProcessSortKey) => {
		if (sortKey === key) {
			setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
		} else {
			setSortKey(key);
			setSortDirection(key === 'name' || key === 'pid' ? 'asc' : 'desc');
		}
	};

	const handleStorageSort = (key: StorageSortKey) => {
		if (storageSortKey === key) {
			setStorageSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
		} else {
			setStorageSortKey(key);
			setStorageSortDirection(key === 'bytes' || key === 'percentOfBudget' ? 'desc' : 'asc');
		}
	};

	const handleFocusProcessWindow = useCallback((proc: ProcessRow) => {
		if (!proc.primaryWindowId) return;
		const winStore = useWindowsStore.getState();
		const target = winStore.windows.find(w => w.id === proc.primaryWindowId);
		if (!target) return;
		if (target.isMinimized) {
			winStore.updateWindow(target.id, { isMinimized: false });
		}
		winStore.focusWindow(target.id);
	}, []);

	const handleOpenForceQuit = () => {
		if (!selectedProcess || !selectedProcess.canForceQuit) return;
		setConfirmQuitTarget(selectedProcess);
	};

	const handleConfirmForceQuit = () => {
		const target = confirmQuitTarget;
		if (!target || !target.appId || !target.canForceQuit) {
			setConfirmQuitTarget(null);
			return;
		}
		const targetAppId = target.appId;
		const winStore = useWindowsStore.getState();
		const appWindows = winStore.windows.filter(win => win.appId === targetAppId);
		for (const win of appWindows) {
			winStore.closeWindow(win.id);
		}
		useAppsStore.getState().closeApp(targetAppId);
		setSelectedProcessId(null);
		setConfirmQuitTarget(null);
	};

	// Memory pressure level + per-tab sparkline series & authentic macOS 15 palette
	const memoryPressure = useMemo(() => {
		if (telemetry.memoryPercent >= 80) {
			return {
				label: 'High',
				stroke: '#ff453a',
				fill: 'rgba(255, 69, 58, 0.36)',
				textClass: 'text-[#ff3b30] dark:text-[#ff453a]',
			};
		}
		if (telemetry.memoryPercent >= 60) {
			return {
				label: 'Elevated',
				stroke: '#ff9f0a',
				fill: 'rgba(255, 204, 0, 0.34)',
				textClass: 'text-[#d97706] dark:text-[#ffd60a]',
			};
		}
		return {
			label: 'Normal',
			stroke: '#30d158',
			fill: 'rgba(48, 209, 88, 0.32)',
			textClass: 'text-[#248a3d] dark:text-[#30d158]',
		};
	}, [telemetry.memoryPercent]);

	const sparkline = useMemo(() => {
		if (activeTab === 'memory') {
			const totalMemSeries = history.map(sample => sample.memoryPercent);
			return {
				label: 'Memory Pressure',
				valueLabel: `${telemetry.memoryPercent.toFixed(1)}%`,
				primary: buildSparklinePaths(totalMemSeries, SPARKLINE_WIDTH, SPARKLINE_HEIGHT, 100),
				primaryStroke: memoryPressure.stroke,
				primaryFill: memoryPressure.fill,
				secondary: null,
				secondaryStroke: '',
				secondaryFill: '',
			};
		}

		if (activeTab === 'energy') {
			const maxEnergy = Math.max(50, ...energyHistory, totalEnergyImpact * 1.25);
			return {
				label: 'Energy Impact',
				valueLabel: totalEnergyImpact.toFixed(1),
				primary: buildSparklinePaths(energyHistory, SPARKLINE_WIDTH, SPARKLINE_HEIGHT, maxEnergy),
				primaryStroke: '#ff9f0a',
				primaryFill: 'rgba(255, 159, 10, 0.30)',
				secondary: null,
				secondaryStroke: '',
				secondaryFill: '',
			};
		}

		const totalCpuSeries = history.map(sample => Math.min(100, sample.system + sample.user));
		const systemCpuSeries = history.map(sample => sample.system);
		return {
			label: 'CPU Load',
			valueLabel: `${(telemetry.systemPercent + telemetry.userPercent).toFixed(1)}%`,
			primary: buildSparklinePaths(totalCpuSeries, SPARKLINE_WIDTH, SPARKLINE_HEIGHT, 100),
			primaryStroke: '#0a84ff',
			primaryFill: 'rgba(10, 132, 255, 0.32)',
			secondary: buildSparklinePaths(systemCpuSeries, SPARKLINE_WIDTH, SPARKLINE_HEIGHT, 100),
			secondaryStroke: '#ff453a',
			secondaryFill: 'rgba(255, 69, 58, 0.42)',
		};
	}, [
		activeTab,
		history,
		energyHistory,
		memoryPressure.fill,
		memoryPressure.stroke,
		telemetry.memoryPercent,
		telemetry.systemPercent,
		telemetry.userPercent,
		totalEnergyImpact,
	]);

	const cachedMemoryMb = Math.round(telemetry.totalMemoryMb * 0.28);
	const wiredMemoryMb = Math.round(telemetry.totalMemoryMb * 0.38);

	const storageBudgetBytes = storageSnapshot.breakdown.budgetBytes;
	const storageUsedBytes = storageSnapshot.breakdown.totalBytes;
	const storageFreeBytes = Math.max(0, storageBudgetBytes - storageUsedBytes);
	const storageUsedPercent =
		storageBudgetBytes > 0 ? Math.min(100, (storageUsedBytes / storageBudgetBytes) * 100) : 0;
	const topStorageCategory = useMemo(() => {
		let best = storageSnapshot.breakdown.categories[0] ?? null;
		for (const cat of storageSnapshot.breakdown.categories) {
			if (!best || cat.bytes > best.bytes) best = cat;
		}
		return best && best.bytes > 0 ? best : null;
	}, [storageSnapshot.breakdown.categories]);

	const activeAppCount = useMemo(
		() => allProcesses.filter(proc => !proc.isSystem && proc.status === 'Active').length,
		[allProcesses]
	);
	const minimizedAppCount = useMemo(
		() => allProcesses.filter(proc => !proc.isSystem && proc.status === 'Minimized').length,
		[allProcesses]
	);
	const topEnergyProcess = useMemo(() => {
		let best: ProcessRow | null = null;
		for (const proc of allProcesses) {
			if (!best || proc.energyImpact > best.energyImpact) best = proc;
		}
		return best;
	}, [allProcesses]);

	const storageQuotaText = formatStorageQuota(storageUsedBytes, storageBudgetBytes);

	return (
		<div className="activity-monitor-app @container w-full h-full overflow-hidden font-sans select-none">
			<div className="relative w-full h-full bg-white dark:bg-[#1e1e20] text-gray-900 dark:text-white flex flex-col">
				{/* Top macOS Toolbar */}
				<header className="min-h-[46px] shrink-0 px-2.5 @md:px-4 py-1.5 border-b border-black/10 dark:border-white/10 bg-[#f5f5f7] dark:bg-[#262628] flex flex-wrap @lg:flex-nowrap items-center justify-between gap-2 @md:gap-3">
					{/* Left: Force Quit button */}
					<div className="flex items-center gap-1.5 shrink-0">
						<button
							type="button"
							onClick={handleOpenForceQuit}
							disabled={!canForceQuitSelected}
							title={
								canForceQuitSelected && selectedProcess
									? `Force Quit ${selectedProcess.name}`
									: 'Select a user app process to Force Quit'
							}
							aria-label={
								canForceQuitSelected && selectedProcess
									? `Force Quit ${selectedProcess.name}`
									: 'Force Quit Process'
							}
							className={`inline-flex items-center gap-1.5 px-2 @md:px-2.5 py-1 rounded-md text-[12px] font-medium border transition-all ${
								canForceQuitSelected
									? 'border-black/10 dark:border-white/15 bg-white dark:bg-[#323236] text-[#ff3b30] dark:text-[#ff453a] hover:bg-[#ff3b30]/10 dark:hover:bg-[#ff453a]/15 active:scale-[0.98] shadow-2xs'
									: 'border-transparent text-gray-400 dark:text-gray-600 cursor-not-allowed'
							}`}
						>
							<XCircle size={15} aria-hidden="true" />
							<span className="hidden @md:inline">Force Quit</span>
						</button>
					</div>

					{/* Center: macOS Segmented Control */}
					<div
						role="tablist"
						aria-label="Activity Monitor views"
						onKeyDown={handleTabKeyDown}
						className="inline-flex items-center h-[28px] rounded-[9px] bg-black/[0.06] dark:bg-white/[0.08] p-[3px] min-w-0 max-w-full overflow-x-auto scrollbar-hide"
					>
						{TABS.map(tab => {
							const isSelected = activeTab === tab.id;
							return (
								<button
									key={tab.id}
									ref={el => {
										tabRefs.current[tab.id] = el;
									}}
									type="button"
									role="tab"
									id={`activity-tab-${tab.id}`}
									aria-selected={isSelected}
									aria-controls={`activity-panel-${tab.id}`}
									tabIndex={isSelected ? 0 : -1}
									onClick={() => handleTabChange(tab.id)}
									className={`h-full px-2 @md:px-3 inline-flex items-center justify-center rounded-[6px] text-[11px] @md:text-[12px] leading-none font-medium whitespace-nowrap shrink-0 transition-all active:scale-[0.98] ${
										isSelected
											? 'bg-white dark:bg-[#3a3a3e] text-gray-900 dark:text-white shadow-xs'
											: 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
									}`}
								>
									{tab.label}
								</button>
							);
						})}
					</div>

					{/* Right: Compact Search Filter */}
					<div className="relative min-w-0 flex-1 max-w-[160px] @lg:flex-none @lg:w-48 @lg:max-w-none">
						<Search
							size={13}
							aria-hidden="true"
							className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500"
						/>
						<input
							type="search"
							autoComplete="off"
							value={searchQuery}
							onChange={event => setSearchQuery(event.target.value)}
							placeholder={activeTab === 'storage' ? 'Filter keys' : 'Search'}
							aria-label={activeTab === 'storage' ? 'Filter storage keys' : 'Filter processes'}
							className="w-full h-7 pl-7 pr-6 rounded-md text-[12px] bg-black/[0.06] dark:bg-white/[0.08] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 border border-transparent focus:border-[#0a84ff] focus:bg-white dark:focus:bg-[#1e1e20] focus:outline-none transition-colors"
						/>
						{searchQuery.length > 0 && (
							<button
								type="button"
								onClick={() => setSearchQuery('')}
								aria-label="Clear search"
								className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
							>
								<X size={12} aria-hidden="true" />
							</button>
						)}
					</div>
				</header>

				{/* Main View: Process Table OR Real-Time Storage Breakdown */}
				{activeTab === 'storage' ? (
					<StorageTabPanel
						storageSnapshot={storageSnapshot}
						storageQuotaText={storageQuotaText}
						entries={visibleStorageEntries}
						sortKey={storageSortKey}
						sortDirection={storageSortDirection}
						searchQuery={searchQuery}
						onSort={handleStorageSort}
					/>
				) : (
					<ProcessTabPanel
						activeTab={activeTab}
						processes={visibleProcesses}
						selectedProcessId={selectedProcessId}
						sortKey={sortKey}
						sortDirection={sortDirection}
						searchQuery={searchQuery}
						onSort={handleProcessSort}
						onSelectProcess={setSelectedProcessId}
						onFocusProcessWindow={handleFocusProcessWindow}
					/>
				)}

				{/* Bottom Live Telemetry Bar (switches per active tab like macOS Activity Monitor) */}
				<ActivityFooter
					activeTab={activeTab}
					sparklineWidth={SPARKLINE_WIDTH}
					sparklineHeight={SPARKLINE_HEIGHT}
					sparkline={sparkline}
					telemetry={telemetry}
					cachedMemoryMb={cachedMemoryMb}
					wiredMemoryMb={wiredMemoryMb}
					memoryPressure={memoryPressure}
					storageSnapshot={storageSnapshot}
					storageBudgetBytes={storageBudgetBytes}
					storageUsedBytes={storageUsedBytes}
					storageFreeBytes={storageFreeBytes}
					storageUsedPercent={storageUsedPercent}
					storageQuotaText={storageQuotaText}
					topStorageCategory={topStorageCategory}
					activeAppCount={activeAppCount}
					minimizedAppCount={minimizedAppCount}
					totalEnergyImpact={totalEnergyImpact}
					topEnergyProcess={topEnergyProcess}
				/>

				{/* Force Quit Confirmation Modal */}
				{confirmQuitTarget && (
					<ForceQuitDialog
						process={confirmQuitTarget}
						dialogRef={dialogRef}
						onCancel={() => setConfirmQuitTarget(null)}
						onConfirm={handleConfirmForceQuit}
					/>
				)}
			</div>
		</div>
	);
}
