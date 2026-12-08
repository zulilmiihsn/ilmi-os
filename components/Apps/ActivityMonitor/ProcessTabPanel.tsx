'use client';

import { AppWindow, ChevronDown, ChevronUp, Cpu, Layers, LayoutGrid } from 'lucide-react';
import {
	formatMemoryMb,
	type ActivityTab,
	type ProcessRow,
	type ProcessSortKey,
	type SortDirection,
} from './activityMetrics';

function SystemGlyph({ processId, selected }: { processId: string; selected: boolean }) {
	const colorClass = selected ? 'text-white' : 'text-gray-500 dark:text-gray-400';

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

function SortableHeader({
	columnKey,
	label,
	activeKey,
	direction,
	align = 'right',
	paddingClass = 'px-3',
	onSort,
}: {
	columnKey: ProcessSortKey;
	label: string;
	activeKey: ProcessSortKey;
	direction: SortDirection;
	align?: 'left' | 'right';
	paddingClass?: string;
	onSort: (key: ProcessSortKey) => void;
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

export interface ProcessTabPanelProps {
	activeTab: Exclude<ActivityTab, 'storage'>;
	processes: ProcessRow[];
	selectedProcessId: string | null;
	sortKey: ProcessSortKey;
	sortDirection: SortDirection;
	searchQuery: string;
	onSort: (key: ProcessSortKey) => void;
	onSelectProcess: (processId: string) => void;
	onFocusProcessWindow: (proc: ProcessRow) => void;
}

export function ProcessTabPanel({
	activeTab,
	processes,
	selectedProcessId,
	sortKey,
	sortDirection,
	searchQuery,
	onSort,
	onSelectProcess,
	onFocusProcessWindow,
}: ProcessTabPanelProps) {
	return (
		<div
			role="tabpanel"
			id={`activity-panel-${activeTab}`}
			aria-labelledby={`activity-tab-${activeTab}`}
			className="flex-1 overflow-y-auto"
		>
			<table className="w-full border-collapse text-left text-[12px]">
				<thead className="sticky top-0 z-10 bg-[#f5f5f7] dark:bg-[#262628] border-b border-black/10 dark:border-white/10 text-[11px] font-semibold text-gray-600 dark:text-gray-300">
					<tr>
						<SortableHeader
							columnKey="name"
							label="Process Name"
							activeKey={sortKey}
							direction={sortDirection}
							align="left"
							paddingClass="px-4"
							onSort={onSort}
						/>
						<SortableHeader
							columnKey="cpu"
							label="% CPU"
							activeKey={sortKey}
							direction={sortDirection}
							onSort={onSort}
						/>
						{activeTab === 'energy' && (
							<SortableHeader
								columnKey="energyImpact"
								label="Energy"
								activeKey={sortKey}
								direction={sortDirection}
								onSort={onSort}
							/>
						)}
						<SortableHeader
							columnKey="memoryMb"
							label="Memory"
							activeKey={sortKey}
							direction={sortDirection}
							onSort={onSort}
						/>
						<SortableHeader
							columnKey="windowCount"
							label="Windows"
							activeKey={sortKey}
							direction={sortDirection}
							onSort={onSort}
						/>
						<SortableHeader
							columnKey="pid"
							label="PID"
							activeKey={sortKey}
							direction={sortDirection}
							onSort={onSort}
						/>
						<SortableHeader
							columnKey="status"
							label="Status"
							activeKey={sortKey}
							direction={sortDirection}
							paddingClass="px-4"
							onSort={onSort}
						/>
					</tr>
				</thead>
				<tbody>
					{processes.length === 0 ? (
						<tr>
							<td
								colSpan={activeTab === 'energy' ? 7 : 6}
								className="px-4 py-10 text-center text-[12px] text-gray-500 dark:text-gray-400"
							>
								No processes matching &ldquo;{searchQuery.trim()}&rdquo;.
							</td>
						</tr>
					) : (
						processes.map(proc => {
							const isSelected = proc.id === selectedProcessId;
							const canFocus = Boolean(proc.primaryWindowId);
							return (
								<tr
									key={proc.id}
									data-selected={isSelected ? 'true' : 'false'}
									tabIndex={0}
									onClick={() => onSelectProcess(proc.id)}
									onDoubleClick={() => {
										if (canFocus) {
											onFocusProcessWindow(proc);
										}
									}}
									onKeyDown={event => {
										if (event.key === 'Enter' && canFocus) {
											event.preventDefault();
											onFocusProcessWindow(proc);
										} else if (event.key === ' ') {
											event.preventDefault();
											onSelectProcess(proc.id);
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
									<td className="px-3 py-1.5 text-right tabular-nums">{proc.cpu.toFixed(1)}</td>
									{activeTab === 'energy' && (
										<td className="px-3 py-1.5 text-right tabular-nums">
											{proc.energyImpact.toFixed(1)}
										</td>
									)}
									<td className="px-3 py-1.5 text-right tabular-nums">
										{formatMemoryMb(proc.memoryMb)}
									</td>
									<td className="px-3 py-1.5 text-right tabular-nums">{proc.windowCount}</td>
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
	);
}
