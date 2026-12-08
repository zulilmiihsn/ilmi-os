'use client';

import { ChevronDown, ChevronUp, Database, HardDrive } from 'lucide-react';
import { formatFileSize } from '@/utils/fileSystem';
import type {
	SortDirection,
	StorageKeyEntry,
	StorageSnapshot,
	StorageSortKey,
} from './activityMetrics';

function SortableStorageHeader({
	columnKey,
	label,
	activeKey,
	direction,
	align = 'left',
	paddingClass = 'px-3',
	onSort,
}: {
	columnKey: StorageSortKey;
	label: string;
	activeKey: StorageSortKey;
	direction: SortDirection;
	align?: 'left' | 'right';
	paddingClass?: string;
	onSort: (key: StorageSortKey) => void;
}) {
	const isActive = activeKey === columnKey;
	const ariaSort = isActive ? (direction === 'asc' ? 'ascending' : 'descending') : 'none';
	return (
		<th
			scope="col"
			aria-sort={ariaSort}
			className={`${paddingClass} py-1.5 font-semibold${align === 'right' ? ' text-right' : ''}`}
		>
			<button
				type="button"
				onClick={() => onSort(columnKey)}
				className={`inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white${
					align === 'right' ? ' justify-end ml-auto' : ''
				}`}
			>
				{label}
				{isActive &&
					(direction === 'asc' ? (
						<ChevronUp size={12} aria-hidden="true" className="shrink-0" />
					) : (
						<ChevronDown size={12} aria-hidden="true" className="shrink-0" />
					))}
			</button>
		</th>
	);
}

export interface StorageTabPanelProps {
	storageSnapshot: StorageSnapshot;
	storageQuotaText: string;
	entries: StorageKeyEntry[];
	sortKey: StorageSortKey;
	sortDirection: SortDirection;
	searchQuery: string;
	onSort: (key: StorageSortKey) => void;
}

export function StorageTabPanel({
	storageSnapshot,
	storageQuotaText,
	entries,
	sortKey,
	sortDirection,
	searchQuery,
	onSort,
}: StorageTabPanelProps) {
	return (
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
								? Math.min(100, (category.bytes / storageSnapshot.breakdown.budgetBytes) * 100)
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
							<span className="text-gray-700 dark:text-gray-300 font-medium">{category.label}</span>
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
							<SortableStorageHeader
								columnKey="key"
								label="Storage Key"
								activeKey={sortKey}
								direction={sortDirection}
								paddingClass="px-4"
								onSort={onSort}
							/>
							<SortableStorageHeader
								columnKey="subsystem"
								label="Subsystem"
								activeKey={sortKey}
								direction={sortDirection}
								onSort={onSort}
							/>
							<SortableStorageHeader
								columnKey="bytes"
								label="Size"
								activeKey={sortKey}
								direction={sortDirection}
								align="right"
								onSort={onSort}
							/>
							<SortableStorageHeader
								columnKey="percentOfBudget"
								label="Quota %"
								activeKey={sortKey}
								direction={sortDirection}
								align="right"
								paddingClass="px-4"
								onSort={onSort}
							/>
						</tr>
					</thead>
					<tbody>
						{entries.length === 0 ? (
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
							entries.map(entry => (
								<tr
									key={entry.key}
									className="border-b border-black/[0.04] dark:border-white/[0.04] even:bg-black/[0.02] dark:even:bg-white/[0.025] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
								>
									<td className="px-4 py-1.5 font-mono text-[11px] truncate max-w-[220px]">
										<span className="inline-flex items-center gap-2">
											<Database size={12} aria-hidden="true" className="text-gray-400 shrink-0" />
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
	);
}
