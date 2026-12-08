'use client';

import { useControlCenterStore } from '@/stores/controlCenter';
import { formatFileSize } from '@/utils/fileSystem';
import {
	formatMemoryMb,
	VIRTUAL_MEMORY_MB,
	type ActivityTab,
	type ProcessRow,
	type StorageSnapshot,
} from './activityMetrics';

export interface SparklineSeries {
	label: string;
	valueLabel: string;
	primary: { linePath: string; areaPath: string };
	primaryStroke: string;
	primaryFill: string;
	secondary: { linePath: string; areaPath: string } | null;
	secondaryStroke: string;
	secondaryFill: string;
}

export interface ActivityFooterProps {
	activeTab: ActivityTab;
	sparklineWidth: number;
	sparklineHeight: number;
	sparkline: SparklineSeries;
	telemetry: {
		systemPercent: number;
		userPercent: number;
		idlePercent: number;
		totalMemoryMb: number;
		activeProcessCount: number;
		openWindowCount: number;
	};
	cachedMemoryMb: number;
	wiredMemoryMb: number;
	memoryPressure: { label: string; textClass: string };
	storageSnapshot: StorageSnapshot;
	storageBudgetBytes: number;
	storageUsedBytes: number;
	storageFreeBytes: number;
	storageUsedPercent: number;
	storageQuotaText: string;
	topStorageCategory: { label: string } | null;
	activeAppCount: number;
	minimizedAppCount: number;
	totalEnergyImpact: number;
	topEnergyProcess: ProcessRow | null;
}

