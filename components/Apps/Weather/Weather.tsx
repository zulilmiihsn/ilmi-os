'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { List, Navigation, RefreshCw } from 'lucide-react';
import {
	DEFAULT_CITIES,
	MAX_SAVED_CITIES,
	WEATHER_CITIES_KEY,
	cloneDefaultCities,
	fetchCityWeather,
	generateFallbackWeather,
	getSkyGradient,
	isAbortError,
	loadSavedCitiesResult,
	loadTempUnit,
	mapWmoCode,
	resolveLocationName,
	saveSavedCities,
	saveTempUnit,
	searchCities,
	type CityWeather,
	type GeocodingResult,
	type SavedCity,
	type TempUnit,
} from './weatherData';
import { WeatherSidebar } from './WeatherSidebar';
import { WeatherCityDrawer } from './WeatherCityDrawer';
import { WeatherForecastDetail } from './WeatherForecastDetail';

const WEATHER_CACHE_TTL_MS = 5 * 60_000;

function isFreshWeather(
	entry: CityWeather | undefined,
	fetchedTick: number | undefined,
	refreshTick: number,
	now: number
): boolean {
	if (!entry) return false;
	if ((fetchedTick ?? -1) < refreshTick) return false;
	return now - entry.fetchedAt < WEATHER_CACHE_TTL_MS;
}

