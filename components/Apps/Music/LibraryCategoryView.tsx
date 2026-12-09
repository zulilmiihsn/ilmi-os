'use client';

import { ChevronLeft, ChevronRight, ListMusic, Star } from 'lucide-react';
import type { DemoTrack } from './library';
import type { AlbumGroup, ArtistGroup } from './libraryHelpers';
import { TrackArt } from './TrackArt';
import { PlayShuffleBar, TrackList } from './TrackRow';

export type LibrarySection =
	| { kind: 'home' }
	| { kind: 'playlists' }
	| { kind: 'artists'; selectedId?: string }
	| { kind: 'albums'; selectedId?: string }
	| { kind: 'songs' };

interface LibraryCategoryViewProps {
	section: Exclude<LibrarySection, { kind: 'home' }>;
	tracks: DemoTrack[];
	favoriteTracks: DemoTrack[];
	albums: AlbumGroup[];
	artists: ArtistGroup[];
	rowCard: string;
	liked: string[];
	currentTrackId: string | null;
	isPlaying: boolean;
	onSelectSection: (section: LibrarySection) => void;
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onPlayShuffled?: (pool: DemoTrack[]) => void;
	onToggleLike: (id: string, track?: DemoTrack) => void;
	onOpenFavorites?: () => void;
	onContentScroll?: (scrollTop: number) => void;
}

