'use client';

import type { RefObject } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ProcessRow } from './activityMetrics';

export interface ForceQuitDialogProps {
	process: ProcessRow;
	dialogRef: RefObject<HTMLDivElement>;
	onCancel: () => void;
	onConfirm: () => void;
}

export function ForceQuitDialog({ process, dialogRef, onCancel, onConfirm }: ForceQuitDialogProps) {
	return (
		<div
			className="motion-smooth-fade absolute inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
			onClick={onCancel}
		>
			<div
				ref={dialogRef}
				role="alertdialog"
				aria-modal="true"
				aria-labelledby="force-quit-title"
				aria-describedby="force-quit-desc"
				onClick={event => event.stopPropagation()}
				onKeyDown={event => {
					if (event.key === 'Escape') {
						event.stopPropagation();
						onCancel();
					}
				}}
				className="motion-alert-enter w-full max-w-[320px] rounded-xl bg-white dark:bg-[#2a2a2d] text-gray-900 dark:text-white border border-black/10 dark:border-white/15 shadow-2xl p-5"
			>
				<div className="flex items-start gap-3">
					<div className="w-9 h-9 rounded-full bg-[#ff3b30]/12 dark:bg-[#ff453a]/18 text-[#ff3b30] dark:text-[#ff453a] flex items-center justify-center shrink-0">
						<AlertTriangle size={18} aria-hidden="true" />
					</div>
					<div className="min-w-0">
						<h2 id="force-quit-title" className="text-[13px] font-semibold leading-snug">
							Force quit &ldquo;{process.name}&rdquo;?
						</h2>
						<p
							id="force-quit-desc"
							className="mt-1.5 text-[12px] leading-relaxed text-gray-600 dark:text-gray-300"
						>
							This will immediately close{' '}
							{process.windowCount === 1
								? 'its open window'
								: `all ${process.windowCount || 'active'} windows`}{' '}
							and quit the process (PID {process.pid}). Unsaved changes may be lost.
						</p>
					</div>
				</div>
				<div className="mt-5 flex items-center justify-end gap-2">
					<button
						type="button"
						onClick={onCancel}
						autoFocus
						className="px-3.5 py-1.5 rounded-md text-[12px] font-medium bg-black/[0.06] dark:bg-white/[0.1] hover:bg-black/[0.1] dark:hover:bg-white/[0.16] text-gray-900 dark:text-white active:scale-[0.98] transition-all"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={onConfirm}
						className="px-3.5 py-1.5 rounded-md text-[12px] font-medium bg-[#ff3b30] hover:bg-[#e03229] text-white shadow-xs active:scale-[0.98] transition-all"
					>
						Force Quit
					</button>
				</div>
			</div>
		</div>
	);
}
