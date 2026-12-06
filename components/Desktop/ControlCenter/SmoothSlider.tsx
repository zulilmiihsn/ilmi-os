'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Monitor } from 'lucide-react';
import {
	AirPlayAudioIcon,
	SpeakerVolumeIcon,
	SunMaxFillIcon,
} from '../../Mobile/ControlCenter/ControlCenterIcons';

export interface SmoothSliderProps {
	value: number;
	onChange: (value: number) => void;
	icon: string;
	label: string;
	endIcon?: string;
}

export default function SmoothSlider({ value, onChange, icon, label, endIcon }: SmoothSliderProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const fillRef = useRef<HTMLDivElement>(null);
	const [isDragging, setIsDragging] = useState(false);
	const dragStartRef = useRef({ x: 0, initialValue: 0, width: 0 });

	// Keep fill bar visually synced when value changes externally
	useEffect(() => {
		if (!isDragging && fillRef.current) {
			fillRef.current.style.width = `${Math.max(11, value)}%`;
		}
	}, [value, isDragging]);

	const handleStart = useCallback(
		(clientX: number) => {
			if (!containerRef.current) return;
			setIsDragging(true);

			const rect = containerRef.current.getBoundingClientRect();
			dragStartRef.current = {
				x: clientX,
				initialValue: value,
				width: rect.width,
			};

			const offsetX = Math.max(0, Math.min(rect.width, clientX - rect.left));
			const percentage = Math.round((offsetX / rect.width) * 100);

			if (fillRef.current) {
				fillRef.current.style.width = `${Math.max(11, percentage)}%`;
				fillRef.current.style.transition = 'none';
			}
			onChange(percentage);
		},
		[value, onChange]
	);

	const handleMove = useCallback(
		(clientX: number) => {
			if (!containerRef.current || !fillRef.current) return;
			const rect = containerRef.current.getBoundingClientRect();
			const offsetX = Math.max(0, Math.min(rect.width, clientX - rect.left));
			const percentage = Math.round((offsetX / rect.width) * 100);

			fillRef.current.style.width = `${Math.max(11, percentage)}%`;
			onChange(percentage);
		},
		[onChange]
	);

	useEffect(() => {
		if (!isDragging) return;

		const onMouseMove = (e: MouseEvent) => handleMove(e.clientX);
		const onTouchMove = (e: TouchEvent) => {
			const touch = e.touches[0];
			if (!touch) return;
			handleMove(touch.clientX);
		};

		const onEnd = () => {
			setIsDragging(false);
			if (fillRef.current) {
				fillRef.current.style.transition = 'width 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
			}
		};

		window.addEventListener('mousemove', onMouseMove);
		window.addEventListener('touchmove', onTouchMove);
		window.addEventListener('mouseup', onEnd);
		window.addEventListener('touchend', onEnd);

		return () => {
			window.removeEventListener('mousemove', onMouseMove);
			window.removeEventListener('touchmove', onTouchMove);
			window.removeEventListener('mouseup', onEnd);
			window.removeEventListener('touchend', onEnd);
		};
	}, [isDragging, handleMove]);

	const handleKeyDown = useCallback(
		(e: React.KeyboardEvent) => {
			const step = 5;
			if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
				e.preventDefault();
				onChange(Math.min(100, Math.round(value + step)));
			} else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
				e.preventDefault();
				onChange(Math.max(0, Math.round(value - step)));
			} else if (e.key === 'Home') {
				e.preventDefault();
				onChange(0);
			} else if (e.key === 'End') {
				e.preventDefault();
				onChange(100);
			}
		},
		[value, onChange]
	);

	const clampedValue = Math.round(value);
	const isSun = icon === 'sun';
	const endIconOnFill = clampedValue >= 90;

	return (
		<div className="rounded-2xl bg-white/55 dark:bg-white/[0.09] border border-black/8 dark:border-white/12 p-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
			<div className="flex items-center justify-between mb-2 px-0.5">
				<span className="text-[11.5px] font-medium tracking-[-0.012em] text-gray-900 dark:text-white/95 leading-none">
					{label}
				</span>
				<span className="text-[10.5px] font-normal text-gray-500 dark:text-white/60 tabular-nums leading-none">
					{clampedValue}%
				</span>
			</div>
			<div className="flex items-center gap-2">
				<div
					ref={containerRef}
					role="slider"
					tabIndex={0}
					aria-label={label || 'Level control'}
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={clampedValue}
					className="relative h-[22px] flex-1 bg-black/10 dark:bg-white/15 border border-black/8 dark:border-white/15 rounded-full overflow-hidden cursor-pointer group select-none touch-none focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
					onMouseDown={e => {
						e.preventDefault();
						handleStart(e.clientX);
					}}
					onTouchStart={e => {
						const touch = e.touches[0];
						if (!touch) return;
						handleStart(touch.clientX);
					}}
					onKeyDown={handleKeyDown}
				>
					{/* Authentic macOS White Fill Capsule with Rounded Thumb Cap */}
					<div
						ref={fillRef}
						className="absolute inset-y-0 left-0 bg-white/95 rounded-full transition-[width] duration-150 ease-out flex items-center justify-end pr-[1px]"
						style={{ width: `${Math.max(11, value)}%` }}
					>
						<span
							aria-hidden="true"
							className="w-[18px] h-[18px] rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.32)] shrink-0"
						/>
					</div>

					{/* Start SF Symbol Icon */}
					<div className="absolute inset-y-0 left-2 flex items-center pointer-events-none">
						{isSun ? (
							<SunMaxFillIcon size={12} className="text-[#1c1c1e]/85" />
						) : (
							<SpeakerVolumeIcon value={clampedValue} size={12} className="text-[#1c1c1e]/85" />
						)}
					</div>

					{/* Optional End Icon inside track for Display */}
					{endIcon === 'desktop' && (
						<div className="absolute inset-y-0 right-2 flex items-center pointer-events-none">
							<Monitor
								aria-hidden="true"
								size={12}
								className={`transition-colors ${
									endIconOnFill ? 'text-neutral-700' : 'text-gray-600 dark:text-white/65'
								}`}
							/>
						</div>
					)}
				</div>

				{/* macOS AirPlay Audio Output Circle beside Sound slider */}
				{endIcon === 'broadcast-tower' && (
					<span
						aria-hidden="true"
						className="w-[22px] h-[22px] rounded-full bg-black/8 dark:bg-white/12 border border-black/8 dark:border-white/15 flex items-center justify-center text-gray-700 dark:text-white/80 shrink-0"
					>
						<AirPlayAudioIcon size={13} />
					</span>
				)}
			</div>
		</div>
	);
}
