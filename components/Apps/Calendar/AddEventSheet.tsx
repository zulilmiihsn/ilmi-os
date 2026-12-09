'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';

interface AddEventSheetProps {
	sheetRef: React.RefObject<HTMLDivElement>;
	selectedDate: Date;
	newTitle: string;
	setNewTitle: (title: string) => void;
	saveError?: string | null;
	onClose: () => void;
	onAdd: () => void;
}

export function AddEventSheet({
	sheetRef,
	selectedDate,
	newTitle,
	setNewTitle,
	saveError,
	onClose,
	onAdd,
}: AddEventSheetProps) {
	const [open, setOpen] = useState(true);
	const { mounted, exiting } = useAnimatedPresence(open, 190);
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;
	const closedRef = useRef(false);

	useEffect(() => {
		if (!open && !mounted && !closedRef.current) {
			closedRef.current = true;
			onCloseRef.current();
		}
	}, [open, mounted]);

	const requestClose = useCallback(() => {
		setOpen(false);
	}, []);

	useEffect(() => {
		if (!open) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.stopPropagation();
				requestClose();
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [open, requestClose]);

	if (!mounted) return null;

	return (
		<div
			aria-hidden={exiting || undefined}
			className={`${exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-50 flex items-end @xl:items-center justify-center bg-black/40 @xl:bg-black/30 backdrop-blur-[2px]`}
			onClick={requestClose}
		>
			<div
				ref={sheetRef}
				onKeyDown={e => {
					if (e.key === 'Escape') requestClose();
				}}
				onClick={e => e.stopPropagation()}
				role="dialog"
				aria-modal="true"
				aria-label="Add event"
				className={`${exiting ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'} w-full @xl:w-72 rounded-t-[26px] @xl:rounded-2xl pb-[max(env(safe-area-inset-bottom),1.5rem)] @xl:pb-0 bg-[#f2f2f7] dark:bg-[#1c1c1e] @xl:bg-white dark:@xl:bg-[#1c1c1e] border-t @xl:border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden`}
			>
				{/* Mobile grabber */}
				<div
					aria-hidden="true"
					className="@xl:hidden w-9 h-1 rounded-full bg-black/20 dark:bg-white/25 mx-auto mt-2.5"
				/>

				{/* Mobile iOS Sheet Top Bar */}
				<div className="flex @xl:hidden items-center justify-between px-4 pt-2 pb-3 border-b border-black/8 dark:border-white/10">
					<button
						type="button"
						onClick={requestClose}
						className="text-[17px] text-gray-600 dark:text-gray-300 font-normal active:opacity-50 transition-opacity"
					>
						Cancel
					</button>
					<h2 className="text-[17px] font-semibold">New Event</h2>
					<button
						type="button"
						onClick={onAdd}
						disabled={!newTitle.trim()}
						className="text-[17px] text-ios-red font-semibold active:opacity-50 transition-opacity disabled:opacity-40"
					>
						Add
					</button>
				</div>

				{/* Desktop Header */}
				<div className="hidden @xl:block px-4 py-3 border-b border-black/5 dark:border-white/10">
					<h2 className="text-base font-semibold text-center">New Event</h2>
					<p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-0.5">
						{selectedDate.toLocaleDateString(undefined, {
							weekday: 'long',
							month: 'long',
							day: 'numeric',
						})}
					</p>
				</div>

				<div className="p-4 pb-6 @xl:pb-4 space-y-3 @xl:space-y-2.5">
					<p className="@xl:hidden text-xs font-medium text-gray-500 dark:text-gray-400 px-1">
						{selectedDate.toLocaleDateString(undefined, {
							weekday: 'long',
							month: 'long',
							day: 'numeric',
						})}
					</p>
					{saveError && (
						<div
							role="alert"
							className="px-2.5 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
						>
							{saveError}
						</div>
					)}
					<input
						type="text"
						value={newTitle}
						onChange={e => setNewTitle(e.target.value)}
						onKeyDown={e => {
							if (e.key === 'Enter') onAdd();
						}}
						placeholder="Event title"
						aria-label="Event title"
						autoFocus
						className="w-full min-h-[44px] @xl:min-h-0 bg-white dark:bg-[#2c2c2e] @xl:bg-black/5 dark:@xl:bg-white/10 rounded-xl @xl:rounded-lg px-3.5 @xl:px-3 py-2.5 @xl:py-2 text-[16px] @xl:text-sm outline-none placeholder-gray-400"
					/>
				</div>

				{/* Desktop Footer Buttons */}
				<div className="hidden @xl:flex divide-x divide-black/5 dark:divide-white/10 border-t border-black/5 dark:border-white/10">
					<button
						type="button"
						onClick={requestClose}
						className="flex-1 py-3 text-sm text-ios-red font-medium active:bg-black/5 dark:active:bg-white/10 transition-colors"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={onAdd}
						disabled={!newTitle.trim()}
						className="flex-1 py-3 text-sm text-ios-red font-semibold active:bg-black/5 dark:active:bg-white/10 transition-colors disabled:opacity-40"
					>
						Add
					</button>
				</div>
			</div>
		</div>
	);
}
