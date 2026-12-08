'use client';

import { useEffect, useRef } from 'react';
import { useRestoreFocus } from '../../../../utils/hooks/useRestoreFocus';
import { useFocusTrap } from '../../../../utils/hooks/useFocusTrap';

interface ActionMenuProps {
	isOpen: boolean;
	onClose: () => void;
	onNewFolder: () => void;
	onUpload: () => void;
	onCycleSort: () => void;
	sortLabel: string;
	darkMode: boolean;
}

export default function ActionMenu({
	isOpen,
	onClose,
	onNewFolder,
	onUpload,
	onCycleSort,
	sortLabel,
	darkMode,
}: ActionMenuProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const firstBtnRef = useRef<HTMLButtonElement>(null);
	useRestoreFocus(isOpen, rootRef);
	useFocusTrap(isOpen, rootRef);

	useEffect(() => {
		if (!isOpen) return;
		firstBtnRef.current?.focus();
	}, [isOpen]);

	const theme = {
		actionMenuBg: darkMode ? 'bg-ios-dark-gray6/80' : 'bg-ios-gray6/80',
	};

	return (
		<>
			{/* Backdrop */}
			<div
				aria-hidden="true"
				className={`absolute inset-0 z-40 ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
				onClick={onClose}
			/>
			{/* Dropdown Menu */}
			<div
				ref={rootRef}
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label={isOpen ? 'File actions' : undefined}
				aria-hidden={!isOpen}
				onKeyDown={e => {
					if (isOpen && e.key === 'Escape') onClose();
				}}
				style={{
					opacity: isOpen ? 1 : 0,
					transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -6px, 0) scale(0.95)',
					visibility: isOpen ? 'visible' : 'hidden',
					pointerEvents: isOpen ? 'auto' : 'none',
					transition:
						'opacity 170ms cubic-bezier(0.22, 1, 0.36, 1), transform 200ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
						(isOpen ? '0s' : '200ms'),
				}}
				className="absolute top-14 right-4 z-50 max-w-[calc(100%-2rem)] origin-top-right"
			>
				<div
					className={`${theme.actionMenuBg} backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden w-[240px] max-w-full border ${darkMode ? 'border-white/10' : 'border-black/10'}`}
				>
					<button
						ref={firstBtnRef}
						type="button"
						tabIndex={isOpen ? 0 : -1}
						onClick={onNewFolder}
						className={`w-full py-3 px-4 flex items-center gap-3 text-left font-medium active:bg-black/5 dark:active:bg-white/10 transition-colors border-b ${darkMode ? 'text-white border-gray-700' : 'text-black border-gray-200'}`}
					>
						<svg
							aria-hidden="true"
							className="w-5 h-5"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
							/>
						</svg>
						<span>New Folder</span>
					</button>
					<button
						type="button"
						tabIndex={isOpen ? 0 : -1}
						onClick={onUpload}
						className={`w-full py-3 px-4 flex items-center gap-3 text-left font-medium active:bg-black/5 dark:active:bg-white/10 transition-colors border-b ${darkMode ? 'text-white border-gray-700' : 'text-black border-gray-200'}`}
					>
						<svg
							aria-hidden="true"
							className="w-5 h-5"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
							/>
						</svg>
						<span>Upload File</span>
					</button>
					<button
						type="button"
						tabIndex={isOpen ? 0 : -1}
						onClick={onCycleSort}
						className={`w-full py-3 px-4 flex items-center gap-3 text-left font-medium active:bg-black/5 dark:active:bg-white/10 transition-colors ${darkMode ? 'text-white' : 'text-black'}`}
					>
						<svg
							aria-hidden="true"
							className="w-5 h-5"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12"
							/>
						</svg>
						<span>Sorting: {sortLabel}</span>
					</button>
				</div>
			</div>
		</>
	);
}
