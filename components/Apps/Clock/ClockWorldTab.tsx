'use client';

import { memo } from 'react';
import { Minus } from 'lucide-react';
import type { CityTimeData } from './clockUtils';

const DIAL_TICKS = Array.from({ length: 12 }, (_, i) => i);

function AnalogClockFace({
	hours,
	minutes,
	seconds,
}: {
	hours: number;
	minutes: number;
	seconds: number;
}) {
	const isDaytime = hours >= 6 && hours < 18;
	const faceFill = isDaytime ? '#ffffff' : '#1c1c1e';
	const bezelStroke = isDaytime ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.16)';
	const handColor = isDaytime ? '#1d1d1f' : '#f5f5f7';
	const minorTickColor = isDaytime ? 'rgba(29, 29, 31, 0.35)' : 'rgba(245, 245, 247, 0.35)';

	const secondAngle = seconds * 6;
	const minuteAngle = minutes * 6 + seconds * 0.1;
	const hourAngle = (hours % 12) * 30 + minutes * 0.5;

	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 44 44"
			className="hidden @xl:block w-11 h-11 shrink-0 mr-3.5"
		>
			<circle cx="22" cy="22" r="20.5" fill={faceFill} stroke={bezelStroke} strokeWidth="1.25" />
			{DIAL_TICKS.map(i => {
				const isMajor = i % 3 === 0;
				return (
					<line
						key={i}
						x1="22"
						y1="4.5"
						x2="22"
						y2={isMajor ? '8' : '6.8'}
						stroke={isMajor ? handColor : minorTickColor}
						strokeWidth={isMajor ? '1.4' : '1'}
						strokeLinecap="round"
						transform={`rotate(${i * 30} 22 22)`}
					/>
				);
			})}
			<line
				x1="22"
				y1="22"
				x2="22"
				y2="12.5"
				stroke={handColor}
				strokeWidth="2.1"
				strokeLinecap="round"
				transform={`rotate(${hourAngle} 22 22)`}
			/>
			<line
				x1="22"
				y1="22"
				x2="22"
				y2="8.5"
				stroke={handColor}
				strokeWidth="1.5"
				strokeLinecap="round"
				transform={`rotate(${minuteAngle} 22 22)`}
			/>
			<line
				x1="22"
				y1="26"
				x2="22"
				y2="7.5"
				stroke="#ff9f0a"
				strokeWidth="1"
				strokeLinecap="round"
				transform={`rotate(${secondAngle} 22 22)`}
			/>
			<circle cx="22" cy="22" r="2" fill="#ff9f0a" />
			<circle cx="22" cy="22" r="0.8" fill={faceFill} />
		</svg>
	);
}

interface ClockWorldTabProps {
	cityTimes: CityTimeData[];
	theme: {
		text: string;
		textSecondary: string;
		border: string;
		activeItem: string;
	};
	isEditingCities?: boolean;
	onRemoveCity?: (city: string) => void;
}

function ClockWorldTab({ cityTimes, theme, isEditingCities, onRemoveCity }: ClockWorldTabProps) {
	if (cityTimes.length === 0) {
		return (
			<div className="h-full flex flex-col items-center justify-center gap-1 px-6 text-center">
				<p className={`${theme.text} text-lg font-medium`}>No Cities</p>
				<p className={`${theme.textSecondary} text-sm`}>Tap + to add a city</p>
			</div>
		);
	}
	return (
		<div
			key="world"
			className="h-full pt-1 pb-4 @xl:h-auto @xl:max-w-[980px] @xl:mx-auto @xl:p-6"
		>
			<div className="bg-black border-t border-white/12 @xl:bg-transparent @xl:border-0 @xl:grid @xl:grid-cols-2 @4xl:grid-cols-3 @xl:gap-4 @xl:content-start">
				{cityTimes.map(city => (
					<div
						key={city.city}
						className={`px-4 py-4 bg-black border-b border-white/12 ${theme.activeItem} @xl:px-4 @xl:py-4 @xl:rounded-2xl @xl:border @xl:border-black/8 dark:@xl:border-white/10 @xl:bg-[#f5f5f7] dark:@xl:bg-white/[0.04] transition-colors`}
					>
						<div className="flex items-center justify-between">
							{isEditingCities && (
								<button
									type="button"
									onClick={() => onRemoveCity?.(city.city)}
									aria-label={`Remove ${city.city}`}
									className="relative w-7 h-7 rounded-full bg-ios-red text-white flex items-center justify-center mr-3 shrink-0 active:scale-90 transition-transform after:absolute after:-inset-2 after:content-['']"
								>
									<Minus aria-hidden="true" size={14} />
								</button>
							)}
							<AnalogClockFace hours={city.hours} minutes={city.minutes} seconds={city.seconds} />
							<div className="flex-1 min-w-0">
								<div
									className={`${theme.text} text-xl @xl:text-[15px] font-medium mb-1 @xl:mb-0.5 truncate`}
								>
									{city.city}
								</div>
								<div className={`${theme.textSecondary} text-sm @xl:text-xs font-normal truncate`}>
									{city.dayLabel}, {city.hourDiffString}
								</div>
							</div>
							<div
								className={`${theme.text} text-3xl sm:text-4xl @xl:text-[22px] font-light tabular-nums ml-4 @xl:ml-3 shrink-0`}
							>
								{city.time}
							</div>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}

export default memo(ClockWorldTab);
