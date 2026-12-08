'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	Cloud,
	CloudLightning,
	CloudRain,
	CloudSnow,
	Droplets,
	List,
	Moon,
	Navigation,
	Plus,
	RefreshCw,
	Search,
	Sun,
	Thermometer,
	Trash2,
	Wind,
	X,
} from 'lucide-react';
import {
	MAX_SAVED_CITIES,
	WEATHER_CITIES_KEY,
	cloneDefaultCities,
	computeTempBarGeometry,
	fetchCityWeather,
	formatTemp,
	generateFallbackWeather,
	getFeelsLikeNote,
	getHumidityNote,
	getSkyGradient,
	getUvLevel,
	getWindLabel,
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
	type WeatherIconKind,
} from './weatherData';

interface WeatherIconProps {
	kind: WeatherIconKind;
	className?: string;
}

function WeatherGlyph({ kind, className = 'w-5 h-5' }: WeatherIconProps) {
	switch (kind) {
		case 'sun':
			return <Sun className={`${className} text-amber-300`} aria-hidden="true" />;
		case 'moon':
			return <Moon className={`${className} text-slate-200`} aria-hidden="true" />;
		case 'cloud':
			return <Cloud className={`${className} text-white/90`} aria-hidden="true" />;
		case 'cloud-rain':
			return <CloudRain className={`${className} text-sky-200`} aria-hidden="true" />;
		case 'cloud-snow':
			return <CloudSnow className={`${className} text-sky-100`} aria-hidden="true" />;
		case 'cloud-lightning':
			return <CloudLightning className={`${className} text-amber-200`} aria-hidden="true" />;
	}
}

function isAbortError(error: unknown): boolean {
	return (
		(error instanceof DOMException && error.name === 'AbortError') ||
		(error instanceof Error && error.name === 'AbortError')
	);
}

