import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { MapStyle } from './mapMath';

export const OPENFREEMAP_LIBERTY_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const ESRI_SATELLITE_TILE_URL =
	'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export const APPLE_MAPS_PALETTE = {
	light: {
		background: '#f3f2ec',
		residential: '#eeede6',
		park: '#c8e9c1',
		wood: '#b8e0b2',
		wetland: '#cce4d4',
		hospital: '#f7e2e4',
		school: '#f5edd9',
		sand: '#f4ecda',
		water: '#93d1fc',
		aeroway: '#e8e6df',
		motorway: '#f7c96d',
		motorwayCasing: '#e2a640',
		primary: '#fce18c',
		primaryCasing: '#dfb95b',
		road: '#ffffff',
		roadCasing: '#dad8d0',
		rail: '#cfcdd4',
		building: '#e7e5dd',
		buildingOutline: '#d8d5cb',
		building3d: '#e9e7df',
		boundary: '#b9b6be',
		text: '#2c2c2e',
		textMuted: '#636366',
		textHalo: '#ffffff',
		waterText: '#3577a8',
	},
	dark: {
		background: '#162030',
		residential: '#1b273a',
		park: '#173432',
		wood: '#132c2c',
		wetland: '#142e38',
		hospital: '#2b2434',
		school: '#222b3b',
		sand: '#1f2938',
		water: '#0b2442',
		aeroway: '#1f2d42',
		motorway: '#a3762c',
		motorwayCasing: '#523914',
		primary: '#3c506b',
		primaryCasing: '#1d2a3d',
		road: '#2b3b52',
		roadCasing: '#182334',
		rail: '#31445e',
		building: '#213046',
		buildingOutline: '#182334',
		building3d: '#2a3c57',
		boundary: '#4a607d',
		text: '#eef4ff',
		textMuted: '#9bb0cc',
		textHalo: '#111a27',
		waterText: '#69b6f5',
	},
} as const;

const OPAQUE_SURFACE_LAYERS: ReadonlySet<string> = new Set([
	'natural_earth',
	'park',
	'park_outline',
	'landuse_residential',
	'landcover_wood',
	'landcover_grass',
	'landcover_ice',
	'landcover_wetland',
	'landuse_pitch',
	'landuse_track',
	'landuse_cemetery',
	'landuse_hospital',
	'landuse_school',
	'landcover_sand',
	'water',
	'waterway_tunnel',
	'waterway_river',
	'waterway_other',
	'aeroway_fill',
	'building',
	'road_area_pattern',
]);

let cachedBaseStylePromise: Promise<StyleSpecification | null> | null = null;

/** Fetches OpenFreeMap Liberty style once and memoizes it in memory for instant theme switches. */
export function loadOpenFreeMapBaseStyle(): Promise<StyleSpecification | null> {
	if (!cachedBaseStylePromise) {
		cachedBaseStylePromise = fetch(OPENFREEMAP_LIBERTY_URL, {
			headers: { Accept: 'application/json' },
		})
			.then(async res => {
				if (!res.ok) return null;
				const json: unknown = await res.json();
				if (
					!json ||
					typeof json !== 'object' ||
					!('layers' in json) ||
					!Array.isArray((json as { layers: unknown }).layers)
				) {
					return null;
				}
				return json as StyleSpecification;
			})
			.catch(() => {
				cachedBaseStylePromise = null;
				return null;
			});
	}
	return cachedBaseStylePromise;
}

function setPaint(layer: LayerSpecification, key: string, value: unknown): void {
	const mutable = layer as { paint?: Record<string, unknown> };
	mutable.paint = { ...(mutable.paint ?? {}), [key]: value };
}

function setVisibility(layer: LayerSpecification, visibility: 'visible' | 'none'): void {
	const mutable = layer as { layout?: Record<string, unknown> };
	mutable.layout = { ...(mutable.layout ?? {}), visibility };
}

/**
 * Guards OpenFreeMap shield filters (`["<=", ["get", "ref_length"], 6]`) against null
 * `ref_length` properties so MapLibre GL v6 emits zero type-coercion warnings.
 */
