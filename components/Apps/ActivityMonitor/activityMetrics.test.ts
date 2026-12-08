import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { AppMetadata, WindowState } from '@/types';
import {
	buildProcessRows,
	buildSparklinePaths,
	computeTelemetrySummary,
	filterProcesses,
	filterStorageEntries,
	formatMemoryMb,
	formatStorageQuota,
	inspectLocalStorageEntries,
	seedTelemetryHistory,
	sortProcesses,
	sortStorageEntries,
} from './activityMetrics';

const MOCK_APPS: AppMetadata[] = [
	{
		id: 'finder',
		name: 'Finder',
		icon: '/media/Finder.svg',
		component: 'Finder',
		platform: 'macos',
	},
	{
		id: 'safari',
		name: 'Safari',
		icon: '/media/Safari.webp',
		component: 'Safari',
		platform: 'both',
	},
	{
		id: 'settings',
		name: 'Settings',
		macosName: 'System Settings',
		icon: '/media/Settings.webp',
		component: 'Settings',
		platform: 'both',
	},
	{
		id: 'terminal',
		name: 'Terminal',
		icon: '/media/Terminal.svg',
		component: 'Terminal',
		platform: 'macos',
	},
];

function makeWindow(overrides: Partial<WindowState> & { id: string; appId: string }): WindowState {
	return {
		title: overrides.appId,
		x: 100,
		y: 80,
		width: 720,
		height: 500,
		isMaximized: false,
		isMinimized: false,
		zIndex: 10,
		isFocused: false,
		...overrides,
	};
}

