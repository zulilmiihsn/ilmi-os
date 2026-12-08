'use client';

import { Navigation, Plus, Search, Trash2, X } from 'lucide-react';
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

export interface WeatherCityDrawerProps {
	cities: SavedCity[];
	weatherMap: Record<string, CityWeather>;
	unit: TempUnit;
	searchQuery: string;
	onSearchQueryChange: (query: string) => void;
	onClearSearch: () => void;
	searchResults: GeocodingResult[];
	searching: boolean;
	showSearchDropdown: boolean;
	locatingGps: boolean;
	editingCities: boolean;
	onToggleEditingCities: () => void;
	onUseMyLocation: () => void;
	onToggleUnit: () => void;
	onSelectCity: (cityId: string) => void;
	onAddCity: (result: GeocodingResult) => void;
	onRemoveCity: (cityId: string) => void;
	onClose: () => void;
}

export function WeatherCityDrawer({
	cities,
	weatherMap,
	unit,
	searchQuery,
	onSearchQueryChange,
	onClearSearch,
	searchResults,
	searching,
	showSearchDropdown,
	locatingGps,
	editingCities,
	onToggleEditingCities,
	onUseMyLocation,
	onToggleUnit,
	onSelectCity,
	onAddCity,
	onRemoveCity,
	onClose,
}: WeatherCityDrawerProps) {
	return (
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
							onClick={onUseMyLocation}
							disabled={locatingGps}
							aria-label="Use current location"
							className="ios-glass-circle-dark w-8 h-8 rounded-full inline-flex items-center justify-center text-white active:scale-95 transition-all disabled:opacity-50"
						>
							<Navigation className="w-3.5 h-3.5" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={onToggleUnit}
							aria-label="Toggle temperature unit"
							className="ios-glass-circle-dark w-8 h-8 rounded-full text-[12px] font-semibold text-white active:scale-95 transition-all"
						>
							°{unit}
						</button>
						{cities.length > 1 && (
							<button
								type="button"
								onClick={onToggleEditingCities}
								className={`ios-glass-pill-dark px-2.5 h-8 rounded-full text-[13px] font-medium active:scale-95 transition-all ${
									editingCities ? 'text-ios-blue' : 'text-white'
								}`}
							>
								{editingCities ? 'OK' : 'Edit'}
							</button>
						)}
						<button
							type="button"
							onClick={onClose}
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
						onChange={event => onSearchQueryChange(event.target.value)}
						onKeyDown={event => {
							if (event.key === 'Escape') {
								onClearSearch();
							}
						}}
						placeholder="Search for a city..."
						aria-label="Search for a city"
						className="w-full h-9 pl-9 pr-8 rounded-[10px] bg-[#767680]/28 text-[16px] text-white placeholder:text-[#8e8e93] outline-none appearance-none [&::-webkit-search-cancel-button]:hidden transition-colors"
					/>
					{searchQuery && (
						<button
							type="button"
							onClick={onClearSearch}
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
							<div className="px-3 py-2.5 text-xs text-white/65">No matching cities found.</div>
						)}
						{searchResults.map(result => (
							<button
								key={result.id}
								type="button"
								onClick={() => onAddCity(result)}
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
									onClick={() => onSelectCity(city.id)}
									className="w-full text-left px-4 py-3.5 flex flex-col justify-between min-h-[104px] active:opacity-85 transition-opacity"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0">
											<div className="flex items-center gap-1.5 text-[19px] font-semibold tracking-tight leading-tight truncate">
												{city.id === 'my-location' && (
													<Navigation
														className="w-3.5 h-3.5 shrink-0 fill-current"
														aria-hidden="true"
													/>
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
											H:{formatTemp(cityWeather.highC, unit)}°&nbsp;&nbsp;L:
											{formatTemp(cityWeather.lowC, unit)}°
										</span>
									</div>
								</button>
								{editingCities && canDelete && (
									<button
										type="button"
										onClick={() => onRemoveCity(city.id)}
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
	);
}
