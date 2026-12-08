'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Compass, Map as MapIcon, Minus, Navigation, Plus, X } from 'lucide-react';
import { useSettingsStore } from '../../stores/settings';
import { useCloudStore } from '../../stores/cloud';
import type { VisitorMapPin } from '../../utils/ilmiCloud/protocol';
import { triggerHaptic } from '../../utils/haptic';
import { useFocusTrap } from '../../utils/hooks/useFocusTrap';
import { useRestoreFocus } from '../../utils/hooks/useRestoreFocus';
import { useDarkStatusBar } from '../../utils/hooks/useDarkStatusBar';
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
	const [resetSignal, setResetSignal] = useState(0);
	useDarkStatusBar(mapStyle === 'satellite');
	const [showMapModes, setShowMapModes] = useState(false);
	const mapModesRef = useRef<HTMLDivElement>(null);
	useRestoreFocus(showMapModes, mapModesRef);
	useFocusTrap(showMapModes, mapModesRef);

	useEffect(() => {
		if (!showMapModes) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				setShowMapModes(false);
			}
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [showMapModes]);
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
	const [selectedVisitorHandle, setSelectedVisitorHandle] = useState<string | null>(null);
	const [checkingIn, setCheckingIn] = useState(false);
	const [checkInFeedback, setCheckInFeedback] = useState<{
		type: 'ok' | 'error';
		text: string;
	} | null>(null);

	const cloudConfigured = useCloudStore(s => s.configured);
	const myHandle = useCloudStore(s => s.handle);
	const rawMapPins = useCloudStore(s => s.mapPins);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const directory = useCloudStore(s => s.directory);
	const refreshMapPins = useCloudStore(s => s.refreshMapPins);
	const checkInMapPin = useCloudStore(s => s.checkInMapPin);
	const removeMyMapPin = useCloudStore(s => s.removeMyMapPin);
	const openMessagesTo = useCloudStore(s => s.openMessagesTo);
	const openMailTo = useCloudStore(s => s.openMailTo);

	const onlineHandles = useMemo(() => {
		const set = new Set<string>(onlinePeers.map(p => p.handle.toLowerCase()));
		if (myHandle) set.add(myHandle.toLowerCase());
		return set;
	}, [onlinePeers, myHandle]);

	const visitorPins = useMemo(() => {
		const avatarByHandle = new Map<string, string>();
		for (const prof of directory) {
			if (prof.avatarUrl) avatarByHandle.set(prof.handle.toLowerCase(), prof.avatarUrl);
		}
		return rawMapPins.map(pin => ({
			...pin,
			avatarUrl: avatarByHandle.get(pin.ownerHandle.toLowerCase()),
		}));
	}, [rawMapPins, directory]);

	const selectedVisitor = useMemo(
		() =>
			selectedVisitorHandle
				? (visitorPins.find(p => p.ownerHandle === selectedVisitorHandle) ?? null)
				: null,
		[visitorPins, selectedVisitorHandle]
	);

	useEffect(() => {
		if (cloudConfigured) {
			void refreshMapPins();
		}
	}, [cloudConfigured, refreshMapPins]);
	const searchSeq = useRef(0);
	const userInteractedRef = useRef(false);
	const placesCorruptedRef = useRef(false);
	const savedPlacesRef = useRef<SavedPlace[]>([]);
	const recentPlacesRef = useRef<SavedPlace[]>([]);

	// Default to the user's live geolocation on open; fall back cleanly to Samarinda (DEFAULT_CENTER).
	useEffect(() => {
		if (typeof navigator === 'undefined' || !navigator.geolocation) return;
		let cancelled = false;
		navigator.geolocation.getCurrentPosition(
			pos => {
				if (cancelled) return;
				const { latitude, longitude } = pos.coords;
				if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
				const loc = { lat: latitude, lon: longitude };
				setUserLocation(loc);
				if (!userInteractedRef.current) {
					setCenter(loc);
					setZoom(14);
				}
			},
			() => {
				// Permission denied / unavailable -> stay on Samarinda fallback
				if (cancelled || userInteractedRef.current) return;
				setCenter({ lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon });
				setZoom(DEFAULT_CENTER.zoom);
			},
			{ timeout: 5000, maximumAge: 60_000 }
		);
		return () => {
			cancelled = true;
		};
	}, []);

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
			userInteractedRef.current = true;
			triggerHaptic('light');
			setSelectedVisitorHandle(null);
			setCheckInFeedback(null);
			setSelectedPlace(place);
			setShowDirections(false);
			setCenter({ lat: place.lat, lon: place.lon });
			setZoom(14);
			const nextRecents = recordRecentPlace(recentPlacesRef.current, place);
			persistPlaces(savedPlacesRef.current, nextRecents);
		},
		[persistPlaces]
	);

	const handleSelectVisitorPin = useCallback((pin: VisitorMapPin) => {
		userInteractedRef.current = true;
		triggerHaptic('light');
		setSelectedPlace(null);
		setShowDirections(false);
		setCheckInFeedback(null);
		setSelectedVisitorHandle(pin.ownerHandle);
		setCenter({ lat: pin.lat, lon: pin.lon });
		setZoom(z => Math.max(z, 11));
	}, []);

	const handleCheckInAt = useCallback(
		async (cityLabel: string, note: string, lat: number, lon: number) => {
			if (checkingIn) return;
			setCheckingIn(true);
			setCheckInFeedback(null);
			try {
				const res = await checkInMapPin(cityLabel, note, lat, lon);
				if (!res.ok || !res.pin) {
					setCheckInFeedback({ type: 'error', text: res.error ?? 'Could not drop visitor pin.' });
					return;
				}
				triggerHaptic('medium');
				setSelectedPlace(null);
				setSelectedVisitorHandle(res.pin.ownerHandle);
				setCheckInFeedback({
					type: 'ok',
					text: `Checked in near ${res.pin.cityLabel} (approx. city area).`,
				});
			} finally {
				setCheckingIn(false);
			}
		},
		[checkingIn, checkInMapPin]
	);

	const handleRemoveMyPin = useCallback(async () => {
		const res = await removeMyMapPin();
		if (!res.ok) {
			setCheckInFeedback({ type: 'error', text: res.error ?? 'Could not remove pin.' });
			return;
		}
		triggerHaptic('light');
		setSelectedVisitorHandle(null);
		setCheckInFeedback({ type: 'ok', text: 'Your visitor pin was removed.' });
	}, [removeMyMapPin]);

	const handleWorldView = useCallback(() => {
		triggerHaptic('light');
		setSelectedPlace(null);
		setSelectedVisitorHandle(null);
		setShowDirections(false);
		setCenter({ lat: 5, lon: 112 });
		setZoom(4);
	}, []);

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

	const handleMoveCenter = useCallback((next: { lat: number; lon: number }) => {
		userInteractedRef.current = true;
		setCenter(next);
	}, []);

	const handleLocateUser = useCallback(() => {
		userInteractedRef.current = true;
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
		setResetSignal(n => n + 1);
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

	const glassPill = 'ios-glass-pill rounded-full overflow-hidden';
	const glassCircle =
		'ios-glass-circle relative w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform';
	const origin = userLocation ?? { lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon };
	const isPannedAway =
		Math.abs(center.lat - origin.lat) > 0.005 || Math.abs(center.lon - origin.lon) > 0.005;
	const showCompass =
		viewMode === '3D' ||
		selectedPlace !== null ||
		selectedVisitorHandle !== null ||
		isPannedAway;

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
				visitorPins={visitorPins}
				onlineHandles={onlineHandles}
				selectedVisitorHandle={selectedVisitorHandle}
				onSelectVisitorPin={handleSelectVisitorPin}
				showDirections={showDirections}
				resetSignal={resetSignal}
				onMoveCenter={handleMoveCenter}
				onChangeZoom={setZoom}
			/>

			{/* Floating Action Island (Top Right — Apple Maps iOS 18/26 Liquid Glass) */}
			<div className="absolute top-[max(env(safe-area-inset-top),54px)] @2xl:top-4 right-4 z-20 flex flex-col items-center gap-2.5">
				{/* Grouped 2-Button Map Controls: Choose Map + Locate */}
				<div className={`${glassPill} flex flex-col divide-y divide-black/10 dark:divide-white/10`}>
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setShowMapModes(prev => !prev);
						}}
						aria-label="Choose map mode"
						aria-expanded={showMapModes}
						aria-haspopup="dialog"
						className={`w-10 h-10 flex items-center justify-center active:opacity-60 transition-colors ${
							showMapModes || mapStyle === 'satellite'
								? 'bg-ios-blue text-white'
								: 'text-ios-blue hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
						}`}
					>
						<MapIcon aria-hidden="true" size={16} />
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

				{/* Action-labeled 3D / 2D Toggle (shows '3D' when flat 2D, '2D' when tilted 3D) */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						setViewMode(prev => (prev === '3D' ? '2D' : '3D'));
					}}
					aria-label={`Switch to ${viewMode === '3D' ? '2D' : '3D'} view`}
					aria-pressed={viewMode === '3D'}
					className={`${glassCircle} ${
						viewMode === '3D'
							? 'bg-ios-blue! text-white!'
							: 'text-ios-blue'
					}`}
				>
					<span className="font-bold text-[12px] tracking-tight">
						{viewMode === '3D' ? '2D' : '3D'}
					</span>
				</button>

				{/* Contextual Compass (appears when tilted in 3D or panned/selected away) */}
				{showCompass && (
					<button
						type="button"
						onClick={resetView}
						aria-label="Reset view"
						className={`motion-fast-enter ${glassCircle} text-ios-red`}
					>
						<Compass aria-hidden="true" size={16} />
					</button>
				)}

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

			{/* Apple Maps Choose Map Liquid Glass Sheet */}
			{showMapModes && (
				<div
					className="absolute inset-0 z-30 flex items-end @2xl:items-start @2xl:justify-end bg-black/25 @2xl:bg-transparent p-2.5 @2xl:p-4 @2xl:pt-16 @2xl:pr-16"
					onClick={() => setShowMapModes(false)}
				>
					<div
						ref={mapModesRef}
						role="dialog"
						aria-modal="true"
						aria-label="Choose Map"
						onClick={e => e.stopPropagation()}
						className={`motion-smooth-sheet w-full @2xl:w-[296px] rounded-[26px] @2xl:rounded-[20px] p-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] @2xl:pb-4 border shadow-2xl backdrop-blur-2xl ${
							darkMode
								? 'bg-[#1c1c1e]/88 border-white/15 text-white'
								: 'bg-white/88 border-black/10 text-black'
						}`}
					>
						<div className="w-9 h-1 rounded-full bg-gray-400/50 mx-auto mb-3 @2xl:hidden" />
						<div className="flex items-center justify-between mb-3.5">
							<h2 className="text-[17px] @2xl:text-[15px] font-semibold tracking-tight">
								Choose Map
							</h2>
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									setShowMapModes(false);
								}}
								aria-label="Close Choose Map"
								className="w-7 h-7 rounded-full bg-black/8 dark:bg-white/14 flex items-center justify-center text-[#8e8e93] hover:text-black dark:hover:text-white active:scale-95 transition-all"
							>
								<X aria-hidden="true" size={14} />
							</button>
						</div>

						{/* Visual Map Mode Tiles */}
						<div className="grid grid-cols-2 gap-3 mb-4">
							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									setMapStyle('explore');
								}}
								aria-pressed={mapStyle === 'explore'}
								className="flex flex-col items-start gap-1.5 text-left group active:scale-[0.98] transition-transform"
							>
								<span
									className={`relative w-full h-[78px] rounded-[14px] overflow-hidden border block transition-all ${
										mapStyle === 'explore'
											? 'ring-2 ring-ios-blue border-transparent'
											: 'border-black/10 dark:border-white/15 opacity-85 group-hover:opacity-100'
									}`}
									style={{
										background: darkMode
											? 'linear-gradient(135deg, #222938 0%, #1d2c28 55%, #273244 100%)'
											: 'linear-gradient(135deg, #eef2eb 0%, #d4ead6 50%, #e5ebf3 100%)',
									}}
								>
									{/* Stylized road lines */}
									<span className="absolute inset-x-0 top-1/2 h-1.5 -rotate-12 bg-amber-300/75 dark:bg-amber-400/50 block" />
									<span className="absolute inset-y-0 left-1/3 w-1.5 rotate-12 bg-white/80 dark:bg-white/25 block" />
									<span className="absolute bottom-2 right-2.5 w-3 h-3 rounded-full bg-ios-blue/80 ring-2 ring-white/80 block" />
									{mapStyle === 'explore' && (
										<span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-ios-blue text-white flex items-center justify-center shadow-xs">
											<Check aria-hidden="true" size={12} strokeWidth={2.8} />
										</span>
									)}
								</span>
								<span
									className={`text-[13px] font-medium ${
										mapStyle === 'explore' ? 'text-ios-blue' : ''
									}`}
								>
									Explore
								</span>
							</button>

							<button
								type="button"
								onClick={() => {
									triggerHaptic('light');
									setMapStyle('satellite');
								}}
								aria-pressed={mapStyle === 'satellite'}
								className="flex flex-col items-start gap-1.5 text-left group active:scale-[0.98] transition-transform"
							>
								<span
									className={`relative w-full h-[78px] rounded-[14px] overflow-hidden border block transition-all ${
										mapStyle === 'satellite'
											? 'ring-2 ring-ios-blue border-transparent'
											: 'border-black/10 dark:border-white/15 opacity-85 group-hover:opacity-100'
									}`}
									style={{
										background:
											'radial-gradient(circle at 30% 35%, #3d5a3e 0%, #243b2c 48%, #162630 100%)',
									}}
								>
									<span className="absolute -bottom-3 -right-3 w-16 h-12 rounded-full bg-[#1e3d4f]/75 blur-[2px] block" />
									<span className="absolute inset-x-0 top-1/2 h-[2px] rotate-6 bg-white/30 block" />
									{mapStyle === 'satellite' && (
										<span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-ios-blue text-white flex items-center justify-center shadow-xs">
											<Check aria-hidden="true" size={12} strokeWidth={2.8} />
										</span>
									)}
								</span>
								<span
									className={`text-[13px] font-medium ${
										mapStyle === 'satellite' ? 'text-ios-blue' : ''
									}`}
								>
									Satellite
								</span>
							</button>
						</div>

						{/* Perspective Segmented Control (2D / 3D) */}
						<div className="flex items-center justify-between gap-3 pt-3 border-t border-black/8 dark:border-white/10">
							<span className="text-[13px] font-medium">Perspective</span>
							<div className="inline-flex p-0.5 rounded-[10px] bg-black/[0.07] dark:bg-white/[0.1]">
								{(['2D', '3D'] as const).map(mode => (
									<button
										key={mode}
										type="button"
										onClick={() => {
											triggerHaptic('light');
											setViewMode(mode);
										}}
										aria-pressed={viewMode === mode}
										className={`px-3.5 py-1 rounded-[8px] text-[12px] font-semibold transition-all ${
											viewMode === mode
												? 'bg-white dark:bg-[#3a3a3c] text-black dark:text-white shadow-xs'
												: 'text-[#8e8e93]'
										}`}
									>
										{mode}
									</button>
								))}
							</div>
						</div>
					</div>
				</div>
			)}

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
				visitorPins={visitorPins}
				onlineHandles={onlineHandles}
				myHandle={myHandle}
				selectedVisitor={selectedVisitor}
				checkInFeedback={checkInFeedback}
				checkingIn={checkingIn}
				origin={origin}
				showDirections={showDirections}
				onSearchChange={handleSearchChange}
				onSearchSubmit={handleSearchSubmit}
				onSelectPlace={handleSelectPlace}
				onSelectVisitorPin={handleSelectVisitorPin}
				onClearVisitorPin={() => setSelectedVisitorHandle(null)}
				onCheckInAt={(cityLabel, note, lat, lon) => {
					void handleCheckInAt(cityLabel, note, lat, lon);
				}}
				onRemoveMyPin={() => {
					void handleRemoveMyPin();
				}}
				onWorldView={handleWorldView}
				onMessageVisitor={openMessagesTo}
				onMailVisitor={openMailTo}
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
