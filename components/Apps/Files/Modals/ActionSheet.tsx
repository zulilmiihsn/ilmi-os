'use client';

import { useEffect, useRef } from 'react';
import { useRestoreFocus } from '../../../../utils/hooks/useRestoreFocus';
import { useFocusTrap } from '../../../../utils/hooks/useFocusTrap';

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
	useRestoreFocus(isOpen, rootRef);
	useFocusTrap(isOpen, rootRef);

	useEffect(() => {
		if (!isOpen) return;
		firstBtnRef.current?.focus();
	}, [isOpen]);

	return (
		<div
			ref={rootRef}
			aria-hidden={!isOpen}
			onKeyDown={e => {
				if (isOpen && e.key === 'Escape') onClose();
			}}
			style={{
				opacity: isOpen ? 1 : 0,
				visibility: isOpen ? 'visible' : 'hidden',
				pointerEvents: isOpen ? 'auto' : 'none',
				transition:
					'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
					(isOpen ? '0s' : '260ms'),
			}}
			className="absolute inset-0 backdrop-blur-sm bg-black/35 flex items-end justify-center z-50 overflow-hidden px-3 ios-floating-dock-inset pb-safe"
			onClick={onClose}
		>
			<div
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label={isOpen ? `Actions for ${itemName}` : undefined}
				style={{
					transform: isOpen ? 'translate3d(0, 0, 0)' : 'translate3d(0, 100%, 0)',
					transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
				}}
				className="w-full max-w-[min(26rem,100%)] space-y-2.5"
				onClick={e => e.stopPropagation()}
			>
				<div
					className={`rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl border ${
						darkMode
							? 'bg-[#1c1c1e]/95 border-white/10'
							: 'bg-white/95 border-black/8'
					}`}
				>
					<div
						className={`px-4 py-3 border-b ${
							darkMode ? 'border-white/10' : 'border-black/8'
						}`}
					>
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
							tabIndex={isOpen ? 0 : -1}
							onClick={onRename}
							className="w-full py-3.5 text-center text-[17px] text-ios-blue font-normal active:bg-black/5 dark:active:bg-white/10 transition-colors"
						>
							Rename
						</button>
						<button
							type="button"
							tabIndex={isOpen ? 0 : -1}
							onClick={onDelete}
							className="w-full py-3.5 text-center text-[17px] text-ios-red font-normal active:bg-black/5 dark:active:bg-white/10 transition-colors"
						>
							Delete
						</button>
					</div>
				</div>

				<div
					className={`rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl border ${
						darkMode
							? 'bg-[#1c1c1e]/95 border-white/10'
							: 'bg-white/95 border-black/8'
					}`}
				>
					<button
						type="button"
						tabIndex={isOpen ? 0 : -1}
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
