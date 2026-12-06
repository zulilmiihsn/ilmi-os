'use client';

import { useMemo, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { describeCompassArc, shortestAngleDelta } from './compassMath';

const DIAL_SIZE = 290;
const DIAL_CENTER = DIAL_SIZE / 2;
const TICK_OUTER_R = 110;
const DEGREE_LABEL_R = 128;
const CARDINAL_LABEL_R = 75;
const LOCK_ARC_R = 101;

interface DialTick {
	deg: number;
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	strokeWidth: number;
	opacity: number;
}

interface DialLabel {
	deg: number;
	text: string;
	x: number;
	y: number;
}

// Precompute 180 dial ticks (every 2°) once at module load for smooth 60fps rotation.
const COMPASS_TICKS: readonly DialTick[] = Array.from({ length: 180 }, (_, index) => {
	const deg = index * 2;
	const isMajor = deg % 30 === 0;
	const isMedium = !isMajor && deg % 10 === 0;
	const length = isMajor ? 16 : isMedium ? 11 : 8;
	const rad = ((deg - 90) * Math.PI) / 180;
	const cos = Math.cos(rad);
	const sin = Math.sin(rad);
	const innerR = TICK_OUTER_R - length;

	return {
		deg,
		x1: DIAL_CENTER + innerR * cos,
		y1: DIAL_CENTER + innerR * sin,
		x2: DIAL_CENTER + TICK_OUTER_R * cos,
		y2: DIAL_CENTER + TICK_OUTER_R * sin,
		strokeWidth: isMajor ? 1.65 : isMedium ? 1.15 : 0.85,
		opacity: isMajor ? 0.96 : isMedium ? 0.65 : 0.34,
	};
});

const DEGREE_LABELS: readonly DialLabel[] = Array.from({ length: 12 }, (_, index) => {
	const deg = index * 30;
	const rad = ((deg - 90) * Math.PI) / 180;
	return {
		deg,
		text: String(deg),
		x: DIAL_CENTER + DEGREE_LABEL_R * Math.cos(rad),
		y: DIAL_CENTER + DEGREE_LABEL_R * Math.sin(rad),
	};
});

const CARDINAL_LABELS: readonly DialLabel[] = [
	{ deg: 0, text: 'N' },
	{ deg: 90, text: 'E' },
	{ deg: 180, text: 'S' },
	{ deg: 270, text: 'W' },
].map(entry => {
	const rad = ((entry.deg - 90) * Math.PI) / 180;
	return {
		deg: entry.deg,
		text: entry.text,
		x: DIAL_CENTER + CARDINAL_LABEL_R * Math.cos(rad),
		y: DIAL_CENTER + CARDINAL_LABEL_R * Math.sin(rad),
	};
});

export interface CompassDialProps {
	dialRef: RefObject<HTMLDivElement>;
	heading: number;
	displayHeading: number;
	cardinal: string;
	lockedHeading: number | null;
	crosshairOffsetX: number;
	crosshairOffsetY: number;
	isCrosshairCentered: boolean;
	onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
	onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
	onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
	onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

export function CompassDial({
	dialRef,
	heading,
	displayHeading,
	cardinal,
	lockedHeading,
	crosshairOffsetX,
	crosshairOffsetY,
	isCrosshairCentered,
	onPointerDown,
	onPointerMove,
	onPointerUp,
	onKeyDown,
}: CompassDialProps) {
	const lockArcPath = useMemo(() => {
		if (lockedHeading === null) {
			return '';
		}
		const delta = shortestAngleDelta(lockedHeading, heading);
		return describeCompassArc(DIAL_CENTER, DIAL_CENTER, LOCK_ARC_R, lockedHeading, delta);
	}, [lockedHeading, heading]);

	const lockedMarkerCoords = useMemo(() => {
		if (lockedHeading === null) {
			return null;
		}
		const rad = ((lockedHeading - 90) * Math.PI) / 180;
		const cos = Math.cos(rad);
		const sin = Math.sin(rad);
		return {
			x1: DIAL_CENTER + (TICK_OUTER_R - 18) * cos,
			y1: DIAL_CENTER + (TICK_OUTER_R - 18) * sin,
			x2: DIAL_CENTER + (TICK_OUTER_R + 3) * cos,
			y2: DIAL_CENTER + (TICK_OUTER_R + 3) * sin,
		};
	}, [lockedHeading]);

	return (
		<div
			ref={dialRef}
			role="slider"
			tabIndex={0}
			aria-label="Compass dial"
			aria-valuemin={0}
			aria-valuemax={359}
			aria-valuenow={displayHeading}
			aria-valuetext={`${displayHeading} degrees ${cardinal}${lockedHeading !== null ? `, locked at ${lockedHeading} degrees` : ''}`}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerUp}
			onPointerCancel={onPointerUp}
			onKeyDown={onKeyDown}
			className="relative flex items-center justify-center touch-none cursor-grab active:cursor-grabbing rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60"
		>
			<svg
				viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
				width={DIAL_SIZE}
				height={DIAL_SIZE}
				className="w-[min(290px,80vw,46vh)] h-[min(290px,80vw,46vh)] overflow-visible"
				aria-hidden="true"
			>
				{/* Subtle inner dark center disc */}
				<circle
					cx={DIAL_CENTER}
					cy={DIAL_CENTER}
					r={46}
					fill="rgba(255, 255, 255, 0.065)"
					stroke="rgba(255, 255, 255, 0.1)"
					strokeWidth={0.75}
				/>

				{/* Rotating Compass Dial Group */}
				<g transform={`rotate(${-heading} ${DIAL_CENTER} ${DIAL_CENTER})`}>
					{/* Locked-bearing translucent red deviation arc */}
					{lockArcPath && (
						<path
							d={lockArcPath}
							fill="none"
							stroke="#ff3b30"
							strokeOpacity={0.44}
							strokeWidth={18}
							strokeLinecap="butt"
						/>
					)}

					{/* 180 precision radial ticks */}
					{COMPASS_TICKS.map(tick => (
						<line
							key={tick.deg}
							x1={tick.x1}
							y1={tick.y1}
							x2={tick.x2}
							y2={tick.y2}
							stroke="#ffffff"
							strokeWidth={tick.strokeWidth}
							strokeOpacity={tick.opacity}
						/>
					))}

					{/* Locked bearing bright red index line */}
					{lockedMarkerCoords && (
						<line
							x1={lockedMarkerCoords.x1}
							y1={lockedMarkerCoords.y1}
							x2={lockedMarkerCoords.x2}
							y2={lockedMarkerCoords.y2}
							stroke="#ff3b30"
							strokeWidth={2.2}
							strokeLinecap="round"
						/>
					)}

					{/* Prominent Apple Red North Triangle at 0° */}
					<polygon
						points={`${DIAL_CENTER},${DIAL_CENTER - TICK_OUTER_R - 8.5} ${DIAL_CENTER - 4.8},${DIAL_CENTER - TICK_OUTER_R - 1} ${DIAL_CENTER + 4.8},${DIAL_CENTER - TICK_OUTER_R - 1}`}
						fill="#ff3b30"
					/>

					{/* Degree numerals every 30°, kept upright as dial rotates */}
					{DEGREE_LABELS.map(label => (
						<text
							key={label.deg}
							x={label.x}
							y={label.y}
							fill="rgba(255, 255, 255, 0.85)"
							fontSize={13.5}
							fontWeight={400}
							textAnchor="middle"
							dominantBaseline="central"
							transform={`rotate(${heading} ${label.x} ${label.y})`}
							style={{ fontVariantNumeric: 'tabular-nums' }}
						>
							{label.text}
						</text>
					))}

					{/* Crisp white cardinal directions N / E / S / W inside ring */}
					{CARDINAL_LABELS.map(card => (
						<text
							key={card.text}
							x={card.x}
							y={card.y}
							fill="#ffffff"
							fontSize={25}
							fontWeight={500}
							textAnchor="middle"
							dominantBaseline="central"
							transform={`rotate(${heading} ${card.x} ${card.y})`}
						>
							{card.text}
						</text>
					))}
				</g>

				{/* Fixed 12 o'clock white vertical index hairline */}
				<line
					x1={DIAL_CENTER}
					y1={-16}
					x2={DIAL_CENTER}
					y2={3}
					stroke="#ffffff"
					strokeWidth={2.6}
					strokeLinecap="round"
				/>

				{/* Fixed outer concentric center crosshair */}
				<g aria-hidden="true">
					<circle
						cx={DIAL_CENTER}
						cy={DIAL_CENTER}
						r={16}
						fill="none"
						stroke="rgba(255, 255, 255, 0.14)"
						strokeWidth={0.75}
					/>
					<line
						x1={DIAL_CENTER - 16}
						y1={DIAL_CENTER}
						x2={DIAL_CENTER + 16}
						y2={DIAL_CENTER}
						stroke="rgba(255, 255, 255, 0.42)"
						strokeWidth={1}
					/>
					<line
						x1={DIAL_CENTER}
						y1={DIAL_CENTER - 16}
						x2={DIAL_CENTER}
						y2={DIAL_CENTER + 16}
						stroke="rgba(255, 255, 255, 0.42)"
						strokeWidth={1}
					/>
				</g>

				{/* Subtle floating inner alignment crosshair */}
				<g
					transform={`translate(${crosshairOffsetX.toFixed(2)} ${crosshairOffsetY.toFixed(2)})`}
					aria-hidden="true"
				>
					<circle
						cx={DIAL_CENTER}
						cy={DIAL_CENTER}
						r={10.5}
						fill="rgba(255, 255, 255, 0.04)"
						stroke={
							isCrosshairCentered
								? 'rgba(255, 255, 255, 0.28)'
								: 'rgba(255, 255, 255, 0.22)'
						}
						strokeWidth={0.75}
					/>
					<line
						x1={DIAL_CENTER - 10.5}
						y1={DIAL_CENTER}
						x2={DIAL_CENTER + 10.5}
						y2={DIAL_CENTER}
						stroke={
							isCrosshairCentered
								? 'rgba(255, 255, 255, 0.88)'
								: 'rgba(255, 255, 255, 0.72)'
						}
						strokeWidth={1.1}
					/>
					<line
						x1={DIAL_CENTER}
						y1={DIAL_CENTER - 10.5}
						x2={DIAL_CENTER}
						y2={DIAL_CENTER + 10.5}
						stroke={
							isCrosshairCentered
								? 'rgba(255, 255, 255, 0.88)'
								: 'rgba(255, 255, 255, 0.72)'
						}
						strokeWidth={1.1}
					/>
				</g>
			</svg>
		</div>
	);
}
