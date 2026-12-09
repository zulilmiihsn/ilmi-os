'use client';

import { useEffect, useRef } from 'react';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';

interface DeleteConfirmDialogProps {
	isOpen: boolean;
	onClose: () => void;
	onConfirm: () => void;
	darkMode: boolean;
}

export default function DeleteConfirmDialog({
	isOpen,
	onClose,
	onConfirm,
	darkMode,
}: DeleteConfirmDialogProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const cancelBtnRef = useRef<HTMLButtonElement>(null);
	const { mounted, exiting } = useAnimatedPresence(isOpen, 170);
	useRestoreFocus(isOpen, rootRef);
	useFocusTrap(isOpen, rootRef);

	useEffect(() => {
		if (!isOpen) return;
		cancelBtnRef.current?.focus();
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				onClose();
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [isOpen, onClose]);

	if (!mounted) return null;

	const theme = {
		modalBg: darkMode ? 'bg-ios-dark-gray6/80' : 'bg-ios-gray6/80',
		text: darkMode ? 'text-white' : 'text-black',
		textSecondary: darkMode ? 'text-ios-gray' : 'text-ios-gray',
	};

	return (
		<div
			ref={rootRef}
			aria-hidden={exiting || undefined}
			className={`${exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-50`}
		>
			<div
				role="alertdialog"
				aria-modal="true"
				aria-label="Delete Item"
				className={`${exiting ? 'motion-alert-exit' : 'motion-alert-enter'} ${theme.modalBg} backdrop-blur-md rounded-2xl w-72 p-0 shadow-2xl transition-colors`}
			>
				<div className="p-4 text-center">
					<h3 className={`text-lg font-semibold mb-1 ${theme.text}`}>Delete Item?</h3>
					<p className={`text-sm mb-4 ${theme.textSecondary}`}>This action cannot be undone.</p>
				</div>
				<div
					className={`flex border-t ${darkMode ? 'border-ios-dark-separator' : 'border-ios-gray4/50'}`}
				>
					<button
						ref={cancelBtnRef}
						type="button"
						tabIndex={exiting ? -1 : 0}
						onClick={onClose}
						className="flex-1 py-3 text-ios-blue font-medium active:bg-black/5 dark:active:bg-white/10 transition-colors"
					>
						Cancel
					</button>
					<div className={`w-px ${darkMode ? 'bg-ios-dark-separator' : 'bg-ios-gray4'}`} />
					<button
						type="button"
						tabIndex={exiting ? -1 : 0}
						onClick={onConfirm}
						className="flex-1 py-3 text-ios-red font-semibold active:bg-black/5 dark:active:bg-white/10 transition-colors"
					>
						Delete
					</button>
				</div>
			</div>
		</div>
	);
}