describe('activityMetrics', () => {
	describe('buildProcessRows', () => {
		it('always includes core macOS system daemons even when no user apps are running', () => {
			const rows = buildProcessRows({ windows: [], runningApps: [], apps: MOCK_APPS, tick: 0 });
			const names = rows.map(r => r.name);

			expect(names).toEqual(['kernel_task', 'WindowServer', 'Dock', 'Finder']);
			for (const row of rows) {
				expect(row.isSystem).toBe(true);
				expect(row.canForceQuit).toBe(false);
				expect(row.status).toBe('System');
				expect(row.windowCount).toBe(0);
			}
		});

		it('deduplicates running apps across runningApps and windows and counts windows accurately', () => {
			const windows: WindowState[] = [
				makeWindow({ id: 'w-safari-1', appId: 'safari', zIndex: 12, isFocused: false }),
				makeWindow({ id: 'w-safari-2', appId: 'safari', zIndex: 18, isFocused: true }),
				makeWindow({ id: 'w-finder-1', appId: 'finder', zIndex: 15, isMinimized: false }),
				makeWindow({ id: 'w-term-1', appId: 'terminal', zIndex: 11, isMinimized: true }),
			];

			const rows = buildProcessRows({
				windows,
				runningApps: ['finder', 'safari', 'safari', 'settings'],
				apps: MOCK_APPS,
				tick: 2,
			});

			// 4 system daemons + safari + settings + terminal (finder merged into system Finder row)
			expect(rows).toHaveLength(7);

			const finderRows = rows.filter(r => r.appId === 'finder');
			expect(finderRows).toHaveLength(1);
			expect(finderRows[0]?.windowCount).toBe(1);
			expect(finderRows[0]?.status).toBe('Active');
			expect(finderRows[0]?.canForceQuit).toBe(false);
			expect(finderRows[0]?.primaryWindowId).toBe('w-finder-1');

			const safariRows = rows.filter(r => r.appId === 'safari');
			expect(safariRows).toHaveLength(1);
			expect(safariRows[0]?.windowCount).toBe(2);
			expect(safariRows[0]?.status).toBe('Active');
			expect(safariRows[0]?.canForceQuit).toBe(true);
			expect(safariRows[0]?.primaryWindowId).toBe('w-safari-2');

			const terminalRow = rows.find(r => r.appId === 'terminal');
			expect(terminalRow?.windowCount).toBe(1);
			expect(terminalRow?.status).toBe('Minimized');
			expect(terminalRow?.primaryWindowId).toBe('w-term-1');

			const settingsRow = rows.find(r => r.appId === 'settings');
			expect(settingsRow?.name).toBe('System Settings');
			expect(settingsRow?.windowCount).toBe(0);
			expect(settingsRow?.status).toBe('Active');
		});

		it('produces deterministic metrics for identical inputs and scales with tick and windows', () => {
			const windows = [makeWindow({ id: 'w1', appId: 'safari', isFocused: true })];
			const first = buildProcessRows({
				windows,
				runningApps: ['safari'],
				apps: MOCK_APPS,
				tick: 5,
			});
			const second = buildProcessRows({
				windows,
				runningApps: ['safari'],
				apps: MOCK_APPS,
				tick: 5,
			});

			expect(first).toEqual(second);

			const twoWindows = [
				makeWindow({ id: 'w1', appId: 'safari', zIndex: 10 }),
				makeWindow({ id: 'w2', appId: 'safari', zIndex: 11, isFocused: true }),
			];
			const scaled = buildProcessRows({
				windows: twoWindows,
				runningApps: ['safari'],
				apps: MOCK_APPS,
				tick: 5,
			});
			const singleSafari = first.find(r => r.appId === 'safari');
			const multiSafari = scaled.find(r => r.appId === 'safari');
			expect(multiSafari?.memoryMb).toBeGreaterThan(singleSafari?.memoryMb ?? 0);
		});
	});

	describe('filtering and sorting', () => {
		it('filters processes by name, pid, or status case-insensitively', () => {
			const rows = buildProcessRows({
				windows: [makeWindow({ id: 'w1', appId: 'terminal', isMinimized: true })],
				runningApps: ['safari', 'terminal'],
				apps: MOCK_APPS,
				tick: 0,
			});

			expect(filterProcesses(rows, '')).toHaveLength(rows.length);
			expect(filterProcesses(rows, 'SAF').map(r => r.name)).toEqual(['Safari']);
			expect(filterProcesses(rows, '112').map(r => r.name)).toEqual(['WindowServer']);
			expect(filterProcesses(rows, 'minimized').map(r => r.name)).toEqual(['Terminal']);
			expect(filterProcesses(rows, 'nonexistent')).toEqual([]);
		});

		it('sorts processes without mutating the source array', () => {
			const rows = buildProcessRows({
				windows: [
					makeWindow({ id: 'w1', appId: 'safari', zIndex: 10 }),
					makeWindow({ id: 'w2', appId: 'safari', zIndex: 11 }),
				],
				runningApps: ['safari', 'terminal'],
				apps: MOCK_APPS,
				tick: 0,
			});
			const originalOrder = rows.map(r => r.id);

			const byCpuDesc = sortProcesses(rows, 'cpu', 'desc');
			expect(rows.map(r => r.id)).toEqual(originalOrder);
			for (let i = 1; i < byCpuDesc.length; i += 1) {
				expect((byCpuDesc[i - 1]?.cpu ?? 0) >= (byCpuDesc[i]?.cpu ?? 0)).toBe(true);
			}

			const byNameAsc = sortProcesses(rows, 'name', 'asc');
			expect(byNameAsc.map(r => r.name)).toEqual(
				[...rows.map(r => r.name)].sort((a, b) =>
					a.localeCompare(b, undefined, { sensitivity: 'base' })
				)
			);

			const byWindowsDesc = sortProcesses(rows, 'windowCount', 'desc');
			expect(byWindowsDesc[0]?.appId).toBe('safari');
			expect(byWindowsDesc[0]?.windowCount).toBe(2);

			const byPidAsc = sortProcesses(rows, 'pid', 'asc');
			expect(byPidAsc[0]?.pid).toBe(0);
		});
	});

	describe('buildSparklinePaths', () => {
		it('returns empty paths for empty data or non-positive dimensions', () => {
			expect(buildSparklinePaths([], 200, 60)).toEqual({ linePath: '', areaPath: '' });
			expect(buildSparklinePaths([10, 20], 0, 60)).toEqual({ linePath: '', areaPath: '' });
			expect(buildSparklinePaths([10, 20], 200, -10)).toEqual({ linePath: '', areaPath: '' });
		});

		it('handles a single data point without NaN or division by zero', () => {
			const { linePath, areaPath } = buildSparklinePaths([50], 200, 100, 100);
			expect(linePath).toBe('M 0 50 L 200 50');
			expect(areaPath).toBe('M 0 100 L 0 50 L 200 50 L 200 100 Z');
		});

		it('maps multi-point series accurately and clamps out-of-range values', () => {
			const { linePath, areaPath } = buildSparklinePaths([0, 50, 150, -20], 300, 100, 100);
			expect(linePath).toBe('M 0 100 L 100 50 L 200 0 L 300 100');
			expect(areaPath).toBe('M 0 100 L 0 100 L 100 50 L 200 0 L 300 100 L 300 100 Z');
		});
	});

	describe('telemetry summary and formatting', () => {
		it('computes system, user, and idle percentages summing to ~100%', () => {
			const rows = buildProcessRows({
				windows: [makeWindow({ id: 'w1', appId: 'safari', isFocused: true })],
				runningApps: ['safari'],
				apps: MOCK_APPS,
				tick: 1,
			});
			const summary = computeTelemetrySummary(rows, 1);
			expect(summary.systemPercent).toBeGreaterThan(0);
			expect(summary.userPercent).toBeGreaterThan(0);
			expect(summary.systemPercent + summary.userPercent + summary.idlePercent).toBeCloseTo(100, 1);
			expect(summary.activeProcessCount).toBe(rows.length);
			expect(summary.openWindowCount).toBe(1);

			const seeded = seedTelemetryHistory(summary, 30);
			expect(seeded).toHaveLength(30);
			expect(seeded[29]).toEqual({
				system: summary.systemPercent,
				user: summary.userPercent,
				memoryPercent: summary.memoryPercent,
			});
		});

		it('formats memory and storage quota strings cleanly', () => {
			expect(formatMemoryMb(248)).toBe('248.0 MB');
			expect(formatMemoryMb(1536)).toBe('1.50 GB');
			expect(formatStorageQuota(1024 * 14.5)).toBe('14.5 KB / 5 MB');
			expect(formatStorageQuota(1024 * 1024 * 1.5)).toBe('1.50 MB / 5 MB');
		});
	});

	describe('localStorage inspection', () => {
		const originalWindow = globalThis.window;
		const originalLocalStorage = globalThis.localStorage;

		beforeEach(() => {
			const backing = new Map<string, string>();
			const mockStorage: Storage = {
				getItem: (key: string) => (backing.has(key) ? (backing.get(key) ?? null) : null),
				setItem: (key: string, value: string) => {
					backing.set(key, value);
				},
				removeItem: (key: string) => {
					backing.delete(key);
				},
				clear: () => backing.clear(),
				key: (index: number) => Array.from(backing.keys())[index] ?? null,
				get length() {
					return backing.size;
				},
			};
			Object.defineProperty(globalThis, 'localStorage', {
				value: mockStorage,
				configurable: true,
				writable: true,
			});
			Object.defineProperty(globalThis, 'window', {
				value: { localStorage: mockStorage },
				configurable: true,
				writable: true,
			});
		});

		afterEach(() => {
			Object.defineProperty(globalThis, 'window', {
				value: originalWindow,
				configurable: true,
				writable: true,
			});
			Object.defineProperty(globalThis, 'localStorage', {
				value: originalLocalStorage,
				configurable: true,
				writable: true,
			});
			vi.restoreAllMocks();
		});

		it('reads, classifies, filters, and sorts localStorage keys by byte size', () => {
			localStorage.setItem('ilmi:notes:v1', 'a'.repeat(500));
			localStorage.setItem('settings-storage', 'b'.repeat(100));
			localStorage.setItem('ilmi_file_system', 'c'.repeat(1200));

			const entries = inspectLocalStorageEntries();
			expect(entries.map(e => e.key)).toEqual([
				'ilmi_file_system',
				'ilmi:notes:v1',
				'settings-storage',
			]);
			expect(entries[0]?.subsystem).toBe('Files & Finder');
			expect(entries[0]?.bytes).toBe(2400);
			expect(entries[1]?.subsystem).toBe('Notes');
			expect(entries[2]?.subsystem).toBe('System & Preferences');

			expect(filterStorageEntries(entries, 'notes').map(e => e.key)).toEqual(['ilmi:notes:v1']);
			expect(sortStorageEntries(entries, 'key', 'asc').map(e => e.key)).toEqual([
				'ilmi_file_system',
				'ilmi:notes:v1',
				'settings-storage',
			]);
			expect(sortStorageEntries(entries, 'percentOfBudget', 'asc').map(e => e.key)).toEqual([
				'settings-storage',
				'ilmi:notes:v1',
				'ilmi_file_system',
			]);
			expect(sortStorageEntries(entries, 'percentOfBudget', 'desc').map(e => e.key)).toEqual([
				'ilmi_file_system',
				'ilmi:notes:v1',
				'settings-storage',
			]);
		});
	});
});
