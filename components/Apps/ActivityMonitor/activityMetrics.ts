import { getAppDisplayName, type AppMetadata, type WindowState } from '../../../types';
import {
	computeStorageBreakdown,
	STORAGE_BUDGET_BYTES,
	type StorageBreakdown,
} from '../Settings/storageMetrics';
import { PHOTO_STORAGE_KEY } from '../../../utils/photoStorage';

export type ActivityTab = 'cpu' | 'memory' | 'storage' | 'energy';

export type ProcessStatus = 'Active' | 'Minimized' | 'System';

export type ProcessSortKey =
	| 'name'
	| 'cpu'
	| 'memoryMb'
	| 'windowCount'
	| 'pid'
	| 'status'
	| 'energyImpact';

export type StorageSortKey = 'key' | 'subsystem' | 'bytes' | 'percentOfBudget';

export type SortDirection = 'asc' | 'desc';

export interface ProcessRow {
	id: string;
	appId: string | null;
	name: string;
	icon?: string;
	isSystem: boolean;
	canForceQuit: boolean;
	pid: number;
	cpu: number;
	memoryMb: number;
	energyImpact: number;
	windowCount: number;
	status: ProcessStatus;
	primaryWindowId: string | null;
}

export interface TelemetrySummary {
	systemPercent: number;
	userPercent: number;
	idlePercent: number;
	totalMemoryMb: number;
	memoryPercent: number;
	activeProcessCount: number;
	openWindowCount: number;
}

export interface TelemetrySample {
	system: number;
	user: number;
	memoryPercent: number;
}

export interface SparklinePaths {
	linePath: string;
	areaPath: string;
}

export interface StorageKeyEntry {
	key: string;
	subsystem: 'Files & Finder' | 'Photos' | 'Notes' | 'System & Preferences';
	bytes: number;
	percentOfBudget: number;
}

export interface StorageSnapshot {
	breakdown: StorageBreakdown;
	entries: StorageKeyEntry[];
}

export const HISTORY_LENGTH = 30;
export const VIRTUAL_MEMORY_MB = 16_384;

const FILES_STORAGE_KEY = 'ilmi_file_system';
const NOTES_STORAGE_KEY = 'ilmi:notes:v1';

interface ResourceProfile {
	baseCpu: number;
	baseMemoryMb: number;
	baseEnergy: number;
}

const APP_RESOURCE_PROFILES: Readonly<Record<string, ResourceProfile>> = {
	finder: { baseCpu: 0.9, baseMemoryMb: 96, baseEnergy: 1.8 },
	safari: { baseCpu: 6.4, baseMemoryMb: 342, baseEnergy: 14.2 },
	photos: { baseCpu: 3.8, baseMemoryMb: 248, baseEnergy: 8.6 },
	maps: { baseCpu: 4.5, baseMemoryMb: 294, baseEnergy: 11.4 },
	music: { baseCpu: 2.9, baseMemoryMb: 186, baseEnergy: 6.8 },
	camera: { baseCpu: 7.2, baseMemoryMb: 224, baseEnergy: 16.5 },
	terminal: { baseCpu: 1.4, baseMemoryMb: 78, baseEnergy: 2.4 },
	notes: { baseCpu: 1.1, baseMemoryMb: 108, baseEnergy: 2.1 },
	mail: { baseCpu: 1.9, baseMemoryMb: 164, baseEnergy: 4.3 },
	messages: { baseCpu: 1.6, baseMemoryMb: 142, baseEnergy: 3.6 },
	calendar: { baseCpu: 0.8, baseMemoryMb: 92, baseEnergy: 1.7 },
	settings: { baseCpu: 1.2, baseMemoryMb: 118, baseEnergy: 2.5 },
	calculator: { baseCpu: 0.4, baseMemoryMb: 48, baseEnergy: 0.8 },
	clock: { baseCpu: 0.5, baseMemoryMb: 54, baseEnergy: 1.1 },
	phone: { baseCpu: 0.7, baseMemoryMb: 68, baseEnergy: 1.5 },
	'activity-monitor': { baseCpu: 2.1, baseMemoryMb: 86, baseEnergy: 4.2 },
	flappy: { baseCpu: 5.2, baseMemoryMb: 132, baseEnergy: 11.8 },
};

