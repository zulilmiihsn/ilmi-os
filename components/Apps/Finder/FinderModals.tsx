'use client';

import React, { useEffect, useRef, useState } from 'react';
import { formatFileSize } from '@/utils/fileSystem';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { DialogState } from './types';

interface FinderModalsProps {
	isTrashView: boolean;
	dialog: DialogState;
	dialogInput: string;
	setDialogInput: (value: string) => void;
	setDialog: (dialog: DialogState) => void;
	dialogError: string | null;
	handleCreateFolder: () => void;
	handleCreateFile: () => void;
	handleRename: () => void;
	handleDelete: () => void;
	handleEmptyTrash: () => void;
}

export const FinderModals: React.FC<FinderModalsProps> = ({
	isTrashView,
	dialog,
	dialogInput,
	setDialogInput,
	setDialog,
	dialogError,
	handleCreateFolder,
	handleCreateFile,
	handleRename,
	handleDelete,
	handleEmptyTrash,
}) => {
	const rootRef = useRef<HTMLDivElement>(null);
	const dialogOpen = dialog.type !== null;
	const { mounted, exiting } = useAnimatedPresence(dialogOpen, 170);
	const [lastDialog, setLastDialog] = useState<DialogState>(dialog);
	useRestoreFocus(dialogOpen, rootRef);
	useFocusTrap(dialogOpen, rootRef);

	useEffect(() => {
		if (dialog.type !== null) {
			setLastDialog(dialog);
		}
	}, [dialog]);

	useEffect(() => {
		if (!dialogOpen) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				setDialog({ type: null });
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [dialogOpen, setDialog]);

	const activeDialog = dialog.type !== null ? dialog : lastDialog;
	if (!mounted || !activeDialog.type) return null;

	const dialogLabel =
		activeDialog.type === 'createFolder'
			? 'New Folder'
			: activeDialog.type === 'createFile'
				? 'New File'
				: activeDialog.type === 'rename'
					? 'Rename Item'
					: activeDialog.type === 'delete'
						? isTrashView
							? 'Delete Permanently'
							: 'Move to Trash'
						: activeDialog.type === 'emptyTrash'
							? 'Empty Trash'
							: activeDialog.targetItem?.name || 'File Preview';

	return (
		<div
			ref={rootRef}
			aria-hidden={exiting || undefined}
			className={`${exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-xs`}
		>
			<div
				role={
					activeDialog.type === 'delete' || activeDialog.type === 'emptyTrash'
						? 'alertdialog'
						: 'dialog'
				}
				aria-modal="true"
				aria-label={dialogLabel}
				className={`${exiting ? 'motion-alert-exit' : 'motion-alert-enter'} bg-white dark:bg-[#2A2A2A] rounded-xl shadow-2xl border border-black/10 dark:border-white/10 w-80 p-5 text-gray-800 dark:text-gray-200`}
			>
				{dialogError && (
					<div
						role="alert"
						className="mb-3 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
					>
						{dialogError}
					</div>
				)}
				{activeDialog.type === 'createFolder' && (
					<>
						<h3 className="font-semibold text-sm mb-3">New Folder</h3>
						<input
							type="text"
							autoFocus
							value={dialogInput}
							onChange={e => setDialogInput(e.target.value)}
							onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
							aria-label="Folder name"
							className="w-full bg-gray-100 dark:bg-white/10 border border-gray-300 dark:border-white/10 rounded-md px-3 py-1.5 text-sm outline-none focus:border-ios-blue mb-4"
						/>
						<div className="flex justify-end gap-2">
							<button
								type="button"
								onClick={() => setDialog({ type: null })}
								className="px-3 py-1 text-xs rounded-md bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 transition-colors"
							>
								Cancel
							</button>
							<button
								type="button"
								onClick={handleCreateFolder}
								className="px-3 py-1 text-xs rounded-md bg-ios-blue text-white hover:brightness-110 font-medium"
							>
								Create
							</button>
						</div>
					</>
				)}

				{activeDialog.type === 'createFile' && (
					<>
						<h3 className="font-semibold text-sm mb-3">New File</h3>
						<input
							type="text"
							autoFocus
							value={dialogInput}
							onChange={e => setDialogInput(e.target.value)}
							onKeyDown={e => e.key === 'Enter' && handleCreateFile()}
							aria-label="File name"
							className="w-full bg-gray-100 dark:bg-white/10 border border-gray-300 dark:border-white/10 rounded-md px-3 py-1.5 text-sm outline-none focus:border-ios-blue mb-4"
						/>
						<div className="flex justify-end gap-2">
							<button
								type="button"
								onClick={() => setDialog({ type: null })}
								className="px-3 py-1 text-xs rounded-md bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 transition-colors"
							>
								Cancel
							</button>
							<button
								type="button"
								onClick={handleCreateFile}
								className="px-3 py-1 text-xs rounded-md bg-ios-blue text-white hover:brightness-110 font-medium"
							>
								Create
							</button>
						</div>
					</>
				)}

				{activeDialog.type === 'rename' && (
					<>
						<h3 className="font-semibold text-sm mb-3">Rename Item</h3>
						<input
							type="text"
							autoFocus
							value={dialogInput}
							onChange={e => setDialogInput(e.target.value)}
							onKeyDown={e => e.key === 'Enter' && handleRename()}
							aria-label="New name"
							className="w-full bg-gray-100 dark:bg-white/10 border border-gray-300 dark:border-white/10 rounded-md px-3 py-1.5 text-sm outline-none focus:border-ios-blue mb-4"
						/>
						<div className="flex justify-end gap-2">
							<button
								type="button"
								onClick={() => setDialog({ type: null })}
								className="px-3 py-1 text-xs rounded-md bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 transition-colors"
							>
								Cancel
							</button>
							<button
								type="button"
								onClick={handleRename}
								className="px-3 py-1 text-xs rounded-md bg-ios-blue text-white hover:brightness-110 font-medium"
							>
								Rename
							</button>
						</div>
					</>
				)}

				{activeDialog.type === 'delete' && (
					<>
						<h3 className="font-semibold text-sm mb-2 text-ios-red">
							{isTrashView ? 'Delete Permanently?' : 'Move to Trash?'}
						</h3>
						<p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
							{isTrashView
								? `Are you sure you want to permanently delete "${activeDialog.targetItem?.name}"? You can't undo this action.`
								: `Move "${activeDialog.targetItem?.name}" to the Trash? You can put it back later from Trash.`}
						</p>
						<div className="flex justify-end gap-2">
							<button
								type="button"
								autoFocus
								onClick={() => setDialog({ type: null })}
								className="px-3 py-1 text-xs rounded-md bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 transition-colors"
							>
								Cancel
							</button>
							<button
								type="button"
								onClick={handleDelete}
								className="px-3 py-1 text-xs rounded-md bg-ios-red text-white hover:brightness-110 font-medium"
							>
								{isTrashView ? 'Delete Permanently' : 'Move to Trash'}
							</button>
						</div>
					</>
				)}

				{activeDialog.type === 'emptyTrash' && (
					<>
						<h3 className="font-semibold text-sm mb-2 text-ios-red">Empty Trash?</h3>
						<p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
							Are you sure you want to permanently erase the items in the Trash? You can&apos;t undo
							this action.
						</p>
						<div className="flex justify-end gap-2">
							<button
								type="button"
								autoFocus
								onClick={() => setDialog({ type: null })}
								className="px-3 py-1 text-xs rounded-md bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 transition-colors"
							>
								Cancel
							</button>
							<button
								type="button"
								onClick={handleEmptyTrash}
								className="px-3 py-1 text-xs rounded-md bg-ios-red text-white hover:brightness-110 font-medium"
							>
								Empty Trash
							</button>
						</div>
					</>
				)}

				{activeDialog.type === 'preview' && activeDialog.targetItem && (
					<>
						<div className="flex justify-between items-center mb-3">
							<h3 className="font-semibold text-sm truncate">{activeDialog.targetItem.name}</h3>
							<button
								type="button"
								autoFocus
								onClick={() => setDialog({ type: null })}
								className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
								aria-label="Close preview"
							>
								×
							</button>
						</div>
						<div className="bg-gray-50 dark:bg-black/40 rounded-md p-3 text-xs font-mono max-h-48 overflow-y-auto mb-3 whitespace-pre-wrap">
							{activeDialog.targetItem.content || '(Empty file)'}
						</div>
						<div className="flex justify-between items-center text-[11px] text-gray-500 dark:text-gray-400">
							<span>Size: {formatFileSize(activeDialog.targetItem.size || 0)}</span>
							<button
								type="button"
								onClick={() => setDialog({ type: null })}
								className="px-3 py-1 text-xs rounded-md bg-ios-blue text-white"
							>
								Done
							</button>
						</div>
					</>
				)}
			</div>
		</div>
	);
};
