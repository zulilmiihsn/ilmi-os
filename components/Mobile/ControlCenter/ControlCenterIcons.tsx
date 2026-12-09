'use client';

import React, { useId } from 'react';

interface IconProps {
	size?: number;
	className?: string;
}

/** Apple SF Symbol: airplane (sleek solid silhouette, pointing right) */
export function AirplaneIcon({ size = 25, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<path d="M21.4 12c0 .72-.52 1.24-1.45 1.38l-5.35.72-3.45 6.45c-.22.41-.6.65-1.08.65h-.82c-.48 0-.82-.45-.68-.92l1.82-6.18-4.74.38-1.58 2.24c-.2.28-.52.43-.86.43h-.62c-.41 0-.69-.4-.55-.79L4.1 12 3.04 7.64c-.14-.39.14-.79.55-.79h.62c.34 0 .66.15.86.43l1.58 2.24 4.74.38-1.82-6.18c-.14-.47.2-.92.68-.92h.82c.48 0 .86.24 1.08.65l3.45 6.45 5.35.72c.93.14 1.45.66 1.45 1.38Z" />
		</svg>
	);
}

/** Apple SF Symbol: airdrop (3 crisp concentric open arcs + center dot) */
export function AirDropIcon({ size = 25, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.9"
			strokeLinecap="round"
			className={className}
		>
			<circle cx="12" cy="12.5" r="1.8" fill="currentColor" stroke="none" />
			<path d="M9.1 15.4a4.1 4.1 0 1 1 5.8 0" />
			<path d="M6.8 17.7a7.35 7.35 0 1 1 10.4 0" />
			<path d="M4.6 19.9a10.45 10.45 0 1 1 14.8 0" />
		</svg>
	);
}

/** Apple SF Symbol: wifi (3 crisp balanced arcs + dot) */
export function WifiIcon({ size = 25, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2.1"
			strokeLinecap="round"
			className={className}
		>
			<path d="M2.6 9.3a13.4 13.4 0 0 1 18.8 0" />
			<path d="M5.7 12.6a9.1 9.1 0 0 1 12.6 0" />
			<path d="M8.8 15.8a4.8 4.8 0 0 1 6.4 0" />
			<circle cx="12" cy="19.1" r="1.45" fill="currentColor" stroke="none" />
		</svg>
	);
}

/** Apple SF Symbol: bluetooth (sleek narrow rune) */
export function BluetoothIcon({ size = 25, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.95"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			<path d="M7.5 7.5 16.5 16.5 12 20.5v-17l4.5 4-9 9" />
		</svg>
	);
}

/** Apple SF Symbol: airplayaudio (concentric audio waves + rounded triangle) */
export function AirPlayAudioIcon({ size = 20, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			className={className}
		>
			<path d="M6.4 16.2a7.5 7.5 0 1 1 11.2 0" />
			<path d="M8.7 14.3a4.6 4.6 0 1 1 6.6 0" />
			<circle cx="12" cy="11.2" r="1.35" fill="currentColor" stroke="none" />
			<path
				d="M11.35 15.65c.35-.42.95-.42 1.3 0l3.35 4.05c.44.53.06 1.3-.65 1.3h-6.7c-.71 0-1.09-.77-.65-1.3l3.35-4.05Z"
				fill="currentColor"
				stroke="none"
			/>
		</svg>
	);
}

/** Apple SF Symbol: play.fill (soft rounded triangle) */
export function PlayFillIcon({ size = 26, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<path d="M7.5 5.1c0-1.15 1.24-1.88 2.25-1.31l10.35 5.9c1.02.58 1.02 2.04 0 2.62l-10.35 5.9c-1.01.57-2.25-.16-2.25-1.31V5.1Z" />
		</svg>
	);
}

/** Apple SF Symbol: pause.fill (soft rounded twin capsules) */
export function PauseFillIcon({ size = 26, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<rect x="6" y="4.5" width="4.4" height="15" rx="1.6" />
			<rect x="13.6" y="4.5" width="4.4" height="15" rx="1.6" />
		</svg>
	);
}

