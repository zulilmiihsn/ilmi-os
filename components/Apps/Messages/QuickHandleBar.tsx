'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, Pencil, X } from 'lucide-react';
import { useCloudStore } from '../../../stores/cloud';
import { formatIlmiAddress } from '../../../utils/ilmiCloud/protocol';
import { triggerHaptic } from '../../../utils/haptic';

export function QuickHandleBar({ compact = false }: { compact?: boolean }) {
	const handle = useCloudStore(s => s.handle);
	const status = useCloudStore(s => s.status);
	const onlineCount = useCloudStore(s => s.onlinePeers.length);
	const changeHandle = useCloudStore(s => s.changeHandle);

	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState(handle);
	const [saving, setSaving] = useState(false);
	const [copied, setCopied] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setDraft(handle);
	}, [handle]);

	if (!handle) return null;
	const address = formatIlmiAddress(handle);

	const handleCopy = () => {
		triggerHaptic('light');
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(address);
		}
		setCopied(true);
		window.setTimeout(() => setCopied(false), 1500);
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (saving) return;
		setError(null);
		setSaving(true);
		try {
			const res = await changeHandle(draft);
			if (!res.ok) {
				setError(res.error ?? 'Could not update handle.');
				return;
			}
			triggerHaptic('light');
			setEditing(false);
		} finally {
			setSaving(false);
		}
	};

	if (editing) {
		return (
			<form
				onSubmit={e => void handleSubmit(e)}
				onKeyDown={e => {
					if (e.key === 'Escape') {
						e.stopPropagation();
						setEditing(false);
						setDraft(handle);
						setError(null);
					}
				}}
				className={`space-y-1.5 ${compact ? 'px-2 py-1.5' : 'mt-1.5 px-0.5'}`}
			>
				<div className="flex items-center gap-1">
					<div className="flex-1 flex items-center rounded-md border border-black/15 dark:border-white/20 bg-white/80 dark:bg-white/10 px-2 h-7 min-w-0">
						<input
							type="text"
							maxLength={24}
							value={draft}
							onChange={e => setDraft(e.target.value)}
							aria-label="Edit @ilmi.os handle"
							autoFocus
							className="flex-1 bg-transparent border-none outline-none text-[11px] font-mono min-w-0"
						/>
						<span className="text-[10px] font-mono text-[#8e8e93] shrink-0">@ilmi.os</span>
					</div>
					<button
						type="submit"
						disabled={saving}
						aria-label="Save handle"
						className="h-7 px-2 rounded-md bg-ios-blue text-white text-[11px] font-semibold active:scale-95 transition-transform disabled:opacity-50 shrink-0"
					>
						{saving ? '...' : 'Save'}
					</button>
					<button
						type="button"
						onClick={() => {
							setEditing(false);
							setDraft(handle);
							setError(null);
						}}
						aria-label="Cancel handle edit"
						className="h-7 w-7 rounded-md flex items-center justify-center text-[#8e8e93] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
					>
						<X aria-hidden="true" size={12} />
					</button>
				</div>
				{error && (
					<p role="alert" className="text-[10px] text-ios-red leading-tight">
						{error}
					</p>
				)}
			</form>
		);
	}

	return (
		<div
			className={`flex items-center justify-between gap-1.5 text-[11px] text-[#8e8e93] ${
				compact ? 'px-2 py-1' : 'mt-1.5 px-0.5'
			}`}
		>
			<button
				type="button"
				onClick={() => {
					triggerHaptic('light');
					setError(null);
					setDraft(handle);
					setEditing(true);
				}}
				aria-label={`Change handle ${address}`}
				title="Click to change your @ilmi.os handle"
				className="inline-flex items-center gap-1 min-w-0 hover:text-ios-blue transition-colors group text-left"
			>
				<span className="truncate font-mono">{address}</span>
				<Pencil
					aria-hidden="true"
					size={10}
					className="shrink-0 opacity-60 group-hover:opacity-100"
				/>
			</button>
			<div className="inline-flex items-center gap-1.5 shrink-0">
				<button
					type="button"
					onClick={handleCopy}
					aria-label="Copy @ilmi.os address"
					title="Copy address"
					className="p-0.5 hover:text-ios-blue transition-colors"
				>
					{copied ? (
						<Check aria-hidden="true" size={11} className="text-ios-green" />
					) : (
						<Copy aria-hidden="true" size={11} />
					)}
				</button>
				<span className="inline-flex items-center gap-1">
					<span
						aria-hidden="true"
						className={`w-1.5 h-1.5 rounded-full ${
							status === 'connected'
								? 'bg-ios-green'
								: status === 'connecting'
									? 'bg-ios-orange'
									: 'bg-[#8e8e93]/50'
						}`}
					/>
					<span>
						{status === 'connected'
							? onlineCount > 0
								? `${onlineCount} online`
								: 'Live'
							: status === 'connecting'
								? 'Sync'
								: 'Local'}
					</span>
				</span>
			</div>
		</div>
	);
}
