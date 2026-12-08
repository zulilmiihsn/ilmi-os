'use client';

import { useMemo, useRef } from 'react';
import {
	Cloud,
	CloudLightning,
	CloudRain,
	CloudSnow,
	Droplets,
	Moon,
	Sun,
	Thermometer,
	Wind,
} from 'lucide-react';
import {
	computeTempBarGeometry,
	formatTemp,
	getFeelsLikeNote,
	getHumidityNote,
	getUvLevel,
	getWindLabel,
	mapWmoCode,
	type CityWeather,
	type SavedCity,
	type TempUnit,
	type WeatherIconKind,
	type WmoWeatherInfo,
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

export interface WeatherForecastDetailProps {
	cities: SavedCity[];
	activeCity: SavedCity | null;
	activeWeather: CityWeather | null;
	activeWmo: WmoWeatherInfo;
	unit: TempUnit;
	storageCorrupted: boolean;
	saveFailed: boolean;
	gpsError: string | null;
	onDismissGpsError: () => void;
	onSelectCity: (cityId: string) => void;
	onRestoreDefaults: () => void;
}

export function WeatherForecastDetail({
	cities,
	activeCity,
	activeWeather,
	activeWmo,
	unit,
	storageCorrupted,
	saveFailed,
	gpsError,
	onDismissGpsError,
	onSelectCity,
	onRestoreDefaults,
}: WeatherForecastDetailProps) {
	const touchStartRef = useRef<{ x: number; y: number } | null>(null);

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

	const uvInfo = activeWeather ? getUvLevel(activeWeather.uvIndex) : getUvLevel(0);

	return (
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
				if (nextCity) onSelectCity(nextCity.id);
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
									: 'Could not save weather changes. Browser storage may be unavailable.'}
						</span>
						{gpsError && (
							<button
								type="button"
								onClick={onDismissGpsError}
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
							onClick={onRestoreDefaults}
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

							<p className="mt-1.5 text-[17px] font-medium text-white/92">{activeWmo.label}</p>
							<p className="mt-0.5 text-[15px] font-medium text-white/88 tabular-nums">
								H:{formatTemp(activeWeather.highC, unit)}°&nbsp;&nbsp;L:
								{formatTemp(activeWeather.lowC, unit)}°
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
													{item.precipProbability >= 20 ? `${item.precipProbability}%` : ''}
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

									const bgSizePercent = bar.widthPercent > 0 ? (100 / bar.widthPercent) * 100 : 100;
									const bgPosPercent =
										bar.widthPercent >= 100
											? 0
											: Math.max(
													0,
													Math.min(100, (bar.leftPercent / (100 - bar.widthPercent)) * 100)
												);

									return (
										<div key={day.dateIso} className="py-2.5 flex items-center gap-3 text-[14px]">
											<span className="w-12 shrink-0 font-medium text-white">{day.dayLabel}</span>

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
						<section aria-label="Current weather metrics" className="grid grid-cols-2 gap-3">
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
										<span className="text-[14px] font-medium text-white/90">{uvInfo.label}</span>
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
								{activeWeather.source === 'live'
									? 'Weather data · Open-Meteo'
									: 'Offline forecast preview'}
							</span>
						</div>
					</>
				)}
			</div>
		</main>
	);
}