/** Apple SF Symbol: backward.fill (twin rounded triangles) */
export function BackwardFillIcon({ size = 24, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<path d="M11.6 7.35c0-.96-1.05-1.54-1.87-1.04l-6.9 4.25c-.78.48-.78 1.6 0 2.08l6.9 4.25c.82.5 1.87-.08 1.87-1.04V7.35Z" />
			<path d="M21.2 7.35c0-.96-1.05-1.54-1.87-1.04l-6.9 4.25c-.78.48-.78 1.6 0 2.08l6.9 4.25c.82.5 1.87-.08 1.87-1.04V7.35Z" />
		</svg>
	);
}

/** Apple SF Symbol: forward.fill (twin rounded triangles) */
export function ForwardFillIcon({ size = 24, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<path d="M2.8 7.35c0-.96 1.05-1.54 1.87-1.04l6.9 4.25c.78.48.78 1.6 0 2.08l-6.9 4.25c-.82.5-1.87-.08-1.87-1.04V7.35Z" />
			<path d="M12.4 7.35c0-.96 1.05-1.54 1.87-1.04l6.9 4.25c.78.48.78 1.6 0 2.08l-6.9 4.25c-.82.5-1.87-.08-1.87-1.04V7.35Z" />
		</svg>
	);
}

/** Apple SF Symbol: lock.rotation (crisp circular arrow + centered solid padlock) */
export function OrientationLockIcon({ size = 29, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.9"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			{/* Circular rotation arrow */}
			<path d="M20.2 12a8.2 8.2 0 1 1-2.55-5.95L19.4 7.7" />
			<path d="M19.6 4.2v3.6h-3.6" />
			{/* Centered padlock */}
			<path d="M10 11.7v-1.5a2 2 0 0 1 4 0v1.5" strokeWidth="1.75" />
			<rect x="8.6" y="11.5" width="6.8" height="5.3" rx="1.4" fill="currentColor" stroke="none" />
		</svg>
	);
}

/** Apple SF Symbol: bell.fill / bell.slash.fill (solid bell + masked knockout slash) */
export function SilentBellIcon({ muted, size = 25, className }: IconProps & { muted: boolean }) {
	const maskId = useId();
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			{muted && (
				<defs>
					<mask id={maskId}>
						<rect width="24" height="24" fill="white" />
						<line
							x1="3.2"
							y1="3.2"
							x2="20.8"
							y2="20.8"
							stroke="black"
							strokeWidth="4.2"
							strokeLinecap="round"
						/>
					</mask>
				</defs>
			)}
			<g mask={muted ? `url(#${maskId})` : undefined}>
				<path d="M12 3.2c-.6 0-1.1.48-1.1 1.08v.48C7.95 5.26 6 7.75 6 10.75v3.4c0 .8-.34 1.56-.94 2.09l-.58.52c-.46.41-.17 1.19.45 1.19h14.14c.62 0 .91-.78.45-1.19l-.58-.52a2.8 2.8 0 0 1-.94-2.09v-3.4c0-3-1.95-5.49-4.9-5.99v-.48c0-.6-.5-1.08-1.1-1.08Z" />
				<path d="M9.6 19.1a2.45 2.45 0 0 0 4.8 0H9.6Z" />
			</g>
			{muted && (
				<line
					x1="4"
					y1="4"
					x2="20"
					y2="20"
					stroke="currentColor"
					strokeWidth="2.1"
					strokeLinecap="round"
				/>
			)}
		</svg>
	);
}

/** Apple SF Symbol: moon.fill (bold plump crescent moon for Focus) */
export function MoonFillIcon({ size = 20, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<path d="M20.35 14.95A8.2 8.2 0 0 1 9.05 3.65a.65.65 0 0 0-.82-.82A9.35 9.35 0 1 0 21.17 15.77a.65.65 0 0 0-.82-.82Z" />
		</svg>
	);
}

/** Apple SF Symbol: briefcase.fill */
export function BriefcaseFillIcon({ size = 18, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<path
				fillRule="evenodd"
				clipRule="evenodd"
				d="M9 4.5A1.5 1.5 0 0 0 7.5 6v1H5.25A2.25 2.25 0 0 0 3 9.25v8.5A2.25 2.25 0 0 0 5.25 20h13.5A2.25 2.25 0 0 0 21 17.75v-8.5A2.25 2.25 0 0 0 18.75 7H16.5V6A1.5 1.5 0 0 0 15 4.5H9ZM9.25 7V6.25h5.5V7h-5.5Z"
			/>
		</svg>
	);
}

