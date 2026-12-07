'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
	Check,
	ChevronLeft,
	ChevronRight,
	Download,
	Globe,
	Heart,
	Monitor,
	RotateCw,
	Share,
	SlidersHorizontal,
	Trash2,
	X,
} from 'lucide-react';
import { useRestoreFocus } from '../../../../utils/hooks/useRestoreFocus';
import { useFocusTrap } from '../../../../utils/hooks/useFocusTrap';
import { triggerHaptic } from '../../../../utils/haptic';
import { useSettingsStore } from '../../../../stores/settings';
import { useCloudStore } from '../../../../stores/cloud';
import { appendPhoto } from '../../../../utils/photoStorage';
import { generateId } from '../../../../utils/id';
import {
	buildEditorCssFilter,
	compressPhotoForWall,
	DEFAULT_PHOTO_EDIT,
	hasPhotoEdits,
	PHOTO_EDIT_PRESETS,
	renderEditedPhotoDataUrl,
	type PhotoEditPreset,
	type PhotoEditState,
} from '../photoEditorUtils';
import { formatPhotoDateTime, isSafePhotoDownloadUrl } from '../photoHelpers';
import { PhotoShareStudio } from './PhotoShareStudio';
import type { LocalPhoto } from '../types';

interface PhotoViewerModalProps {
	photo: LocalPhoto | null;
	onClose: () => void;
	onToggleFavorite: (id: string) => void;
	onDelete: (id: string) => void;
	onPrev: () => void;
	onNext: () => void;
	hasPrev: boolean;
	hasNext: boolean;
}

