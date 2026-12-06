export type CardinalDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface CompassLocation {
	lat: number;
	lon: number;
	elevationM: number | null;
	locationLabel: string;
}

export const DEFAULT_COMPASS_LOCATION: CompassLocation = {
	lat: -0.5022,
	lon: 117.1536,
	elevationM: 10,
	locationLabel: 'Samarinda, ID',
};

const CARDINALS: readonly CardinalDirection[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/**
 * Wraps any finite degree value into the half-open interval [0, 360).
 * Non-finite inputs (NaN, Infinity) safely resolve to 0.
 */
export function normalizeHeading(deg: number): number {
	if (!Number.isFinite(deg)) {
		return 0;
	}
	const wrapped = ((deg % 360) + 360) % 360;
	if (wrapped === 0 || wrapped >= 360) {
		return 0;
	}
	return wrapped;
}

/**
 * Maps a compass heading in degrees to one of the 8 cardinal/intercardinal directions.
 */
export function getCardinalDirection(deg: number): CardinalDirection {
	const normalized = normalizeHeading(deg);
	const index = Math.floor((normalized + 22.5) / 45) % 8;
	// index is guaranteed within [0, 7], matching CARDINALS.length
	return CARDINALS[index] ?? 'N';
}

/**
 * Returns the signed shortest angular delta in [-180, 180] from `fromDeg` to `toDeg`.
 * Positive values indicate clockwise rotation; negative values counter-clockwise.
 */
export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
	if (!Number.isFinite(fromDeg) || !Number.isFinite(toDeg)) {
		return 0;
	}
	const from = normalizeHeading(fromDeg);
	const to = normalizeHeading(toDeg);
	let delta = to - from;
	if (delta > 180) {
		delta -= 360;
	} else if (delta < -180) {
		delta += 360;
	}
	return delta === 0 ? 0 : delta;
}

/**
 * Formats decimal degrees into degrees/minutes/seconds with hemisphere label,
 * e.g. `0°30'08" S` or `117°08'46" E`.
 */
export function formatDms(coord: number, axis: 'lat' | 'lon'): string {
	const safe = Number.isFinite(coord) ? coord : 0;
	const hemisphere =
		axis === 'lat' ? (safe < 0 ? 'S' : 'N') : safe < 0 ? 'W' : 'E';

	const totalSeconds = Math.round(Math.abs(safe) * 3600);
	const degrees = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;

	const mm = String(minutes).padStart(2, '0');
	const ss = String(seconds).padStart(2, '0');
	return `${degrees}°${mm}'${ss}" ${hemisphere}`;
}

/**
 * Clamps a level tilt angle into [-90, 90] degrees.
 * Non-finite inputs safely resolve to 0.
 */
export function clampTilt(deg: number): number {
	if (!Number.isFinite(deg)) {
		return 0;
	}
	const clamped = Math.max(-90, Math.min(90, deg));
	return clamped === 0 ? 0 : clamped;
}

/**
 * Returns true when the rounded tilt angle is 0 degrees.
 */
export function isLevel(deg: number): boolean {
	if (!Number.isFinite(deg)) {
		return false;
	}
	return Math.abs(Math.round(deg)) === 0;
}

/**
 * Builds an SVG arc path on a compass dial (0° at 12 o'clock, increasing clockwise)
 * starting at `startDeg` and sweeping by `deltaDeg` (in [-180, 180]).
 */
export function describeCompassArc(
	cx: number,
	cy: number,
	radius: number,
	startDeg: number,
	deltaDeg: number
): string {
	if (
		!Number.isFinite(cx) ||
		!Number.isFinite(cy) ||
		!Number.isFinite(radius) ||
		!Number.isFinite(startDeg) ||
		!Number.isFinite(deltaDeg) ||
		radius <= 0
	) {
		return '';
	}

	const absDelta = Math.abs(deltaDeg);
	if (absDelta < 0.05) {
		return '';
	}

	// Clamp exact 180° sweep slightly so SVG start/end arc remains unambiguous.
	const clampedDelta = absDelta >= 180 ? (deltaDeg > 0 ? 179.9 : -179.9) : deltaDeg;
	const startRad = ((startDeg - 90) * Math.PI) / 180;
	const endRad = ((startDeg + clampedDelta - 90) * Math.PI) / 180;

	const x1 = cx + radius * Math.cos(startRad);
	const y1 = cy + radius * Math.sin(startRad);
	const x2 = cx + radius * Math.cos(endRad);
	const y2 = cy + radius * Math.sin(endRad);

	const sweepFlag = clampedDelta > 0 ? 1 : 0;
	return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 ${sweepFlag} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
