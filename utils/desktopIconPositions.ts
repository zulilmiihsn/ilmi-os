export const DESKTOP_POSITIONS_STORAGE_KEY = 'ilmi:desktop-positions:v1';
export const DESKTOP_POSITIONS_CHANGED_EVENT = 'ilmi:desktop-positions-changed';

export const DESKTOP_ICON_WIDTH = 84;
export const DESKTOP_ICON_HEIGHT = 90;
export const DESKTOP_GRID_STEP_X = 96;
export const DESKTOP_GRID_STEP_Y = 104;
export const DESKTOP_MARGIN_TOP = 40;
export const DESKTOP_MARGIN_RIGHT = 16;
export const DESKTOP_MARGIN_LEFT = 16;
export const DESKTOP_MARGIN_BOTTOM = 104;

export interface DesktopIconPoint {
	x: number;
	y: number;
}

export interface DesktopViewport {
	width: number;
	height: number;
}

export type DesktopPositionsLoadStatus = 'ok' | 'absent' | 'invalid' | 'unavailable';

export interface DesktopPositionsLoadResult {
	positions: Record<string, DesktopIconPoint>;
	status: DesktopPositionsLoadStatus;
}

function getStorage(): Storage | null {
	if (typeof window === 'undefined') return null;
	try {
		const storage = window.localStorage;
		return storage ?? null;
	} catch {
		return null;
	}
}

function getGridBounds(viewport: DesktopViewport): {
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
	cols: number;
	rows: number;
	anchorRightX: number;
} {
	const safeW = Math.max(
		DESKTOP_ICON_WIDTH + DESKTOP_MARGIN_LEFT + DESKTOP_MARGIN_RIGHT,
		viewport.width
	);
	const safeH = Math.max(
		DESKTOP_ICON_HEIGHT + DESKTOP_MARGIN_TOP + DESKTOP_MARGIN_BOTTOM,
		viewport.height
	);
	const minX = DESKTOP_MARGIN_LEFT;
	const maxX = Math.max(minX, safeW - DESKTOP_MARGIN_RIGHT - DESKTOP_ICON_WIDTH);
	const minY = DESKTOP_MARGIN_TOP;
	const maxY = Math.max(minY, safeH - DESKTOP_MARGIN_BOTTOM - DESKTOP_ICON_HEIGHT);
	const cols = Math.max(1, Math.floor((maxX - minX) / DESKTOP_GRID_STEP_X) + 1);
	const rows = Math.max(1, Math.floor((maxY - minY) / DESKTOP_GRID_STEP_Y) + 1);
	return { minX, maxX, minY, maxY, cols, rows, anchorRightX: maxX };
}

/**
 * Default authentic macOS top-right column-major icon slot.
 */
export function computeDefaultDesktopPosition(
	index: number,
	viewport: DesktopViewport
): DesktopIconPoint {
	const bounds = getGridBounds(viewport);
	const safeIndex = Math.max(0, Math.floor(index));
	const colFromRight = Math.floor(safeIndex / bounds.rows);
	const row = safeIndex % bounds.rows;
	const x = Math.max(bounds.minX, bounds.anchorRightX - colFromRight * DESKTOP_GRID_STEP_X);
	const y = Math.min(bounds.maxY, bounds.minY + row * DESKTOP_GRID_STEP_Y);
	return { x, y };
}

export function clampDesktopIconPosition(
	x: number,
	y: number,
	viewport: DesktopViewport
): DesktopIconPoint {
	const bounds = getGridBounds(viewport);
	const safeX = Number.isFinite(x) ? x : bounds.anchorRightX;
	const safeY = Number.isFinite(y) ? y : bounds.minY;
	return {
		x: Math.round(Math.max(bounds.minX, Math.min(bounds.maxX, safeX))),
		y: Math.round(Math.max(bounds.minY, Math.min(bounds.maxY, safeY))),
	};
}

function isCellOccupied(
	candidate: DesktopIconPoint,
	occupied: readonly DesktopIconPoint[]
): boolean {
	for (const point of occupied) {
		if (
			Math.abs(point.x - candidate.x) < DESKTOP_GRID_STEP_X * 0.5 &&
			Math.abs(point.y - candidate.y) < DESKTOP_GRID_STEP_Y * 0.5
		) {
			return true;
		}
	}
	return false;
}

/**
 * Snap a dropped desktop icon to the nearest unoccupied macOS desktop grid cell
 * within the usable area (below the Menu Bar and above the Dock).
 */