/** Apple SF Symbol: person.fill */
export function PersonFillIcon({ size = 18, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<circle cx="12" cy="7.5" r="3.8" />
			<path d="M4.8 19.2c.45-3.4 3.35-5.7 7.2-5.7s6.75 2.3 7.2 5.7c.08.62-.42 1.15-1.05 1.15H5.85c-.63 0-1.13-.53-1.05-1.15Z" />
		</svg>
	);
}

/** Apple SF Symbol: bed.double.fill */
export function BedFillIcon({ size = 18, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<path d="M3.5 6.5a1 1 0 0 1 1 1v4.8h15V9.5a2.5 2.5 0 0 0-2.5-2.5H12v4.3h-1.5V9.5A2 2 0 0 0 8.5 7.5h-2a2 2 0 0 0-2 2v1.8h-.5V7.5a1 1 0 0 1-.5-1ZM2.5 13.5h19a1 1 0 0 1 1 1v3.8a1 1 0 1 1-2 0v-1.3h-17v1.3a1 1 0 1 1-2 0v-3.8a1 1 0 0 1 1-1Z" />
		</svg>
	);
}

/** Apple SF Symbol: sun.max.fill (crisp disc + 8 rounded pill rays) */
export function SunMaxFillIcon({ size = 25, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<circle cx="12" cy="12" r="4.6" />
			<rect x="11.05" y="2.2" width="1.9" height="3.1" rx="0.95" />
			<rect x="11.05" y="18.7" width="1.9" height="3.1" rx="0.95" />
			<rect x="2.2" y="11.05" width="3.1" height="1.9" rx="0.95" />
			<rect x="18.7" y="11.05" width="3.1" height="1.9" rx="0.95" />
			<rect x="11.05" y="2.2" width="1.9" height="3.1" rx="0.95" transform="rotate(45 12 12)" />
			<rect x="11.05" y="18.7" width="1.9" height="3.1" rx="0.95" transform="rotate(45 12 12)" />
			<rect x="11.05" y="2.2" width="1.9" height="3.1" rx="0.95" transform="rotate(-45 12 12)" />
			<rect x="11.05" y="18.7" width="1.9" height="3.1" rx="0.95" transform="rotate(-45 12 12)" />
		</svg>
	);
}

/** Apple SF Symbol: speaker.wave.*.fill / speaker.slash.fill */
export function SpeakerVolumeIcon({ value, size = 25, className }: IconProps & { value: number }) {
	const maskId = useId();
	const muted = value <= 0;
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			{muted && (
				<defs>
					<mask id={maskId}>
						<rect width="24" height="24" fill="white" />
						<line
							x1="3.5"
							y1="3.5"
							x2="20.5"
							y2="20.5"
							stroke="black"
							strokeWidth="4"
							strokeLinecap="round"
						/>
					</mask>
				</defs>
			)}
			<g mask={muted ? `url(#${maskId})` : undefined}>
				<path d="M11.65 5.45c.55-.46 1.35-.07 1.35.65v11.8c0 .72-.8 1.11-1.35.65l-3.95-3.25H5.2A1.7 1.7 0 0 1 3.5 13.6v-3.2a1.7 1.7 0 0 1 1.7-1.7h2.5l3.95-3.25Z" />
				{!muted && value > 0 && (
					<path
						d="M15.6 9.35a3.7 3.7 0 0 1 0 5.3"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.9"
						strokeLinecap="round"
					/>
				)}
				{!muted && value > 35 && (
					<path
						d="M17.9 7.1a6.9 6.9 0 0 1 0 9.8"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.9"
						strokeLinecap="round"
					/>
				)}
				{!muted && value > 70 && (
					<path
						d="M20.2 4.85a10.1 10.1 0 0 1 0 14.3"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.9"
						strokeLinecap="round"
					/>
				)}
			</g>
			{muted && (
				<line
					x1="4.2"
					y1="4.2"
					x2="19.8"
					y2="19.8"
					stroke="currentColor"
					strokeWidth="2"
					strokeLinecap="round"
				/>
			)}
		</svg>
	);
}

