'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { Info, MapPin } from 'lucide-react';
import {
	Map as MapLibreMap,
	setWorkerUrl,
	type GeoJSONSource,
	type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { VisitorMapPin } from '@/utils/ilmiCloud/protocol';
import {
	TILE_SIZE,
	clampZoom,
	computeVisibleTiles,
	latLonToWorldPx,
	projectPoint,
	worldPxToLatLon,
	type MapPlace,
	type MapStyle,
} from './mapMath';
import {
	buildAppleMapsStyle,
	buildRasterFallbackStyle,
	loadOpenFreeMapBaseStyle,
} from './appleMapsStyle';

interface MapViewportProps {
	center: { lat: number; lon: number };
	zoom: number;
	viewMode: '2D' | '3D';
	mapStyle: MapStyle;
	darkMode: boolean;
	userLocation: { lat: number; lon: number } | null;
	routeOrigin: { lat: number; lon: number };
	selectedPlace: MapPlace | null;
	visitorPins?: readonly VisitorMapPin[];
	onlineHandles?: ReadonlySet<string>;
	selectedVisitorHandle?: string | null;
	onSelectVisitorPin?: (pin: VisitorMapPin) => void;
	showDirections: boolean;
	resetSignal?: number;
	onMoveCenter: (next: { lat: number; lon: number }) => void;
	onChangeZoom: (nextZoom: number) => void;
}

const ROUTE_SOURCE_ID = 'ilmi-route-source';
const ROUTE_CASING_LAYER_ID = 'ilmi-route-casing';
const ROUTE_LINE_LAYER_ID = 'ilmi-route-line';

function buildRouteGeoJson(
	origin: { lat: number; lon: number },
	target: MapPlace | null,
	show: boolean
): Parameters<GeoJSONSource['setData']>[0] {
	if (!show || !target) {
		return { type: 'FeatureCollection', features: [] };
	}
	return {
		type: 'FeatureCollection',
		features: [
			{
				type: 'Feature',
				properties: {},
				geometry: {
					type: 'LineString',
					coordinates: [
						[origin.lon, origin.lat],
						[target.lon, target.lat],
					],
				},
			},
		],
	};
}

export function MapViewport({
	center,
	zoom,
	viewMode,
	mapStyle,
	darkMode,
	userLocation,
	routeOrigin,
	selectedPlace,
	visitorPins = [],
	onlineHandles,
	selectedVisitorHandle = null,
	onSelectVisitorPin,
	showDirections,
	resetSignal = 0,
	onMoveCenter,
	onChangeZoom,
}: MapViewportProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const mapHostRef = useRef<HTMLDivElement>(null);
	const mapRef = useRef<MapLibreMap | null>(null);
	const baseStyleRef = useRef<StyleSpecification | null>(null);
	const styleLoadedRef = useRef(false);
	const appliedThemeKeyRef = useRef<string | null>(null);
	const pendingAutoZoomRef = useRef<number | null>(null);
	const isUserInteractingRef = useRef(false);

	const [webglFailed, setWebglFailed] = useState(false);
	const [renderTick, setRenderTick] = useState(0);
	const [showAttribution, setShowAttribution] = useState(false);

	// Fallback raster canvas state (used only if WebGL is unavailable)
	const [size, setSize] = useState({ width: 800, height: 600 });
	const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
	const [isDragging, setIsDragging] = useState(false);
	const dragRef = useRef<{ startX: number; startY: number; active: boolean }>({
		startX: 0,
		startY: 0,
		active: false,
	});

	const themeRef = useRef({ darkMode, mapStyle });
	themeRef.current = { darkMode, mapStyle };

	const routePropsRef = useRef({ routeOrigin, selectedPlace, showDirections, darkMode, mapStyle });
	routePropsRef.current = { routeOrigin, selectedPlace, showDirections, darkMode, mapStyle };

	const callbacksRef = useRef({ onMoveCenter, onChangeZoom });
	callbacksRef.current = { onMoveCenter, onChangeZoom };

	const syncRouteLayer = useCallback((map: MapLibreMap) => {
		const {
			routeOrigin: ro,
			selectedPlace: sp,
			showDirections: sd,
			darkMode: dm,
			mapStyle: ms,
		} = routePropsRef.current;
		const data = buildRouteGeoJson(ro, sp, sd);
		const existing = map.getSource(ROUTE_SOURCE_ID) as GeoJSONSource | undefined;
		if (existing) {
			existing.setData(data);
			return;
		}
		if (!map.isStyleLoaded()) return;
		map.addSource(ROUTE_SOURCE_ID, {
			type: 'geojson',
			data,
		});
		map.addLayer({
			id: ROUTE_CASING_LAYER_ID,
			type: 'line',
			source: ROUTE_SOURCE_ID,
			layout: { 'line-cap': 'round', 'line-join': 'round' },
			paint: {
				'line-color': dm || ms === 'satellite' ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.9)',
				'line-width': 9,
			},
		});
		map.addLayer({
			id: ROUTE_LINE_LAYER_ID,
			type: 'line',
			source: ROUTE_SOURCE_ID,
			layout: { 'line-cap': 'round', 'line-join': 'round' },
			paint: {
				'line-color': dm || ms === 'satellite' ? '#0a84ff' : '#007aff',
				'line-width': 5,
				'line-dasharray': [2, 1.5],
			},
		});
	}, []);

	// Initialize MapLibre GL WebGL vector map once
	useEffect(() => {
		const host = mapHostRef.current;
		if (!host || webglFailed) return;

		let disposed = false;
		let map: MapLibreMap | null = null;

		const init = async () => {
			const baseStyle = await loadOpenFreeMapBaseStyle();
			if (disposed) return;
			baseStyleRef.current = baseStyle;

			const { darkMode: currentDarkMode, mapStyle: currentMapStyle } = themeRef.current;
			const initialThemeKey = `${currentDarkMode ? 'dark' : 'light'}:${currentMapStyle}`;
			appliedThemeKeyRef.current = initialThemeKey;
			const styleSpec = baseStyle
				? buildAppleMapsStyle(baseStyle, {
						darkMode: currentDarkMode,
						mapStyle: currentMapStyle,
					})
				: buildRasterFallbackStyle(currentMapStyle);

			try {
				setWorkerUrl('/maplibre-gl-worker.js');
				map = new MapLibreMap({
					container: host,
					style: styleSpec,
					center: [center.lon, center.lat],
					zoom,
					pitch: viewMode === '3D' ? 58 : 0,
					bearing: viewMode === '3D' ? -15 : 0,
					minZoom: 2,
					maxZoom: 18,
					maxPitch: 68,
					attributionControl: false,
				});
			} catch {
				if (!disposed) setWebglFailed(true);
				return;
			}

			mapRef.current = map;

			const bumpProjection = () => {
				if (!disposed) setRenderTick(t => t + 1);
			};

			map.on('styleimagemissing', e => {
				if (!map || map.hasImage(e.id)) return;
				map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
			});

			map.on('style.load', () => {
				styleLoadedRef.current = true;
				if (map) syncRouteLayer(map);
				bumpProjection();
			});
			map.on('move', bumpProjection);
			map.on('resize', bumpProjection);

			map.on('dragstart', () => {
				isUserInteractingRef.current = true;
				setShowAttribution(false);
			});
			map.on('zoomstart', () => {
				isUserInteractingRef.current = true;
			});
			map.on('moveend', () => {
				if (!map || !isUserInteractingRef.current) return;
				isUserInteractingRef.current = false;
				const c = map.getCenter();
				const z = clampZoom(Math.round(map.getZoom() * 10) / 10);
				callbacksRef.current.onMoveCenter({ lat: c.lat, lon: c.lng });
				callbacksRef.current.onChangeZoom(z);
			});
		};

		void init();

		return () => {
			disposed = true;
			styleLoadedRef.current = false;
			if (map) {
				map.remove();
			}
			mapRef.current = null;
		};
		// Mount once; subsequent prop updates are synced via dedicated effects below
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [webglFailed, syncRouteLayer]);

	// Keep container size & MapLibre viewport synced on resize
	useEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		const update = () => {
			setSize({ width: Math.max(320, el.clientWidth), height: Math.max(320, el.clientHeight) });
			mapRef.current?.resize();
		};
		update();
		if (typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(update);
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	// Sync Apple Maps Light / Dark / Hybrid Satellite style dynamically
	useEffect(() => {
		const map = mapRef.current;
		if (!map || webglFailed) return;
		const themeKey = `${darkMode ? 'dark' : 'light'}:${mapStyle}`;
		if (appliedThemeKeyRef.current === themeKey) return;
		appliedThemeKeyRef.current = themeKey;
		styleLoadedRef.current = false;
		const nextStyle = baseStyleRef.current
			? buildAppleMapsStyle(baseStyleRef.current, { darkMode, mapStyle })
			: buildRasterFallbackStyle(mapStyle);
		map.setStyle(nextStyle);
	}, [darkMode, mapStyle, webglFailed]);

	// Sync external center / zoom updates (Search, Locate, Favorites, Zoom buttons)
	useEffect(() => {
		const map = mapRef.current;
		if (!map || webglFailed) return;
		const c = map.getCenter();
		const z = map.getZoom();
		const sameCenter =
			Math.abs(c.lat - center.lat) < 0.0003 && Math.abs(c.lng - center.lon) < 0.0003;
		const matchesPendingAutoZoom =
			pendingAutoZoomRef.current !== null && Math.abs(zoom - pendingAutoZoomRef.current) < 0.08;
		if (matchesPendingAutoZoom) {
			pendingAutoZoomRef.current = null;
		}
		const sameZoom = matchesPendingAutoZoom || Math.abs(z - zoom) < 0.08;
		if (sameCenter && sameZoom) return;
		pendingAutoZoomRef.current = null;
		map.easeTo({
			center: [center.lon, center.lat],
			zoom,
			duration: 450,
		});
	}, [center.lat, center.lon, zoom, webglFailed]);

	// Sync native 3D pitch & 3D buildings camera angle
	useEffect(() => {
		const map = mapRef.current;
		if (!map || webglFailed) return;
		const targetPitch = viewMode === '3D' ? 58 : 0;
		const targetBearing = viewMode === '3D' ? -15 : 0;
		const currentZoom = map.getZoom();
		const nextZoom = viewMode === '3D' && currentZoom < 14.8 ? 15 : currentZoom;
		if (nextZoom !== currentZoom) {
			pendingAutoZoomRef.current = nextZoom;
		} else {
			pendingAutoZoomRef.current = null;
		}
		map.easeTo({
			pitch: targetPitch,
			bearing: targetBearing,
			zoom: nextZoom,
			duration: 600,
		});
		if (nextZoom !== currentZoom) {
			callbacksRef.current.onChangeZoom(nextZoom);
		}
	}, [viewMode, webglFailed]);

	// Snap north-up when Compass reset button is tapped
	useEffect(() => {
		if (resetSignal === 0) return;
		const map = mapRef.current;
		if (!map || webglFailed) return;
		map.easeTo({
			center: [center.lon, center.lat],
			zoom,
			pitch: 0,
			bearing: 0,
			duration: 500,
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [resetSignal]);

	// Sync GeoJSON directions route layer
	useEffect(() => {
		const map = mapRef.current;
		if (!map || webglFailed || !styleLoadedRef.current) return;
		syncRouteLayer(map);
	}, [
		routeOrigin.lat,
		routeOrigin.lon,
		selectedPlace,
		showDirections,
		webglFailed,
		syncRouteLayer,
	]);

	// Project coordinates using MapLibre (tracks pan, zoom, 3D pitch & rotation) or fallback math
	const projectLatLon = useCallback(
		(lat: number, lon: number): { x: number; y: number } => {
			const map = mapRef.current;
			if (map && !webglFailed) {
				const pt = map.project([lon, lat]);
				return { x: pt.x, y: pt.y };
			}
			return projectPoint(lat, lon, center.lat, center.lon, zoom, size.width, size.height);
		},
		// renderTick intentionally drives re-projection on every WebGL camera frame
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[webglFailed, center.lat, center.lon, zoom, size.width, size.height, renderTick]
	);

	const tiles = useMemo(
		() =>
			webglFailed
				? computeVisibleTiles(
						center.lat,
						center.lon,
						zoom,
						size.width,
						size.height,
						darkMode,
						mapStyle
					)
				: [],
		[webglFailed, center.lat, center.lon, zoom, size.width, size.height, darkMode, mapStyle]
	);

	const userPt = userLocation ? projectLatLon(userLocation.lat, userLocation.lon) : null;
	const routeOriginPt = projectLatLon(routeOrigin.lat, routeOrigin.lon);
	const pinPt = selectedPlace ? projectLatLon(selectedPlace.lat, selectedPlace.lon) : null;

	const projectedVisitors = visitorPins
		.map(pin => ({
			pin,
			pt: projectLatLon(pin.lat, pin.lon),
		}))
		.filter(
			({ pt }) => pt.x >= -64 && pt.x <= size.width + 64 && pt.y >= -64 && pt.y <= size.height + 64
		);

	// Fallback drag/wheel handlers (active only when WebGL is unavailable)
	const handleFallbackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
		if (showAttribution) setShowAttribution(false);
		if (!webglFailed || e.button !== 0) return;
		dragRef.current = { startX: e.clientX, startY: e.clientY, active: true };
		setIsDragging(true);
		e.currentTarget.setPointerCapture(e.pointerId);
	};

	const handleFallbackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		if (!webglFailed || !dragRef.current.active) return;
		setDragOffset({
			x: e.clientX - dragRef.current.startX,
			y: e.clientY - dragRef.current.startY,
		});
	};

	const finishFallbackDrag = (e: React.PointerEvent<HTMLDivElement>) => {
		if (!webglFailed || !dragRef.current.active) return;
		dragRef.current.active = false;
		setIsDragging(false);
		if (e.currentTarget.hasPointerCapture(e.pointerId)) {
			e.currentTarget.releasePointerCapture(e.pointerId);
		}
		const dx = e.clientX - dragRef.current.startX;
		const dy = e.clientY - dragRef.current.startY;
		setDragOffset({ x: 0, y: 0 });
		if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
		const world = latLonToWorldPx(center.lat, center.lon, zoom);
		const next = worldPxToLatLon(world.x - dx, world.y - dy, zoom);
		onMoveCenter(next);
	};

	const handleFallbackWheel = (e: React.WheelEvent<HTMLDivElement>) => {
		if (!webglFailed || Math.abs(e.deltaY) < 4) return;
		onChangeZoom(clampZoom(zoom + (e.deltaY < 0 ? 1 : -1)));
	};

	const isDarkExplore = darkMode && mapStyle === 'explore';
	const attributionText =
		mapStyle === 'satellite' ? '© Esri, Maxar · World Imagery' : '© OpenFreeMap · OpenStreetMap';

	return (
		<div
			ref={containerRef}
			role="application"
			aria-label="Interactive map canvas"
			onPointerDown={handleFallbackPointerDown}
			onPointerMove={handleFallbackPointerMove}
			onPointerUp={finishFallbackDrag}
			onPointerCancel={finishFallbackDrag}
			onWheel={handleFallbackWheel}
			onDoubleClick={webglFailed ? () => onChangeZoom(clampZoom(zoom + 1)) : undefined}
			className={`absolute inset-0 z-0 overflow-hidden touch-none ${
				webglFailed ? 'cursor-grab active:cursor-grabbing' : ''
			} ${darkMode || mapStyle === 'satellite' ? 'bg-[#162030]' : 'bg-[#f3f2ec]'}`}
		>
			{/* Native WebGL Vector MapLibre GL Canvas (Apple Maps Light / Dark / Hybrid 3D) */}
			{!webglFailed && <div ref={mapHostRef} className="absolute inset-0 w-full h-full" />}

			{/* Graceful Raster Fallback Layer (only rendered if WebGL is unavailable) */}
			{webglFailed && (
				<>
					{(darkMode || mapStyle === 'satellite') && (
						<Image
							src="/media/apple_maps_dark_3d_background.webp"
							alt="Map fallback background"
							fill
							className="object-cover pointer-events-none opacity-40"
							priority
							quality={75}
							draggable={false}
						/>
					)}
					<div
						className={`absolute inset-0 will-change-transform ${
							isDragging ? '' : 'transition-transform duration-500 ease-out'
						}`}
						style={{
							transform:
								viewMode === '3D'
									? `perspective(820px) rotateX(40deg) scale(1.28) translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`
									: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
							transformOrigin: 'center 62%',
						}}
					>
						<div
							data-map-tile-layer="true"
							className="absolute inset-0 pointer-events-none"
							style={
								isDarkExplore
									? {
											filter:
												'invert(100%) hue-rotate(180deg) brightness(92%) contrast(90%) saturate(85%)',
										}
									: undefined
							}
						>
							{tiles.map(tile => (
								<Image
									key={tile.key}
									src={tile.url}
									alt=""
									width={TILE_SIZE}
									height={TILE_SIZE}
									unoptimized
									draggable={false}
									className="absolute max-w-none select-none pointer-events-none"
									style={{ left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }}
								/>
							))}
						</div>

						{showDirections && pinPt && (
							<svg
								aria-hidden="true"
								className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
							>
								<line
									x1={routeOriginPt.x}
									y1={routeOriginPt.y}
									x2={pinPt.x}
									y2={pinPt.y}
									stroke={darkMode || mapStyle === 'satellite' ? '#0a84ff' : '#007aff'}
									strokeWidth="5"
									strokeLinecap="round"
									strokeDasharray="10 8"
								/>
							</svg>
						)}
					</div>
				</>
			)}

			{/* Projected Interactive Markers Layer (syncs 1:1 with WebGL pan, zoom, 3D pitch & rotation) */}
			<div className="absolute inset-0 pointer-events-none z-[11] overflow-hidden">
				{/* User pulsing blue GPS dot */}
				{userPt && (
					<div
						className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10"
						style={{ left: userPt.x, top: userPt.y }}
					>
						<span className="block w-14 h-14 rounded-full bg-ios-blue/20 animate-ping" />
						<span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-ios-blue border-[3px] border-white shadow-lg" />
					</div>
				)}

				{/* Live Visitor Check-In Pins (Find My style) */}
				{projectedVisitors.map(({ pin, pt }) => {
					const isSelected = selectedVisitorHandle === pin.ownerHandle;
					const isOnline = onlineHandles?.has(pin.ownerHandle.toLowerCase()) ?? false;
					const initial = (
						pin.ownerName.trim().charAt(0) ||
						pin.ownerHandle.charAt(0) ||
						'?'
					).toUpperCase();
					return (
						<button
							key={pin.ownerHandle}
							type="button"
							onPointerDown={e => e.stopPropagation()}
							onClick={e => {
								e.stopPropagation();
								onSelectVisitorPin?.(pin);
							}}
							aria-label={`Visitor ${pin.ownerName} in ${pin.cityLabel}`}
							style={{ left: pt.x, top: pt.y }}
							className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-full flex flex-col items-center cursor-pointer transition-transform active:scale-95 ${
								isSelected ? 'z-30 scale-110' : 'z-15 hover:scale-105'
							}`}
						>
							<span className="px-2 py-0.5 mb-1 rounded-full bg-white/95 dark:bg-[#1c1c1e]/95 text-black dark:text-white text-[10px] font-semibold shadow-md whitespace-nowrap border border-black/10 dark:border-white/15 inline-flex items-center gap-1">
								<span
									aria-hidden="true"
									className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-ios-green' : 'bg-[#8e8e93]/60'}`}
								/>
								<span>@{pin.ownerHandle}</span>
							</span>
							<span
								className={`w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold text-white shadow-lg border-2 ${
									isSelected ? 'border-ios-blue ring-2 ring-ios-blue/40' : 'border-white'
								} bg-gradient-to-br from-[#0a84ff] to-[#3b5998]`}
							>
								{pin.avatarUrl ? (
									// eslint-disable-next-line @next/next/no-img-element
									<img
										src={pin.avatarUrl}
										alt={pin.ownerName}
										className="w-full h-full object-cover"
									/>
								) : (
									<span>{initial}</span>
								)}
							</span>
						</button>
					);
				})}

				{/* Apple Maps red teardrop pin */}
				{selectedPlace && pinPt && (
					<div
						className="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center"
						style={{ left: pinPt.x, top: pinPt.y }}
					>
						<div className="px-2 py-0.5 mb-1 rounded-md bg-white/95 dark:bg-[#1c1c1e]/95 text-black dark:text-white text-[11px] font-semibold shadow-md whitespace-nowrap border border-black/10 dark:border-white/15">
							{selectedPlace.name}
						</div>
						<div className="w-8 h-8 rounded-full bg-ios-red text-white flex items-center justify-center shadow-lg border-2 border-white">
							<MapPin aria-hidden="true" size={16} />
						</div>
					</div>
				)}
			</div>

			{/* Atmospheric top horizon haze when tilted in 3D view */}
			{viewMode === '3D' && (
				<div
					aria-hidden="true"
					className={`absolute inset-x-0 top-0 h-24 pointer-events-none z-[12] transition-opacity duration-500 ${
						darkMode || mapStyle === 'satellite'
							? 'bg-gradient-to-b from-[#0e1420]/70 via-[#0e1420]/20 to-transparent'
							: 'bg-gradient-to-b from-[#dceaf8]/75 via-[#dceaf8]/20 to-transparent'
					}`}
				/>
			)}

			{/* Compact collapsible attribution (clears transparent iOS StatusBar on narrow layouts) */}
			<button
				type="button"
				onPointerDown={e => e.stopPropagation()}
				onDoubleClick={e => e.stopPropagation()}
				onClick={e => {
					e.stopPropagation();
					setShowAttribution(prev => !prev);
				}}
				aria-label="Map attribution"
				aria-expanded={showAttribution}
				title={attributionText}
				className={`absolute top-[calc(env(safe-area-inset-top,0px)+54px)] left-3 @2xl:top-auto @2xl:left-auto @2xl:bottom-2 @2xl:right-3 z-[15] inline-flex @2xl:flex-row-reverse items-center gap-1 rounded-full backdrop-blur-xs transition-all duration-200 active:scale-95 ${
					mapStyle === 'satellite' || darkMode
						? 'bg-black/35 text-white/75'
						: 'bg-white/45 text-black/65'
				} ${showAttribution ? 'px-2 py-0.5 opacity-90' : 'w-5 h-5 justify-center opacity-45 hover:opacity-85'}`}
			>
				<Info aria-hidden="true" size={10} className="shrink-0" />
				{showAttribution && (
					<span className="text-[9px] leading-none whitespace-nowrap">{attributionText}</span>
				)}
			</button>
		</div>
	);
}
