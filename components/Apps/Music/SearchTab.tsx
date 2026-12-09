'use client';

import { LoaderCircle, Search as SearchIcon, X } from 'lucide-react';
import type { DemoTrack } from './library';
import { TrackList } from './TrackRow';

const FEATURED_ARTISTS = [
	'Tulus',
	'Hindia',
	'Coldplay',
	'Taylor Swift',
	'The Weeknd',
	'Billie Eilish',
	'Daft Punk',
];

interface SearchTabProps {
	rowCard: string;
	searchQuery: string;
	results: DemoTrack[];
	catalogTracks: DemoTrack[];
	catalogLoading: boolean;
	catalogError: string | null;
	liked: string[];
	currentTrackId: string | null;
	isPlaying: boolean;
	onSearchChange: (value: string) => void;
	onSearchAppleMusic: (term: string) => void;
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onToggleLike: (id: string, track?: DemoTrack) => void;
	onContentScroll?: (scrollTop: number) => void;
}

export function SearchTab({
	rowCard,
	searchQuery,
	results,
	catalogTracks,
	catalogLoading,
	catalogError,
	liked,
	currentTrackId,
	isPlaying,
	onSearchChange,
	onSearchAppleMusic,
	onPlayTrack,
	onToggleLike,
	onContentScroll,
}: SearchTabProps) {
	const trimmed = searchQuery.trim();

	return (
		<>
			<div className="pt-4 @xl:pt-5 px-4 @xl:px-6 pb-2 shrink-0">
				<h1 className="text-ios-large-title @xl:text-[22px] @xl:leading-tight @xl:font-bold @xl:tracking-[-0.015em]">
					Search
				</h1>
			</div>
			<div className="px-4 @xl:px-6 pb-2.5 shrink-0 space-y-2.5">
				<form
					onSubmit={e => {
						e.preventDefault();
						if (trimmed) onSearchAppleMusic(trimmed);
					}}
					className="flex items-center gap-2"
				>
					<div className="flex-1 flex items-center rounded-[12px] @xl:rounded-lg px-3 h-10 @xl:h-8 bg-[#767680]/12 dark:bg-[#767680]/24 transition-colors">
						<SearchIcon aria-hidden="true" size={15} className="text-[#8e8e93] mr-2 shrink-0" />
						<input
							id="music-search-input"
							name="music-search-query"
							type="search"
							autoComplete="off"
							autoCorrect="off"
							spellCheck={false}
							value={searchQuery}
							onChange={e => onSearchChange(e.target.value)}
							placeholder="Artists, Songs, Lyrics, and More"
							aria-label="Search songs"
							className="flex-1 bg-transparent text-gray-900 dark:text-white border-none outline-none text-[16px] @xl:text-[13px] placeholder-[#8e8e93] min-w-0 appearance-none [&::-webkit-search-cancel-button]:hidden"
						/>
						{catalogLoading && (
							<LoaderCircle
								aria-hidden="true"
								size={14}
								className="animate-spin text-[#fa2d48] ml-2 shrink-0"
							/>
						)}
						{searchQuery && (
							<button
								type="button"
								onClick={() => onSearchChange('')}
								aria-label="Clear search"
								className="text-gray-500 dark:text-gray-400 hover:text-current ml-2 shrink-0"
							>
								<X aria-hidden="true" size={14} />
							</button>
						)}
					</div>
				</form>
				<div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
					{FEATURED_ARTISTS.map(artist => (
						<button
							key={artist}
							type="button"
							onClick={() => {
								onSearchChange(artist);
								onSearchAppleMusic(artist);
							}}
							className="px-2.5 py-1 rounded-full text-[12px] font-medium bg-black/5 dark:bg-white/[0.08] hover:bg-[#fa2d48]/15 hover:text-[#fa2d48] transition-colors shrink-0"
						>
							{artist}
						</button>
					))}
				</div>
			</div>
			<div
				onScroll={onContentScroll ? e => onContentScroll(e.currentTarget.scrollTop) : undefined}
				className="flex-1 overflow-y-auto pb-40 @xl:pb-6 space-y-4"
			>
				{catalogTracks.length > 0 && (
					<div>
						<div className="px-4 @xl:px-6 pb-1.5 text-[13px] font-semibold tracking-tight text-gray-900 dark:text-white">
							Songs
						</div>
						<TrackList
							tracks={catalogTracks}
							rowCard={rowCard}
							liked={liked}
							currentTrackId={currentTrackId}
							isPlaying={isPlaying}
							subtitleMode="album"
							titleClassName="text-base @xl:text-[14px]"
							artClassName="w-11 h-11 @xl:w-10 @xl:h-10"
							onPlayTrack={onPlayTrack}
							onToggleLike={onToggleLike}
						/>
					</div>
				)}
				{catalogError && (
					<p className="px-4 @xl:px-6 text-xs text-gray-500 dark:text-gray-400">{catalogError}</p>
				)}
				{results.length === 0 &&
				catalogTracks.length === 0 &&
				!catalogLoading &&
				trimmed.length >= 2 ? (
					<div className="flex flex-col items-center justify-center py-12 text-gray-500 dark:text-gray-400 px-8 text-center">
						<p className="text-base font-semibold mb-1">No Results</p>
						<p className="text-xs">Nothing matches “{trimmed}”.</p>
					</div>
				) : (
					results.length > 0 && (
						<div>
							{catalogTracks.length > 0 && (
								<div className="px-4 @xl:px-6 pb-1.5 text-[13px] font-semibold tracking-tight text-gray-900 dark:text-white">
									In Your Library
								</div>
							)}
							<TrackList
								tracks={results}
								rowCard={rowCard}
								liked={liked}
								currentTrackId={currentTrackId}
								isPlaying={isPlaying}
								subtitleMode="artist"
								titleClassName="text-base @xl:text-[14px]"
								artClassName="w-11 h-11 @xl:w-10 @xl:h-10"
								onPlayTrack={onPlayTrack}
								onToggleLike={onToggleLike}
							/>
						</div>
					)
				)}
			</div>
		</>
	);
}