export default function Weather() {
	const [cities, setCities] = useState<SavedCity[]>(() => cloneDefaultCities());
	const [selectedCityId, setSelectedCityId] = useState<string>(() => DEFAULT_CITIES[0]?.id ?? '');
	const [weatherMap, setWeatherMap] = useState<Record<string, CityWeather>>({});
	const [loadingCityId, setLoadingCityId] = useState<string | null>(null);
	const [refreshTick, setRefreshTick] = useState(0);
	const [unit, setUnit] = useState<TempUnit>('C');
	const [locatingGps, setLocatingGps] = useState(false);
	const [gpsError, setGpsError] = useState<string | null>(null);

	const [searchQuery, setSearchQuery] = useState('');
	const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
	const [searching, setSearching] = useState(false);
	const [searchOffline, setSearchOffline] = useState(false);
	const [mobileListOpen, setMobileListOpen] = useState(false);
	const [editingCities, setEditingCities] = useState(false);

	const [storageCorrupted, setStorageCorrupted] = useState(false);
	const [saveFailed, setSaveFailed] = useState(false);
	const corruptedRef = useRef(false);
	const mountedRef = useRef(true);
	const gpsAbortRef = useRef<AbortController | null>(null);
	const citiesRef = useRef(cities);
	citiesRef.current = cities;
	const unitRef = useRef(unit);
	unitRef.current = unit;
	const weatherMapRef = useRef(weatherMap);
	weatherMapRef.current = weatherMap;
	const fetchedTickRef = useRef<Record<string, number>>({});
	const activeCityIdRef = useRef<string | null>(null);

	const hydrateCities = useCallback(() => {
		const loaded = loadSavedCitiesResult();
		corruptedRef.current = loaded.corrupted;
		setStorageCorrupted(loaded.corrupted);
		setSaveFailed(false);
		setCities(loaded.cities);
		setSelectedCityId(prev => {
			if (loaded.cities.some(c => c.id === prev)) return prev;
			return loaded.cities[0]?.id ?? '';
		});
	}, []);

	// Initial load + cross-tab storage synchronization + 10m live auto-refresh
	useEffect(() => {
		mountedRef.current = true;
		hydrateCities();
		const loadedUnit = loadTempUnit();
		unitRef.current = loadedUnit;
		setUnit(loadedUnit);

		const onStorage = (event: StorageEvent) => {
			if (event.key === null || event.key === WEATHER_CITIES_KEY) {
				hydrateCities();
			}
		};
		window.addEventListener('storage', onStorage);
		const autoRefresh = window.setInterval(() => {
			setRefreshTick(prev => prev + 1);
		}, 10 * 60_000);
		return () => {
			mountedRef.current = false;
			gpsAbortRef.current?.abort();
			gpsAbortRef.current = null;
			window.removeEventListener('storage', onStorage);
			window.clearInterval(autoRefresh);
		};
	}, [hydrateCities]);

	const activeCity = useMemo(() => {
		return cities.find(c => c.id === selectedCityId) ?? cities[0] ?? null;
	}, [cities, selectedCityId]);
	activeCityIdRef.current = activeCity?.id ?? null;

	// Fetch active city weather only when missing, stale, or explicitly refreshed.
	useEffect(() => {
		if (!activeCity) return;
		const targetCity = activeCity;
		const now = Date.now();
		if (
			isFreshWeather(
				weatherMapRef.current[targetCity.id],
				fetchedTickRef.current[targetCity.id],
				refreshTick,
				now
			)
		) {
			setLoadingCityId(prev => (prev === targetCity.id ? null : prev));
			return;
		}

		const controller = new AbortController();
		setLoadingCityId(targetCity.id);

		fetchCityWeather(targetCity, controller.signal)
			.then(data => {
				if (controller.signal.aborted) return;
				fetchedTickRef.current[targetCity.id] = refreshTick;
				setWeatherMap(prev => ({ ...prev, [targetCity.id]: data }));
				setLoadingCityId(prev => (prev === targetCity.id ? null : prev));
			})
			.catch(error => {
				if (isAbortError(error) || controller.signal.aborted) return;
				fetchedTickRef.current[targetCity.id] = refreshTick;
				setWeatherMap(prev => ({
					...prev,
					[targetCity.id]: generateFallbackWeather(targetCity),
				}));
				setLoadingCityId(prev => (prev === targetCity.id ? null : prev));
			});

		return () => {
			controller.abort();
		};
	}, [activeCity, refreshTick]);

	// Background fetch for other saved cities only when cities change or on explicit refresh.
	useEffect(() => {
		const now = Date.now();
		const activeId = activeCityIdRef.current;
		const pendingCities = cities.filter(
			city =>
				city.id !== activeId &&
				!isFreshWeather(
					weatherMapRef.current[city.id],
					fetchedTickRef.current[city.id],
					refreshTick,
					now
				)
		);
		if (pendingCities.length === 0) return;

		const controller = new AbortController();
		for (const city of pendingCities) {
			fetchCityWeather(city, controller.signal)
				.then(data => {
					if (controller.signal.aborted) return;
					fetchedTickRef.current[city.id] = refreshTick;
					setWeatherMap(prev => ({ ...prev, [city.id]: data }));
				})
				.catch(error => {
					if (isAbortError(error) || controller.signal.aborted) return;
					fetchedTickRef.current[city.id] = refreshTick;
					setWeatherMap(prev => ({
						...prev,
						[city.id]: generateFallbackWeather(city),
					}));
				});
		}

		return () => {
			controller.abort();
		};
	}, [cities, refreshTick]);

	// Debounced city search with clean abort on query change or unmount.
	useEffect(() => {
		const trimmed = searchQuery.trim();
		if (trimmed.length < 2) {
			setSearchResults([]);
			setSearching(false);
			setSearchOffline(false);
			return;
		}

		const controller = new AbortController();
		setSearching(true);
		const timer = window.setTimeout(() => {
			searchCities(trimmed, controller.signal)
				.then(({ results, offline }) => {
					if (controller.signal.aborted) return;
					setSearchResults(results);
					setSearchOffline(offline);
					setSearching(false);
				})
				.catch(error => {
					if (isAbortError(error) || controller.signal.aborted) return;
					setSearchResults([]);
					setSearching(false);
				});
		}, 260);

		return () => {
			window.clearTimeout(timer);
			controller.abort();
		};
	}, [searchQuery]);

	const persistCities = useCallback((nextCities: SavedCity[]) => {
		setCities(nextCities);
		if (corruptedRef.current) {
			setSaveFailed(true);
			return;
		}
		const ok = saveSavedCities(nextCities);
		setSaveFailed(!ok);
	}, []);

	const handleClearSearch = useCallback(() => {
		setSearchQuery('');
		setSearchResults([]);
	}, []);

	const handleSelectCity = useCallback((cityId: string) => {
		setSelectedCityId(cityId);
	}, []);

	const handleAddCity = useCallback(
		(result: GeocodingResult) => {
			const existing = cities.find(
				c =>
					c.id === result.id ||
					(c.name.toLowerCase() === result.name.toLowerCase() &&
						Math.abs(c.lat - result.lat) < 0.25 &&
						Math.abs(c.lng - result.lng) < 0.25)
			);
			if (existing) {
				setSelectedCityId(existing.id);
				setSearchQuery('');
				setSearchResults([]);
				return;
			}

			const newCity: SavedCity = {
				id: result.id,
				name: result.name,
				lat: result.lat,
				lng: result.lng,
				country: result.country || undefined,
				region: result.region || undefined,
				timezone: result.timezone || undefined,
			};
			const nextCities = [...cities, newCity].slice(0, MAX_SAVED_CITIES);
			persistCities(nextCities);
			setSelectedCityId(newCity.id);
			setSearchQuery('');
			setSearchResults([]);
		},
		[cities, persistCities]
	);

	const handleRemoveCity = useCallback(
		(cityId: string) => {
			if (cities.length <= 1) return;
			const nextCities = cities.filter(c => c.id !== cityId);
			persistCities(nextCities);
			if (selectedCityId === cityId) {
				setSelectedCityId(nextCities[0]?.id ?? '');
			}
		},
		[cities, persistCities, selectedCityId]
	);

	const handleRestoreDefaults = useCallback(() => {
		const defaults = cloneDefaultCities();
		persistCities(defaults);
		setSelectedCityId(defaults[0]?.id ?? '');
	}, [persistCities]);

	const handleRefresh = useCallback(() => {
		setRefreshTick(prev => prev + 1);
	}, []);

	const handleToggleUnit = useCallback(() => {
		const next: TempUnit = unitRef.current === 'C' ? 'F' : 'C';
		unitRef.current = next;
		setUnit(next);
		const ok = saveTempUnit(next);
		if (!ok) {
			setSaveFailed(true);
		} else if (!corruptedRef.current) {
			setSaveFailed(false);
		}
	}, []);

	const handleUseMyLocation = useCallback(() => {
		if (locatingGps) return;
		if (typeof navigator === 'undefined' || !navigator.geolocation) {
			setGpsError('Geolocation is not supported in this browser.');
			return;
		}
		gpsAbortRef.current?.abort();
		const controller = new AbortController();
		gpsAbortRef.current = controller;
		setGpsError(null);
		setLocatingGps(true);
		navigator.geolocation.getCurrentPosition(
			pos => {
				if (!mountedRef.current || controller.signal.aborted) return;
				const lat = pos.coords.latitude;
				const lng = pos.coords.longitude;
				void resolveLocationName(lat, lng, controller.signal)
					.then(place => {
						if (!mountedRef.current || controller.signal.aborted) return;
						const myCity: SavedCity = {
							id: 'my-location',
							name: place.name,
							region: place.region || undefined,
							country: place.country || undefined,
							lat,
							lng,
						};
						const nextCities = [
							myCity,
							...citiesRef.current.filter(c => c.id !== 'my-location'),
						].slice(0, MAX_SAVED_CITIES);
						citiesRef.current = nextCities;
						setCities(prev =>
							[myCity, ...prev.filter(c => c.id !== 'my-location')].slice(0, MAX_SAVED_CITIES)
						);
						if (corruptedRef.current) {
							setSaveFailed(true);
						} else {
							setSaveFailed(!saveSavedCities(nextCities));
						}
						delete fetchedTickRef.current['my-location'];
						setSelectedCityId('my-location');
						setRefreshTick(prev => prev + 1);
						setMobileListOpen(false);
					})
					.catch(error => {
						if (isAbortError(error) || !mountedRef.current || controller.signal.aborted) return;
						setGpsError('Could not determine your current location.');
					})
					.finally(() => {
						if (gpsAbortRef.current === controller) {
							gpsAbortRef.current = null;
						}
						if (mountedRef.current) {
							setLocatingGps(false);
						}
					});
			},
			err => {
				if (gpsAbortRef.current === controller) {
					gpsAbortRef.current = null;
				}
				if (!mountedRef.current || controller.signal.aborted) return;
				setLocatingGps(false);
				setGpsError(
					err.code === err.PERMISSION_DENIED
						? 'Location permission denied. Enable location access to use GPS weather.'
						: 'Could not determine your current location.'
				);
			},
			{ enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
		);
	}, [locatingGps]);

	const activeWeather: CityWeather | null = useMemo(() => {
		if (!activeCity) return null;
		return weatherMap[activeCity.id] ?? generateFallbackWeather(activeCity);
	}, [activeCity, weatherMap]);

	const activeWmo = useMemo(() => {
		if (!activeWeather) return mapWmoCode(2, true);
		return mapWmoCode(activeWeather.weatherCode, activeWeather.isDay);
	}, [activeWeather]);

	const skyGradient = useMemo(() => {
		return getSkyGradient(activeWmo.condition, activeWeather?.isDay ?? true);
	}, [activeWmo.condition, activeWeather?.isDay]);

	const isRefreshingActive = activeCity !== null && loadingCityId === activeCity.id;
	const showSearchDropdown = searchQuery.trim().length >= 2;

	return (
		<div className="weather-app @container w-full h-full overflow-hidden font-sans select-none">
			<div
				className={`relative w-full h-full flex flex-col @xl:flex-row overflow-hidden text-white transition-colors duration-700 ${skyGradient}`}
			>
				{/* Subtle atmospheric sky highlight (non-neon) */}
				<div
					aria-hidden="true"
					className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
						activeWeather?.isDay
							? 'bg-[radial-gradient(circle_at_82%_8%,rgba(255,255,255,0.2),transparent_48%)]'
							: 'bg-[radial-gradient(circle_at_78%_10%,rgba(203,213,225,0.12),transparent_45%)]'
					}`}
				/>

				{/* Desktop Sidebar (@xl+) */}
				<WeatherSidebar
					cities={cities}
					activeCityId={activeCity?.id ?? null}
					weatherMap={weatherMap}
					unit={unit}
					searchQuery={searchQuery}
					onSearchQueryChange={setSearchQuery}
					onClearSearch={handleClearSearch}
					searchResults={searchResults}
					searching={searching}
					searchOffline={searchOffline}
					showSearchDropdown={showSearchDropdown}
					locatingGps={locatingGps}
					isRefreshingActive={isRefreshingActive}
					onUseMyLocation={handleUseMyLocation}
					onToggleUnit={handleToggleUnit}
					onRefresh={handleRefresh}
					onSelectCity={handleSelectCity}
					onAddCity={handleAddCity}
					onRemoveCity={handleRemoveCity}
				/>

				{/* Main Column (Authentic Full-Bleed iOS Weather + Bottom Toolbar on < @xl, Desktop Detail on @xl+) */}
				<div className="relative z-10 flex-1 min-w-0 flex flex-col h-full overflow-hidden">
					{mobileListOpen ? (
						/* Authentic iOS 26 Weather City List & Search Drawer (< @xl only) */
						<WeatherCityDrawer
							cities={cities}
							weatherMap={weatherMap}
							unit={unit}
							searchQuery={searchQuery}
							onSearchQueryChange={setSearchQuery}
							onClearSearch={handleClearSearch}
							searchResults={searchResults}
							searching={searching}
							showSearchDropdown={showSearchDropdown}
							locatingGps={locatingGps}
							editingCities={editingCities}
							onToggleEditingCities={() => setEditingCities(prev => !prev)}
							onUseMyLocation={handleUseMyLocation}
							onToggleUnit={handleToggleUnit}
							onSelectCity={cityId => {
								handleSelectCity(cityId);
								setMobileListOpen(false);
							}}
							onAddCity={result => {
								handleAddCity(result);
								setMobileListOpen(false);
							}}
							onRemoveCity={handleRemoveCity}
							onClose={() => {
								setEditingCities(false);
								setMobileListOpen(false);
								handleClearSearch();
							}}
						/>
					) : (
						<>
							{/* Scrollable Apple Weather Detail Pane (Full-Bleed Sky on Mobile) */}
							<WeatherForecastDetail
								cities={cities}
								activeCity={activeCity}
								activeWeather={activeWeather}
								activeWmo={activeWmo}
								unit={unit}
								storageCorrupted={storageCorrupted}
								saveFailed={saveFailed}
								gpsError={gpsError}
								onDismissGpsError={() => setGpsError(null)}
								onSelectCity={handleSelectCity}
								onRestoreDefaults={handleRestoreDefaults}
							/>

							{/* iOS 26 Split Atmospheric Liquid Glass Weather Controls (overlays scrollable forecast) */}
							<footer className="pb-safe ios-floating-dock-inset absolute bottom-0 inset-x-0 z-20 pointer-events-none flex @xl:hidden items-center justify-between px-5 pt-6 bg-gradient-to-t from-black/32 via-black/12 to-transparent select-none">
								<button
									type="button"
									onClick={handleRefresh}
									aria-label="Refresh weather"
									className="pointer-events-auto w-11 h-11 rounded-full bg-white/16 hover:bg-white/24 active:bg-white/30 backdrop-blur-xl backdrop-saturate-150 border border-white/28 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.45),0_4px_14px_rgba(0,0,0,0.16)] flex items-center justify-center text-white/95 hover:text-white active:scale-[0.94] transition-[transform,background-color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
								>
									<RefreshCw
										className={`w-[19px] h-[19px] ${isRefreshingActive ? 'animate-spin' : ''}`}
										aria-hidden="true"
									/>
								</button>

								<div
									className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/14 backdrop-blur-xl backdrop-saturate-150 border border-white/22 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.35),0_4px_14px_rgba(0,0,0,0.14)]"
									role="tablist"
									aria-label="Saved cities"
								>
									{cities.map((city, idx) => {
										const isSelected = activeCity?.id === city.id;
										return (
											<button
												key={city.id}
												type="button"
												role="tab"
												aria-selected={isSelected}
												aria-label={city.name}
												onClick={() => handleSelectCity(city.id)}
												className="p-1 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-full"
											>
												{idx === 0 ? (
													<Navigation
														aria-hidden="true"
														className={`w-[9px] h-[9px] transition-colors duration-200 ${
															isSelected ? 'text-white fill-white' : 'text-white/45 fill-white/45'
														}`}
													/>
												) : (
													<span
														aria-hidden="true"
														className={`block rounded-full transition-all duration-200 ${
															isSelected
																? 'w-[7px] h-[7px] bg-white'
																: 'w-[6px] h-[6px] bg-white/40'
														}`}
													/>
												)}
											</button>
										);
									})}
								</div>

								<button
									type="button"
									onClick={() => setMobileListOpen(true)}
									aria-label="Manage cities"
									className="pointer-events-auto w-11 h-11 rounded-full bg-white/16 hover:bg-white/24 active:bg-white/30 backdrop-blur-xl backdrop-saturate-150 border border-white/28 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.45),0_4px_14px_rgba(0,0,0,0.16)] flex items-center justify-center text-white/95 hover:text-white active:scale-[0.94] transition-[transform,background-color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
								>
									<List className="w-[20px] h-[20px]" aria-hidden="true" />
								</button>
							</footer>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
