'use client';

import { useEffect, useRef, useState } from 'react';
import { formatDate, formatFileSize } from '@/utils/fileSystem';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import type { FileItem } from '../types';

interface FilePreviewModalProps {
	item: FileItem | null;
	onClose: () => void;
	darkMode: boolean;
}

export default function FilePreviewModal({ item, onClose, darkMode }: FilePreviewModalProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const open = Boolean(item);
	const { mounted, exiting } = useAnimatedPresence(open, 190);
	const [lastItem, setLastItem] = useState<FileItem | null>(item);
	useRestoreFocus(open, rootRef);
	useFocusTrap(open, rootRef);

	useEffect(() => {
		if (item) {
			setLastItem(item);
		}
	}, [item]);

	const displayItem = item ?? lastItem;
	if (!mounted || !displayItem) return null;

	return (
		<div
			ref={rootRef}
			aria-hidden={exiting || undefined}
			onKeyDown={e => {
				if (open && e.key === 'Escape') {
					e.stopPropagation();
					onClose();
				}
			}}
			onClick={onClose}
			className={`${exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4`}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-label={displayItem.name}
				onClick={e => e.stopPropagation()}
				className={`${exiting ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'} w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl border ${
					darkMode
						? 'bg-[#1c1c1e] border-white/10 text-white'
						: 'bg-white border-black/10 text-black'
				}`}
			>
				<div
					className={`px-4 py-3 backdrop-blur-xl border-b ${
						darkMode ? 'bg-[#2c2c2e]/80 border-white/10' : 'bg-white/80 border-black/8'
					}`}
				>
					<div className="min-w-0">
						<h3 className="text-[15px] font-semibold tracking-tight truncate">
							{displayItem.name}
						</h3>
						<p className="text-[11px] text-gray-500 dark:text-gray-400">
							{typeof displayItem.size === 'number' ? formatFileSize(displayItem.size) : '0 B'} ·{' '}
							{formatDate(displayItem.modified)}
						</p>
					</div>
				</div>

				<div className="p-4">
					<div
						className={`rounded-xl overflow-hidden ${
							darkMode ? 'bg-black/50 text-gray-200' : 'bg-[#f2f2f7] text-gray-800'
						}`}
					>
						<div className="p-3 text-xs font-mono max-h-56 overflow-y-auto whitespace-pre-wrap break-words">
							{displayItem.content || '(Empty file)'}
						</div>
					</div>
				</div>

				<div
					className={`flex justify-end px-4 py-2.5 border-t ${
						darkMode ? 'border-white/10' : 'border-black/5'
					}`}
				>
					<button
						type="button"
						autoFocus
						tabIndex={exiting ? -1 : 0}
						onClick={onClose}
						className="px-4 py-1.5 rounded-full bg-ios-blue text-white text-xs font-semibold active:scale-95 transition-transform"
					>
						Done
					</button>
				</div>
			</div>
		</div>
	);
}
