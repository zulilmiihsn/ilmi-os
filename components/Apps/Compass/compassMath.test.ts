import { describe, expect, it } from 'vitest';
import {
	DEFAULT_COMPASS_LOCATION,
	clampTilt,
	describeCompassArc,
	formatDms,
	getCardinalDirection,
	isLevel,
	normalizeHeading,
	shortestAngleDelta,
} from './compassMath';

describe('normalizeHeading', () => {
	it('keeps values within [0, 360) unchanged', () => {
		expect(normalizeHeading(0)).toBe(0);
		expect(normalizeHeading(45)).toBe(45);
		expect(normalizeHeading(180.5)).toBe(180.5);
		expect(normalizeHeading(359.9)).toBe(359.9);
	});

	it('wraps multiples of 360 and values above 360 cleanly', () => {
		expect(normalizeHeading(360)).toBe(0);
		expect(normalizeHeading(720)).toBe(0);
		expect(normalizeHeading(725)).toBe(5);
		expect(normalizeHeading(450.25)).toBe(90.25);
	});

	it('wraps negative angles into [0, 360) without negative zero', () => {
		expect(normalizeHeading(-1)).toBe(359);
		expect(normalizeHeading(-90)).toBe(270);
		expect(normalizeHeading(-360)).toBe(0);
		expect(Object.is(normalizeHeading(-360), -0)).toBe(false);
		expect(normalizeHeading(-725)).toBe(355);
		expect(normalizeHeading(-1e-16)).toBe(0);
	});

	it('returns 0 for NaN and non-finite inputs', () => {
		expect(normalizeHeading(Number.NaN)).toBe(0);
		expect(normalizeHeading(Number.POSITIVE_INFINITY)).toBe(0);
		expect(normalizeHeading(Number.NEGATIVE_INFINITY)).toBe(0);
	});
});

describe('getCardinalDirection', () => {
	it('maps all 8 octant centers accurately', () => {
		expect(getCardinalDirection(0)).toBe('N');
		expect(getCardinalDirection(45)).toBe('NE');
		expect(getCardinalDirection(90)).toBe('E');
		expect(getCardinalDirection(135)).toBe('SE');
		expect(getCardinalDirection(180)).toBe('S');
		expect(getCardinalDirection(225)).toBe('SW');
		expect(getCardinalDirection(270)).toBe('W');
		expect(getCardinalDirection(315)).toBe('NW');
	});

	it('handles exact octant boundaries cleanly', () => {
		expect(getCardinalDirection(22.49)).toBe('N');
		expect(getCardinalDirection(22.5)).toBe('NE');
		expect(getCardinalDirection(67.49)).toBe('NE');
		expect(getCardinalDirection(67.5)).toBe('E');
		expect(getCardinalDirection(112.5)).toBe('SE');
		expect(getCardinalDirection(157.5)).toBe('S');
		expect(getCardinalDirection(202.5)).toBe('SW');
		expect(getCardinalDirection(247.5)).toBe('W');
		expect(getCardinalDirection(292.5)).toBe('NW');
		expect(getCardinalDirection(337.49)).toBe('NW');
		expect(getCardinalDirection(337.5)).toBe('N');
	});

	it('handles negative, overflow, and non-finite headings', () => {
		expect(getCardinalDirection(-90)).toBe('W');
		expect(getCardinalDirection(405)).toBe('NE');
		expect(getCardinalDirection(Number.NaN)).toBe('N');
	});
});

