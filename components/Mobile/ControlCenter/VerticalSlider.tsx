'use client';

import React, { useState, useRef, useCallback } from 'react';
import { SpeakerVolumeIcon, SunMaxFillIcon } from './ControlCenterIcons';

// Vertical Liquid Glass Capsule Slider (iOS 26 Style)
interface VerticalSliderProps {
	value: number;
	onChange: (val: number) => void;
	icon: 'sun' | 'speaker';
	label: string;
}

export default function VerticalSlider({ value, onChange, icon, label }: VerticalSliderProps) {
	const sliderRef = useRef<HTMLDivElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const [overscroll, setOverscroll] = useState(0);

	const updateFromEvent = useCallback(
		(clientY: number) => {
			if (!sliderRef.current) return;
			const rect = sliderRef.current.getBoundingClientRect();
			const offsetY = clientY - rect.top;
			if (offsetY < 0) {
				setOverscroll(Math.max(-1, offsetY / 80));
			} else if (offsetY > rect.height) {
				setOverscroll(Math.min(1, (offsetY - rect.height) / 80));
			} else {
				setOverscroll(0);
			}
			const clamped = Math.max(0, Math.min(rect.height, offsetY));
			const percentage = Math.round(100 - (clamped / rect.height) * 100);
			onChange(percentage);
		},
		[onChange]
	);

	const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
		e.stopPropagation();
		try {
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		} catch {}
		setIsDragging(true);
		updateFromEvent(e.clientY);
	};

	const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
		if (!isDragging) return;
		e.stopPropagation();
		updateFromEvent(e.clientY);
	};

	const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
		if (!isDragging) return;
		e.stopPropagation();
		try {
			(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
		} catch {}
		setIsDragging(false);
		setOverscroll(0);
	};

	const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
		e.stopPropagation();
		setIsDragging(false);
		setOverscroll(0);
	};

	const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
		const step = 5;
		if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
			e.preventDefault();
			e.stopPropagation();
			onChange(Math.min(100, Math.round(value + step)));
		} else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
			e.preventDefault();
			e.stopPropagation();
			onChange(Math.max(0, Math.round(value - step)));
		} else if (e.key === 'Home') {
			e.preventDefault();
			e.stopPropagation();
			onChange(0);
		} else if (e.key === 'End') {
			e.preventDefault();
			e.stopPropagation();
			onChange(100);
		}
	};

	const iconColorClass = value >= 22 ? 'text-[#1c1c1e]' : 'text-white/90';
	const stretchY = 1 + Math.abs(overscroll) * 0.055;
	const squashX = 1 - Math.abs(overscroll) * 0.03;
	const shiftY = overscroll * 6;

	return (
		<div
			ref={sliderRef}
			role="slider"
			tabIndex={0}
			aria-label={label}
			aria-orientation="vertical"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(value)}
			className="ios-vertical-slider relative w-full h-full min-h-[164px] bg-[#1c1c1e]/45 rounded-full overflow-hidden cursor-pointer touch-none select-none border border-white/15 shadow-[0_6px_20px_rgba(0,0,0,0.22)] flex flex-col justify-end focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
			style={{
				transform: `translate3d(0, ${shiftY}px, 0) scaleX(${squashX}) scaleY(${stretchY})`,
				transition: isDragging
					? 'transform 60ms ease-out'
					: 'transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1)',
			}}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
			onPointerCancel={handlePointerCancel}
			onTouchStart={e => e.stopPropagation()}
			onTouchMove={e => e.stopPropagation()}
			onTouchEnd={e => e.stopPropagation()}
			onKeyDown={handleSliderKeyDown}
		>
			{/* Liquid Fill Level */}
			<div
				className="w-full bg-white transition-[height] duration-75 ease-out rounded-b-full"
				style={{ height: `${value}%` }}
			/>

			{/* Icon Centered at Bottom */}
			<div className="absolute inset-0 flex items-end justify-center pb-5 pointer-events-none">
				{icon === 'sun' ? (
					<SunMaxFillIcon
						size={28}
						className={`transition-colors duration-150 ${iconColorClass}`}
					/>
				) : (
					<SpeakerVolumeIcon
						value={value}
						size={28}
						className={`transition-colors duration-150 ${iconColorClass}`}
					/>
				)}
			</div>
			<span className="sr-only">{label}</span>
		</div>
	);
}
