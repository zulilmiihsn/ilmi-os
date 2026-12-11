'use client';

import { useState, useRef, memo } from 'react';
import { AppWindow } from 'lucide-react';
import Image from 'next/image';
import type { AppMetadata } from '@/types';
import { preloadAppComponent } from '@/utils/appComponents';
import { LiveCalendarIcon, LiveClockIcon } from './LiveAppIcon';

interface AppIconProps {
	app: AppMetadata;
	onClick?: () => void;
	isDock?: boolean;
	isDragging?: boolean;
	dragPosition?: { x: number; y: number } | null;
	onTouchStart?: (e: React.TouchEvent) => void;
	onTouchMove?: (e: React.TouchEvent) => void;
	onTouchEnd?: (e: React.TouchEvent) => void;
}

function AppIcon({
	app,
	onClick,
	isDock = false,
	isDragging = false,
	dragPosition = null,
	onTouchStart,
	onTouchMove,
	onTouchEnd,
}: AppIconProps) {
	const [isPressed, setIsPressed] = useState(false);
	const isSvgIcon = app.icon.startsWith('/');
	const touchStartRef = useRef<{ time: number; x: number; y: number; moved: boolean } | null>(null);

	const lastTriggerTimeRef = useRef<number>(0);

	const triggerAppLaunch = () => {
		const now = Date.now();
		if (now - lastTriggerTimeRef.current < 400) return;
		lastTriggerTimeRef.current = now;
		if (onClick) onClick();
	};

	return (
		<>
			<button
				type="button"
				data-app-id={app.id}
				className={`ios-icon w-full flex flex-col items-center justify-center transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
					isPressed && !isDragging ? 'scale-[0.88] opacity-85' : 'scale-100'
				} ${isDragging ? 'ios-dragging' : ''} ${!isDragging ? 'ios-icon-swapping' : ''}`}
				onClick={() => {
					triggerAppLaunch();
				}}
				onPointerEnter={e => {
					if (e.pointerType === 'mouse') preloadAppComponent(app.component);
				}}
				onMouseDown={() => !isDragging && setIsPressed(true)}
				onMouseUp={() => setIsPressed(false)}
				onMouseLeave={() => setIsPressed(false)}
				onTouchStart={e => {
					const t = e.touches && e.touches[0];
					if (t) {
						touchStartRef.current = { time: Date.now(), x: t.clientX, y: t.clientY, moved: false };
					}
					if (onTouchStart) {
						onTouchStart(e);
					} else {
						setIsPressed(true);
					}
				}}
				onTouchMove={e => {
					if (touchStartRef.current && e.touches[0]) {
						const dx = Math.abs(e.touches[0].clientX - touchStartRef.current.x);
						const dy = Math.abs(e.touches[0].clientY - touchStartRef.current.y);
						if (dx > 10 || dy > 10) {
							touchStartRef.current.moved = true;
							setIsPressed(false);
						}
					}
					if (onTouchMove) {
						onTouchMove(e);
					}
				}}
				onTouchEnd={e => {
					setIsPressed(false);
					const record = touchStartRef.current;
					const elapsed = record ? Date.now() - record.time : 999;
					const wasCleanTap = record && !record.moved && elapsed < 400;
					touchStartRef.current = null;

					if (onTouchEnd) {
						onTouchEnd(e);
					}

					// Direct Instant Tap Launch: preventDefault stops the browser's delayed
					// ghost synthetic click from hitting the newly mounted app's bottom close bar.
					if (wasCleanTap && !isDragging) {
						e.preventDefault();
						triggerAppLaunch();
					}
				}}
				aria-label={app.name}
				style={isDragging && dragPosition ? { opacity: 0.4 } : {}}
			>
				{isDock ? (
					app.id === 'calendar' ? (
						<LiveCalendarIcon className="w-[60px] h-[60px] rounded-[22.5%] overflow-hidden shadow-[0_6px_14px_rgba(0,0,0,0.3)]" />
					) : app.id === 'clock' ? (
						<LiveClockIcon className="w-[60px] h-[60px] rounded-[22.5%] overflow-hidden shadow-[0_6px_14px_rgba(0,0,0,0.3)]" />
					) : isSvgIcon ? (
						<Image
							src={app.icon}
							alt={app.name}
							width={60}
							height={60}
							draggable={false}
							className="w-[60px] h-[60px] rounded-[22.5%] object-cover shadow-[0_6px_14px_rgba(0,0,0,0.3)] select-none pointer-events-none"
							unoptimized
						/>
					) : (
						<div className="ios-app-box w-[60px] h-[60px] rounded-[22.5%] flex items-center justify-center">
							<AppWindow aria-hidden="true" size={30} className="text-white drop-shadow-lg" />
						</div>
					)
				) : (
					<>
						{app.id === 'calendar' ? (
							<>
								<LiveCalendarIcon className="w-full aspect-square mb-1.5 max-w-[64px] mx-auto rounded-[22.5%] overflow-hidden shadow-[0_6px_14px_rgba(0,0,0,0.28)]" />
								<span
									style={{ fontSize: '11.5px', letterSpacing: '-0.01em', maxWidth: '78px' }}
									className="font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.65)] text-center leading-tight truncate"
								>
									{app.name}
								</span>
							</>
						) : app.id === 'clock' ? (
							<>
								<LiveClockIcon className="w-full aspect-square mb-1.5 max-w-[64px] mx-auto rounded-[22.5%] overflow-hidden shadow-[0_6px_14px_rgba(0,0,0,0.28)]" />
								<span
									style={{ fontSize: '11.5px', letterSpacing: '-0.01em', maxWidth: '78px' }}
									className="font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.65)] text-center leading-tight truncate"
								>
									{app.name}
								</span>
							</>
						) : isSvgIcon ? (
							<>
								<Image
									src={app.icon}
									alt={app.name}
									width={64}
									height={64}
									draggable={false}
									className="w-full aspect-square mb-1.5 max-w-[64px] mx-auto rounded-[22.5%] object-cover shadow-[0_6px_14px_rgba(0,0,0,0.28)] select-none pointer-events-none"
									unoptimized
								/>
								<span
									style={{ fontSize: '11.5px', letterSpacing: '-0.01em', maxWidth: '78px' }}
									className="font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.65)] text-center leading-tight truncate"
								>
									{app.name}
								</span>
							</>
						) : (
							<>
								<div className="ios-app-box w-full aspect-square rounded-[22.5%] flex items-center justify-center mb-1.5 max-w-[64px] mx-auto">
									<AppWindow aria-hidden="true" size={30} className="text-white" />
								</div>
								<span
									style={{ fontSize: '11.5px', letterSpacing: '-0.01em', maxWidth: '78px' }}
									className="font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.65)] text-center leading-tight truncate"
								>
									{app.name}
								</span>
							</>
						)}
					</>
				)}
			</button>
		</>
	);
}

export default memo(AppIcon);