export default function PhotoViewerModal({
	photo,
	onClose,
	onToggleFavorite,
	onDelete,
	onPrev,
	onNext,
	hasPrev,
	hasNext,
}: PhotoViewerModalProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const closeButtonRef = useRef<HTMLButtonElement>(null);
	const touchStartXRef = useRef<number | null>(null);
	const isOpen = Boolean(photo);

	const [panel, setPanel] = useState<'none' | 'edit' | 'share'>('none');
	const [studioOpen, setStudioOpen] = useState(false);
	const [studioSourceUrl, setStudioSourceUrl] = useState<string | null>(null);
	const [edit, setEdit] = useState<PhotoEditState>(DEFAULT_PHOTO_EDIT);
	const [caption, setCaption] = useState('');
	const [busy, setBusy] = useState(false);
	const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

	useEffect(() => {
		setPanel('none');
		setStudioOpen(false);
		setStudioSourceUrl(null);
		setEdit(DEFAULT_PHOTO_EDIT);
		setCaption('');
		setStatusMsg(null);
		setBusy(false);
	}, [photo?.id]);

	// Mounted only while open: restores focus on close/unmount.
	useRestoreFocus(isOpen, rootRef);
	useFocusTrap(isOpen, rootRef);

	useEffect(() => {
		if (!isOpen) return;
		closeButtonRef.current?.focus();
	}, [isOpen]);

	useEffect(() => {
		if (!isOpen) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				if (studioOpen) {
					setStudioOpen(false);
					return;
				}
				onClose();
			} else if (!studioOpen && e.key === 'ArrowLeft' && hasPrev) {
				e.preventDefault();
				onPrev();
			} else if (!studioOpen && e.key === 'ArrowRight' && hasNext) {
				e.preventDefault();
				onNext();
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [isOpen, studioOpen, onClose, onPrev, onNext, hasPrev, hasNext]);

	if (!photo) return null;

	const handleOpenStudio = async () => {
		if (busy) return;
		triggerHaptic('light');
		setPanel('none');
		if (hasPhotoEdits(edit)) {
			setBusy(true);
			try {
				const rendered = await renderEditedPhotoDataUrl(photo.url, edit, 1280);
				setStudioSourceUrl(rendered);
			} catch {
				setStudioSourceUrl(photo.url);
			} finally {
				setBusy(false);
			}
		} else {
			setStudioSourceUrl(photo.url);
		}
		setStudioOpen(true);
	};

	const handleDownload = () => {
		if (!isSafePhotoDownloadUrl(photo.url)) return;
		const link = document.createElement('a');
		link.href = photo.url;
		link.download = photo.title || `${photo.id}.jpg`;
		link.click();
	};

	const handleApplyPreset = (preset: PhotoEditPreset) => {
		triggerHaptic('light');
		const p = PHOTO_EDIT_PRESETS[preset];
		setEdit(prev => ({
			...prev,
			preset,
			brightness: p.brightness,
			contrast: p.contrast,
			saturate: p.saturate,
		}));
	};

	const handleSaveEdit = async () => {
		if (busy) return;
		setBusy(true);
		setStatusMsg(null);
		try {
			const rendered = await renderEditedPhotoDataUrl(photo.url, edit);
			const saved = appendPhoto({
				id: generateId('photo'),
				url: rendered,
				date: new Date().toISOString(),
				type: 'photo',
				source: photo.source ?? 'import',
				isFavorite: false,
				title: photo.title ? `${photo.title} (Edited)` : 'Edited Photo',
			});
			if (!saved.ok) {
				setStatusMsg({ type: 'error', text: saved.message });
				return;
			}
			triggerHaptic('medium');
			setPanel('none');
			setEdit(DEFAULT_PHOTO_EDIT);
			setStatusMsg({ type: 'ok', text: 'Edited copy saved to your Library.' });
		} catch (err) {
			setStatusMsg({
				type: 'error',
				text: err instanceof Error ? err.message : 'Could not save edited photo.',
			});
		} finally {
			setBusy(false);
		}
	};

	const handleSetAsWallpaper = async () => {
		if (busy) return;
		setBusy(true);
		setStatusMsg(null);
		try {
			const finalUrl = hasPhotoEdits(edit)
				? await renderEditedPhotoDataUrl(photo.url, edit, 1440)
				: await renderEditedPhotoDataUrl(photo.url, DEFAULT_PHOTO_EDIT, 1440);
			useSettingsStore.getState().setWallpaper(finalUrl);
			triggerHaptic('medium');
			setStatusMsg({ type: 'ok', text: 'Applied as iLmi OS Wallpaper.' });
		} catch (err) {
			setStatusMsg({
				type: 'error',
				text: err instanceof Error ? err.message : 'Could not apply wallpaper.',
			});
		} finally {
			setBusy(false);
		}
	};

	const handleShareToWall = async (e: React.FormEvent) => {
		e.preventDefault();
		if (busy) return;
		setBusy(true);
		setStatusMsg(null);
		try {
			const baseUrl = hasPhotoEdits(edit)
				? await renderEditedPhotoDataUrl(photo.url, edit, 720)
				: photo.url;
			const compressed = await compressPhotoForWall(baseUrl);
			const res = await useCloudStore.getState().publishSharedPhoto(compressed, caption);
			if (!res.ok) {
				setStatusMsg({ type: 'error', text: res.error ?? 'Could not share photo.' });
				return;
			}
			triggerHaptic('medium');
			setCaption('');
			setPanel('none');
			setStatusMsg({ type: 'ok', text: 'Posted to Shared Wall.' });
		} catch (err) {
			setStatusMsg({
				type: 'error',
				text: err instanceof Error ? err.message : 'Could not compress photo for sharing.',
			});
		} finally {
			setBusy(false);
		}
	};

	const handleTouchStart = (e: React.TouchEvent) => {
		const touch = e.touches[0];
		if (!touch) return;
		touchStartXRef.current = touch.clientX;
	};

	const handleTouchEnd = (e: React.TouchEvent) => {
		const startX = touchStartXRef.current;
		touchStartXRef.current = null;
		const touch = e.changedTouches[0];
		if (startX === null || !touch) return;
		const deltaX = touch.clientX - startX;
		if (deltaX <= -40 && hasNext) {
			triggerHaptic('light');
			onNext();
		} else if (deltaX >= 40 && hasPrev) {
			triggerHaptic('light');
			onPrev();
		}
	};

	return (
		<div
			ref={rootRef}
			role="dialog"
			aria-modal="true"
			aria-label="Photo preview"
			className="absolute inset-0 z-50 flex flex-col bg-[#0d0d0f]/95 backdrop-blur-xl text-white"
			onClick={onClose}
		>
			{/* Top Bar */}
			<div
				className="flex items-center justify-between px-4 pt-3 md:pt-5 pb-3 bg-gradient-to-b from-black/60 to-transparent z-10"
				onClick={e => e.stopPropagation()}
			>
				<div className="min-w-0">
					<p className="text-sm font-semibold truncate">{formatPhotoDateTime(photo.date)}</p>
					<p className="text-[11px] text-white/60">
						{photo.source === 'import' ? photo.title || 'Imported Photo' : 'Camera'}
					</p>
				</div>
				<button
					ref={closeButtonRef}
					type="button"
					onClick={onClose}
					className="text-white/85 hover:text-white p-2 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all"
					aria-label="Close photo preview"
				>
					<X aria-hidden="true" className="w-5 h-5" />
				</button>
			</div>

			{/* Main Image Canvas */}
			<div
				className="flex-1 relative flex items-center justify-center px-0 md:px-10 min-h-0"
				onTouchStart={handleTouchStart}
				onTouchEnd={handleTouchEnd}
			>
				{hasPrev && (
					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							triggerHaptic('light');
							onPrev();
						}}
						aria-label="Previous photo"
						className="hidden md:flex absolute left-3 z-10 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white/90 active:scale-95 transition-all"
					>
						<ChevronLeft aria-hidden="true" className="w-5 h-5" />
					</button>
				)}

				<div
					className="relative w-full h-full md:max-w-4xl md:max-h-[72vh]"
					onClick={e => e.stopPropagation()}
				>
					<Image
						src={photo.url}
						alt={photo.title || 'Photo preview'}
						fill
						className="object-contain rounded-none md:rounded-lg transition-transform duration-200"
						style={{
							filter: buildEditorCssFilter(edit),
							transform: `rotate(${edit.rotation}deg)`,
						}}
						unoptimized
						priority
					/>
				</div>

				{hasNext && (
					<button
						type="button"
						onClick={e => {
							e.stopPropagation();
							triggerHaptic('light');
							onNext();
						}}
						aria-label="Next photo"
						className="hidden md:flex absolute right-3 z-10 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white/90 active:scale-95 transition-all"
					>
						<ChevronRight aria-hidden="true" className="w-5 h-5" />
					</button>
				)}
			</div>

			{/* Feedback Toast */}
			{statusMsg && (
				<div
					role={statusMsg.type === 'error' ? 'alert' : 'status'}
					onClick={e => e.stopPropagation()}
					className="z-20 mx-auto mb-2 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#1c1c1e]/90 border border-white/15 flex items-center gap-1.5"
				>
					{statusMsg.type === 'ok' && <Check aria-hidden="true" size={13} className="text-emerald-400" />}
					<span className={statusMsg.type === 'error' ? 'text-red-300' : 'text-white'}>
						{statusMsg.text}
					</span>
				</div>
			)}

			{/* Quick Photo Editor Drawer */}
			{panel === 'edit' && (
				<div
					onClick={e => e.stopPropagation()}
					className="z-20 mx-auto w-[min(92vw,460px)] mb-2 p-3.5 rounded-2xl bg-[#1c1c1e]/95 backdrop-blur-2xl border border-white/15 space-y-3"
				>
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-1.5 flex-wrap">
							{(Object.keys(PHOTO_EDIT_PRESETS) as PhotoEditPreset[]).map(presetKey => (
								<button
									key={presetKey}
									type="button"
									onClick={() => handleApplyPreset(presetKey)}
									className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all active:scale-95 ${
										edit.preset === presetKey
											? 'bg-ios-blue text-white'
											: 'bg-white/10 text-white/80 hover:bg-white/15'
									}`}
								>
									{PHOTO_EDIT_PRESETS[presetKey].label}
								</button>
							))}
						</div>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setEdit(prev => ({ ...prev, rotation: (prev.rotation + 90) % 360 }));
							}}
							aria-label="Rotate 90 degrees"
							title="Rotate 90°"
							className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white active:scale-90 shrink-0"
						>
							<RotateCw aria-hidden="true" size={14} />
						</button>
					</div>

					<div className="grid grid-cols-3 gap-3 text-[11px]">
						<label className="space-y-1">
							<span className="flex justify-between text-white/70">
								<span>Bright</span>
								<span className="tabular-nums">{edit.brightness}%</span>
							</span>
							<input
								type="range"
								min={50}
								max={150}
								value={edit.brightness}
								onChange={e => setEdit(prev => ({ ...prev, brightness: Number(e.target.value) }))}
								className="w-full h-1 accent-[#0a84ff] cursor-pointer"
							/>
						</label>
						<label className="space-y-1">
							<span className="flex justify-between text-white/70">
								<span>Contrast</span>
								<span className="tabular-nums">{edit.contrast}%</span>
							</span>
							<input
								type="range"
								min={50}
								max={150}
								value={edit.contrast}
								onChange={e => setEdit(prev => ({ ...prev, contrast: Number(e.target.value) }))}
								className="w-full h-1 accent-[#0a84ff] cursor-pointer"
							/>
						</label>
						<label className="space-y-1">
							<span className="flex justify-between text-white/70">
								<span>Color</span>
								<span className="tabular-nums">{edit.saturate}%</span>
							</span>
							<input
								type="range"
								min={0}
								max={200}
								value={edit.saturate}
								onChange={e => setEdit(prev => ({ ...prev, saturate: Number(e.target.value) }))}
								className="w-full h-1 accent-[#0a84ff] cursor-pointer"
							/>
						</label>
					</div>

					<div className="flex items-center justify-between pt-1">
						<button
							type="button"
							onClick={() => setEdit(DEFAULT_PHOTO_EDIT)}
							className="text-xs text-white/70 hover:text-white"
						>
							Reset
						</button>
						<button
							type="button"
							onClick={() => void handleSaveEdit()}
							disabled={busy || !hasPhotoEdits(edit)}
							className="px-3.5 py-1.5 rounded-full bg-ios-blue text-white text-xs font-semibold active:scale-95 disabled:opacity-40"
						>
							{busy ? 'Saving…' : 'Save Copy'}
						</button>
					</div>
				</div>
			)}

			{/* Share to Community Wall Bar */}
			{panel === 'share' && (
				<form
					onSubmit={e => void handleShareToWall(e)}
					onClick={e => e.stopPropagation()}
					className="z-20 mx-auto w-[min(92vw,440px)] mb-2 p-2.5 rounded-2xl bg-[#1c1c1e]/95 backdrop-blur-2xl border border-white/15 flex items-center gap-2"
				>
					<input
						type="text"
						maxLength={140}
						value={caption}
						onChange={e => setCaption(e.target.value)}
						placeholder="Add a caption for Shared Wall..."
						aria-label="Shared photo caption"
						autoFocus
						className="flex-1 bg-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/50 outline-none focus:ring-1 focus:ring-ios-blue"
					/>
					<button
						type="submit"
						disabled={busy}
						className="px-3.5 py-1.5 rounded-xl bg-ios-blue text-white text-xs font-semibold active:scale-95 disabled:opacity-45 shrink-0"
					>
						{busy ? 'Posting…' : 'Post'}
					</button>
				</form>
			)}

			{/* Bottom iOS/macOS Photos Action Pill */}
			<div
				className="pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-3 flex justify-center z-10"
				onClick={e => e.stopPropagation()}
			>
				<div className="inline-flex items-center gap-4 md:gap-5 px-5 md:px-6 py-2.5 rounded-full bg-[#1c1c1e]/85 backdrop-blur-2xl border border-white/15 shadow-lg">
					{(hasPrev || hasNext) && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								onPrev();
							}}
							disabled={!hasPrev}
							aria-label="Previous photo"
							className="md:hidden p-1.5 rounded-full hover:bg-white/10 text-white/90 disabled:opacity-30 active:scale-90 transition-all"
						>
							<ChevronLeft aria-hidden="true" className="w-5 h-5" />
						</button>
					)}

					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							onToggleFavorite(photo.id);
						}}
						aria-label={photo.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
						aria-pressed={Boolean(photo.isFavorite)}
						className="p-1.5 rounded-full hover:bg-white/10 active:scale-90 transition-all"
					>
						<Heart
							aria-hidden="true"
							className={`w-5 h-5 transition-colors ${
								photo.isFavorite ? 'text-ios-red fill-ios-red' : 'text-white/90'
							}`}
						/>
					</button>

					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setPanel(prev => (prev === 'edit' ? 'none' : 'edit'));
						}}
						aria-label="Edit photo"
						aria-pressed={panel === 'edit'}
						title="Edit photo"
						className={`p-1.5 rounded-full active:scale-90 transition-all ${
							panel === 'edit' ? 'bg-ios-blue text-white' : 'hover:bg-white/10 text-white/90'
						}`}
					>
						<SlidersHorizontal aria-hidden="true" className="w-5 h-5" />
					</button>

					<button
						type="button"
						onClick={() => void handleOpenStudio()}
						disabled={busy}
						aria-label="Open iOS Share Studio"
						title="Share Card, Lock Screen & Sticker"
						className="p-1.5 rounded-full hover:bg-white/10 text-white/90 active:scale-90 transition-all disabled:opacity-45"
					>
						<Share aria-hidden="true" className="w-5 h-5" />
					</button>

					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							setPanel(prev => (prev === 'share' ? 'none' : 'share'));
						}}
						aria-label="Share to community wall"
						aria-pressed={panel === 'share'}
						title="Share to Shared Wall"
						className={`p-1.5 rounded-full active:scale-90 transition-all ${
							panel === 'share' ? 'bg-ios-blue text-white' : 'hover:bg-white/10 text-white/90'
						}`}
					>
						<Globe aria-hidden="true" className="w-5 h-5" />
					</button>

					<button
						type="button"
						onClick={() => void handleSetAsWallpaper()}
						disabled={busy}
						aria-label="Set as wallpaper"
						title="Use as Wallpaper"
						className="p-1.5 rounded-full hover:bg-white/10 text-white/90 active:scale-90 transition-all disabled:opacity-45"
					>
						<Monitor aria-hidden="true" className="w-5 h-5" />
					</button>

					<button
						type="button"
						onClick={handleDownload}
						aria-label="Download photo"
						className="p-1.5 rounded-full hover:bg-white/10 text-white/90 active:scale-90 transition-all"
					>
						<Download aria-hidden="true" className="w-5 h-5" />
					</button>

					<button
						type="button"
						onClick={() => {
							triggerHaptic('medium');
							onDelete(photo.id);
						}}
						aria-label="Delete photo"
						className="p-1.5 rounded-full hover:bg-white/10 text-ios-red active:scale-90 transition-all"
					>
						<Trash2 aria-hidden="true" className="w-5 h-5" />
					</button>

					{(hasPrev || hasNext) && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								onNext();
							}}
							disabled={!hasNext}
							aria-label="Next photo"
							className="md:hidden p-1.5 rounded-full hover:bg-white/10 text-white/90 disabled:opacity-30 active:scale-90 transition-all"
						>
							<ChevronRight aria-hidden="true" className="w-5 h-5" />
						</button>
					)}
				</div>
			</div>

			{studioOpen && studioSourceUrl && (
				<PhotoShareStudio
					sourceUrl={studioSourceUrl}
					photoTitle={photo.title}
					onClose={() => setStudioOpen(false)}
					onSavedToLibrary={msg => setStatusMsg({ type: 'ok', text: msg })}
				/>
			)}
		</div>
	);
}
