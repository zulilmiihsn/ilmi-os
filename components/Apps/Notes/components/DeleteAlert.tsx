'use client';

import { useEffect, useRef } from 'react';
import { useRestoreFocus } from '../../../../utils/hooks/useRestoreFocus';
import { useFocusTrap } from '../../../../utils/hooks/useFocusTrap';

interface DeleteAlertProps {
	count: number;
	onCancel: () => void;
	onDelete: () => void;
}

export default function DeleteAlert({ count, onCancel, onDelete }: DeleteAlertProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	// Mounted only while open: restores focus on delete/cancel/unmount.
	useRestoreFocus(true, rootRef);
	useFocusTrap(true, rootRef);

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				onCancel();
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [onCancel]);

	const heading = count === 1 ? 'Delete 1 Note?' : `Delete ${count} Notes?`;
	return (
		<div
			ref={rootRef}
			className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs"
		>
			<div
				role="alertdialog"
				aria-modal="true"
				aria-label={heading}
				className="bg-gray-100/90 dark:bg-[#2C2C2E]/90 text-black dark:text-white w-[270px] rounded-[14px] overflow-hidden text-center backdrop-blur-xl shadow-2xl transition-colors"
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
