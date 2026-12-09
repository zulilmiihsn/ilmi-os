'use client';

import { useEffect, useRef, useState } from 'react';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';

interface DeleteAlertProps {
	isOpen?: boolean;
	count: number;
	onCancel: () => void;
	onDelete: () => void;
}

export default function DeleteAlert({
	isOpen = true,
	count,
	onCancel,
	onDelete,
}: DeleteAlertProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const { mounted, exiting } = useAnimatedPresence(isOpen, 170);
	const [lastCount, setLastCount] = useState(count);
	useRestoreFocus(isOpen, rootRef);
	useFocusTrap(isOpen, rootRef);

	useEffect(() => {
		if (isOpen) {
			setLastCount(count);
		}
	}, [isOpen, count]);

	useEffect(() => {
		if (!isOpen) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				onCancel();
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [isOpen, onCancel]);

	if (!mounted) return null;

	const displayCount = isOpen ? count : lastCount;
	const heading = displayCount === 1 ? 'Delete 1 Note?' : `Delete ${displayCount} Notes?`;
	return (
		<div
			ref={rootRef}
			aria-hidden={exiting || undefined}
			className={`${exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs`}
		>
			<div
				role="alertdialog"
				aria-modal="true"
				aria-label={heading}
				className={`${exiting ? 'motion-alert-exit' : 'motion-alert-enter'} bg-gray-100/90 dark:bg-[#2C2C2E]/90 text-black dark:text-white w-[270px] rounded-[14px] overflow-hidden text-center backdrop-blur-xl shadow-2xl transition-colors`}
			>
				<div className="pt-5 pb-4 px-4 border-b border-gray-300/50 dark:border-white/10">
					<h3 className="font-semibold text-[17px] leading-[22px]">{heading}</h3>
					<p className="text-[13px] mt-1 text-black/60 dark:text-white/60 leading-[18px]">
						This action cannot be undone.
					</p>
				</div>
				<div className="flex divide-x divide-gray-300/50 dark:divide-white/10">
					<button
						type="button"
						autoFocus
						onClick={onCancel}
						className="flex-1 py-3 text-[17px] text-ios-blue font-semibold active:bg-gray-200 dark:active:bg-white/10 transition-colors"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={onDelete}
						className="flex-1 py-3 text-[17px] text-ios-red font-semibold active:bg-gray-200 dark:active:bg-white/10 transition-colors"
					>
						Delete
					</button>
				</div>
			</div>
		</div>
	);
}
