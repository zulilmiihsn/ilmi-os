'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	AppWindow,
	ChevronDown,
	ChevronUp,
	Cpu,
	Database,
	HardDrive,
	Layers,
	LayoutGrid,
	Search,
	X,
	XCircle,
} from 'lucide-react';
import { useWindowsStore } from '../../../stores/windows';
import { useAppsStore } from '../../../stores/apps';
import { formatFileSize, subscribeFileSystemChanged } from '../../../utils/fileSystem';
import { subscribePhotosChanged } from '../../../utils/photoStorage';
import { useFocusTrap, useRestoreFocus } from '../../../utils/hooks';
import {
	buildProcessRows,
	buildSparklinePaths,
	computeTelemetrySummary,
	filterProcesses,
	filterStorageEntries,
	formatMemoryMb,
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

const TELEMETRY_INTERVAL_MS = 1500;
const SPARKLINE_WIDTH = 240;
const SPARKLINE_HEIGHT = 64;

const TABS: readonly { id: ActivityTab; label: string; defaultSort: ProcessSortKey }[] = [
	{ id: 'cpu', label: 'CPU', defaultSort: 'cpu' },
	{ id: 'memory', label: 'Memory', defaultSort: 'memoryMb' },
	{ id: 'storage', label: 'Storage', defaultSort: 'cpu' },
	{ id: 'energy', label: 'Energy', defaultSort: 'energyImpact' },
];

function SystemGlyph({ processId, selected }: { processId: string; selected: boolean }) {
	const colorClass = selected
		? 'text-white'
		: 'text-gray-500 dark:text-gray-400';

	switch (processId) {
		case 'sys:kernel_task':
			return <Cpu size={14} aria-hidden="true" className={colorClass} />;
		case 'sys:windowserver':
			return <Layers size={14} aria-hidden="true" className={colorClass} />;
		case 'sys:dock':
			return <LayoutGrid size={14} aria-hidden="true" className={colorClass} />;
		default:
			return <AppWindow size={14} aria-hidden="true" className={colorClass} />;
	}
}

function SortIndicator({ active, direction }: { active: boolean; direction: SortDirection }) {
	if (!active) return null;
	return direction === 'asc' ? (
		<ChevronUp size={12} aria-hidden="true" className="shrink-0" />
	) : (
		<ChevronDown size={12} aria-hidden="true" className="shrink-0" />
	);
}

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
	const isDialogOpen = confirmQuitTarget !== null;
	useFocusTrap(isDialogOpen, dialogRef);
	useRestoreFocus(isDialogOpen, dialogRef);

	const refreshStorage = useCallback(() => {
		setStorageSnapshot(readStorageSnapshot());
	}, []);

	// Live 1.5s telemetry ticker + storage sync, cleaned up on unmount.
	useEffect(() => {
		const intervalId = window.setInterval(() => {
			setTick(prev => prev + 1);
			setStorageSnapshot(readStorageSnapshot());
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
	const prevTickRef = useRef(tick);

	useEffect(() => {
		if (tick === prevTickRef.current) return;
		prevTickRef.current = tick;
		setHistory(prev => {
			const nextSample: TelemetrySample = {
				system: telemetry.systemPercent,
				user: telemetry.userPercent,
				memoryPercent: telemetry.memoryPercent,
			};
			const trimmed =
				prev.length >= HISTORY_LENGTH ? prev.slice(prev.length - HISTORY_LENGTH + 1) : prev;
			return [...trimmed, nextSample];
		});
		setEnergyHistory(prev => {
			const trimmed =
				prev.length >= HISTORY_LENGTH ? prev.slice(prev.length - HISTORY_LENGTH + 1) : prev;
			return [...trimmed, totalEnergyImpact];
		});
	}, [
		tick,
		telemetry.systemPercent,
		telemetry.userPercent,
		telemetry.memoryPercent,
		totalEnergyImpact,
	]);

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
						className="inline-flex items-center rounded-lg bg-black/[0.06] dark:bg-white/[0.08] p-0.5 min-w-0 max-w-full overflow-x-auto macos-scrollbar"
					>
						{TABS.map(tab => {
							const isSelected = activeTab === tab.id;
							return (
								<button
									key={tab.id}
									type="button"
									role="tab"
									id={`activity-tab-${tab.id}`}
									aria-selected={isSelected}
									aria-controls={`activity-panel-${tab.id}`}
									tabIndex={isSelected ? 0 : -1}
									onClick={() => handleTabChange(tab.id)}
									className={`px-2 @md:px-3 py-1 rounded-[6px] text-[11px] @md:text-[12px] font-medium whitespace-nowrap shrink-0 transition-all active:scale-[0.98] ${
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
					<div
						role="tabpanel"
						id="activity-panel-storage"
						aria-labelledby="activity-tab-storage"
						className="flex-1 overflow-y-auto flex flex-col"
					>
						{/* Subsystem Storage Summary Bar */}
						<div className="px-4 py-3 border-b border-black/10 dark:border-white/10 bg-[#fafafa] dark:bg-[#222225] shrink-0">
							<div className="flex items-center justify-between gap-2 mb-2">
								<div className="flex items-center gap-2">
									<HardDrive size={14} aria-hidden="true" className="text-gray-500 dark:text-gray-400" />
									<span className="text-[12px] font-semibold">Browser Storage (localStorage)</span>
								</div>
								<span className="text-[11px] font-medium tabular-nums text-gray-600 dark:text-gray-300">
									{storageQuotaText}
								</span>
							</div>

							<div className="w-full h-2.5 rounded-full bg-black/[0.08] dark:bg-white/[0.1] overflow-hidden flex">
								{storageSnapshot.breakdown.categories.map(category => {
									const pct =
										storageSnapshot.breakdown.budgetBytes > 0
											? Math.min(
													100,
													(category.bytes / storageSnapshot.breakdown.budgetBytes) * 100
												)
											: 0;
									if (pct <= 0) return null;
									return (
										<div
											key={category.id}
											className={`h-full ${category.colorClass}`}
											style={{ width: `${Math.max(pct, 0.8)}%` }}
											title={`${category.label}: ${formatFileSize(category.bytes)}`}
										/>
									);
								})}
							</div>

							<div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
								{storageSnapshot.breakdown.categories.map(category => (
									<div key={category.id} className="flex items-center gap-1.5 text-[11px]">
										<span
											aria-hidden="true"
											className={`w-2 h-2 rounded-full shrink-0 ${category.colorClass}`}
										/>
										<span className="text-gray-700 dark:text-gray-300 font-medium">
											{category.label}
										</span>
										<span className="text-gray-500 dark:text-gray-400 tabular-nums">
											{formatFileSize(category.bytes)} ({category.itemCount})
										</span>
									</div>
								))}
							</div>
						</div>

						{/* Per-key localStorage table */}
						<div className="flex-1 overflow-y-auto">
							<table className="w-full border-collapse text-left text-[12px]">
								<thead className="sticky top-0 z-10 bg-[#f5f5f7] dark:bg-[#262628] border-b border-black/10 dark:border-white/10 text-[11px] font-semibold text-gray-600 dark:text-gray-300">
									<tr>
										<th
											scope="col"
											aria-sort={
												storageSortKey === 'key'
													? storageSortDirection === 'asc'
														? 'ascending'
														: 'descending'
													: 'none'
											}
											className="px-4 py-1.5 font-semibold"
										>
											<button
												type="button"
												onClick={() => handleStorageSort('key')}
												className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white"
											>
												Storage Key
												<SortIndicator
													active={storageSortKey === 'key'}
													direction={storageSortDirection}
												/>
											</button>
										</th>
										<th
											scope="col"
											aria-sort={
												storageSortKey === 'subsystem'
													? storageSortDirection === 'asc'
														? 'ascending'
														: 'descending'
													: 'none'
											}
											className="px-3 py-1.5 font-semibold"
										>
											<button
												type="button"
												onClick={() => handleStorageSort('subsystem')}
												className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white"
											>
												Subsystem
												<SortIndicator
													active={storageSortKey === 'subsystem'}
													direction={storageSortDirection}
												/>
											</button>
										</th>
										<th
											scope="col"
											aria-sort={
												storageSortKey === 'bytes'
													? storageSortDirection === 'asc'
														? 'ascending'
														: 'descending'
													: 'none'
											}
											className="px-3 py-1.5 font-semibold text-right"
										>
											<button
												type="button"
												onClick={() => handleStorageSort('bytes')}
												className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
											>
												Size
												<SortIndicator
													active={storageSortKey === 'bytes'}
													direction={storageSortDirection}
												/>
											</button>
										</th>
										<th
											scope="col"
											aria-sort={
												storageSortKey === 'percentOfBudget'
													? storageSortDirection === 'asc'
														? 'ascending'
														: 'descending'
													: 'none'
											}
											className="px-4 py-1.5 font-semibold text-right"
										>
											<button
												type="button"
												onClick={() => handleStorageSort('percentOfBudget')}
												className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
											>
												Quota %
												<SortIndicator
													active={storageSortKey === 'percentOfBudget'}
													direction={storageSortDirection}
												/>
											</button>
										</th>
									</tr>
								</thead>
								<tbody>
									{visibleStorageEntries.length === 0 ? (
										<tr>
											<td
												colSpan={4}
												className="px-4 py-10 text-center text-[12px] text-gray-500 dark:text-gray-400"
											>
												{searchQuery.trim()
													? 'No matching storage keys found.'
													: 'No persisted localStorage entries found.'}
											</td>
										</tr>
									) : (
										visibleStorageEntries.map(entry => (
											<tr
												key={entry.key}
												className="border-b border-black/[0.04] dark:border-white/[0.04] even:bg-black/[0.02] dark:even:bg-white/[0.025] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
											>
												<td className="px-4 py-1.5 font-mono text-[11px] truncate max-w-[220px]">
													<span className="inline-flex items-center gap-2">
														<Database
															size={12}
															aria-hidden="true"
															className="text-gray-400 shrink-0"
														/>
														<span className="truncate" title={entry.key}>
															{entry.key}
														</span>
													</span>
												</td>
												<td className="px-3 py-1.5 text-gray-600 dark:text-gray-300">
													{entry.subsystem}
												</td>
												<td className="px-3 py-1.5 text-right tabular-nums">
													{formatFileSize(entry.bytes)}
												</td>
												<td className="px-4 py-1.5 text-right tabular-nums text-gray-500 dark:text-gray-400">
													{entry.percentOfBudget.toFixed(1)}%
												</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					</div>
				) : (
					<div
						role="tabpanel"
						id={`activity-panel-${activeTab}`}
						aria-labelledby={`activity-tab-${activeTab}`}
						className="flex-1 overflow-y-auto"
					>
						<table className="w-full border-collapse text-left text-[12px]">
							<thead className="sticky top-0 z-10 bg-[#f5f5f7] dark:bg-[#262628] border-b border-black/10 dark:border-white/10 text-[11px] font-semibold text-gray-600 dark:text-gray-300">
								<tr>
									<th
										scope="col"
										aria-sort={
											sortKey === 'name'
												? sortDirection === 'asc'
													? 'ascending'
													: 'descending'
												: 'none'
										}
										className="px-4 py-1.5 font-semibold"
									>
										<button
											type="button"
											onClick={() => handleProcessSort('name')}
											className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white"
										>
											Process Name
											<SortIndicator active={sortKey === 'name'} direction={sortDirection} />
										</button>
									</th>
									<th
										scope="col"
										aria-sort={
											sortKey === 'cpu'
												? sortDirection === 'asc'
													? 'ascending'
													: 'descending'
												: 'none'
										}
										className="px-3 py-1.5 font-semibold text-right"
									>
										<button
											type="button"
											onClick={() => handleProcessSort('cpu')}
											className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
										>
											% CPU
											<SortIndicator active={sortKey === 'cpu'} direction={sortDirection} />
										</button>
									</th>
									{activeTab === 'energy' && (
										<th
											scope="col"
											aria-sort={
												sortKey === 'energyImpact'
													? sortDirection === 'asc'
														? 'ascending'
														: 'descending'
													: 'none'
											}
											className="px-3 py-1.5 font-semibold text-right"
										>
											<button
												type="button"
												onClick={() => handleProcessSort('energyImpact')}
												className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
											>
												Energy
												<SortIndicator
													active={sortKey === 'energyImpact'}
													direction={sortDirection}
												/>
											</button>
										</th>
									)}
									<th
										scope="col"
										aria-sort={
											sortKey === 'memoryMb'
												? sortDirection === 'asc'
													? 'ascending'
													: 'descending'
												: 'none'
										}
										className="px-3 py-1.5 font-semibold text-right"
									>
										<button
											type="button"
											onClick={() => handleProcessSort('memoryMb')}
											className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
										>
											Memory
											<SortIndicator active={sortKey === 'memoryMb'} direction={sortDirection} />
										</button>
									</th>
									<th
										scope="col"
										aria-sort={
											sortKey === 'windowCount'
												? sortDirection === 'asc'
													? 'ascending'
													: 'descending'
												: 'none'
										}
										className="px-3 py-1.5 font-semibold text-right"
									>
										<button
											type="button"
											onClick={() => handleProcessSort('windowCount')}
											className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
										>
											Windows
											<SortIndicator
												active={sortKey === 'windowCount'}
												direction={sortDirection}
											/>
										</button>
									</th>
									<th
										scope="col"
										aria-sort={
											sortKey === 'pid'
												? sortDirection === 'asc'
													? 'ascending'
													: 'descending'
												: 'none'
										}
										className="px-3 py-1.5 font-semibold text-right"
									>
										<button
											type="button"
											onClick={() => handleProcessSort('pid')}
											className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
										>
											PID
											<SortIndicator active={sortKey === 'pid'} direction={sortDirection} />
										</button>
									</th>
									<th
										scope="col"
										aria-sort={
											sortKey === 'status'
												? sortDirection === 'asc'
													? 'ascending'
													: 'descending'
												: 'none'
										}
										className="px-4 py-1.5 font-semibold text-right"
									>
										<button
											type="button"
											onClick={() => handleProcessSort('status')}
											className="inline-flex items-center justify-end gap-1 ml-auto hover:text-gray-900 dark:hover:text-white"
										>
											Status
											<SortIndicator active={sortKey === 'status'} direction={sortDirection} />
										</button>
									</th>
								</tr>
							</thead>
							<tbody>
								{visibleProcesses.length === 0 ? (
									<tr>
										<td
											colSpan={activeTab === 'energy' ? 7 : 6}
											className="px-4 py-10 text-center text-[12px] text-gray-500 dark:text-gray-400"
										>
											No processes matching &ldquo;{searchQuery.trim()}&rdquo;.
										</td>
									</tr>
								) : (
									visibleProcesses.map(proc => {
										const isSelected = proc.id === selectedProcessId;
										const canFocus = Boolean(proc.primaryWindowId);
										return (
											<tr
												key={proc.id}
												data-selected={isSelected ? 'true' : 'false'}
												tabIndex={0}
												onClick={() => setSelectedProcessId(proc.id)}
												onDoubleClick={() => {
													if (canFocus) {
														handleFocusProcessWindow(proc);
													}
												}}
												onKeyDown={event => {
													if (event.key === 'Enter' && canFocus) {
														event.preventDefault();
														handleFocusProcessWindow(proc);
													} else if (event.key === ' ') {
														event.preventDefault();
														setSelectedProcessId(proc.id);
													}
												}}
												className={`cursor-default outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#0a84ff] transition-colors ${
													isSelected
														? 'bg-[#0a84ff] text-white'
														: 'even:bg-black/[0.025] dark:even:bg-white/[0.025] hover:bg-black/[0.045] dark:hover:bg-white/[0.06]'
												}`}
											>
												<td className="px-4 py-1.5 font-medium">
													<span className="inline-flex items-center gap-2 min-w-0">
														{proc.icon ? (
															// eslint-disable-next-line @next/next/no-img-element
															<img
																src={proc.icon}
																alt=""
																aria-hidden="true"
																className="w-4 h-4 rounded-[3px] object-contain shrink-0"
															/>
														) : (
															<span className="w-4 h-4 flex items-center justify-center shrink-0">
																<SystemGlyph processId={proc.id} selected={isSelected} />
															</span>
														)}
														<span className="truncate">{proc.name}</span>
													</span>
												</td>
												<td className="px-3 py-1.5 text-right tabular-nums">
													{proc.cpu.toFixed(1)}
												</td>
												{activeTab === 'energy' && (
													<td className="px-3 py-1.5 text-right tabular-nums">
														{proc.energyImpact.toFixed(1)}
													</td>
												)}
												<td className="px-3 py-1.5 text-right tabular-nums">
													{formatMemoryMb(proc.memoryMb)}
												</td>
												<td className="px-3 py-1.5 text-right tabular-nums">
													{proc.windowCount}
												</td>
												<td
													className={`px-3 py-1.5 text-right tabular-nums ${
														isSelected ? 'text-white/85' : 'text-gray-500 dark:text-gray-400'
													}`}
												>
													{proc.pid}
												</td>
												<td className="px-4 py-1.5 text-right">
													<span
														className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${
															isSelected
																? 'bg-white/20 text-white'
																: proc.status === 'Active'
																	? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
																	: proc.status === 'Minimized'
																		? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
																		: 'bg-black/[0.06] dark:bg-white/[0.08] text-gray-600 dark:text-gray-300'
														}`}
													>
														{proc.status}
													</span>
												</td>
											</tr>
										);
									})
								)}
							</tbody>
						</table>
					</div>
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