function sanitizeNullRefLengthFilter(filter: unknown): unknown {
	if (!Array.isArray(filter)) return filter;
	if (
		filter.length === 3 &&
		filter[0] === '<=' &&
		Array.isArray(filter[1]) &&
		filter[1][0] === 'get' &&
		filter[1][1] === 'ref_length' &&
		typeof filter[2] === 'number'
	) {
		return [
			'all',
			['has', 'ref_length'],
			['<=', ['to-number', ['get', 'ref_length'], 99], filter[2]],
		];
	}
	return filter.map(item => sanitizeNullRefLengthFilter(item));
}

/**
 * Transforms an OpenFreeMap Liberty StyleSpecification into an Apple Maps iOS 18/26
 * Light, Dark, or Hybrid Satellite vector style with native 3D extruded buildings.
 */
export function buildAppleMapsStyle(
	baseStyle: StyleSpecification,
	options: { darkMode: boolean; mapStyle: MapStyle }
): StyleSpecification {
	const { darkMode, mapStyle } = options;
	const isSatellite = mapStyle === 'satellite';
	const p = darkMode ? APPLE_MAPS_PALETTE.dark : APPLE_MAPS_PALETTE.light;

	const cloned: StyleSpecification = JSON.parse(JSON.stringify(baseStyle)) as StyleSpecification;
	const sources = { ...cloned.sources };

	if (isSatellite) {
		sources['esri-satellite'] = {
			type: 'raster',
			tiles: [ESRI_SATELLITE_TILE_URL],
			tileSize: 256,
			maxzoom: 18,
		};
	}

	const nextLayers: LayerSpecification[] = [];

	for (const layer of cloned.layers) {
		const id = layer.id;

		if ('filter' in layer && layer.filter !== undefined) {
			(layer as { filter?: unknown }).filter = sanitizeNullRefLengthFilter(layer.filter);
		}

		if (id === 'background') {
			setPaint(layer, 'background-color', isSatellite ? '#0e1620' : p.background);
			nextLayers.push(layer);
			if (isSatellite) {
				nextLayers.push({
					id: 'esri-satellite-layer',
					type: 'raster',
					source: 'esri-satellite',
					paint: {
						'raster-fade-duration': 200,
					},
				});
			}
			continue;
		}

		// Hide noisy raster natural_earth underlay & cluttered sub-district dotted borders
		if (id === 'natural_earth' || id === 'boundary_3') {
			setVisibility(layer, 'none');
			nextLayers.push(layer);
			continue;
		}

		if (isSatellite) {
			if (OPAQUE_SURFACE_LAYERS.has(id)) {
				setVisibility(layer, 'none');
				nextLayers.push(layer);
				continue;
			}
			if (id === 'building-3d') {
				setPaint(layer, 'fill-extrusion-color', '#242c38');
				setPaint(layer, 'fill-extrusion-opacity', 0.35);
				nextLayers.push(layer);
				continue;
			}
			if (layer.type === 'line') {
				if (id.includes('motorway')) {
					setPaint(
						layer,
						'line-color',
						id.includes('casing') ? 'rgba(0,0,0,0.45)' : 'rgba(247,201,109,0.78)'
					);
				} else if (id.includes('trunk') || id.includes('primary')) {
					setPaint(
						layer,
						'line-color',
						id.includes('casing') ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.58)'
					);
				} else if (id.includes('boundary')) {
					setPaint(layer, 'line-color', 'rgba(255,255,255,0.45)');
				} else {
					setPaint(
						layer,
						'line-color',
						id.includes('casing') ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.34)'
					);
				}
				nextLayers.push(layer);
				continue;
			}
			if (layer.type === 'symbol') {
				setPaint(layer, 'text-color', id.includes('water') ? '#9fd4fa' : '#ffffff');
				setPaint(layer, 'text-halo-color', 'rgba(10,14,22,0.88)');
				setPaint(layer, 'text-halo-width', 1.8);
				nextLayers.push(layer);
				continue;
			}
			nextLayers.push(layer);
			continue;
		}

		// Explore mode (Apple Maps Light & Dark palettes)
		if (layer.type === 'fill') {
			if (id === 'water') {
				setPaint(layer, 'fill-color', p.water);
			} else if (
				id === 'park' ||
				id === 'landcover_grass' ||
				id === 'landuse_pitch' ||
				id === 'landuse_track' ||
				id === 'landuse_cemetery'
			) {
				setPaint(layer, 'fill-color', p.park);
				setPaint(layer, 'fill-opacity', 1);
			} else if (id === 'landcover_wood') {
				setPaint(layer, 'fill-color', p.wood);
				setPaint(layer, 'fill-opacity', 0.85);
			} else if (id === 'landcover_wetland') {
				setPaint(layer, 'fill-color', p.wetland);
			} else if (id === 'landuse_residential') {
				setPaint(layer, 'fill-color', p.residential);
			} else if (id === 'landuse_hospital') {
				setPaint(layer, 'fill-color', p.hospital);
			} else if (id === 'landuse_school') {
				setPaint(layer, 'fill-color', p.school);
			} else if (id === 'landcover_sand') {
				setPaint(layer, 'fill-color', p.sand);
			} else if (id === 'aeroway_fill') {
				setPaint(layer, 'fill-color', p.aeroway);
			} else if (id === 'building') {
				setPaint(layer, 'fill-color', p.building);
				setPaint(layer, 'fill-outline-color', p.buildingOutline);
			}
		} else if (layer.type === 'fill-extrusion' && id === 'building-3d') {
			setPaint(layer, 'fill-extrusion-color', p.building3d);
			setPaint(layer, 'fill-extrusion-opacity', darkMode ? 0.9 : 0.92);
		} else if (layer.type === 'line') {
			if (id.startsWith('waterway')) {
				setPaint(layer, 'line-color', p.water);
			} else if (id === 'park_outline') {
				setPaint(layer, 'line-color', p.wood);
				setPaint(layer, 'line-opacity', 0.45);
			} else if (id.includes('motorway')) {
				setPaint(layer, 'line-color', id.includes('casing') ? p.motorwayCasing : p.motorway);
			} else if (id.includes('trunk') || id.includes('primary')) {
				setPaint(layer, 'line-color', id.includes('casing') ? p.primaryCasing : p.primary);
			} else if (id.includes('rail')) {
				setPaint(layer, 'line-color', p.rail);
			} else if (id.includes('boundary')) {
				setPaint(layer, 'line-color', p.boundary);
			} else if (id.includes('aeroway')) {
				setPaint(layer, 'line-color', p.road);
			} else {
				setPaint(layer, 'line-color', id.includes('casing') ? p.roadCasing : p.road);
			}
		} else if (layer.type === 'symbol') {
			if (id.includes('water')) {
				setPaint(layer, 'text-color', p.waterText);
				setPaint(layer, 'text-halo-color', p.textHalo);
				setPaint(layer, 'text-halo-width', 1.4);
			} else if (id.startsWith('poi_') || id.startsWith('highway-name')) {
				setPaint(layer, 'text-color', p.textMuted);
				setPaint(layer, 'text-halo-color', p.textHalo);
				setPaint(layer, 'text-halo-width', 1.4);
			} else {
				setPaint(layer, 'text-color', p.text);
				setPaint(layer, 'text-halo-color', p.textHalo);
				setPaint(layer, 'text-halo-width', 1.6);
			}
		}

		nextLayers.push(layer);
	}

	return {
		...cloned,
		sources,
		layers: nextLayers,
	};
}

/** Lightweight raster fallback style if OpenFreeMap style JSON is unreachable. */
export function buildRasterFallbackStyle(mapStyle: MapStyle): StyleSpecification {
	const tileUrl =
		mapStyle === 'satellite'
			? ESRI_SATELLITE_TILE_URL
			: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
	return {
		version: 8,
		sources: {
			'raster-tiles': {
				type: 'raster',
				tiles: [tileUrl],
				tileSize: 256,
				maxzoom: 18,
			},
		},
		layers: [
			{
				id: 'raster-layer',
				type: 'raster',
				source: 'raster-tiles',
			},
		],
	};
}