export function LibraryCategoryView({
	section,
	tracks,
	favoriteTracks,
	albums,
	artists,
	rowCard,
	liked,
	currentTrackId,
	isPlaying,
	onSelectSection,
	onPlayTrack,
	onPlayShuffled,
	onToggleLike,
	onOpenFavorites,
	onContentScroll,
}: LibraryCategoryViewProps) {
	const selectedArtist =
		section.kind === 'artists' && section.selectedId
			? artists.find(a => a.id === section.selectedId)
			: undefined;
	const selectedAlbum =
		section.kind === 'albums' && section.selectedId
			? albums.find(a => a.id === section.selectedId)
			: undefined;

	const backLabel = selectedAlbum ? 'Albums' : selectedArtist ? 'Artists' : 'Library';

	const handleBack = () => {
		if (selectedAlbum) {
			onSelectSection({ kind: 'albums' });
		} else if (selectedArtist) {
			onSelectSection({ kind: 'artists' });
		} else {
			onSelectSection({ kind: 'home' });
		}
	};

	const sectionTitle =
		section.kind === 'playlists'
			? 'Playlists'
			: section.kind === 'artists'
				? (selectedArtist?.artist ?? 'Artists')
				: section.kind === 'albums'
					? (selectedAlbum?.album ?? 'Albums')
					: 'Songs';

	const allSongsPlaylistTitle =
		artists.length === 1 && artists[0] ? `${artists[0].artist} Essentials` : 'All Library Songs';

	return (
		<div className="flex-1 flex flex-col min-h-0 overflow-hidden ios-push-right">
			<div className="pt-3 px-4 pb-2 shrink-0 flex items-center justify-between gap-2">
				<button
					type="button"
					onClick={handleBack}
					className="ios-glass-pill inline-flex items-center gap-0.5 h-[36px] pl-2 pr-3.5 rounded-full text-[14px] leading-none font-semibold text-[#fa2d48] active:scale-95 transition-transform"
				>
					<ChevronLeft aria-hidden="true" size={18} strokeWidth={2.4} />
					<span>{backLabel}</span>
				</button>
			</div>

			<div
				onScroll={onContentScroll ? e => onContentScroll(e.currentTarget.scrollTop) : undefined}
				className="flex-1 overflow-y-auto pb-44 @xl:pb-6"
			>
				<div className="px-4 @xl:px-6 pb-3">
					<h1 className="text-[28px] @xl:text-[22px] font-bold tracking-tight leading-tight">
						{sectionTitle}
					</h1>
				</div>

				{section.kind === 'songs' && (
					<>
						<PlayShuffleBar
							pool={tracks}
							onPlayTrack={onPlayTrack}
							onPlayShuffled={onPlayShuffled}
						/>
						<TrackList
							tracks={tracks}
							rowCard={rowCard}
							liked={liked}
							currentTrackId={currentTrackId}
							isPlaying={isPlaying}
							onPlayTrack={onPlayTrack}
							onToggleLike={onToggleLike}
						/>
					</>
				)}

				{section.kind === 'playlists' && (
					<div className="px-4 @xl:px-6 space-y-2.5">
						<button
							type="button"
							onClick={() => {
								if (onOpenFavorites) onOpenFavorites();
							}}
							className="w-full flex items-center gap-3.5 p-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] active:scale-[0.99] transition-transform text-left"
						>
							<span className="w-14 h-14 rounded-[12px] bg-gradient-to-br from-[#fa2d48] to-[#ff6b81] text-white flex items-center justify-center shrink-0 shadow-sm">
								<Star aria-hidden="true" size={24} fill="currentColor" />
							</span>
							<span className="flex-1 min-w-0">
								<span className="block text-[16px] font-semibold truncate">Favorite Songs</span>
								<span className="block text-xs text-gray-500 dark:text-gray-400">
									{favoriteTracks.length} {favoriteTracks.length === 1 ? 'song' : 'songs'}
								</span>
							</span>
							<ChevronRight aria-hidden="true" size={18} className="text-gray-400 shrink-0" />
						</button>

						<button
							type="button"
							onClick={() => onSelectSection({ kind: 'songs' })}
							className="w-full flex items-center gap-3.5 p-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] active:scale-[0.99] transition-transform text-left"
						>
							<span className="w-14 h-14 rounded-[12px] bg-gradient-to-br from-[#2c3e50] to-[#4ca1af] text-white flex items-center justify-center shrink-0 shadow-sm">
								<ListMusic aria-hidden="true" size={24} />
							</span>
							<span className="flex-1 min-w-0">
								<span className="block text-[16px] font-semibold truncate">
									{allSongsPlaylistTitle}
								</span>
								<span className="block text-xs text-gray-500 dark:text-gray-400">
									{tracks.length} {tracks.length === 1 ? 'song' : 'songs'} · Library Mix
								</span>
							</span>
							<ChevronRight aria-hidden="true" size={18} className="text-gray-400 shrink-0" />
						</button>
					</div>
				)}

				{section.kind === 'artists' && !selectedArtist && (
					<div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] border-y border-black/[0.06] dark:border-white/[0.08]">
						{artists.map(artist => {
							const firstTrack = artist.tracks[0];
							return (
								<button
									key={artist.id}
									type="button"
									onClick={() => onSelectSection({ kind: 'artists', selectedId: artist.id })}
									className="w-full flex items-center gap-3.5 px-4 py-2.5 text-left active:opacity-65 transition-opacity"
								>
									{firstTrack && <TrackArt track={firstTrack} className="w-12 h-12 rounded-full" />}
									<span className="flex-1 min-w-0">
										<span className="block text-[16px] font-medium truncate">{artist.artist}</span>
										<span className="block text-xs text-gray-500 dark:text-gray-400">
											{artist.tracks.length} {artist.tracks.length === 1 ? 'song' : 'songs'}
										</span>
									</span>
									<ChevronRight aria-hidden="true" size={17} className="text-gray-400 shrink-0" />
								</button>
							);
						})}
					</div>
				)}

				{section.kind === 'artists' && selectedArtist && (
					<>
						<PlayShuffleBar
							pool={selectedArtist.tracks}
							onPlayTrack={onPlayTrack}
							onPlayShuffled={onPlayShuffled}
						/>
						<TrackList
							tracks={selectedArtist.tracks}
							rowCard={rowCard}
							liked={liked}
							currentTrackId={currentTrackId}
							isPlaying={isPlaying}
							onPlayTrack={onPlayTrack}
							onToggleLike={onToggleLike}
						/>
					</>
				)}

				{section.kind === 'albums' && !selectedAlbum && (
					<div className="grid grid-cols-2 gap-3.5 px-4 @xl:px-6">
						{albums.map(album => {
							const firstTrack = album.tracks[0];
							if (!firstTrack) return null;
							return (
								<button
									key={album.id}
									type="button"
									onClick={() => onSelectSection({ kind: 'albums', selectedId: album.id })}
									className="text-left group active:scale-[0.97] transition-transform"
								>
									<div className="w-full aspect-square rounded-[14px] overflow-hidden shadow-sm">
										<TrackArt track={firstTrack} className="w-full h-full rounded-[14px]" />
									</div>
									<p className="mt-1.5 text-[13.5px] font-semibold leading-tight truncate">
										{album.album}
									</p>
									<p className="text-[12px] text-gray-500 dark:text-gray-400 truncate">
										{album.artist}
									</p>
								</button>
							);
						})}
					</div>
				)}

				{section.kind === 'albums' && selectedAlbum && (
					<>
						{selectedAlbum.tracks[0] && (
							<div className="px-4 pb-4 flex flex-col items-center text-center">
								<div className="w-44 h-44 rounded-[16px] overflow-hidden shadow-lg">
									<TrackArt
										track={selectedAlbum.tracks[0]}
										className="w-full h-full rounded-[16px]"
									/>
								</div>
								<p className="mt-2.5 text-sm font-medium text-[#fa2d48]">{selectedAlbum.artist}</p>
							</div>
						)}
						<PlayShuffleBar
							pool={selectedAlbum.tracks}
							onPlayTrack={onPlayTrack}
							onPlayShuffled={onPlayShuffled}
						/>
						<TrackList
							tracks={selectedAlbum.tracks}
							rowCard={rowCard}
							liked={liked}
							currentTrackId={currentTrackId}
							isPlaying={isPlaying}
							compact
							onPlayTrack={onPlayTrack}
							onToggleLike={onToggleLike}
						/>
					</>
				)}
			</div>
		</div>
	);
}
