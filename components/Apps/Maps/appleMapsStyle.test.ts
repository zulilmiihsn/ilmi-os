import { describe, expect, it } from 'vitest';
import type { StyleSpecification } from 'maplibre-gl';
import {
	APPLE_MAPS_PALETTE,
	buildAppleMapsStyle,
	buildRasterFallbackStyle,
} from './appleMapsStyle';

const MOCK_LIBERTY_STYLE: StyleSpecification = {
	version: 8,
	sources: {
		openmaptiles: {
			type: 'vector',
			url: 'https://tiles.openfreemap.org/planet',
		},
	},
	layers: [
		{ id: 'background', type: 'background', paint: { 'background-color': '#eee' } },
		{ id: 'natural_earth', type: 'raster', source: 'openmaptiles' },
		{
			id: 'park',
			type: 'fill',
			source: 'openmaptiles',
			'source-layer': 'park',
			paint: { 'fill-color': '#0f0' },
		},
		{
			id: 'water',
			type: 'fill',
			source: 'openmaptiles',
			'source-layer': 'water',
			paint: { 'fill-color': '#00f' },
		},
		{
			id: 'road_motorway',
			type: 'line',
			source: 'openmaptiles',
			'source-layer': 'transportation',
			paint: { 'line-color': '#f00' },
		},
		{
			id: 'building-3d',
			type: 'fill-extrusion',
			source: 'openmaptiles',
			'source-layer': 'building',
			paint: { 'fill-extrusion-color': '#ccc' },
		},
		{
			id: 'label_city',
			type: 'symbol',
			source: 'openmaptiles',
			'source-layer': 'place',
			paint: { 'text-color': '#111' },
		},
		{
			id: 'highway-shield-non-us',
			type: 'symbol',
			source: 'openmaptiles',
			'source-layer': 'transportation_name',
			filter: ['all', ['<=', ['get', 'ref_length'], 6]],
		},
	],
};

describe('buildAppleMapsStyle', () => {
	it('applies authentic Apple Maps Light palette without mutating base style', () => {
		const light = buildAppleMapsStyle(MOCK_LIBERTY_STYLE, { darkMode: false, mapStyle: 'explore' });
		const bg = light.layers.find(l => l.id === 'background') as { paint?: Record<string, unknown> };
		const water = light.layers.find(l => l.id === 'water') as { paint?: Record<string, unknown> };
		const park = light.layers.find(l => l.id === 'park') as { paint?: Record<string, unknown> };
		const natural = light.layers.find(l => l.id === 'natural_earth') as {
			layout?: Record<string, unknown>;
		};
		const b3d = light.layers.find(l => l.id === 'building-3d') as {
			paint?: Record<string, unknown>;
		};

		expect(bg.paint?.['background-color']).toBe(APPLE_MAPS_PALETTE.light.background);
		expect(water.paint?.['fill-color']).toBe(APPLE_MAPS_PALETTE.light.water);
		expect(park.paint?.['fill-color']).toBe(APPLE_MAPS_PALETTE.light.park);
		expect(natural.layout?.visibility).toBe('none');
		expect(b3d.paint?.['fill-extrusion-color']).toBe(APPLE_MAPS_PALETTE.light.building3d);

		// Base style remains untouched
		const origBg = MOCK_LIBERTY_STYLE.layers[0] as { paint?: Record<string, unknown> };
		expect(origBg.paint?.['background-color']).toBe('#eee');

		// Null-safe ref_length filter rewrite prevents MapLibre v6 type warnings
		const shield = light.layers.find(l => l.id === 'highway-shield-non-us') as { filter?: unknown };
		expect(JSON.stringify(shield.filter)).toContain('"to-number"');
		expect(JSON.stringify(shield.filter)).toContain('"has","ref_length"');
	});

	it('applies authentic Apple Maps Dark palette with light labels and dark halos', () => {
		const dark = buildAppleMapsStyle(MOCK_LIBERTY_STYLE, { darkMode: true, mapStyle: 'explore' });
		const bg = dark.layers.find(l => l.id === 'background') as { paint?: Record<string, unknown> };
		const water = dark.layers.find(l => l.id === 'water') as { paint?: Record<string, unknown> };
		const label = dark.layers.find(l => l.id === 'label_city') as {
			paint?: Record<string, unknown>;
		};

		expect(bg.paint?.['background-color']).toBe(APPLE_MAPS_PALETTE.dark.background);
		expect(water.paint?.['fill-color']).toBe(APPLE_MAPS_PALETTE.dark.water);
		expect(label.paint?.['text-color']).toBe(APPLE_MAPS_PALETTE.dark.text);
		expect(label.paint?.['text-halo-color']).toBe(APPLE_MAPS_PALETTE.dark.textHalo);
	});

	it('builds Hybrid Satellite with Esri imagery base, hidden opaque fills, and white labels', () => {
		const sat = buildAppleMapsStyle(MOCK_LIBERTY_STYLE, { darkMode: false, mapStyle: 'satellite' });
		expect(sat.sources['esri-satellite']).toBeDefined();
		expect(sat.layers.some(l => l.id === 'esri-satellite-layer')).toBe(true);

		const water = sat.layers.find(l => l.id === 'water') as { layout?: Record<string, unknown> };
		const park = sat.layers.find(l => l.id === 'park') as { layout?: Record<string, unknown> };
		const label = sat.layers.find(l => l.id === 'label_city') as {
			paint?: Record<string, unknown>;
		};

		expect(water.layout?.visibility).toBe('none');
		expect(park.layout?.visibility).toBe('none');
		expect(label.paint?.['text-color']).toBe('#ffffff');
	});

	it('produces valid raster fallback styles for explore and satellite', () => {
		const exploreFallback = buildRasterFallbackStyle('explore');
		const satFallback = buildRasterFallbackStyle('satellite');
		expect(exploreFallback.layers).toHaveLength(1);
		expect(satFallback.layers).toHaveLength(1);
	});
});
