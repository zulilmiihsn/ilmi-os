'use client';

import { useEffect, useRef } from 'react';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';

interface ActionSheetProps {
	isOpen: boolean;
	onClose: () => void;
	itemName: string;
	onRename: () => void;
	onDelete: () => void;
	darkMode: boolean;
}

export default function ActionSheet({
	isOpen,
	onClose,
	itemName,
	onRename,
	onDelete,
	darkMode,
}: ActionSheetProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const firstBtnRef = useRef<HTMLButtonElement>(null);
	const { mounted, exiting } = useAnimatedPresence(isOpen, 190);
	useRestoreFocus(isOpen, rootRef);
	useFocusTrap(isOpen, rootRef);

	useEffect(() => {
		if (!isOpen) return;
		firstBtnRef.current?.focus();
	}, [isOpen]);

	if (!mounted) return null;

	return (
		<div
			ref={rootRef}
			aria-hidden={exiting || undefined}
			onKeyDown={e => {
				if (isOpen && e.key === 'Escape') onClose();
			}}
			className={`${exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 backdrop-blur-sm bg-black/35 flex items-end justify-center z-50 overflow-hidden px-3 ios-floating-dock-inset pb-safe`}
			onClick={onClose}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-label={`Actions for ${itemName}`}
				className={`${exiting ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'} w-full max-w-[min(26rem,100%)] space-y-2.5`}
				onClick={e => e.stopPropagation()}
			>
				<div
					className={`rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl border ${
						darkMode ? 'bg-[#1c1c1e]/95 border-white/10' : 'bg-white/95 border-black/8'
					}`}
				>
					<div className={`px-4 py-3 border-b ${darkMode ? 'border-white/10' : 'border-black/8'}`}>
						<h3
							className={`text-center text-xs font-semibold truncate ${
								darkMode ? 'text-gray-400' : 'text-gray-500'
							}`}
						>
							{itemName}
						</h3>
					</div>
					<div className={`divide-y ${darkMode ? 'divide-white/10' : 'divide-black/8'}`}>
						<button
							ref={firstBtnRef}
							type="button"
							tabIndex={exiting ? -1 : 0}
							onClick={onRename}
							className="w-full py-3.5 text-center text-[17px] text-ios-blue font-normal active:bg-black/5 dark:active:bg-white/10 transition-colors"
						>
							Rename
						</button>
						<button
							type="button"
							tabIndex={exiting ? -1 : 0}
							onClick={onDelete}
							className="w-full py-3.5 text-center text-[17px] text-ios-red font-normal active:bg-black/5 dark:active:bg-white/10 transition-colors"
						>
							Delete
						</button>
					</div>
				</div>

				<div
					className={`rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl border ${
						darkMode ? 'bg-[#1c1c1e]/95 border-white/10' : 'bg-white/95 border-black/8'
					}`}
				>
					<button
						type="button"
						tabIndex={exiting ? -1 : 0}
						onClick={onClose}
						className="w-full py-3.5 text-center text-[17px] text-ios-blue font-semibold active:bg-black/5 dark:active:bg-white/10 transition-colors"
					>
						Cancel
					</button>
				</div>
			</div>
		</div>
	);
}
