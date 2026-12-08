'use client';

import { memo, useId } from 'react';

function LaunchpadIconSvgBase() {
	const bgGradientId = useId();

	return (
		<svg
			viewBox="0 0 64 64"
			aria-hidden="true"
			className="w-full h-full p-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)]"
		>
			<defs>
				<linearGradient id={bgGradientId} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="#f5f7fa" stopOpacity="0.96" />
					<stop offset="100%" stopColor="#d6dce6" stopOpacity="0.92" />
				</linearGradient>
			</defs>
			<rect
				x="4"
				y="4"
				width="56"
				height="56"
				rx="14"
				fill={`url(#${bgGradientId})`}
				stroke="rgba(255,255,255,0.65)"
				strokeWidth="1.5"
			/>
			{/* Row 1 */}
			<rect x="13" y="13" width="10.5" height="10.5" rx="3" fill="#ff5f57" />
			<rect x="26.75" y="13" width="10.5" height="10.5" rx="3" fill="#ff9f0a" />
			<rect x="40.5" y="13" width="10.5" height="10.5" rx="3" fill="#ffd60a" />
			{/* Row 2 */}
			<rect x="13" y="26.75" width="10.5" height="10.5" rx="3" fill="#34c759" />
			<rect x="26.75" y="26.75" width="10.5" height="10.5" rx="3" fill="#32ade6" />
			<rect x="40.5" y="26.75" width="10.5" height="10.5" rx="3" fill="#007aff" />
			{/* Row 3 */}
			<rect x="13" y="40.5" width="10.5" height="10.5" rx="3" fill="#5e5ce6" />
			<rect x="26.75" y="40.5" width="10.5" height="10.5" rx="3" fill="#ff375f" />
			<rect x="40.5" y="40.5" width="10.5" height="10.5" rx="3" fill="#8e8e93" />
		</svg>
	);
}

function TrashIconSvgBase({ full }: { full: boolean }) {
	const uid = useId();
	const bodyGradientId = `${uid}-body`;
	const rimGradientId = `${uid}-rim`;
	const innerGradientId = `${uid}-inner`;

	return (
		<svg
			viewBox="0 0 64 64"
			aria-hidden="true"
			className="w-full h-full p-1 drop-shadow-[0_3px_6px_rgba(0,0,0,0.28)]"
		>
			<defs>
				<linearGradient id={bodyGradientId} x1="0" y1="0" x2="1" y2="0">
					<stop offset="0%" stopColor="#d8dee8" stopOpacity="0.88" />
					<stop offset="35%" stopColor="#f5f7fb" stopOpacity="0.92" />
					<stop offset="70%" stopColor="#cfd6e2" stopOpacity="0.86" />
					<stop offset="100%" stopColor="#aab3c2" stopOpacity="0.9" />
				</linearGradient>
				<linearGradient id={rimGradientId} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
					<stop offset="100%" stopColor="#bcc5d4" stopOpacity="0.92" />
				</linearGradient>
				<linearGradient id={innerGradientId} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stopColor="#6f7887" stopOpacity="0.72" />
					<stop offset="100%" stopColor="#9aa3b2" stopOpacity="0.45" />
				</linearGradient>
			</defs>
			{/* Base shadow */}
			<ellipse cx="32" cy="56" rx="16" ry="3.2" fill="rgba(0,0,0,0.18)" />
			{/* Tapered translucent mesh bin body */}
			<path
				d="M15 15 L49 15 L45 53 C44.7 55.6 39 57.5 32 57.5 C25 57.5 19.3 55.6 19 53 Z"
				fill={`url(#${bodyGradientId})`}
				stroke="rgba(255,255,255,0.6)"
				strokeWidth="1.2"
			/>
			{/* Subtle vertical mesh ribs */}
			<g stroke="rgba(110,120,136,0.34)" strokeWidth="1.2" strokeLinecap="round">
				<line x1="22.5" y1="19" x2="24.2" y2="53.5" />
				<line x1="27.2" y1="19.5" x2="28.1" y2="54.2" />
				<line x1="32" y1="19.8" x2="32" y2="54.5" />
				<line x1="36.8" y1="19.5" x2="35.9" y2="54.2" />
				<line x1="41.5" y1="19" x2="39.8" y2="53.5" />
			</g>
			{/* Subtle horizontal mesh rings */}
			<g stroke="rgba(255,255,255,0.42)" strokeWidth="0.9" fill="none">
				<path d="M16.5 27 Q32 30 47.5 27" />
				<path d="M17.6 38 Q32 41 46.4 38" />
				<path d="M18.6 48 Q32 51 45.4 48" />
			</g>
			{/* Inner hollow opening */}
			<ellipse cx="32" cy="14.5" rx="17" ry="4.5" fill={`url(#${innerGradientId})`} />
			{/* Crumpled paper when Trash contains items */}
			{full && (
				<g>
					<path
						d="M19 15 C19.5 10.5 24 8.5 27.5 10.5 C30 8 36 8.2 38.5 11 C42 9.5 45.5 11.5 45 15.2 C41 17.5 23 17.5 19 15 Z"
						fill="#f8fafc"
						stroke="#cbd5e1"
						strokeWidth="0.9"
					/>
					<path
						d="M24 14.2 L28.5 10.8 L33 14.5 L37.5 11.2 L41.5 14.6"
						fill="none"
						stroke="#94a3b8"
						strokeWidth="0.9"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</g>
			)}
			{/* Top metallic rim */}
			<ellipse
				cx="32"
				cy="14.5"
				rx="17.5"
				ry="4.8"
				fill="none"
				stroke={`url(#${rimGradientId})`}
				strokeWidth="2.4"
			/>
		</svg>
	);
}

export const LaunchpadIconSvg = memo(LaunchpadIconSvgBase);
export const TrashIconSvg = memo(TrashIconSvgBase);
