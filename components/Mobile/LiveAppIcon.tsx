'use client';

import { useState, useEffect, useRef, memo } from 'react';

export const LiveCalendarIcon = memo(function LiveCalendarIcon({
	className,
	size = 'default',
}: {
	className: string;
	size?: 'default' | 'compact';
}) {
	const [now, setNow] = useState<Date | null>(null);

	useEffect(() => {
		setNow(new Date());
		const timer = setInterval(() => setNow(new Date()), 60000);
		return () => clearInterval(timer);
	}, []);

	const weekday = now ? now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase() : 'WED';
	const day = now ? String(now.getDate()) : '1';
	const isCompact = size === 'compact';

	return (
		<div
			aria-hidden="true"
			className={`${className} bg-white flex flex-col items-center justify-center shadow-lg border border-black/5 select-none`}
		>
			<span
				style={{ fontSize: isCompact ? '8.5px' : '10px' }}
				className="mb-0.5 font-bold tracking-wider text-[#ff3b30] leading-none"
			>
				{weekday}
			</span>
			<span
				style={{ fontSize: isCompact ? '21px' : '28px' }}
				className="font-light text-[#1c1c1e] leading-none tabular-nums"
			>
				{day}
			</span>
		</div>
	);
});

export const LiveClockIcon = memo(function LiveClockIcon({ className }: { className: string }) {
	const hourRef = useRef<SVGLineElement>(null);
	const minRef = useRef<SVGLineElement>(null);
	const secRef = useRef<SVGLineElement>(null);

	useEffect(() => {
		let lastHourDeg = -1;
		let lastMinDeg = -1;
		let lastSecDeg = -1;
		const updateHands = () => {
			if (typeof document !== 'undefined' && document.hidden) return;
			const now = new Date();
			const hours = now.getHours() % 12;
			const minutes = now.getMinutes();
			const seconds = now.getSeconds();
			const hourDeg = Math.round((hours * 30 + minutes * 0.5) * 2) / 2;
			const minDeg = Math.round((minutes * 6 + seconds * 0.1) * 2) / 2;
			const secDeg = seconds * 6;
			if (hourDeg !== lastHourDeg) {
				lastHourDeg = hourDeg;
				hourRef.current?.setAttribute('transform', `rotate(${hourDeg} 50 50)`);
			}
			if (minDeg !== lastMinDeg) {
				lastMinDeg = minDeg;
				minRef.current?.setAttribute('transform', `rotate(${minDeg} 50 50)`);
			}
			if (secDeg !== lastSecDeg) {
				lastSecDeg = secDeg;
				secRef.current?.setAttribute('transform', `rotate(${secDeg} 50 50)`);
			}
		};
		updateHands();
		const timer = setInterval(updateHands, 1000);
		document.addEventListener('visibilitychange', updateHands);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', updateHands);
		};
	}, []);

	return (
		<div
			aria-hidden="true"
			className={`${className} bg-[#1c1c1e] p-[5%] flex items-center justify-center shadow-lg select-none`}
		>
			<svg viewBox="0 0 100 100" className="w-full h-full">
				<circle cx="50" cy="50" r="46" fill="#ffffff" />
				{Array.from({ length: 12 }).map((_, i) => {
					const angle = i * 30;
					const major = i % 3 === 0;
					return (
						<line
							key={i}
							x1="50"
							y1={major ? '10' : '11.5'}
							x2="50"
							y2={major ? '17' : '15.5'}
							stroke="#1c1c1e"
							strokeWidth={major ? '2.6' : '1.6'}
							strokeLinecap="round"
							transform={`rotate(${angle} 50 50)`}
						/>
					);
				})}
				{/* Hour hand */}
				<line
					ref={hourRef}
					x1="50"
					y1="50"
					x2="50"
					y2="27"
					stroke="#1c1c1e"
					strokeWidth="4.2"
					strokeLinecap="round"
					transform="rotate(305 50 50)"
				/>
				{/* Minute hand */}
				<line
					ref={minRef}
					x1="50"
					y1="50"
					x2="50"
					y2="17"
					stroke="#1c1c1e"
					strokeWidth="3"
					strokeLinecap="round"
					transform="rotate(60 50 50)"
				/>
				{/* Second hand */}
				<line
					ref={secRef}
					x1="50"
					y1="57"
					x2="50"
					y2="13"
					stroke="#ff9f0a"
					strokeWidth="1.6"
					strokeLinecap="round"
					transform="rotate(180 50 50)"
				/>
				<circle cx="50" cy="50" r="3" fill="#ff9f0a" />
				<circle cx="50" cy="50" r="1.2" fill="#ffffff" />
			</svg>
		</div>
	);
});
