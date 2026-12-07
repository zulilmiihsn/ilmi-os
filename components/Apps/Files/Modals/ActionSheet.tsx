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

	const theme = {
		text: darkMode ? 'text-white' : 'text-black',
	};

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
			className="absolute inset-0 backdrop-blur-sm bg-black/30 flex items-end justify-center z-50 overflow-hidden"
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
				className={`${darkMode ? 'bg-ios-dark-gray6/95 border-ios-dark-separator' : 'bg-white/95 border-ios-separator/50'} backdrop-blur-md rounded-t-2xl w-full max-w-[min(28rem,100%)] max-h-[85%] overflow-y-auto pb-safe shadow-2xl transition-colors`}
				onClick={e => e.stopPropagation()}
			>
				<div
					className={`p-4 border-b ${darkMode ? 'border-ios-dark-separator' : 'border-ios-separator/50'}`}
				>
					<h3 className={`text-center font-semibold ${theme.text}`}>{itemName}</h3>
				</div>
				<div
					className={`divide-y ${darkMode ? 'divide-ios-dark-separator' : 'divide-ios-separator/50'}`}
				>
					<button
						ref={firstBtnRef}
						type="button"
						tabIndex={isOpen ? 0 : -1}
						onClick={onRename}
						className="w-full py-4 text-center text-ios-blue font-medium active:bg-ios-gray6/10 transition-colors"
					>
						Rename
					</button>
					<button
						type="button"
						tabIndex={isOpen ? 0 : -1}
						onClick={onDelete}
						className="w-full py-4 text-center text-ios-red font-medium active:bg-ios-gray6/10 transition-colors"
					>
						Delete
					</button>
				</div>
				<div className={`h-2 ${darkMode ? 'bg-ios-dark-gray5' : 'bg-ios-gray6/50'}`} />
				<button
					type="button"
					tabIndex={isOpen ? 0 : -1}
					onClick={onClose}
					className="w-full py-4 text-center text-ios-blue font-semibold active:bg-ios-gray6/10 transition-colors"
				>
					Cancel
				</button>
			</div>
		</div>
	);
}