/** Apple SF Symbol: calculator (solid rounded body with crisp cutout screen + button grid) */
export function CalculatorGlyph({ size = 25, className }: IconProps) {
	const maskId = useId();
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<defs>
				<mask id={maskId}>
					<rect width="24" height="24" fill="white" />
					{/* Display readout cutout */}
					<rect x="7" y="5.2" width="10" height="3.2" rx="1.1" fill="black" />
					{/* 3x3 grid + tall equals pill */}
					<circle cx="8.3" cy="11.6" r="1.25" fill="black" />
					<circle cx="12" cy="11.6" r="1.25" fill="black" />
					<circle cx="15.7" cy="11.6" r="1.25" fill="black" />
					<circle cx="8.3" cy="14.9" r="1.25" fill="black" />
					<circle cx="12" cy="14.9" r="1.25" fill="black" />
					<circle cx="8.3" cy="18.2" r="1.25" fill="black" />
					<circle cx="12" cy="18.2" r="1.25" fill="black" />
					<rect x="14.45" y="13.65" width="2.5" height="5.8" rx="1.25" fill="black" />
				</mask>
			</defs>
			<rect x="4.5" y="2.6" width="15" height="18.8" rx="3.4" mask={`url(#${maskId})`} />
		</svg>
	);
}

/** Apple SF Symbol: flashlight.off.fill / flashlight.on.fill */
export function FlashlightGlyph({ active, size = 25, className }: IconProps & { active: boolean }) {
	const maskId = useId();
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<defs>
				<mask id={maskId}>
					<rect width="24" height="24" fill="white" />
					{/* Power button switch cutout */}
					<rect x="10.8" y="12.3" width="2.4" height="4.1" rx="1.2" fill="black" />
					<circle cx="12" cy={active ? 13.4 : 15.2} r="0.7" fill="white" />
				</mask>
			</defs>
			{/* Light rays when ON */}
			{active && (
				<g stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
					<line x1="12" y1="1.8" x2="12" y2="3.5" />
					<line x1="8.3" y1="2.4" x2="9.2" y2="3.9" />
					<line x1="15.7" y1="2.4" x2="14.8" y2="3.9" />
				</g>
			)}
			{/* Top lens bezel */}
			<rect x="7.4" y="5.1" width="9.2" height="2" rx="0.9" />
			{/* Tapered body + barrel with switch cutout */}
			<path
				d="M7.6 8.1h8.8l-1.55 2.45v9.55a1.9 1.9 0 0 1-1.9 1.9h-1.9a1.9 1.9 0 0 1-1.9-1.9v-9.55L7.6 8.1Z"
				mask={`url(#${maskId})`}
			/>
		</svg>
	);
}

/** Apple SF Symbol: battery.50 (sleek thin casing + terminal nub + inner fill) */
export function LowPowerBatteryGlyph({ size = 26, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			className={className}
		>
			<rect
				x="2.4"
				y="6.7"
				width="17.2"
				height="10.6"
				rx="2.9"
				stroke="currentColor"
				strokeWidth="1.65"
			/>
			<rect x="4.6" y="8.9" width="7.2" height="6.2" rx="1.2" fill="currentColor" />
			<path d="M21.1 10.1v3.8c.75-.3 1.2-.95 1.2-1.9s-.45-1.6-1.2-1.9Z" fill="currentColor" />
		</svg>
	);
}

/** Apple SF Symbol: timer (sleek stopwatch with crown, side pusher & hand) */
export function TimerGlyph({ size = 25, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.85"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			<line x1="9.5" y1="2.8" x2="14.5" y2="2.8" />
			<line x1="12" y1="2.8" x2="12" y2="5.4" />
			<line x1="18.3" y1="6.4" x2="19.6" y2="5.1" />
			<circle cx="12" cy="13.4" r="7.7" />
			<path d="M12 13.4 15.6 9.8" strokeWidth="2.1" />
			<circle cx="12" cy="13.4" r="1.15" fill="currentColor" stroke="none" />
		</svg>
	);
}

/** Apple SF Symbol: circle.lefthalf.filled (Dark Mode toggle) */
export function DarkModeGlyph({ size = 24, className }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			className={className}
		>
			<circle cx="12" cy="12" r="8.6" stroke="currentColor" strokeWidth="1.9" />
			<path d="M12 3.4a8.6 8.6 0 0 0 0 17.2V3.4Z" fill="currentColor" />
		</svg>
	);
}

