'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Layers, Minus, Navigation, Plus } from 'lucide-react';
import { useSettingsStore } from '../../stores/settings';
import { triggerHaptic } from '../../utils/haptic';
import {
	DEFAULT_CENTER,
	clampZoom,
	parseNominatimResults,
	type MapPlace,
	type MapStyle,
} from './Maps/mapMath';
import {
	loadMapsPlacesResult,
	recordRecentPlace,
	saveMapsPlaces,
	toggleSavedPlace,
	type SavedPlace,
} from './Maps/mapsStorage';
import { MapViewport } from './Maps/MapViewport';
import { MapsSheet } from './Maps/MapsSheet';

export default function Maps() {
	const { darkMode } = useSettingsStore();
	const [center, setCenter] = useState({ lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon });
	const [zoom, setZoom] = useState(DEFAULT_CENTER.zoom);
	const [viewMode, setViewMode] = useState<'2D' | '3D'>('2D');
	const [mapStyle, setMapStyle] = useState<MapStyle>('explore');
	const [userLocation, setUserLocation] = useState<{ lat: number; lon: number } | null>(null);
	const [selectedPlace, setSelectedPlace] = useState<MapPlace | null>(null);
	const [showDirections, setShowDirections] = useState(false);
	const [searchQuery, setSearchQuery] = useState('');
	const [searchResults, setSearchResults] = useState<MapPlace[]>([]);
	const [searching, setSearching] = useState(false);
	const [searchError, setSearchError] = useState<string | null>(null);
	const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
	const [recentPlaces, setRecentPlaces] = useState<SavedPlace[]>([]);
	const [storageError, setStorageError] = useState<string | null>(null);
	const searchSeq = useRef(0);
	const placesCorruptedRef = useRef(false);
	const savedPlacesRef = useRef<SavedPlace[]>([]);
	const recentPlacesRef = useRef<SavedPlace[]>([]);

	useEffect(() => {
		const res = loadMapsPlacesResult();
		placesCorruptedRef.current = res.corrupted;
		savedPlacesRef.current = res.data.saved;
		recentPlacesRef.current = res.data.recents;
		setSavedPlaces(res.data.saved);
		setRecentPlaces(res.data.recents);
		if (res.corrupted) {
			setStorageError(
				'Stored Maps places are corrupted. Running in read-only mode so saved data is preserved.'
			);
		}
	}, []);

	const persistPlaces = useCallback((nextSaved: SavedPlace[], nextRecents: SavedPlace[]) => {
		savedPlacesRef.current = nextSaved;
		recentPlacesRef.current = nextRecents;
		setSavedPlaces(nextSaved);
		setRecentPlaces(nextRecents);
		if (placesCorruptedRef.current) {
			setStorageError(
				'Stored Maps places are corrupted. Changes could not be saved so existing data is preserved.'
			);
			return;
		}
		if (!saveMapsPlaces({ saved: nextSaved, recents: nextRecents })) {
			setStorageError('Could not save Maps places. Storage may be unavailable.');
		} else {
			setStorageError(null);
		}
	}, []);

	const handleSelectPlace = useCallback(
		(place: MapPlace) => {
			triggerHaptic('light');
			setSelectedPlace(place);
			setShowDirections(false);
			setCenter({ lat: place.lat, lon: place.lon });
			setZoom(14);
			const nextRecents = recordRecentPlace(recentPlacesRef.current, place);
			persistPlaces(savedPlacesRef.current, nextRecents);
		},
		[persistPlaces]
	);

	const handleToggleSavePlace = useCallback(
		(place: MapPlace) => {
			triggerHaptic('light');
			const nextSaved = toggleSavedPlace(savedPlacesRef.current, place);
			persistPlaces(nextSaved, recentPlacesRef.current);
		},
		[persistPlaces]
	);

	const handleClearRecents = useCallback(() => {
		triggerHaptic('light');
		persistPlaces(savedPlacesRef.current, []);
	}, [persistPlaces]);

	const handleLocateUser = useCallback(() => {
		triggerHaptic('light');
		if (typeof navigator !== 'undefined' && navigator.geolocation) {
			navigator.geolocation.getCurrentPosition(
				pos => {
					const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
					setUserLocation(loc);
					setCenter(loc);
					setZoom(14);
				},
				() => {
					const fallback = { lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon };
					setUserLocation(fallback);
					setCenter(fallback);
					setZoom(DEFAULT_CENTER.zoom);
				},
				{ timeout: 5000 }
			);
		} else {
			const fallback = { lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon };
			setUserLocation(fallback);
			setCenter(fallback);
		}
	}, []);

	const resetView = useCallback(() => {
		triggerHaptic('light');
		setSearchQuery('');
		setSearchResults([]);
		setSearchError(null);
		setSelectedPlace(null);
		setShowDirections(false);
		setViewMode('2D');
		setCenter({ lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon });
		setZoom(DEFAULT_CENTER.zoom);
	}, []);

	const handleSearchSubmit = useCallback(async (rawTerm: string) => {
		const term = rawTerm.trim();
		if (!term) return;
		const seq = ++searchSeq.current;
		setSearching(true);
		setSearchError(null);
		try {
			const res = await fetch(
				`https://nominatim.openstreetmap.org/search?format=json&limit=6&q=${encodeURIComponent(term)}`,
				{ headers: { Accept: 'application/json' } }
			);
			if (!res.ok) throw new Error('Geocoder unavailable');
			const json: unknown = await res.json();
			if (seq !== searchSeq.current) return;
			const parsed = parseNominatimResults(json);
			setSearchResults(parsed);
			if (parsed.length === 0) {
				setSearchError(`No locations found for "${term}".`);
			} else if (parsed[0]) {
				setCenter({ lat: parsed[0].lat, lon: parsed[0].lon });
				setZoom(13);
				const nextRecents = recordRecentPlace(recentPlacesRef.current, parsed[0]);
				persistPlaces(savedPlacesRef.current, nextRecents);
			}
		} catch {
			if (seq !== searchSeq.current) return;
			setSearchError('Could not reach OpenStreetMap search. Try curated guides below.');
		} finally {
			if (seq === searchSeq.current) setSearching(false);
		}
	}, [persistPlaces]);

	const handleSearchChange = useCallback((value: string) => {
		setSearchQuery(value);
		if (!value.trim()) {
			setSearchResults([]);
			setSearchError(null);
		}
	}, []);

	const glassPill = 'ios-glass-pill rounded-[16px] overflow-hidden';
	const glassCircle =
		'ios-glass-circle relative w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform';
	const origin = userLocation ?? { lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon };

	return (
		<div
			className={`maps-app @container w-full h-full relative overflow-hidden font-sans select-none ${
				darkMode ? 'bg-black text-white' : 'bg-[#f2f2f7] text-black'
			}`}
		>
			<MapViewport
				center={center}
				zoom={zoom}
				viewMode={viewMode}
				mapStyle={mapStyle}
				darkMode={darkMode}
				userLocation={userLocation}
				routeOrigin={origin}
				selectedPlace={selectedPlace}
				showDirections={showDirections}
				onMoveCenter={setCenter}
				onChangeZoom={setZoom}
			/>

			{/* Floating Action Island (Top Right) */}
			<div className="absolute top-[max(env(safe-area-inset-top),54px)] @2xl:top-4 right-4 z-10 flex flex-col items-center gap-2.5">
				{/* Grouped iOS 18 Map Controls: Layers + 2D/3D + Locate */}
				<div className={`${glassPill} flex flex-col divide-y divide-black/10 dark:divide-white/10`}>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setMapStyle(prev => (prev === 'explore' ? 'satellite' : 'explore'));
						}}
						aria-label={mapStyle === 'explore' ? 'Switch to Satellite map' : 'Switch to Explore map'}
						aria-pressed={mapStyle === 'satellite'}
						className={`w-10 h-10 flex items-center justify-center active:opacity-60 transition-colors ${
							mapStyle === 'satellite'
								? 'bg-ios-blue text-white'
								: 'text-ios-blue hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
						}`}
					>
						<Layers aria-hidden="true" size={16} />
					</button>

					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setViewMode(prev => (prev === '3D' ? '2D' : '3D'));
						}}
						aria-label={`Switch to ${viewMode === '3D' ? '2D' : '3D'} view`}
						aria-pressed={viewMode === '3D'}
						className={`w-10 h-10 flex items-center justify-center active:opacity-60 transition-colors ${
							viewMode === '3D'
								? 'bg-ios-blue/15 text-ios-blue'
								: 'text-ios-blue hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
						}`}
					>
						<span className="font-bold text-xs tracking-tight">{viewMode}</span>
					</button>

					<button
						type="button"
						onClick={handleLocateUser}
						aria-label="Show my location"
						aria-pressed={userLocation !== null}
						className="w-10 h-10 flex items-center justify-center active:opacity-60 transition-colors text-ios-blue hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
					>
						<Navigation
							aria-hidden="true"
							size={15}
							fill={userLocation !== null ? 'currentColor' : 'none'}
						/>
					</button>
				</div>

				<button
					type="button"
					onClick={resetView}
					aria-label="Reset view"
					className={`${glassCircle} text-ios-red`}
				>
					<Compass aria-hidden="true" size={16} />
				</button>

				{/* Desktop-only +/- Zoom Pill (mobile uses pinch-zoom) */}
				<div className={`hidden @2xl:flex flex-col ${glassPill} text-ios-blue`}>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setZoom(z => clampZoom(z + 1));
						}}
						aria-label="Zoom in"
						className="w-10 h-9 flex items-center justify-center text-ios-blue active:opacity-50 border-b border-black/10 dark:border-white/10 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
					>
						<Plus aria-hidden="true" size={15} />
					</button>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setZoom(z => clampZoom(z - 1));
						}}
						aria-label="Zoom out"
						className="w-10 h-9 flex items-center justify-center text-ios-blue active:opacity-50 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
					>
						<Minus aria-hidden="true" size={15} />
					</button>
				</div>
			</div>

			<MapsSheet
				darkMode={darkMode}
				searchQuery={searchQuery}
				searchResults={searchResults}
				searching={searching}
				searchError={searchError}
				storageError={storageError}
				savedPlaces={savedPlaces}
				recentPlaces={recentPlaces}
				selectedPlace={selectedPlace}
				origin={origin}
				showDirections={showDirections}
				onSearchChange={handleSearchChange}
				onSearchSubmit={handleSearchSubmit}
				onSelectPlace={handleSelectPlace}
				onToggleSavePlace={handleToggleSavePlace}
				onClearRecents={handleClearRecents}
				onClearSelection={() => {
					setSelectedPlace(null);
					setShowDirections(false);
				}}
				onToggleDirections={() => {
					triggerHaptic('light');
					setShowDirections(prev => !prev);
				}}
			/>
		</div>
	);
}