export function snapDesktopIconToGrid(
	x: number,
	y: number,
	viewport: DesktopViewport,
	occupied: readonly DesktopIconPoint[] = []
): DesktopIconPoint {
	const bounds = getGridBounds(viewport);
	const clamped = clampDesktopIconPosition(x, y, viewport);

	const preferredCol = Math.max(
		0,
		Math.min(bounds.cols - 1, Math.round((bounds.anchorRightX - clamped.x) / DESKTOP_GRID_STEP_X))
	);
	const preferredRow = Math.max(
		0,
		Math.min(bounds.rows - 1, Math.round((clamped.y - bounds.minY) / DESKTOP_GRID_STEP_Y))
	);

	const cellToPoint = (col: number, row: number): DesktopIconPoint => ({
		x: Math.max(bounds.minX, bounds.anchorRightX - col * DESKTOP_GRID_STEP_X),
		y: Math.min(bounds.maxY, bounds.minY + row * DESKTOP_GRID_STEP_Y),
	});

	const preferred = cellToPoint(preferredCol, preferredRow);
	if (!isCellOccupied(preferred, occupied)) {
		return preferred;
	}

	let best: DesktopIconPoint | null = null;
	let bestDistSq = Number.POSITIVE_INFINITY;
	for (let col = 0; col < bounds.cols; col += 1) {
		for (let row = 0; row < bounds.rows; row += 1) {
			const candidate = cellToPoint(col, row);
			if (isCellOccupied(candidate, occupied)) continue;
			const dx = candidate.x - clamped.x;
			const dy = candidate.y - clamped.y;
			const distSq = dx * dx + dy * dy;
			if (distSq < bestDistSq) {
				bestDistSq = distSq;
				best = candidate;
			}
		}
	}

	return best ?? preferred;
}

export function decodeDesktopPositions(payload: unknown): Record<string, DesktopIconPoint> | null {
	if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
	const out: Record<string, DesktopIconPoint> = {};
	for (const [id, value] of Object.entries(payload as Record<string, unknown>)) {
		if (!id.trim() || typeof value !== 'object' || value === null || Array.isArray(value)) {
			return null;
		}
		const rec = value as Record<string, unknown>;
		if (
			typeof rec.x !== 'number' ||
			!Number.isFinite(rec.x) ||
			typeof rec.y !== 'number' ||
			!Number.isFinite(rec.y)
		) {
			return null;
		}
		out[id] = { x: Math.round(rec.x), y: Math.round(rec.y) };
	}
	return out;
}

export function loadDesktopPositionsResult(): DesktopPositionsLoadResult {
	const storage = getStorage();
	if (!storage) {
		return { positions: {}, status: 'unavailable' };
	}
	let raw: string | null = null;
	try {
		raw = storage.getItem(DESKTOP_POSITIONS_STORAGE_KEY);
	} catch {
		return { positions: {}, status: 'unavailable' };
	}
	if (raw === null) {
		return { positions: {}, status: 'absent' };
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		const decoded = decodeDesktopPositions(parsed);
		if (decoded) {
			return { positions: decoded, status: 'ok' };
		}
		return { positions: {}, status: 'invalid' };
	} catch {
		return { positions: {}, status: 'invalid' };
	}
}

export function saveDesktopPositions(
	positions: Record<string, DesktopIconPoint>,
	options?: { writeLocked?: boolean }
): boolean {
	if (options?.writeLocked) return false;
	const storage = getStorage();
	if (!storage) return false;
	try {
		storage.setItem(DESKTOP_POSITIONS_STORAGE_KEY, JSON.stringify(positions));
		if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
			window.dispatchEvent(new CustomEvent(DESKTOP_POSITIONS_CHANGED_EVENT));
		}
		return true;
	} catch {
		return false;
	}
}

export function setDesktopIconPosition(id: string, point: DesktopIconPoint): boolean {
	const loaded = loadDesktopPositionsResult();
	if (loaded.status === 'invalid' || loaded.status === 'unavailable') return false;
	return saveDesktopPositions({
		...loaded.positions,
		[id]: { x: Math.round(point.x), y: Math.round(point.y) },
	});
}

export function cleanUpDesktopPositions(): boolean {
	const loaded = loadDesktopPositionsResult();
	if (loaded.status === 'invalid' || loaded.status === 'unavailable') return false;
	return saveDesktopPositions({});
}