/** Apple SF Symbol: note.text (authentic iOS Notes pad with top header + ruled lines) */
export function NotesGlyph({ size = 25, className }: IconProps) {
	const maskId = useId();
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<defs>
				<mask id={maskId}>
					<rect width="24" height="24" fill="white" />
					{/* Header divider */}
					<rect x="4" y="7.5" width="16" height="1.35" fill="black" />
					{/* Ruled text lines */}
					<rect x="7.4" y="11.2" width="9.2" height="1.45" rx="0.72" fill="black" />
					<rect x="7.4" y="14.2" width="9.2" height="1.45" rx="0.72" fill="black" />
					<rect x="7.4" y="17.2" width="6.2" height="1.45" rx="0.72" fill="black" />
				</mask>
			</defs>
			<rect x="4.5" y="3" width="15" height="18" rx="3.2" mask={`url(#${maskId})`} />
		</svg>
	);
}

/** Apple SF Symbol: photo.fill.on.rectangle.fill (sleek layered Photos glyph) */
export function PhotosGlyph({ size = 25, className }: IconProps) {
	const maskId = useId();
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<defs>
				<mask id={maskId}>
					<rect width="24" height="24" fill="white" />
					<circle cx="11.2" cy="11.2" r="1.5" fill="black" />
					<path
						d="M8.5 18.6 13.1 13.8a1 1 0 0 1 1.44 0l2.16 2.25 1.15-1.15a.9.9 0 0 1 1.28 0L21 16.8v2.7H8.5v-.9Z"
						fill="black"
					/>
				</mask>
			</defs>
			{/* Back layered photo card */}
			<path
				d="M5.6 4.4h10.8a2.2 2.2 0 0 1 2.2 2.2v.6H8.9A3.1 3.1 0 0 0 5.8 10.3v6.5h-.2a2.2 2.2 0 0 1-2.2-2.2V6.6a2.2 2.2 0 0 1 2.2-2.2Z"
				opacity="0.58"
			/>
			{/* Front solid photo frame */}
			<rect x="7.2" y="8.2" width="13.4" height="11.4" rx="2.5" mask={`url(#${maskId})`} />
		</svg>
	);
}

/** Apple SF Symbol: camera.fill (solid camera body with crisp circular lens cutout) */
export function CameraGlyph({ size = 25, className }: IconProps) {
	const maskId = useId();
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="currentColor"
			className={className}
		>
			<defs>
				<mask id={maskId}>
					<rect width="24" height="24" fill="white" />
					{/* Outer lens ring cutout */}
					<circle cx="12" cy="13.1" r="4.1" fill="black" />
					{/* Inner lens glass dot */}
					<circle cx="12" cy="13.1" r="2.35" fill="white" />
					{/* Flash dot */}
					<circle cx="17.8" cy="9.6" r="0.85" fill="black" />
				</mask>
			</defs>
			<path
				d="M9.35 4.8h5.3c.65 0 1.22.38 1.48.97l.67 1.43h2.1A2.7 2.7 0 0 1 21.6 9.9v7.5a2.7 2.7 0 0 1-2.7 2.7H5.1a2.7 2.7 0 0 1-2.7-2.7V9.9a2.7 2.7 0 0 1 2.7-2.7h2.1l.67-1.43c.26-.59.83-.97 1.48-.97Z"
				mask={`url(#${maskId})`}
			/>
		</svg>
	);
}

/** Apple SF Symbol: arrow.up.left.and.arrow.down.right / arrow.down.right.and.arrow.up.left */
export function FullscreenGlyph({
	size = 24,
	active = false,
	className,
}: IconProps & { active?: boolean }) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2.1"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			{active ? (
				<>
					<path d="M9.5 4.5v5h-5" />
					<path d="M4.5 4.5 9.5 9.5" />
					<path d="M14.5 19.5v-5h5" />
					<path d="M19.5 19.5 14.5 14.5" />
				</>
			) : (
				<>
					<path d="M4.5 9.5v-5h5" />
					<path d="M4.5 4.5 10 10" />
					<path d="M19.5 14.5v5h-5" />
					<path d="M19.5 19.5 14 14" />
				</>
			)}
		</svg>
	);
}

/** Apple SF Symbol: arrow.down.app / checkmark.circle (PWA install tile) */
export function InstallAppGlyph({
	size = 24,
	installed = false,
	className,
}: IconProps & { installed?: boolean }) {
	return (
		<svg
			aria-hidden="true"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			<rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
			{installed ? (
				<path d="M8.5 12.4 10.9 14.8 15.8 9.6" />
			) : (
				<>
					<path d="M12 7.5v7.8" />
					<path d="M8.8 12.2 12 15.5l3.2-3.3" />
				</>
			)}
		</svg>
	);
}
