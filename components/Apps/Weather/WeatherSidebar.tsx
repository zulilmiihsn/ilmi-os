'use client';

import { Navigation, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
	formatTemp,
	generateFallbackWeather,
	getSkyGradient,
	mapWmoCode,
	type CityWeather,
	type GeocodingResult,
	type SavedCity,
	type TempUnit,
} from './weatherData';

export interface WeatherSidebarProps {
	cities: SavedCity[];
	activeCityId: string | null;
	weatherMap: Record<string, CityWeather>;
	unit: TempUnit;
	searchQuery: string;
	onSearchQueryChange: (query: string) => void;
	onClearSearch: () => void;
	searchResults: GeocodingResult[];
	searching: boolean;
	searchOffline: boolean;
	showSearchDropdown: boolean;
	locatingGps: boolean;
	isRefreshingActive: boolean;
	onUseMyLocation: () => void;
	onToggleUnit: () => void;
	onRefresh: () => void;
	onSelectCity: (cityId: string) => void;
	onAddCity: (result: GeocodingResult) => void;
	onRemoveCity: (cityId: string) => void;
}

export function WeatherSidebar({
	cities,
	activeCityId,
	weatherMap,
	unit,
	searchQuery,
	onSearchQueryChange,
	onClearSearch,
	searchResults,
	searching,
	searchOffline,
	showSearchDropdown,
	locatingGps,
	isRefreshingActive,
	onUseMyLocation,
	onToggleUnit,
	onRefresh,
	onSelectCity,
	onAddCity,
	onRemoveCity,
}: WeatherSidebarProps) {
	return (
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
							onChange={event => onSearchQueryChange(event.target.value)}
							onKeyDown={event => {
								if (event.key === 'Escape') {
									onClearSearch();
								}
							}}
							placeholder="Search city..."
							aria-label="Search for a city"
							className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-white/12 text-[13px] text-white placeholder:text-white/55 border border-white/10 focus:outline-none focus:bg-white/18 focus:border-white/30 transition-colors"
						/>
					</div>
					<button
						type="button"
						onClick={onUseMyLocation}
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
						onClick={onToggleUnit}
						aria-label="Toggle temperature unit"
						title={`Switch to °${unit === 'C' ? 'F' : 'C'}`}
						className="w-8 h-8 shrink-0 rounded-lg bg-white/10 hover:bg-white/18 active:scale-[0.96] border border-white/10 flex items-center justify-center text-[11px] font-semibold text-white/90 transition-all"
					>
						°{unit}
					</button>
					<button
						type="button"
						onClick={onRefresh}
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
									onClick={() => onAddCity(result)}
									className="w-full text-left px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.98] border border-white/10 transition-all flex items-center justify-between gap-2"
								>
									<div className="min-w-0">
										<div className="text-[13px] font-medium text-white truncate">{result.name}</div>
										<div className="text-[11px] text-white/65 truncate">
											{[result.region, result.country].filter(Boolean).join(', ')}
										</div>
									</div>
									<span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-white/80">
										{alreadySaved ? 'Saved' : <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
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
						const isSelected = activeCityId === city.id;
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
									onClick={() => onSelectCity(city.id)}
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
											H:{formatTemp(cityWeather.highC, unit)}° L:
											{formatTemp(cityWeather.lowC, unit)}°
										</span>
									</div>
								</button>

								{canDelete && (
									<button
										type="button"
										onClick={() => onRemoveCity(city.id)}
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
	);
}