export default function Weather() {
	const [cities, setCities] = useState<SavedCity[]>(() => cloneDefaultCities());
	const [selectedCityId, setSelectedCityId] = useState<string>(
		() => cloneDefaultCities()[0]?.id ?? ''
	);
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
	const touchStartRef = useRef<{ x: number; y: number } | null>(null);

	const [storageCorrupted, setStorageCorrupted] = useState(false);
	const [saveFailed, setSaveFailed] = useState(false);
	const corruptedRef = useRef(false);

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
		hydrateCities();
		setUnit(loadTempUnit());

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
			window.removeEventListener('storage', onStorage);
			window.clearInterval(autoRefresh);
		};
	}, [hydrateCities]);

	const activeCity = useMemo(() => {
		return cities.find(c => c.id === selectedCityId) ?? cities[0] ?? null;
	}, [cities, selectedCityId]);

	// Fetch active city weather immediately on switch or manual refresh, aborting stale requests.
	useEffect(() => {
		if (!activeCity) return;
		const controller = new AbortController();
		const targetCity = activeCity;
		setLoadingCityId(targetCity.id);

		fetchCityWeather(targetCity, controller.signal)
			.then(data => {
				if (controller.signal.aborted) return;
				setWeatherMap(prev => ({ ...prev, [targetCity.id]: data }));
				setLoadingCityId(prev => (prev === targetCity.id ? null : prev));
			})
			.catch(error => {
				if (isAbortError(error) || controller.signal.aborted) return;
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

	// Background fetch for other saved cities so sidebar cards show real temperatures.
	useEffect(() => {
		const otherCities = cities.filter(c => c.id !== activeCity?.id);
		if (otherCities.length === 0) return;

		const controller = new AbortController();
		for (const city of otherCities) {
			fetchCityWeather(city, controller.signal)
				.then(data => {
					if (controller.signal.aborted) return;
					setWeatherMap(prev => ({ ...prev, [city.id]: data }));
				})
				.catch(error => {
					if (isAbortError(error) || controller.signal.aborted) return;
					setWeatherMap(prev => ({
						...prev,
						[city.id]: generateFallbackWeather(city),
					}));
				});
		}

		return () => {
			controller.abort();
		};
	}, [cities, activeCity?.id, refreshTick]);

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
		setUnit(prev => {
			const next: TempUnit = prev === 'C' ? 'F' : 'C';
			saveTempUnit(next);
			return next;
		});
	}, []);

	const handleUseMyLocation = useCallback(() => {
		if (locatingGps) return;
		if (typeof navigator === 'undefined' || !navigator.geolocation) {
			setGpsError('Geolocation is not supported in this browser.');
			return;
		}
		setGpsError(null);
		setLocatingGps(true);
		navigator.geolocation.getCurrentPosition(
			pos => {
				const lat = pos.coords.latitude;
				const lng = pos.coords.longitude;
				void resolveLocationName(lat, lng)
					.then(place => {
						const myCity: SavedCity = {
							id: 'my-location',
							name: place.name,
							region: place.region || undefined,
							country: place.country || undefined,
							lat,
							lng,
						};
						const others = cities.filter(c => c.id !== 'my-location');
						const nextCities = [myCity, ...others].slice(0, MAX_SAVED_CITIES);
						persistCities(nextCities);
						setSelectedCityId('my-location');
						setRefreshTick(prev => prev + 1);
						setMobileListOpen(false);
					})
					.finally(() => {
						setLocatingGps(false);
					});
			},
			err => {
				setLocatingGps(false);
				setGpsError(
					err.code === err.PERMISSION_DENIED
						? 'Location permission denied. Enable location access to use GPS weather.'
						: 'Could not determine your current location.'
				);
			},
			{ enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
		);
	}, [cities, locatingGps, persistCities]);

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

	const weekRange = useMemo(() => {
		if (!activeWeather || activeWeather.daily.length === 0) {
			return { min: 10, max: 30 };
		}
		let min = Number.POSITIVE_INFINITY;
		let max = Number.NEGATIVE_INFINITY;
		for (const day of activeWeather.daily) {
			if (day.minTempC < min) min = day.minTempC;
			if (day.maxTempC > max) max = day.maxTempC;
		}
		return {
			min: Number.isFinite(min) ? min : 10,
			max: Number.isFinite(max) ? max : 30,
		};
	}, [activeWeather]);

	const isRefreshingActive = activeCity !== null && loadingCityId === activeCity.id;
	const showSearchDropdown = searchQuery.trim().length >= 2;
	const uvInfo = activeWeather ? getUvLevel(activeWeather.uvIndex) : getUvLevel(0);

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
				<aside
					aria-label="Saved cities"
					className="relative z-10 hidden @xl:flex @xl:w-[250px] shrink-0 flex-col h-full bg-black/22 backdrop-blur-2xl border-r border-white/15"
				>
					<div className="p-3 pb-2.5 border-b border-white/10">
						<div className="flex items-center gap-1.5">
							<div className="relative flex-1">
								<Search
									className="w-3.5 h-3.5 text-white/60 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
									aria-hidden="true"
								/>
								<input
									type="search"
									value={searchQuery}
									onChange={event => setSearchQuery(event.target.value)}
									onKeyDown={event => {
										if (event.key === 'Escape') {
											setSearchQuery('');
											setSearchResults([]);
										}
									}}
									placeholder="Search city..."
									aria-label="Search for a city"
									className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-white/12 text-[13px] text-white placeholder:text-white/55 border border-white/10 focus:outline-none focus:bg-white/18 focus:border-white/30 transition-colors"
								/>
							</div>
							<button
								type="button"
								onClick={handleUseMyLocation}
								disabled={locatingGps}
								aria-label="Use current location"
								title="Use current GPS location"
								className="w-8 h-8 shrink-0 rounded-lg bg-white/10 hover:bg-white/18 active:scale-[0.96] border border-white/10 flex items-center justify-center transition-all disabled:opacity-50"
							>
								<Navigation
									className={`w-3.5 h-3.5 text-white/85 ${locatingGps ? 'animate-pulse' : ''}`}
									aria-hidden="true"
								/>
							</button>
							<button
								type="button"
								onClick={handleToggleUnit}
								aria-label="Toggle temperature unit"
								title={`Switch to °${unit === 'C' ? 'F' : 'C'}`}
								className="w-8 h-8 shrink-0 rounded-lg bg-white/10 hover:bg-white/18 active:scale-[0.96] border border-white/10 flex items-center justify-center text-[11px] font-semibold text-white/90 transition-all"
							>
								°{unit}
							</button>
							<button
								type="button"
								onClick={handleRefresh}
								aria-label="Refresh weather"
								title="Refresh weather"
								className="w-8 h-8 shrink-0 rounded-lg bg-white/10 hover:bg-white/18 active:scale-[0.96] border border-white/10 flex items-center justify-center transition-all"
							>
								<RefreshCw
									className={`w-3.5 h-3.5 text-white/85 ${isRefreshingActive ? 'animate-spin' : ''}`}
									aria-hidden="true"
								/>
							</button>
						</div>
					</div>

					{/* Desktop Search Results OR Saved City Cards */}
					<div className="flex-1 overflow-y-auto p-2.5 space-y-2">
						{showSearchDropdown ? (
							<div className="space-y-1.5" role="region" aria-label="City search results">
								<div className="flex items-center justify-between px-1.5 text-[11px] uppercase tracking-wider text-white/60 font-medium">
									<span>{searching ? 'Searching...' : 'Search Results'}</span>
									{searchOffline && <span>Offline</span>}
								</div>
								{!searching && searchResults.length === 0 && (
									<p className="px-2 py-4 text-center text-xs text-white/65">
										No matching cities found.
									</p>
								)}
								{searchResults.map(result => {
									const alreadySaved = cities.some(c => c.id === result.id);
									return (
										<button
											key={result.id}
											type="button"
											onClick={() => handleAddCity(result)}
											className="w-full text-left px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.98] border border-white/10 transition-all flex items-center justify-between gap-2"
										>
											<div className="min-w-0">
												<div className="text-[13px] font-medium text-white truncate">
													{result.name}
												</div>
												<div className="text-[11px] text-white/65 truncate">
													{[result.region, result.country].filter(Boolean).join(', ')}
												</div>
											</div>
											<span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-white/80">
												{alreadySaved ? (
													'Saved'
												) : (
													<Plus className="w-3.5 h-3.5" aria-hidden="true" />
												)}
											</span>
										</button>
									);
								})}
							</div>
						) : (
							cities.map(city => {
								const cityWeather = weatherMap[city.id] ?? generateFallbackWeather(city);
								const cityWmo = mapWmoCode(cityWeather.weatherCode, cityWeather.isDay);
								const cardBg = getSkyGradient(cityWmo.condition, cityWeather.isDay);
								const isSelected = activeCity?.id === city.id;
								const canDelete = cities.length > 1;

								return (
									<div
										key={city.id}
										className={`group relative rounded-xl overflow-hidden transition-all border ${
											isSelected
												? 'border-white/40 shadow-sm ring-1 ring-white/25'
												: 'border-white/12 hover:border-white/25'
										}`}
									>
										<div
											aria-hidden="true"
											className={`pointer-events-none absolute inset-0 ${cardBg} transition-opacity ${
												isSelected ? 'opacity-90' : 'opacity-65 group-hover:opacity-80'
											}`}
										/>
										<div
											aria-hidden="true"
											className={`pointer-events-none absolute inset-0 transition-colors ${
												isSelected ? 'bg-white/10' : 'bg-black/22 group-hover:bg-black/12'
											}`}
										/>
										<button
											type="button"
											onClick={() => handleSelectCity(city.id)}
											aria-pressed={isSelected}
											className="relative z-10 w-full text-left p-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 active:scale-[0.99] transition-transform"
										>
											<div className="flex items-start justify-between gap-2">
												<div className="min-w-0">
													<div className="text-[15px] font-semibold tracking-tight text-white truncate pr-5 flex items-center gap-1">
														{city.id === 'my-location' && (
															<Navigation className="w-3 h-3 fill-white shrink-0" aria-hidden="true" />
														)}
														<span className="truncate">{city.name}</span>
													</div>
													<div className="text-[11px] text-white/75 tabular-nums mt-0.5">
														{cityWeather.localTimeLabel}
													</div>
												</div>
												<div className="text-[28px] leading-none font-light tabular-nums tracking-tight text-white shrink-0">
													{formatTemp(cityWeather.tempC, unit)}°
												</div>
											</div>
											<div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-white/85">
												<span className="truncate">{cityWmo.label}</span>
												<span className="shrink-0 tabular-nums text-white/80">
													H:{formatTemp(cityWeather.highC, unit)}° L:{formatTemp(cityWeather.lowC, unit)}°
												</span>
											</div>
										</button>

										{canDelete && (
											<button
												type="button"
												onClick={() => handleRemoveCity(city.id)}
												aria-label={`Remove ${city.name}`}
												title={`Remove ${city.name}`}
												className="z-20 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/35 hover:bg-red-500/80 text-white/90 flex items-center justify-center transition-all"
											>
												<Trash2 className="w-3 h-3" aria-hidden="true" />
											</button>
										)}
									</div>
								);
							})
						)}
					</div>
				</aside>

				{/* Main Column (Authentic Full-Bleed iOS Weather + Bottom Toolbar on < @xl, Desktop Detail on @xl+) */}
				<div className="relative z-10 flex-1 min-w-0 flex flex-col h-full overflow-hidden">
					{mobileListOpen ? (
						/* Authentic iOS 26 Weather City List & Search Drawer (< @xl only) */
						<div
							className="motion-fast-enter flex @xl:hidden flex-col flex-1 min-h-0 bg-black text-white overflow-hidden"
							style={{ paddingTop: 'max(3rem, calc(env(safe-area-inset-top, 0px) + 48px))' }}
						>
							<div className="px-4 pb-3 shrink-0 space-y-3">
								<div className="flex items-center justify-between gap-2">
									<h1 className="text-ios-large-title tracking-tight">Weather</h1>
									<div className="flex items-center gap-1.5">
										<button
											type="button"
											onClick={handleUseMyLocation}
											disabled={locatingGps}
											aria-label="Use current location"
											className="ios-glass-circle-dark w-8 h-8 rounded-full inline-flex items-center justify-center text-white active:scale-95 transition-all disabled:opacity-50"
										>
											<Navigation className="w-3.5 h-3.5" aria-hidden="true" />
										</button>
										<button
											type="button"
											onClick={handleToggleUnit}
											aria-label="Toggle temperature unit"
											className="ios-glass-circle-dark w-8 h-8 rounded-full text-[12px] font-semibold text-white active:scale-95 transition-all"
										>
											°{unit}
										</button>
										{cities.length > 1 && (
											<button
												type="button"
												onClick={() => setEditingCities(prev => !prev)}
												className={`ios-glass-pill-dark px-2.5 h-8 rounded-full text-[13px] font-medium active:scale-95 transition-all ${
													editingCities ? 'text-ios-blue' : 'text-white'
												}`}
											>
												{editingCities ? 'OK' : 'Edit'}
											</button>
										)}
										<button
											type="button"
											onClick={() => {
												setEditingCities(false);
												setMobileListOpen(false);
												setSearchQuery('');
												setSearchResults([]);
											}}
											className="ios-glass-pill-dark px-3 h-8 rounded-full text-[13px] font-semibold text-white active:scale-95 transition-all"
										>
											Done
										</button>
									</div>
								</div>

								<div className="relative">
									<Search
										className="w-4 h-4 text-[#8e8e93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
										aria-hidden="true"
									/>
									<input
										type="search"
										value={searchQuery}
										onChange={event => setSearchQuery(event.target.value)}
										onKeyDown={event => {
											if (event.key === 'Escape') {
												setSearchQuery('');
												setSearchResults([]);
											}
										}}
										placeholder="Search for a city..."
										aria-label="Search for a city"
										className="w-full h-9 pl-9 pr-8 rounded-[10px] bg-[#767680]/28 text-[16px] text-white placeholder:text-[#8e8e93] outline-none appearance-none [&::-webkit-search-cancel-button]:hidden transition-colors"
									/>
									{searchQuery && (
										<button
											type="button"
											onClick={() => {
												setSearchQuery('');
												setSearchResults([]);
											}}
											aria-label="Clear city search"
											className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white/25 text-white flex items-center justify-center"
										>
											<X className="w-3 h-3" aria-hidden="true" />
										</button>
									)}
								</div>
							</div>

							<div className="flex-1 overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),30px)] space-y-3">
								{showSearchDropdown ? (
									<div
										className="rounded-2xl bg-[#1c1c1e] border border-white/10 p-2 space-y-1"
										role="region"
										aria-label="City search results"
									>
										{searching && (
											<div className="px-3 py-2.5 text-xs text-white/65">Searching cities...</div>
										)}
										{!searching && searchResults.length === 0 && (
											<div className="px-3 py-2.5 text-xs text-white/65">
												No matching cities found.
											</div>
										)}
										{searchResults.map(result => (
											<button
												key={result.id}
												type="button"
												onClick={() => {
													handleAddCity(result);
													setMobileListOpen(false);
												}}
												className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 active:scale-[0.98] flex items-center justify-between gap-2 transition-all"
											>
												<div className="min-w-0">
													<div className="text-[14px] font-medium truncate">{result.name}</div>
													<div className="text-[12px] text-white/60 truncate">
														{[result.region, result.country].filter(Boolean).join(', ')}
													</div>
												</div>
												<Plus className="w-4 h-4 text-white/80 shrink-0" aria-hidden="true" />
											</button>
										))}
									</div>
								) : (
									cities.map(city => {
										const cityWeather = weatherMap[city.id] ?? generateFallbackWeather(city);
										const cityWmo = mapWmoCode(cityWeather.weatherCode, cityWeather.isDay);
										const cardBg = getSkyGradient(cityWmo.condition, cityWeather.isDay);
										const canDelete = cities.length > 1;
										return (
											<div
												key={city.id}
												className={`relative rounded-2xl overflow-hidden border border-white/15 shadow-sm ${cardBg}`}
											>
												<button
													type="button"
													onClick={() => {
														handleSelectCity(city.id);
														setMobileListOpen(false);
													}}
													className="w-full text-left px-4 py-3.5 flex flex-col justify-between min-h-[104px] active:opacity-85 transition-opacity"
												>
													<div className="flex items-start justify-between gap-3">
														<div className="min-w-0">
															<div className="flex items-center gap-1.5 text-[19px] font-semibold tracking-tight leading-tight truncate">
																{city.id === 'my-location' && (
																	<Navigation className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true" />
																)}
																<span className="truncate">{city.name}</span>
															</div>
															<div className="text-[12px] text-white/80 tabular-nums mt-0.5">
																{cityWeather.localTimeLabel}
															</div>
														</div>
														<div
															className={`text-[38px] font-light leading-none tabular-nums shrink-0 transition-all ${
																editingCities && canDelete ? 'pr-9' : ''
															}`}
														>
															{formatTemp(cityWeather.tempC, unit)}°
														</div>
													</div>
													<div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-white/85">
														<span className="truncate font-medium">{cityWmo.label}</span>
														<span className="shrink-0 tabular-nums font-medium">
															H:{formatTemp(cityWeather.highC, unit)}°&nbsp;&nbsp;L:{formatTemp(cityWeather.lowC, unit)}°
														</span>
													</div>
												</button>
												{editingCities && canDelete && (
													<button
														type="button"
														onClick={() => handleRemoveCity(city.id)}
														aria-label={`Remove ${city.name}`}
														className="motion-fast-enter absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-ios-red text-white flex items-center justify-center shadow-md active:scale-90 transition-transform"
													>
														<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
													</button>
												)}
											</div>
										);
									})
								)}
							</div>
						</div>
					) : (
						<>
							{/* Scrollable Apple Weather Detail Pane (Full-Bleed Sky on Mobile) */}
							<main
								onTouchStart={e => {
									const touch = e.touches[0];
									if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY };
								}}
								onTouchEnd={e => {
									const start = touchStartRef.current;
									touchStartRef.current = null;
									const touch = e.changedTouches[0];
									if (!start || !touch || cities.length < 2) return;
									const dx = touch.clientX - start.x;
									const dy = touch.clientY - start.y;
									if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
									const idx = cities.findIndex(c => c.id === activeCity?.id);
									if (idx < 0) return;
									const nextIdx = dx < 0 ? idx + 1 : idx - 1;
									const nextCity = cities[nextIdx];
									if (nextCity) handleSelectCity(nextCity.id);
								}}
								className="flex-1 overflow-y-auto px-4 @xl:px-8 pt-[calc(env(safe-area-inset-top,0px)+52px)] @xl:pt-6 pb-28 @xl:pb-8"
							>
						<div className="max-w-2xl mx-auto space-y-4">
							{(storageCorrupted || saveFailed || gpsError) && (
								<div
									role="alert"
									className="px-3.5 py-2.5 rounded-xl bg-black/30 backdrop-blur-md border border-amber-200/35 text-xs text-amber-100 flex items-center justify-between gap-2"
								>
									<span>
										{gpsError
											? gpsError
											: storageCorrupted
												? 'Stored Weather cities are corrupted. Running in read-only mode so existing saved data is preserved.'
												: 'Could not save city changes. Browser storage may be unavailable.'}
									</span>
									{gpsError && (
										<button
											type="button"
											onClick={() => setGpsError(null)}
											className="underline font-semibold shrink-0"
										>
											Dismiss
										</button>
									)}
								</div>
							)}

							{!activeCity || !activeWeather ? (
								<section className="rounded-2xl bg-black/20 backdrop-blur-md border border-white/15 p-8 text-center space-y-3">
									<Cloud className="w-10 h-10 mx-auto text-white/75" aria-hidden="true" />
									<h1 className="text-lg font-medium">No Saved Cities</h1>
									<p className="text-sm text-white/75">
										Search for a city above to see live forecasts, or restore the default cities.
									</p>
									<button
										type="button"
										onClick={handleRestoreDefaults}
										className="mt-2 px-4 py-2 rounded-full bg-white/20 hover:bg-white/28 active:scale-[0.98] text-sm font-medium border border-white/20 transition-all"
									>
										Restore Default Cities
									</button>
								</section>
							) : (
								<>
									{/* Hero Summary */}
									<section className="text-center pt-1 pb-3">
										<div className="flex items-center justify-center gap-2">
											<h1 className="text-[28px] @xl:text-[34px] font-normal tracking-tight drop-shadow-sm">
												{activeCity.name}
											</h1>
										</div>
										{(activeCity.region || activeCity.country) && (
											<p className="text-[12px] text-white/70 tracking-wide">
												{[activeCity.region, activeCity.country].filter(Boolean).join(', ')}
											</p>
										)}

										<div className="mt-1 text-[76px] @xl:text-[88px] leading-none font-extralight tracking-tighter tabular-nums drop-shadow-sm">
											{formatTemp(activeWeather.tempC, unit)}°
										</div>

										<p className="mt-1.5 text-[17px] font-medium text-white/92">
											{activeWmo.label}
										</p>
										<p className="mt-0.5 text-[15px] font-medium text-white/88 tabular-nums">
											H:{formatTemp(activeWeather.highC, unit)}°&nbsp;&nbsp;L:{formatTemp(activeWeather.lowC, unit)}°
										</p>
									</section>

									{/* Hourly Forecast Strip (Next 12 Hours) */}
									<section
										aria-label="Hourly forecast"
										className="rounded-2xl bg-black/18 backdrop-blur-md border border-white/14 overflow-hidden"
									>
										<div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
											<h2 className="text-[11px] font-semibold uppercase tracking-wider text-white/65">
												Hourly Forecast
											</h2>
											<span className="text-[11px] text-white/60 tabular-nums">
												Local {activeWeather.localTimeLabel}
											</span>
										</div>

										<div className="flex items-stretch gap-1 overflow-x-auto scrollbar-hide px-3 py-3">
											{activeWeather.hourly.slice(0, 12).map((item, idx) => {
												const info = mapWmoCode(item.weatherCode, item.isDay);
												return (
													<div
														key={`${item.timeIso}-${idx}`}
														className="w-[54px] shrink-0 flex flex-col items-center justify-between gap-2 py-1 rounded-xl"
													>
														<span className="text-[12px] font-medium text-white/85 tabular-nums">
															{item.hourLabel}
														</span>
														<div className="flex flex-col items-center gap-0.5">
															<WeatherGlyph kind={info.icon} className="w-5 h-5" />
															<span className="h-3.5 text-[10px] font-semibold text-sky-200 tabular-nums">
																{item.precipProbability >= 20
																	? `${item.precipProbability}%`
																	: ''}
															</span>
														</div>
														<span className="text-[15px] font-medium text-white tabular-nums">
															{formatTemp(item.tempC, unit)}°
														</span>
													</div>
												);
											})}
										</div>
									</section>

									{/* 7-Day Forecast with Temperature Range Bars */}
									<section
										aria-label="7-day forecast"
										className="rounded-2xl bg-black/18 backdrop-blur-md border border-white/14 overflow-hidden"
									>
										<div className="px-4 py-2.5 border-b border-white/10">
											<h2 className="text-[11px] font-semibold uppercase tracking-wider text-white/65">
												7-Day Forecast
											</h2>
										</div>

										<div className="divide-y divide-white/10 px-4">
											{activeWeather.daily.slice(0, 7).map((day, idx) => {
												const info = mapWmoCode(day.weatherCode, true);
												const bar = computeTempBarGeometry(
													day.minTempC,
													day.maxTempC,
													weekRange.min,
													weekRange.max
												);
												const currentDotLeft =
													idx === 0
														? computeTempBarGeometry(
																activeWeather.tempC,
																activeWeather.tempC,
																weekRange.min,
																weekRange.max
															).leftPercent
														: null;

												const bgSizePercent =
													bar.widthPercent > 0 ? (100 / bar.widthPercent) * 100 : 100;
												const bgPosPercent =
													bar.widthPercent >= 100
														? 0
														: Math.max(
																0,
																Math.min(100, (bar.leftPercent / (100 - bar.widthPercent)) * 100)
															);

												return (
													<div
														key={day.dateIso}
														className="py-2.5 flex items-center gap-3 text-[14px]"
													>
														<span className="w-12 shrink-0 font-medium text-white">
															{day.dayLabel}
														</span>

														<div className="w-10 shrink-0 flex flex-col items-center">
															<WeatherGlyph kind={info.icon} className="w-4 h-4" />
															{day.precipProbability >= 25 && (
																<span className="text-[10px] font-semibold text-sky-200 tabular-nums leading-tight">
																	{day.precipProbability}%
																</span>
															)}
														</div>

														<span className="w-8 shrink-0 text-right text-white/60 font-medium tabular-nums">
															{formatTemp(day.minTempC, unit)}°
														</span>

														<div className="relative flex-1 h-1.5 rounded-full bg-black/28 overflow-hidden">
															<div
																className="absolute top-0 bottom-0 rounded-full"
																style={{
																	left: `${bar.leftPercent}%`,
																	width: `${bar.widthPercent}%`,
																	backgroundImage:
																		'linear-gradient(90deg, #7dd3fc 0%, #fcd34d 50%, #fb923c 100%)',
																	backgroundSize: `${bgSizePercent.toFixed(2)}% 100%`,
																	backgroundPosition: `${bgPosPercent.toFixed(2)}% 0`,
																}}
															/>
															{currentDotLeft !== null && (
																<span
																	aria-hidden="true"
																	className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-white ring-1 ring-black/30"
																	style={{ left: `${currentDotLeft}%` }}
																/>
															)}
														</div>

														<span className="w-8 shrink-0 text-right text-white font-medium tabular-nums">
															{formatTemp(day.maxTempC, unit)}°
														</span>
													</div>
												);
											})}
										</div>
									</section>

									{/* 2x2 Metric Bento Cards */}
									<section
										aria-label="Current weather metrics"
										className="grid grid-cols-2 gap-3"
									>
										{/* Feels Like */}
										<div className="rounded-2xl bg-black/18 backdrop-blur-md border border-white/14 p-3.5 flex flex-col justify-between min-h-[126px]">
											<div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
												<Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
												<span>Feels Like</span>
											</div>
											<div className="text-[30px] font-light tracking-tight tabular-nums leading-tight">
												{formatTemp(activeWeather.feelsLikeC, unit)}°
											</div>
											<p className="text-[12px] text-white/75 leading-snug">
												{getFeelsLikeNote(activeWeather.tempC, activeWeather.feelsLikeC)}
											</p>
										</div>

										{/* Humidity */}
										<div className="rounded-2xl bg-black/18 backdrop-blur-md border border-white/14 p-3.5 flex flex-col justify-between min-h-[126px]">
											<div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
												<Droplets className="w-3.5 h-3.5" aria-hidden="true" />
												<span>Humidity</span>
											</div>
											<div className="text-[30px] font-light tracking-tight tabular-nums leading-tight">
												{activeWeather.humidity}%
											</div>
											<p className="text-[12px] text-white/75 leading-snug">
												{getHumidityNote(activeWeather.humidity)}
											</p>
										</div>

										{/* Wind Speed */}
										<div className="rounded-2xl bg-black/18 backdrop-blur-md border border-white/14 p-3.5 flex flex-col justify-between min-h-[126px]">
											<div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
												<Wind className="w-3.5 h-3.5" aria-hidden="true" />
												<span>Wind</span>
											</div>
											<div className="flex items-baseline gap-1">
												<span className="text-[30px] font-light tracking-tight tabular-nums leading-tight">
													{activeWeather.windKmh}
												</span>
												<span className="text-[13px] text-white/75">km/h</span>
											</div>
											<p className="text-[12px] text-white/75 leading-snug">
												{getWindLabel(activeWeather.windKmh)}
											</p>
										</div>

										{/* UV Index */}
										<div className="rounded-2xl bg-black/18 backdrop-blur-md border border-white/14 p-3.5 flex flex-col justify-between min-h-[126px]">
											<div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
												<Sun className="w-3.5 h-3.5" aria-hidden="true" />
												<span>UV Index</span>
											</div>
											<div>
												<div className="flex items-baseline gap-2">
													<span className="text-[30px] font-light tracking-tight tabular-nums leading-tight">
														{activeWeather.uvIndex}
													</span>
													<span className="text-[14px] font-medium text-white/90">
														{uvInfo.label}
													</span>
												</div>
												<div className="mt-1.5 relative h-1.5 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500">
													<span
														aria-hidden="true"
														className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white ring-1 ring-black/40"
														style={{
															left: `${Math.min(100, Math.max(4, (activeWeather.uvIndex / 11) * 100))}%`,
														}}
													/>
												</div>
											</div>
											<p className="text-[12px] text-white/75 leading-snug">{uvInfo.advice}</p>
										</div>
									</section>

									<div className="pt-1 pb-2 flex items-center justify-center">
										<span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/55">
											<span
												className={`w-1.5 h-1.5 rounded-full ${
													activeWeather.source === 'live' ? 'bg-emerald-400' : 'bg-amber-300'
												}`}
												aria-hidden="true"
											/>
											{activeWeather.source === 'live' ? 'Weather data · Open-Meteo' : 'Offline forecast preview'}
										</span>
									</div>
								</>
							)}
						</div>
					</main>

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
													isSelected ? 'w-[7px] h-[7px] bg-white' : 'w-[6px] h-[6px] bg-white/40'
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
