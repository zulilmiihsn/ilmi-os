'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { triggerHaptic } from '@/utils/haptic';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';

interface SheetFrameProps {
	open: boolean;
	darkMode: boolean;
	portalTarget?: HTMLElement | null;
	title: string;
	actionLabel: string;
	actionDisabled?: boolean;
	busy?: boolean;
	onClose: () => void;
	onSubmit: (e: React.FormEvent) => void;
	children: React.ReactNode;
}

function SheetFrame({
	open,
	darkMode,
	portalTarget,
	title,
	actionLabel,
	actionDisabled = false,
	busy = false,
	onClose,
	onSubmit,
	children,
}: SheetFrameProps) {
	const dialogRef = useRef<HTMLDivElement>(null);
	const closeTimerRef = useRef<number | null>(null);
	const [closing, setClosing] = useState(false);

	useRestoreFocus(open, dialogRef);
	useFocusTrap(open, dialogRef);

	useEffect(() => {
		if (open) setClosing(false);
		return () => {
			if (closeTimerRef.current !== null) {
				window.clearTimeout(closeTimerRef.current);
				closeTimerRef.current = null;
			}
		};
	}, [open]);

	const requestClose = useCallback(() => {
		if (busy || closing) return;
		setClosing(true);
		closeTimerRef.current = window.setTimeout(() => {
			closeTimerRef.current = null;
			onClose();
		}, 180);
	}, [busy, closing, onClose]);

	useEffect(() => {
		if (!open) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				requestClose();
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [open, requestClose]);

	if (!open) return null;

	const sheetContent = (
		<div
			className={`${
				closing ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'
			} absolute inset-0 z-50 flex items-end @xl:items-center justify-center bg-black/45 backdrop-blur-md p-0 @xl:p-4`}
			onClick={e => {
				if (e.target === e.currentTarget) requestClose();
			}}
		>
			<div
				ref={dialogRef}
				role="dialog"
				aria-modal="true"
				aria-label={title}
				className={`${
					closing ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'
				} w-full @xl:max-w-[420px] rounded-t-[28px] @xl:rounded-[22px] overflow-hidden border shadow-2xl pb-[max(env(safe-area-inset-bottom),24px)] @xl:pb-6 ${
					darkMode
						? 'bg-[#1c1c1e]/98 border-white/[0.12] text-white'
						: 'bg-[#f2f2f7]/98 border-black/[0.08] text-black'
				}`}
			>
				<div className="flex @xl:hidden justify-center pt-2.5 pb-0.5">
					<span aria-hidden="true" className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20" />
				</div>

				<form onSubmit={onSubmit}>
					<div className="relative flex items-center justify-center h-12 px-4">
						<button
							type="button"
							disabled={busy || closing}
							onClick={() => {
								triggerHaptic('light');
								requestClose();
							}}
							className="absolute left-4 text-[15px] leading-none font-normal text-ios-blue active:opacity-55 transition-opacity py-2 pr-2 disabled:opacity-35"
						>
							Cancel
						</button>
						<h2 className="text-[16px] font-semibold tracking-[-0.015em] truncate px-20 text-center">
							{title}
						</h2>
						<button
							type="submit"
							disabled={actionDisabled}
							className="absolute right-4 text-[15px] leading-none font-semibold text-ios-blue active:opacity-55 transition-opacity py-2 pl-2 disabled:opacity-35"
						>
							{actionLabel}
						</button>
					</div>

					<div className="px-4 pt-3 space-y-3">{children}</div>
				</form>
			</div>
		</div>
	);

	return portalTarget ? createPortal(sheetContent, portalTarget) : sheetContent;
}

interface EditNameSheetProps {
	open: boolean;
	darkMode: boolean;
	portalTarget?: HTMLElement | null;
	value: string;
	onChange: (value: string) => void;
	onClose: () => void;
	onSubmit: (e: React.FormEvent) => void;
}

export function EditNameSheet({
	open,
	darkMode,
	portalTarget,
	value,
	onChange,
	onClose,
	onSubmit,
}: EditNameSheetProps) {
	return (
		<SheetFrame
			open={open}
			darkMode={darkMode}
			portalTarget={portalTarget}
			title="Name"
			actionLabel="Done"
			actionDisabled={!value.trim()}
			onClose={onClose}
			onSubmit={onSubmit}
		>
			<div
				className={`rounded-[16px] px-4 h-[48px] flex items-center gap-2 border ${
					darkMode ? 'bg-[#2c2c2e] border-white/[0.08]' : 'bg-white border-black/[0.05]'
				}`}
			>
				<label htmlFor="settings-display-name" className="sr-only">
					Display Name
				</label>
				<input
					id="settings-display-name"
					type="text"
					maxLength={32}
					autoFocus
					value={value}
					onChange={e => onChange(e.target.value)}
					placeholder="Your name"
					className="flex-1 min-w-0 bg-transparent border-none outline-none text-[16px] placeholder-[#8e8e93]"
				/>
				{value && (
					<button
						type="button"
						aria-label="Clear display name"
						onClick={() => onChange('')}
						className="w-5 h-5 rounded-full bg-[#8e8e93]/35 text-white flex items-center justify-center shrink-0 active:scale-90 transition-transform"
					>
						<X aria-hidden="true" size={11} strokeWidth={2.5} />
					</button>
				)}
			</div>
			<p className="px-2 text-[12px] leading-relaxed text-[#8e8e93]">
				Your name appears on the Lock Screen, Messages, Mail, and shared iLmi Cloud notes.
			</p>
		</SheetFrame>
	);
}

interface EditHandleSheetProps {
	open: boolean;
	darkMode: boolean;
	portalTarget?: HTMLElement | null;
	value: string;
	saving: boolean;
	cloudConfigured: boolean;
	cloudStatus: string;
	onlinePeersCount: number;
	feedback: { type: 'success' | 'error'; text: string } | null;
	onChange: (value: string) => void;
	onClose: () => void;
	onSubmit: (e: React.FormEvent) => void;
}

export function EditHandleSheet({
	open,
	darkMode,
	portalTarget,
	value,
	saving,
	cloudConfigured,
	cloudStatus,
	onlinePeersCount,
	feedback,
	onChange,
	onClose,
	onSubmit,
}: EditHandleSheetProps) {
	return (
		<SheetFrame
			open={open}
			darkMode={darkMode}
			portalTarget={portalTarget}
			title="iLmi Cloud Address"
			actionLabel={saving ? 'Saving…' : 'Done'}
			actionDisabled={saving || !value.trim()}
			busy={saving}
			onClose={onClose}
			onSubmit={onSubmit}
		>
			<div
				className={`rounded-[16px] px-4 h-[48px] flex items-center gap-1.5 border ${
					darkMode ? 'bg-[#2c2c2e] border-white/[0.08]' : 'bg-white border-black/[0.05]'
				}`}
			>
				<label htmlFor="settings-cloud-handle" className="sr-only">
					iLmi Cloud handle
				</label>
				<input
					id="settings-cloud-handle"
					type="text"
					maxLength={24}
					autoFocus
					value={value}
					onChange={e => onChange(e.target.value)}
					placeholder="yourname"
					className="flex-1 min-w-0 bg-transparent border-none outline-none text-[16px] font-mono placeholder-[#8e8e93]"
				/>
				<span className="text-[14px] font-mono text-[#8e8e93] shrink-0">@ilmi.os</span>
			</div>

			{feedback && (
				<p
					role={feedback.type === 'error' ? 'alert' : 'status'}
					className={`px-2 text-[12px] font-medium ${
						feedback.type === 'error' ? 'text-ios-red' : 'text-emerald-600 dark:text-emerald-400'
					}`}
				>
					{feedback.text}
				</p>
			)}

			<p className="px-2 text-[12px] leading-relaxed text-[#8e8e93]">
				{cloudConfigured
					? cloudStatus === 'connected'
						? `Live relay active · ${onlinePeersCount} peer${onlinePeersCount === 1 ? '' : 's'} online. Other visitors can reach you via Messages and Mail.`
						: 'Live relay configured. Your handle is used across Messages, Mail, and Notes.'
					: 'Local mode. Your @ilmi.os handle is saved locally and shown in Messages and Mail.'}
			</p>
		</SheetFrame>
	);
}

interface RestoreAccountSheetProps {
	open: boolean;
	darkMode: boolean;
	portalTarget?: HTMLElement | null;
	value: string;
	restoring: boolean;
	feedback: { type: 'success' | 'error'; text: string } | null;
	onChange: (value: string) => void;
	onClose: () => void;
	onSubmit: (e: React.FormEvent) => void;
}

export function RestoreAccountSheet({
	open,
	darkMode,
	portalTarget,
	value,
	restoring,
	feedback,
	onChange,
	onClose,
	onSubmit,
}: RestoreAccountSheetProps) {
	return (
		<SheetFrame
			open={open}
			darkMode={darkMode}
			portalTarget={portalTarget}
			title="Restore Account"
			actionLabel={restoring ? 'Restoring…' : 'Restore'}
			actionDisabled={restoring || !value.trim()}
			busy={restoring}
			onClose={onClose}
			onSubmit={onSubmit}
		>
			<div
				className={`rounded-[16px] px-4 h-[48px] flex items-center gap-2 border ${
					darkMode ? 'bg-[#2c2c2e] border-white/[0.08]' : 'bg-white border-black/[0.05]'
				}`}
			>
				<input
					type="password"
					autoFocus
					value={value}
					onChange={e => onChange(e.target.value)}
					placeholder="Paste ilmi1.handle.key"
					aria-label="Account Sync Key"
					autoComplete="off"
					className="flex-1 min-w-0 bg-transparent border-none outline-none text-[15px] font-mono placeholder-[#8e8e93]"
				/>
			</div>

			{feedback && (
				<p
					role={feedback.type === 'error' ? 'alert' : 'status'}
					className={`px-2 text-[12px] font-medium ${
						feedback.type === 'error' ? 'text-ios-red' : 'text-emerald-600 dark:text-emerald-400'
					}`}
				>
					{feedback.text}
				</p>
			)}

			<p className="px-2 text-[12px] leading-relaxed text-[#8e8e93]">
				Paste the private Sync Key copied from another device to restore your handle, contacts,
				messages, and mail without a password.
			</p>
		</SheetFrame>
	);
}
