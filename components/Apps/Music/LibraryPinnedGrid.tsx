'use client';

import {
	AudioLines,
	ChevronRight,
	Disc3,
	ListMusic,
	MicVocal,
	Music as MusicIcon,
	Star,
} from 'lucide-react';
import type { DemoTrack } from './library';
import type { AlbumGroup, ArtistGroup, PinnedLibraryItem } from './libraryHelpers';
import { TrackArt } from './TrackArt';
import { TrackList } from './TrackRow';
import type { LibrarySection } from './LibraryCategoryView';

const LIBRARY_CATEGORIES = [
	{ kind: 'playlists', label: 'Playlists', icon: ListMusic },
	{ kind: 'artists', label: 'Artists', icon: MicVocal },
	{ kind: 'albums', label: 'Albums', icon: Disc3 },
	{ kind: 'songs', label: 'Songs', icon: MusicIcon },
] as const;

interface LibraryPinnedGridProps {
	tracks: DemoTrack[];
	pinnedItems: PinnedLibraryItem[];
	albums: AlbumGroup[];
	artists: ArtistGroup[];
	rowCard: string;
	liked: string[];
	currentTrackId: string | null;
	isPlaying: boolean;
	onSelectSection: (section: LibrarySection) => void;
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onToggleLike: (id: string, track?: DemoTrack) => void;
}