const SYSTEM_DAEMON_SPECS: readonly {
	id: string;
	appId: string | null;
	name: string;
	pid: number;
	baseCpu: number;
	baseMemoryMb: number;
	baseEnergy: number;
}[] = [
	{
		id: 'sys:kernel_task',
		appId: null,
		name: 'kernel_task',
		pid: 0,
		baseCpu: 2.4,
		baseMemoryMb: 412,
		baseEnergy: 4.8,
	},
	{
		id: 'sys:windowserver',
		appId: null,
		name: 'WindowServer',
		pid: 112,
		baseCpu: 4.6,
		baseMemoryMb: 268,
		baseEnergy: 9.2,
	},
	{
		id: 'sys:dock',
		appId: null,
		name: 'Dock',
		pid: 248,
		baseCpu: 0.6,
		baseMemoryMb: 64,
		baseEnergy: 1.3,
	},
	{
		id: 'sys:finder',
		appId: 'finder',
		name: 'Finder',
		pid: 312,
		baseCpu: 0.9,
		baseMemoryMb: 96,
		baseEnergy: 1.8,
	},
];

function round1(value: number): number {
	return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

/** Deterministic FNV-1a 32-bit hash for stable PIDs and telemetry waves. */
export function hashString(input: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < input.length; i += 1) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

function getAppProfile(appId: string): ResourceProfile {
	const known = APP_RESOURCE_PROFILES[appId];
	if (known) return known;
	const h = hashString(appId);
	return {
		baseCpu: round1(0.8 + ((h % 35) / 10)),
		baseMemoryMb: 64 + (h % 140),
		baseEnergy: round1(1.5 + ((h % 60) / 10)),
	};
}

function deterministicPid(appId: string): number {
	return 400 + (hashString(appId) % 8500);
}

function computeWaveFactor(seed: number, tick: number): number {
	const phase = (seed % 360) * (Math.PI / 180);
	const primary = Math.sin(tick * 0.65 + phase);
	const secondary = Math.cos(tick * 0.31 + phase * 1.7);
	return 1 + (primary * 0.16 + secondary * 0.09);
}

function formatFallbackAppName(appId: string): string {
	return appId
		.split(/[-_\s]+/)
		.filter(part => part.length > 0)
		.map(part => part.charAt(0).toUpperCase() + part.slice(1))
		.join(' ');
}

interface AppWindowSummary {
	count: number;
	hasVisible: boolean;
	hasFocused: boolean;
	primaryWindowId: string | null;
}

function summarizeWindowsByApp(windows: readonly WindowState[]): Map<string, AppWindowSummary> {
	const map = new Map<
		string,
		{
			count: number;
			hasVisible: boolean;
			hasFocused: boolean;
			bestVisible: WindowState | null;
			bestAny: WindowState | null;
		}
	>();

	for (const win of windows) {
		let entry = map.get(win.appId);
		if (!entry) {
			entry = {
				count: 0,
				hasVisible: false,
				hasFocused: false,
				bestVisible: null,
				bestAny: null,
			};
			map.set(win.appId, entry);
		}
		entry.count += 1;
		if (!win.isMinimized) {
			entry.hasVisible = true;
			if (win.isFocused) {
				entry.hasFocused = true;
			}
			if (!entry.bestVisible || win.zIndex > entry.bestVisible.zIndex) {
				entry.bestVisible = win;
			}
		}
		if (!entry.bestAny || win.zIndex > entry.bestAny.zIndex) {
			entry.bestAny = win;
		}
	}

	const result = new Map<string, AppWindowSummary>();
	for (const [appId, entry] of map.entries()) {
		result.set(appId, {
			count: entry.count,
			hasVisible: entry.hasVisible,
			hasFocused: entry.hasFocused,
			primaryWindowId: entry.bestVisible?.id ?? entry.bestAny?.id ?? null,
		});
	}
	return result;
}

export interface BuildProcessRowsInput {
	windows: readonly WindowState[];
	runningApps: readonly string[];
	apps: readonly AppMetadata[];
	tick?: number;
}

/**
 * Synthesize live macOS process rows combining core system daemons
 * (`kernel_task`, `WindowServer`, `Dock`, `Finder`) with deduplicated
 * user apps from `runningApps` and open `windows`.
 */
export function buildProcessRows({
	windows,
	runningApps,
	apps,
	tick = 0,
}: BuildProcessRowsInput): ProcessRow[] {
	const appMap = new Map<string, AppMetadata>();
	for (const app of apps) {
		appMap.set(app.id, app);
	}

	const windowSummaryByApp = summarizeWindowsByApp(windows);
	const totalWindows = windows.length;
	const rows: ProcessRow[] = [];

	// 1. Core macOS system daemons (always present)
	for (const daemon of SYSTEM_DAEMON_SPECS) {
		const seed = hashString(daemon.id);
		const wave = computeWaveFactor(seed, tick);

		if (daemon.appId === 'finder') {
			const finderWin = windowSummaryByApp.get('finder');
			const finderMeta = appMap.get('finder');
			const winCount = finderWin?.count ?? 0;
			const focusBoost = finderWin?.hasFocused ? 0.8 : 0;
			const cpu = round1(Math.max(0.1, (daemon.baseCpu + winCount * 0.45 + focusBoost) * wave));
			const memoryMb = Math.round(daemon.baseMemoryMb + winCount * 24);
			const energyImpact = round1(Math.max(0.1, (daemon.baseEnergy + winCount * 0.9) * wave));
			const status: ProcessStatus =
				winCount === 0 ? 'System' : finderWin?.hasVisible ? 'Active' : 'Minimized';

			rows.push({
				id: daemon.id,
				appId: 'finder',
				name: finderMeta ? getAppDisplayName(finderMeta, 'macos') : daemon.name,
				icon: finderMeta?.icon ?? '/media/Finder.svg',
				isSystem: true,
				canForceQuit: false,
				pid: daemon.pid,
				cpu,
				memoryMb,
				energyImpact,
				windowCount: winCount,
				status,
				primaryWindowId: finderWin?.primaryWindowId ?? null,
			});
			continue;
		}

		const windowLoadCpu = daemon.id === 'sys:windowserver' ? totalWindows * 0.45 : 0;
		const windowLoadMem = daemon.id === 'sys:windowserver' ? totalWindows * 14 : 0;
		const cpu = round1(Math.max(0.1, (daemon.baseCpu + windowLoadCpu) * wave));
		const memoryMb = Math.round(daemon.baseMemoryMb + windowLoadMem);
		const energyImpact = round1(Math.max(0.1, (daemon.baseEnergy + windowLoadCpu * 1.4) * wave));

		rows.push({
			id: daemon.id,
			appId: null,
			name: daemon.name,
			isSystem: true,
			canForceQuit: false,
			pid: daemon.pid,
			cpu,
			memoryMb,
			energyImpact,
			windowCount: 0,
			status: 'System',
			primaryWindowId: null,
		});
	}

	// 2. Deduplicated user applications from runningApps + open windows
	const activeUserAppIds = new Set<string>();
	for (const appId of runningApps) {
		if (appId && appId !== 'finder') {
			activeUserAppIds.add(appId);
		}
	}
	for (const win of windows) {
		if (win.appId && win.appId !== 'finder') {
			activeUserAppIds.add(win.appId);
		}
	}

	for (const appId of activeUserAppIds) {
		const meta = appMap.get(appId);
		const winInfo = windowSummaryByApp.get(appId);
		const winCount = winInfo?.count ?? 0;
		const hasVisible = winInfo?.hasVisible ?? false;
		const hasFocused = winInfo?.hasFocused ?? false;
		const isMinimizedOnly = winCount > 0 && !hasVisible;

		const profile = getAppProfile(appId);
		const seed = hashString(`app:${appId}`);
		const wave = computeWaveFactor(seed, tick);

		const extraWindowCpu = Math.max(0, winCount - 1) * 0.85;
		const focusBoost = hasFocused ? 1.2 : 0;
		const throttle = isMinimizedOnly ? 0.35 : 1;

		const cpu = round1(
			Math.max(0.1, (profile.baseCpu + extraWindowCpu + focusBoost) * throttle * wave)
		);
		const memoryMb = Math.round(profile.baseMemoryMb + Math.max(0, winCount - 1) * 28);
		const energyImpact = round1(
			Math.max(0.1, (profile.baseEnergy + extraWindowCpu * 1.6 + focusBoost) * throttle * wave)
		);

		rows.push({
			id: `app:${appId}`,
			appId,
			name: meta ? getAppDisplayName(meta, 'macos') : formatFallbackAppName(appId),
			icon: meta?.icon,
			isSystem: false,
			canForceQuit: true,
			pid: deterministicPid(appId),
			cpu,
			memoryMb,
			energyImpact,
			windowCount: winCount,
			status: isMinimizedOnly ? 'Minimized' : 'Active',
			primaryWindowId: winInfo?.primaryWindowId ?? null,
		});
	}

	return rows;
}

export function filterProcesses(rows: readonly ProcessRow[], query: string): ProcessRow[] {
	const trimmed = query.trim().toLowerCase();
	if (trimmed.length === 0) return [...rows];
	return rows.filter(
		row =>
			row.name.toLowerCase().includes(trimmed) ||
			String(row.pid).includes(trimmed) ||
			row.status.toLowerCase().includes(trimmed)
	);
}

const STATUS_ORDER: Readonly<Record<ProcessStatus, number>> = {
	Active: 0,
	Minimized: 1,
	System: 2,
};

export function sortProcesses(
	rows: readonly ProcessRow[],
	sortKey: ProcessSortKey,
	direction: SortDirection
): ProcessRow[] {
	const factor = direction === 'asc' ? 1 : -1;
	return [...rows].sort((a, b) => {
		let cmp = 0;
		switch (sortKey) {
			case 'name':
				cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
				break;
			case 'cpu':
				cmp = a.cpu - b.cpu;
				break;
			case 'memoryMb':
				cmp = a.memoryMb - b.memoryMb;
				break;
			case 'windowCount':
				cmp = a.windowCount - b.windowCount;
				break;
			case 'pid':
				cmp = a.pid - b.pid;
				break;
			case 'status':
				cmp = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
				break;
			case 'energyImpact':
				cmp = a.energyImpact - b.energyImpact;
				break;
		}
		if (cmp !== 0) return cmp * factor;
		return a.pid - b.pid;
	});
}

export function computeTelemetrySummary(
	processes: readonly ProcessRow[],
	openWindowCount?: number
): TelemetrySummary {
	let rawSystem = 0;
	let rawUser = 0;
	let totalMemoryMb = 0;
	let summedWindows = 0;

	for (const proc of processes) {
		if (proc.isSystem) {
			rawSystem += proc.cpu;
		} else {
			rawUser += proc.cpu;
		}
		totalMemoryMb += proc.memoryMb;
		summedWindows += proc.windowCount;
	}

	const systemPercent = round1(clamp(rawSystem, 0, 95));
	const userPercent = round1(clamp(rawUser, 0, Math.max(0, 99.5 - systemPercent)));
	const idlePercent = round1(Math.max(0, 100 - systemPercent - userPercent));
	const memoryPercent = round1(clamp((totalMemoryMb / VIRTUAL_MEMORY_MB) * 100, 0, 100));

	return {
		systemPercent,
		userPercent,
		idlePercent,
		totalMemoryMb,
		memoryPercent,
		activeProcessCount: processes.length,
		openWindowCount: openWindowCount ?? summedWindows,
	};
}

export function seedTelemetryHistory(
	summary: TelemetrySummary,
	length: number = HISTORY_LENGTH
): TelemetrySample[] {
	const count = Math.max(1, Math.floor(length));
	const samples: TelemetrySample[] = [];
	for (let i = 0; i < count; i += 1) {
		const isLast = i === count - 1;
		if (isLast) {
			samples.push({
				system: summary.systemPercent,
				user: summary.userPercent,
				memoryPercent: summary.memoryPercent,
			});
			continue;
		}
		const waveSys = 1 + Math.sin(i * 0.45) * 0.14;
		const waveUser = 1 + Math.cos(i * 0.38 + 0.9) * 0.18;
		const waveMem = 1 + Math.sin(i * 0.22) * 0.04;
		const sys = round1(clamp(summary.systemPercent * waveSys, 0, 95));
		const usr = round1(clamp(summary.userPercent * waveUser, 0, Math.max(0, 99.5 - sys)));
		const mem = round1(clamp(summary.memoryPercent * waveMem, 0, 100));
		samples.push({ system: sys, user: usr, memoryPercent: mem });
	}
	return samples;
}

/**
 * Build crisp SVG `d` attributes for a sparkline stroke and filled area.
 * Values are clamped to `[0, maxValue]`.
 */
export function buildSparklinePaths(
	values: readonly number[],
	width: number,
	height: number,
	maxValue: number = 100
): SparklinePaths {
	if (values.length === 0 || width <= 0 || height <= 0) {
		return { linePath: '', areaPath: '' };
	}

	const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 100;
	const toY = (raw: number): number => {
		const safe = Number.isFinite(raw) ? raw : 0;
		const clamped = clamp(safe, 0, safeMax);
		return round1(height - (clamped / safeMax) * height);
	};

	if (values.length === 1) {
		// Index 0 is guaranteed when values.length === 1.
		const y = toY(values[0] ?? 0);
		const w = round1(width);
		const h = round1(height);
		return {
			linePath: `M 0 ${y} L ${w} ${y}`,
			areaPath: `M 0 ${h} L 0 ${y} L ${w} ${y} L ${w} ${h} Z`,
		};
	}

	const step = width / (values.length - 1);
	const points: { x: number; y: number }[] = [];

	for (let i = 0; i < values.length; i += 1) {
		// Index i is guaranteed in bounds 0..values.length - 1.
		const val = values[i] ?? 0;
		points.push({
			x: round1(i * step),
			y: toY(val),
		});
	}

	const first = points[0];
	const last = points[points.length - 1];
	if (!first || !last) {
		return { linePath: '', areaPath: '' };
	}

	const segments = points.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ');
	const h = round1(height);
	return {
		linePath: segments,
		areaPath: `M ${first.x} ${h} ${segments.replace(/^M/, 'L')} L ${last.x} ${h} Z`,
	};
}

function classifyStorageKey(key: string): StorageKeyEntry['subsystem'] {
	if (key === FILES_STORAGE_KEY) return 'Files & Finder';
	if (key === PHOTO_STORAGE_KEY) return 'Photos';
	if (key === NOTES_STORAGE_KEY) return 'Notes';
	return 'System & Preferences';
}

/**
 * Inspect live `localStorage` keys and UTF-16 byte sizes without throwing.
 */
export function inspectLocalStorageEntries(
	budgetBytes: number = STORAGE_BUDGET_BYTES
): StorageKeyEntry[] {
	if (typeof window === 'undefined') return [];

	const safeBudget = budgetBytes > 0 ? budgetBytes : STORAGE_BUDGET_BYTES;
	const entries: StorageKeyEntry[] = [];

	try {
		const storage = window.localStorage;
		if (!storage) return [];
		for (let i = 0; i < storage.length; i += 1) {
			const key = storage.key(i);
			if (!key) continue;
			const value = storage.getItem(key);
			const bytes = value ? value.length * 2 : 0;
			entries.push({
				key,
				subsystem: classifyStorageKey(key),
				bytes,
				percentOfBudget: round1((bytes / safeBudget) * 100),
			});
		}
	} catch {
		return [];
	}

	return entries.sort((a, b) => b.bytes - a.bytes || a.key.localeCompare(b.key));
}

export function readStorageSnapshot(): StorageSnapshot {
	const breakdown = computeStorageBreakdown();
	const entries = inspectLocalStorageEntries(breakdown.budgetBytes);
	return { breakdown, entries };
}

export function filterStorageEntries(
	entries: readonly StorageKeyEntry[],
	query: string
): StorageKeyEntry[] {
	const trimmed = query.trim().toLowerCase();
	if (trimmed.length === 0) return [...entries];
	return entries.filter(
		entry =>
			entry.key.toLowerCase().includes(trimmed) || entry.subsystem.toLowerCase().includes(trimmed)
	);
}

export function sortStorageEntries(
	entries: readonly StorageKeyEntry[],
	sortKey: StorageSortKey,
	direction: SortDirection
): StorageKeyEntry[] {
	const factor = direction === 'asc' ? 1 : -1;
	return [...entries].sort((a, b) => {
		let cmp = 0;
		switch (sortKey) {
			case 'key':
				cmp = a.key.localeCompare(b.key, undefined, { sensitivity: 'base' });
				break;
			case 'subsystem':
				cmp = a.subsystem.localeCompare(b.subsystem, undefined, { sensitivity: 'base' });
				break;
			case 'bytes':
				cmp = a.bytes - b.bytes;
				break;
			case 'percentOfBudget':
				cmp = a.percentOfBudget - b.percentOfBudget || a.bytes - b.bytes;
				break;
		}
		if (cmp !== 0) return cmp * factor;
		return a.key.localeCompare(b.key);
	});
}

export function formatMemoryMb(memoryMb: number): string {
	if (memoryMb >= 1024) {
		return `${(memoryMb / 1024).toFixed(2)} GB`;
	}
	return `${memoryMb.toFixed(1)} MB`;
}

export function formatStorageQuota(
	usedBytes: number,
	budgetBytes: number = STORAGE_BUDGET_BYTES
): string {
	const safeUsed = Math.max(0, Number.isFinite(usedBytes) ? usedBytes : 0);
	const budgetMb = Math.max(1, Math.round(budgetBytes / (1024 * 1024)));
	if (safeUsed >= 1024 * 1024) {
		return `${(safeUsed / (1024 * 1024)).toFixed(2)} MB / ${budgetMb} MB`;
	}
	return `${(safeUsed / 1024).toFixed(1)} KB / ${budgetMb} MB`;
}