export function ActivityFooter({
	activeTab,
	sparklineWidth,
	sparklineHeight,
	sparkline,
	telemetry,
	cachedMemoryMb,
	wiredMemoryMb,
	memoryPressure,
	storageSnapshot,
	storageBudgetBytes,
	storageUsedBytes,
	storageFreeBytes,
	storageUsedPercent,
	storageQuotaText,
	topStorageCategory,
	activeAppCount,
	minimizedAppCount,
	totalEnergyImpact,
	topEnergyProcess,
}: ActivityFooterProps) {
	const lowPowerMode = useControlCenterStore(s => s.lowPowerMode);

	return (
		<footer className="min-h-[112px] shrink-0 border-t border-black/10 dark:border-white/10 bg-[#f5f5f7] dark:bg-[#18181a] px-3 @md:px-4 py-2.5 grid grid-cols-2 @md:grid-cols-3 gap-3 @md:gap-4 items-center">
			{/* Left: Tab-Specific Metric Breakdown */}
			<div className="space-y-1 text-[11px] min-w-0">
				{activeTab === 'cpu' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
								<span aria-hidden="true" className="w-2 h-2 rounded-[2px] bg-[#ff453a]" />
								System:
							</span>
							<span className="font-semibold tabular-nums text-[#ff3b30] dark:text-[#ff453a]">
								{telemetry.systemPercent.toFixed(1)}%
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
								<span aria-hidden="true" className="w-2 h-2 rounded-[2px] bg-[#0a84ff]" />
								User:
							</span>
							<span className="font-semibold tabular-nums text-[#0a84ff]">
								{telemetry.userPercent.toFixed(1)}%
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
								<span
									aria-hidden="true"
									className="w-2 h-2 rounded-[2px] bg-gray-300 dark:bg-gray-600"
								/>
								Idle:
							</span>
							<span className="font-semibold tabular-nums text-gray-800 dark:text-gray-200">
								{telemetry.idlePercent.toFixed(1)}%
							</span>
						</div>
					</>
				)}
				{activeTab === 'memory' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Physical Memory:</span>
							<span className="font-semibold tabular-nums shrink-0">
								{formatMemoryMb(VIRTUAL_MEMORY_MB)}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Memory Used:</span>
							<span className="font-semibold tabular-nums shrink-0">
								{formatMemoryMb(telemetry.totalMemoryMb)}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Cached Files:</span>
							<span className="font-semibold tabular-nums shrink-0">
								{formatMemoryMb(cachedMemoryMb)}
							</span>
						</div>
					</>
				)}
				{activeTab === 'storage' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Total Quota:</span>
							<span className="font-semibold tabular-nums shrink-0">
								{formatFileSize(storageBudgetBytes)}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Used:</span>
							<span className="font-semibold tabular-nums shrink-0">
								{formatFileSize(storageUsedBytes)}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Free:</span>
							<span className="font-semibold tabular-nums shrink-0 text-[#248a3d] dark:text-[#30d158]">
								{formatFileSize(storageFreeBytes)}
							</span>
						</div>
					</>
				)}
				{activeTab === 'energy' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Active Apps:</span>
							<span className="font-semibold tabular-nums shrink-0">{activeAppCount}</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Energy Impact:</span>
							<span className="font-semibold tabular-nums shrink-0 text-[#d97706] dark:text-[#ff9f0a]">
								{totalEnergyImpact.toFixed(1)}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400 truncate">Low Power Mode:</span>
							<span
								className={`font-semibold shrink-0 ${
									lowPowerMode
										? 'text-[#d97706] dark:text-[#ffd60a]'
										: 'text-gray-800 dark:text-gray-200'
								}`}
							>
								{lowPowerMode ? 'On' : 'Off'}
							</span>
						</div>
					</>
				)}
			</div>

			{/* Center: Live Tab-Specific Telemetry Graph Well */}
			<div className="flex flex-col items-center justify-center h-full min-w-0">
				{activeTab === 'storage' ? (
					<>
						<div className="w-full flex items-center justify-between mb-1 px-0.5">
							<span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
								Storage Utilization
							</span>
							<span className="text-[10px] tabular-nums text-gray-500 dark:text-gray-400 shrink-0">
								{storageUsedPercent.toFixed(1)}%
							</span>
						</div>
						<div className="w-full h-[64px] rounded-md bg-[#f2f2f7] dark:bg-[#121214] border border-black/8 dark:border-white/10 px-2.5 py-2 flex flex-col justify-between overflow-hidden">
							<div className="flex items-center justify-between text-[10px] text-gray-500 dark:text-gray-400 tabular-nums">
								<span>{formatFileSize(storageUsedBytes)} used</span>
								<span>{formatFileSize(storageFreeBytes)} free</span>
							</div>
							<div
								role="img"
								aria-label={`Storage utilization ${storageUsedPercent.toFixed(1)} percent`}
								className="w-full h-3 rounded-full bg-black/[0.08] dark:bg-white/[0.1] overflow-hidden flex"
							>
								{storageSnapshot.breakdown.categories.map(category => {
									const pct =
										storageBudgetBytes > 0
											? Math.min(100, (category.bytes / storageBudgetBytes) * 100)
											: 0;
									if (pct <= 0) return null;
									return (
										<div
											key={category.id}
											className={`h-full ${category.colorClass}`}
											style={{ width: `${Math.max(pct, 1)}%` }}
											title={`${category.label}: ${formatFileSize(category.bytes)}`}
										/>
									);
								})}
							</div>
							<div className="flex items-center justify-between text-[10px] text-gray-500 dark:text-gray-400 tabular-nums">
								<span>{storageSnapshot.entries.length} keys</span>
								<span>Quota {formatFileSize(storageBudgetBytes)}</span>
							</div>
						</div>
					</>
				) : (
					<>
						<div className="w-full flex items-center justify-between mb-1 px-0.5">
							<span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
								{sparkline.label}
							</span>
							<span className="text-[10px] tabular-nums text-gray-500 dark:text-gray-400 shrink-0">
								{sparkline.valueLabel}
							</span>
						</div>
						<div className="w-full h-[64px] rounded-md bg-[#f2f2f7] dark:bg-[#121214] border border-black/8 dark:border-white/10 overflow-hidden">
							<svg
								viewBox={`0 0 ${sparklineWidth} ${sparklineHeight}`}
								preserveAspectRatio="none"
								role="img"
								aria-label={`${sparkline.label} live telemetry graph`}
								className="w-full h-full block"
							>
								<line
									x1="0"
									y1={sparklineHeight * 0.25}
									x2={sparklineWidth}
									y2={sparklineHeight * 0.25}
									className="stroke-black/[0.08] dark:stroke-white/[0.08]"
									strokeWidth="1"
								/>
								<line
									x1="0"
									y1={sparklineHeight * 0.5}
									x2={sparklineWidth}
									y2={sparklineHeight * 0.5}
									className="stroke-black/[0.08] dark:stroke-white/[0.08]"
									strokeWidth="1"
								/>
								<line
									x1="0"
									y1={sparklineHeight * 0.75}
									x2={sparklineWidth}
									y2={sparklineHeight * 0.75}
									className="stroke-black/[0.08] dark:stroke-white/[0.08]"
									strokeWidth="1"
								/>
								{sparkline.primary.areaPath && (
									<path d={sparkline.primary.areaPath} fill={sparkline.primaryFill} />
								)}
								{sparkline.primary.linePath && (
									<path
										d={sparkline.primary.linePath}
										fill="none"
										stroke={sparkline.primaryStroke}
										strokeWidth="1.5"
										vectorEffect="non-scaling-stroke"
									/>
								)}
								{sparkline.secondary?.areaPath && (
									<path d={sparkline.secondary.areaPath} fill={sparkline.secondaryFill} />
								)}
								{sparkline.secondary?.linePath && (
									<path
										d={sparkline.secondary.linePath}
										fill="none"
										stroke={sparkline.secondaryStroke}
										strokeWidth="1.5"
										vectorEffect="non-scaling-stroke"
									/>
								)}
							</svg>
						</div>
					</>
				)}
			</div>

			{/* Right: Secondary Tab-Specific Summary */}
			<div className="hidden @md:block space-y-1 text-[11px] min-w-0">
				{activeTab === 'cpu' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Processes:</span>
							<span className="font-semibold tabular-nums">{telemetry.activeProcessCount}</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Open Windows:</span>
							<span className="font-semibold tabular-nums">{telemetry.openWindowCount}</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Storage Used:</span>
							<span className="font-semibold tabular-nums truncate" title={storageQuotaText}>
								{storageQuotaText}
							</span>
						</div>
					</>
				)}
				{activeTab === 'memory' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Pressure:</span>
							<span className={`font-semibold ${memoryPressure.textClass}`}>
								{memoryPressure.label}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Wired Memory:</span>
							<span className="font-semibold tabular-nums">{formatMemoryMb(wiredMemoryMb)}</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Processes:</span>
							<span className="font-semibold tabular-nums">{telemetry.activeProcessCount}</span>
						</div>
					</>
				)}
				{activeTab === 'storage' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Stored Keys:</span>
							<span className="font-semibold tabular-nums">{storageSnapshot.entries.length}</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Largest:</span>
							<span className="font-semibold truncate">
								{topStorageCategory ? topStorageCategory.label : 'None'}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Quota Used:</span>
							<span className="font-semibold tabular-nums truncate" title={storageQuotaText}>
								{storageQuotaText}
							</span>
						</div>
					</>
				)}
				{activeTab === 'energy' && (
					<>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Top Consumer:</span>
							<span className="font-semibold truncate">
								{topEnergyProcess ? topEnergyProcess.name : 'None'}
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Minimized Apps:</span>
							<span className="font-semibold tabular-nums">{minimizedAppCount}</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-gray-600 dark:text-gray-400">Power Source:</span>
							<span className="font-semibold">AC Power</span>
						</div>
					</>
				)}
			</div>
		</footer>
	);
}