export function LibraryPinnedGrid({
	tracks,
	pinnedItems,
	albums,
	artists,
	rowCard,
	liked,
	currentTrackId,
	isPlaying,
	onSelectSection,
	onPlayTrack,
	onToggleLike,
}: LibraryPinnedGridProps) {
	return (
		<>
			{/* Mobile Library Showcase: 3x2 Pinned Grid -> Categories -> Recently Added */}
			<div className="@xl:hidden space-y-5 pt-1">
				{pinnedItems.length > 0 && (
					<div className="grid grid-cols-3 gap-x-3 gap-y-3.5 px-4">
						{pinnedItems.map(pin => {
							const isPinPlaying = pin.tracks.some(t => t.id === currentTrackId);
							return (
								<button
									key={pin.id}
									type="button"
									onClick={() => {
										if (pin.kind === 'artist') {
											const match = artists.find(a => a.artist === pin.title);
											if (match) {
												onSelectSection({ kind: 'artists', selectedId: match.id });
												return;
											}
										}
										onPlayTrack(pin.track.id, pin.tracks);
									}}
									className="flex flex-col items-center text-center group active:scale-[0.96] transition-transform min-w-0"
								>
									<div
										className={`relative w-full aspect-square overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.12)] ${
											pin.shape === 'circle' ? 'rounded-full' : 'rounded-[14px]'
										}`}
									>
										<TrackArt
											track={pin.track}
											className={`w-full h-full ${
												pin.shape === 'circle' ? 'rounded-full' : 'rounded-[14px]'
											}`}
										/>
										{isPinPlaying && (
											<span className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-black/65 backdrop-blur-sm flex items-center justify-center text-[#fa2d48]">
												<AudioLines
													aria-hidden="true"
													size={12}
													className={isPlaying ? 'animate-pulse' : ''}
												/>
											</span>
										)}
									</div>
									<span className="mt-1.5 text-[11.5px] font-medium leading-tight truncate w-full px-0.5 text-gray-900 dark:text-white/90">
										{pin.title}
									</span>
								</button>
							);
						})}
					</div>
				)}

				{/* Category Rows */}
				<div className="divide-y divide-black/[0.07] dark:divide-white/[0.09] border-t border-black/[0.07] dark:border-white/[0.09]">
					{LIBRARY_CATEGORIES.map(cat => {
						const Icon = cat.icon;
						return (
							<button
								key={cat.kind}
								type="button"
								onClick={() => onSelectSection({ kind: cat.kind })}
								className="w-full flex items-center justify-between px-4 py-3 active:bg-black/[0.04] dark:active:bg-white/[0.06] transition-colors"
							>
								<span className="flex items-center gap-3.5">
									<Icon
										aria-hidden="true"
										size={20}
										strokeWidth={1.9}
										className="text-[#fa2d48] shrink-0"
									/>
									<span className="text-[17px] font-normal tracking-[-0.01em]">{cat.label}</span>
								</span>
								<ChevronRight
									aria-hidden="true"
									size={18}
									className="text-black/25 dark:text-white/25 shrink-0"
								/>
							</button>
						);
					})}
				</div>

				{/* Recently Added 2-Column Artwork Grid */}
				<div className="px-4 space-y-3">
					<h2 className="text-[20px] font-bold tracking-tight">Recently Added</h2>
					<div className="grid grid-cols-2 gap-3.5">
						{tracks.map(t => {
							const isCurrent = t.id === currentTrackId;
							const isFav = liked.includes(t.id);
							return (
								<div key={t.id} className="min-w-0 relative">
									<button
										type="button"
										onClick={() => onPlayTrack(t.id, tracks)}
										aria-label={`Play ${t.title} by ${t.artist}`}
										className="w-full text-left group active:scale-[0.97] transition-transform"
									>
										<div className="relative w-full aspect-square rounded-[14px] overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.12)]">
											<TrackArt track={t} className="w-full h-full rounded-[14px]" />
											{isCurrent && (
												<span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10px] font-semibold text-white inline-flex items-center gap-1">
													<AudioLines
														aria-hidden="true"
														size={11}
														className={`text-[#fa2d48] ${isPlaying ? 'animate-pulse' : ''}`}
													/>
													Playing
												</span>
											)}
										</div>
										<p
											className={`mt-1.5 text-[13.5px] font-semibold leading-tight truncate ${
												isCurrent ? 'text-[#fa2d48]' : ''
											}`}
										>
											{t.title}
										</p>
										<p className="text-[12px] text-gray-500 dark:text-gray-400 truncate">
											{t.artist}
										</p>
									</button>
									<button
										type="button"
										onClick={() => onToggleLike(t.id, t)}
										aria-label={isFav ? `Unlike ${t.title}` : `Like ${t.title}`}
										aria-pressed={isFav}
										className="ios-glass-circle-dark absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center active:scale-90 transition-transform"
									>
										<Star
											aria-hidden="true"
											size={13}
											className={isFav ? 'text-[#fa2d48]' : 'text-white/85'}
											fill={isFav ? 'currentColor' : 'none'}
										/>
									</button>
								</div>
							);
						})}
					</div>
				</div>
			</div>

			{/* Desktop macOS Library: Recently Added Albums Strip + Full Song Table */}
			<div className="hidden @xl:block space-y-5">
				{albums.length > 0 && (
					<div className="px-6">
						<h2 className="text-[13px] font-semibold text-gray-500 dark:text-gray-400 mb-2.5">
							Recently Added
						</h2>
						<div className="grid grid-cols-4 gap-3.5">
							{albums.slice(0, 4).map(album => {
								const first = album.tracks[0];
								if (!first) return null;
								return (
									<button
										key={album.id}
										type="button"
										onClick={() => onPlayTrack(first.id, album.tracks)}
										className="text-left group active:scale-[0.98] transition-transform min-w-0"
									>
										<div className="w-full aspect-square rounded-[12px] overflow-hidden shadow-sm">
											<TrackArt track={first} className="w-full h-full rounded-[12px]" />
										</div>
										<p className="mt-1.5 text-[12.5px] font-semibold truncate">{album.album}</p>
										<p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
											{album.artist}
										</p>
									</button>
								);
							})}
						</div>
					</div>
				)}
				<TrackList
					tracks={tracks}
					rowCard={rowCard}
					liked={liked}
					currentTrackId={currentTrackId}
					isPlaying={isPlaying}
					onPlayTrack={onPlayTrack}
					onToggleLike={onToggleLike}
				/>
			</div>
		</>
	);
}
