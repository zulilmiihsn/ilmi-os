'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check, Download, Globe, Heart, Monitor, Trash2 } from 'lucide-react';
import { useCloudStore } from '../../../../stores/cloud';
import { useSettingsStore } from '../../../../stores/settings';
import { appendPhoto } from '../../../../utils/photoStorage';
import { generateId } from '../../../../utils/id';
import { triggerHaptic } from '../../../../utils/haptic';
import type { SharedPhotoRecord } from '../../../../utils/ilmiCloud/protocol';
import { formatPhotoDateTime } from '../photoHelpers';

export default function SharedPhotosWall() {
	const sharedPhotos = useCloudStore(s => s.sharedPhotos);
	const configured = useCloudStore(s => s.configured);
	const myHandle = useCloudStore(s => s.handle);
	const toggleLike = useCloudStore(s => s.toggleSharedPhotoLike);
	const deletePhoto = useCloudStore(s => s.deleteSharedPhoto);
	const setWallpaper = useSettingsStore(s => s.setWallpaper);

	const [savedId, setSavedId] = useState<string | null>(null);
	const [wallpaperId, setWallpaperId] = useState<string | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);

	const handleSaveLocal = (photo: SharedPhotoRecord) => {
		triggerHaptic('light');
		setActionError(null);
		const res = appendPhoto({
			id: generateId('photo'),
			url: photo.imageData,
			date: photo.createdAt,
			type: 'photo',
			source: 'import',
			isFavorite: false,
			title: photo.caption || `From @${photo.ownerHandle}`,
		});
		if (!res.ok) {
			setActionError(res.message);
			return;
		}
		setSavedId(photo.id);
		window.setTimeout(() => setSavedId(cur => (cur === photo.id ? null : cur)), 1800);
	};

	const handleSetWallpaper = (photo: SharedPhotoRecord) => {
		triggerHaptic('medium');
		setWallpaper(photo.imageData);
		setWallpaperId(photo.id);
		window.setTimeout(() => setWallpaperId(cur => (cur === photo.id ? null : cur)), 1800);
	};

	const handleDelete = async (photoId: string) => {
		triggerHaptic('medium');
		setActionError(null);
		const res = await deletePhoto(photoId);
		if (!res.ok) {
			setActionError(res.error ?? 'Could not delete shared photo.');
		}
	};

	if (sharedPhotos.length === 0) {
		return (
			<div className="flex flex-col items-center justify-center py-16 px-6 text-center text-gray-500 dark:text-gray-400">
				<Globe aria-hidden="true" className="w-10 h-10 mb-3 opacity-45" />
				<p className="text-base font-semibold text-gray-900 dark:text-white mb-1">
					iLmi Shared Photo Wall
				</p>
				<p className="text-xs max-w-xs leading-relaxed">
					{configured
						? 'No shared photos yet. Open any photo from Camera or Library and tap Share to Wall.'
						: 'Configure Supabase env keys to share photos live with other visitors.'}
				</p>
			</div>
		);
	}

	return (
		<div className="p-4 pb-safe ios-floating-dock-inset @xl:pb-4 space-y-3">
			{actionError && (
				<div
					role="alert"
					className="px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
				>
					{actionError}
				</div>
			)}

			<div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3.5">
				{sharedPhotos.map(photo => {
					const me = myHandle.toLowerCase();
					const isLiked = photo.likes.some(h => h.toLowerCase() === me);
					const isOwner = photo.ownerHandle.toLowerCase() === me;
					return (
						<article
							key={photo.id}
							className="rounded-2xl overflow-hidden border border-black/8 dark:border-white/10 bg-white dark:bg-[#1c1c1e] shadow-xs flex flex-col min-w-0"
						>
							<div className="relative aspect-[4/3] bg-black/5 dark:bg-black/40 overflow-hidden">
								<Image
									src={photo.imageData}
									alt={photo.caption || `Photo by @${photo.ownerHandle}`}
									fill
									className="object-cover"
									unoptimized
								/>
							</div>

							<div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between min-w-0">
								<div className="min-w-0">
									<p className="text-[12.5px] font-semibold text-gray-900 dark:text-white truncate">
										{photo.ownerName}
									</p>
									<p className="text-[10.5px] text-gray-500 dark:text-gray-400 truncate mt-0.5">
										<span className="font-mono">@{photo.ownerHandle}</span>
										{' · '}
										{formatPhotoDateTime(photo.createdAt)}
									</p>
									{photo.caption && (
										<p className="mt-1.5 text-xs text-gray-700 dark:text-gray-200 leading-snug break-words">
											{photo.caption}
										</p>
									)}
								</div>

								<div className="pt-2 border-t border-black/5 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 min-w-0">
									<button
										type="button"
										onClick={() => {
											triggerHaptic('light');
											void toggleLike(photo.id);
										}}
										aria-label={isLiked ? 'Unlike shared photo' : 'Like shared photo'}
										aria-pressed={isLiked}
										className={`inline-flex items-center gap-1.5 min-h-[36px] @xl:min-h-0 px-3 py-1.5 @xl:px-2 @xl:py-1 rounded-full text-[13px] @xl:text-xs font-medium shrink-0 transition-transform active:scale-95 ${
											isLiked
												? 'bg-ios-red/12 text-ios-red'
												: 'text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10'
										}`}
									>
										<Heart
											aria-hidden="true"
											size={14}
											className={isLiked ? 'fill-ios-red text-ios-red' : ''}
										/>
										<span className="tabular-nums">{photo.likes.length}</span>
									</button>

									<div className="flex items-center gap-1.5 @xl:gap-1 shrink-0">
										<button
											type="button"
											onClick={() => handleSetWallpaper(photo)}
											aria-label="Set shared photo as wallpaper"
											title="Use as Wallpaper"
											className="inline-flex items-center gap-1.5 min-h-[36px] @xl:min-h-0 px-3 py-1.5 @xl:px-2 @xl:py-1 rounded-full @xl:rounded-md bg-black/[0.05] dark:bg-white/[0.08] @xl:bg-transparent @xl:dark:bg-transparent text-[12px] @xl:text-[11px] font-medium text-gray-700 dark:text-gray-200 hover:bg-black/10 dark:hover:bg-white/12 active:scale-95 transition-all whitespace-nowrap"
										>
											{wallpaperId === photo.id ? (
												<Check aria-hidden="true" size={13} className="text-ios-green" />
											) : (
												<Monitor aria-hidden="true" size={13} />
											)}
											<span>{wallpaperId === photo.id ? 'Applied' : 'Wallpaper'}</span>
										</button>
										<button
											type="button"
											onClick={() => handleSaveLocal(photo)}
											aria-label="Save shared photo to library"
											title="Save to Library"
											className="inline-flex items-center gap-1.5 min-h-[36px] @xl:min-h-0 px-3 py-1.5 @xl:px-2 @xl:py-1 rounded-full @xl:rounded-md bg-ios-blue/10 @xl:bg-transparent text-[12px] @xl:text-[11px] font-semibold @xl:font-medium text-ios-blue hover:bg-ios-blue/15 active:scale-95 transition-all whitespace-nowrap"
										>
											{savedId === photo.id ? (
												<Check aria-hidden="true" size={13} className="text-ios-green" />
											) : (
												<Download aria-hidden="true" size={13} />
											)}
											<span>{savedId === photo.id ? 'Saved' : 'Save'}</span>
										</button>
										{isOwner && (
											<button
												type="button"
												onClick={() => void handleDelete(photo.id)}
												aria-label="Delete shared photo"
												title="Delete"
												className="w-9 h-9 @xl:w-auto @xl:h-auto @xl:p-1.5 flex items-center justify-center rounded-full @xl:rounded-md text-ios-red hover:bg-ios-red/10 active:scale-95 transition-all"
											>
												<Trash2 aria-hidden="true" size={15} className="@xl:w-[13px] @xl:h-[13px]" />
											</button>
										)}
									</div>
								</div>
							</div>
						</article>
					);
				})}
			</div>
		</div>
	);
}
