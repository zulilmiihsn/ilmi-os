'use client';

import { useState, useRef, useEffect, memo } from 'react';
import { Trash2, Archive, Check, ChevronRight, Flag, Star } from 'lucide-react';
import { Email } from './types';
import { triggerHaptic } from '@/utils/haptic';

interface SwipeableEmailItemProps {
	email: Email;
	isSelected: boolean;
	isEditing: boolean;
	isChecked: boolean;
	onClick: () => void;
	onDelete: () => void;
	onArchive: () => void;
	darkMode: boolean;
}

function SwipeableEmailItem({
	email,
	isSelected,
	isEditing,
	isChecked,
	onClick,
	onDelete,
	onArchive,
	darkMode,
}: SwipeableEmailItemProps) {
	const [offset, setOffset] = useState(0);
	const startX = useRef<number | null>(null);
	const mouseDown = useRef(false);
	const dragDistance = useRef(0);

	const swipeStart = (clientX: number) => {
		if (isEditing) return;
		startX.current = clientX;
		dragDistance.current = 0;
	};

	const swipeMove = (clientX: number) => {
		if (startX.current === null || isEditing) return;
		const diff = clientX - startX.current;
		dragDistance.current = Math.max(dragDistance.current, Math.abs(diff));
		// Only allow swiping left
		if (diff < 0) {
			setOffset(Math.max(diff, -140)); // Max swipe distance
		}
	};

	const swipeEnd = () => {
		if (startX.current === null || isEditing) return;
		if (offset < -70) {
			triggerHaptic('light');
			setOffset(-140);
		} else {
			setOffset(0);
		}
		startX.current = null;
	};

	const handleTouchStart = (e: React.TouchEvent) => {
		const touch = e.touches[0];
		if (!touch) return;
		swipeStart(touch.clientX);
	};

	const handleTouchMove = (e: React.TouchEvent) => {
		const touch = e.touches[0];
		if (!touch) return;
		swipeMove(touch.clientX);
	};

	const handleTouchEnd = () => {
		swipeEnd();
	};

	const handleMouseDown = (e: React.MouseEvent) => {
		if (e.button !== 0) return;
		mouseDown.current = true;
		swipeStart(e.clientX);
	};

	const handleMouseMove = (e: React.MouseEvent) => {
		if (mouseDown.current) swipeMove(e.clientX);
	};

	const handleMouseUp = () => {
		if (!mouseDown.current) return;
		mouseDown.current = false;
		swipeEnd();
	};

	const handleMouseLeave = () => {
		mouseDown.current = false;
	};

	// Reset swipe when editing or selection changes
	useEffect(() => {
		if ((isEditing || isSelected) && offset !== 0) {
			setOffset(0);
		}
	}, [isEditing, isSelected, offset]);

	return (
		<div className="group relative overflow-hidden">
			{/* Swipe Actions Background — mounted only while swiped so actions never bleed through selected or resting rows */}
			{offset < 0 && (
				<div className="absolute inset-0 flex flex-row-reverse">
					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							triggerHaptic('medium');
							onDelete();
						}}
						className="h-full w-[70px] bg-ios-red text-white flex flex-col items-center justify-center active:brightness-90 transition-all"
					>
						<Trash2 aria-hidden="true" size={16} className="mb-1" />
						<span className="text-[11px] font-medium">Trash</span>
					</button>
					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							triggerHaptic('light');
							onArchive();
							setOffset(0);
						}}
						className="h-full w-[70px] bg-ios-indigo text-white flex flex-col items-center justify-center active:brightness-90 transition-all"
					>
						<Archive aria-hidden="true" size={16} className="mb-1" />
						<span className="text-[11px] font-medium">Archive</span>
					</button>
				</div>
			)}

			{/* Foreground Content — always opaque so swiped actions stay strictly behind the row */}
			<div
				role="button"
				tabIndex={0}
				aria-label={`${email.from}, ${email.subject}`}
				onKeyDown={e => {
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						if (offset === 0) onClick();
						else setOffset(0);
					}
				}}
				className={`relative transition-transform duration-200 ease-out select-none ${
					isSelected && !isEditing
						? darkMode
							? 'bg-black active:bg-[#2c2c2e] @2xl:bg-[#213852]'
							: 'bg-white active:bg-gray-100 @2xl:bg-[#e4f0ff]'
						: darkMode
							? 'bg-black @2xl:bg-[#1c1c1e] hover:bg-[#242426] active:bg-[#2c2c2e]'
							: 'bg-white hover:bg-[#f7f7f9] active:bg-gray-100'
				}`}
				style={{ transform: `translateX(${offset}px)` }}
				onTouchStart={handleTouchStart}
				onTouchMove={handleTouchMove}
				onTouchEnd={handleTouchEnd}
				onMouseDown={handleMouseDown}
				onMouseMove={handleMouseMove}
				onMouseUp={handleMouseUp}
				onMouseLeave={handleMouseLeave}
				onClick={() => {
					// A real drag ends with a click: swallow it so the
					// revealed actions stay visible instead of toggling.
					if (dragDistance.current > 10) {
						dragDistance.current = 0;
						return;
					}
					if (offset === 0) onClick();
					else setOffset(0);
				}}
			>
				<div className="flex items-start px-4 @2xl:px-3 py-3 @2xl:py-2.5 cursor-pointer">
					{/* Left Unread Indicator Dot */}
					<div className="w-4 @2xl:w-3.5 pt-1.5 shrink-0 flex items-center justify-start">
						{!email.read && (
							<div className="w-2.5 h-2.5 @2xl:w-2 @2xl:h-2 rounded-full bg-ios-blue shadow-sm"></div>
						)}
					</div>

					{/* Edit Checkbox */}
					{isEditing && (
						<div className="mr-3 pt-0.5 shrink-0 flex items-center justify-center">
							<div
								className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
									isChecked
										? 'bg-ios-blue border-ios-blue text-white'
										: darkMode
											? 'border-gray-600'
											: 'border-gray-300'
								}`}
							>
								{isChecked && <Check aria-hidden="true" size={10} />}
							</div>
						</div>
					)}

					{/* Email Content Body */}
					<div className="flex-1 min-w-0 pr-1">
						<div className="flex justify-between items-baseline gap-2 mb-0.5">
							<h3
								className={`text-[16px] @2xl:text-[13.5px] truncate tracking-tight ${
									!email.read
										? 'font-bold ' + (darkMode ? 'text-white' : 'text-black')
										: 'font-semibold @2xl:font-medium ' +
											(darkMode ? 'text-gray-200' : 'text-gray-900')
								}`}
							>
								{email.from}
							</h3>
							<div className="flex items-center gap-1 shrink-0">
								{email.isFlagged && (
									<Flag aria-hidden="true" size={12} className="text-ios-orange" />
								)}
								{email.isVip && <Star aria-hidden="true" size={12} className="text-ios-yellow" />}
								<span className="text-[13px] @2xl:text-[11.5px] text-gray-500 dark:text-gray-400 font-normal tabular-nums">
									{email.date}
								</span>
								<ChevronRight
									aria-hidden="true"
									size={14}
									strokeWidth={2.2}
									className="@2xl:hidden text-[#c7c7cc] dark:text-[#545458]"
								/>
							</div>
						</div>

						{/* Subject */}
						<div
							className={`text-[14px] @2xl:text-[12.5px] leading-tight mb-1 truncate ${
								!email.read
									? 'font-semibold ' + (darkMode ? 'text-white' : 'text-black')
									: 'font-normal ' + (darkMode ? 'text-gray-300' : 'text-gray-800')
							}`}
						>
							{email.subject}
						</div>

						{/* 2-line snippet preview */}
						<div className="text-[13px] @2xl:text-[12px] leading-snug text-gray-500 dark:text-gray-400 line-clamp-2">
							{email.preview}
						</div>
					</div>
				</div>
				<div
					aria-hidden="true"
					className="ml-5 h-px bg-black/8 dark:bg-white/10 group-last:hidden"
				/>
			</div>
		</div>
	);
}

export default memo(SwipeableEmailItem);