describe('shortestAngleDelta', () => {
	it('computes signed deltas within [-180, 180]', () => {
		expect(shortestAngleDelta(0, 45)).toBe(45);
		expect(shortestAngleDelta(45, 0)).toBe(-45);
		expect(shortestAngleDelta(90, 90)).toBe(0);
		expect(Object.is(shortestAngleDelta(90, 90), -0)).toBe(false);
	});

	it('wraps across the 0° / 360° boundary via the shortest path', () => {
		expect(shortestAngleDelta(350, 10)).toBe(20);
		expect(shortestAngleDelta(10, 350)).toBe(-20);
		expect(shortestAngleDelta(359, 1)).toBe(2);
		expect(shortestAngleDelta(1, 359)).toBe(-2);
		expect(shortestAngleDelta(-10, 10)).toBe(20);
		expect(shortestAngleDelta(730, 350)).toBe(-20);
	});

	it('handles opposite bearings and non-finite values', () => {
		expect(Math.abs(shortestAngleDelta(0, 180))).toBe(180);
		expect(Math.abs(shortestAngleDelta(180, 0))).toBe(180);
		expect(shortestAngleDelta(Number.NaN, 45)).toBe(0);
		expect(shortestAngleDelta(45, Number.POSITIVE_INFINITY)).toBe(0);
	});
});

describe('formatDms', () => {
	it('formats N/S latitude and E/W longitude with zero-padded minutes and seconds', () => {
		expect(formatDms(-0.5022, 'lat')).toBe(`0°30'08" S`);
		expect(formatDms(117.146111, 'lon')).toBe(`117°08'46" E`);
		expect(formatDms(37.7749, 'lat')).toBe(`37°46'30" N`);
		expect(formatDms(-122.4194, 'lon')).toBe(`122°25'10" W`);
	});

	it('handles zero, carry-over rounding at 60 seconds, and non-finite inputs', () => {
		expect(formatDms(0, 'lat')).toBe(`0°00'00" N`);
		expect(formatDms(0, 'lon')).toBe(`0°00'00" E`);
		// 1° 59' 59.9" rounds cleanly to 2° 00' 00"
		expect(formatDms(1 + 59 / 60 + 59.9 / 3600, 'lat')).toBe(`2°00'00" N`);
		expect(formatDms(Number.NaN, 'lat')).toBe(`0°00'00" N`);
	});
});

describe('clampTilt & isLevel', () => {
	it('clamps tilt angles to [-90, 90] and guards non-finite values', () => {
		expect(clampTilt(0)).toBe(0);
		expect(Object.is(clampTilt(-0), -0)).toBe(false);
		expect(clampTilt(45)).toBe(45);
		expect(clampTilt(-45)).toBe(-45);
		expect(clampTilt(120)).toBe(90);
		expect(clampTilt(-135)).toBe(-90);
		expect(clampTilt(Number.NaN)).toBe(0);
		expect(clampTilt(Number.POSITIVE_INFINITY)).toBe(0);
	});

	it('detects level only when rounded tilt is 0', () => {
		expect(isLevel(0)).toBe(true);
		expect(isLevel(-0)).toBe(true);
		expect(isLevel(0.49)).toBe(true);
		expect(isLevel(-0.49)).toBe(true);
		expect(isLevel(0.5)).toBe(false);
		expect(isLevel(-0.51)).toBe(false);
		expect(isLevel(1)).toBe(false);
		expect(isLevel(-1)).toBe(false);
		expect(isLevel(Number.NaN)).toBe(false);
	});
});

describe('describeCompassArc & default location', () => {
	it('returns an SVG arc for non-zero deltas and empty string for zero/invalid input', () => {
		expect(describeCompassArc(145, 145, 102, 0, 0)).toBe('');
		expect(describeCompassArc(145, 145, 102, 0, Number.NaN)).toBe('');
		const cwArc = describeCompassArc(145, 145, 102, 0, 45);
		expect(cwArc).toContain('A 102 102 0 0 1');
		const ccwArc = describeCompassArc(145, 145, 102, 10, -25);
		expect(ccwArc).toContain('A 102 102 0 0 0');
	});

	it('exports Samarinda offline default coordinates', () => {
		expect(DEFAULT_COMPASS_LOCATION).toEqual({
			lat: -0.5022,
			lon: 117.1536,
			elevationM: 10,
			locationLabel: 'Samarinda, ID',
		});
	});
});
