'use client';

import { useRef } from 'react';
import { AudioLines, LoaderCircle, Plus, Search as SearchIcon, Star, X } from 'lucide-react';
import { formatPlayerTime, type DemoTrack } from './library';
import { TrackArt } from './TrackArt';

const FEATURED_ARTISTS = [
	'Tulus',
	'Hindia',
	'Coldplay',
	'Taylor Swift',
	'The Weeknd',
	'Billie Eilish',
	'Daft Punk',
];

interface LibraryTabProps {
	title?: string;
	emptyLabel?: string;
	emptyActionLabel?: string;
	onEmptyAction?: () => void;
	tracks: DemoTrack[];
	rowCard: string;
	liked: string[];
	currentTrackId: string | null;
	isPlaying: boolean;
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onToggleLike: (id: string, track?: DemoTrack) => void;
	onImportFiles: (files: FileList | null) => void;
	onContentScroll?: (scrollTop: number) => void;
	mobileSubHeader?: React.ReactNode;
}

export function LibraryTab({
	title = 'Library',
	emptyLabel,
	emptyActionLabel,
	onEmptyAction,
	tracks,
	rowCard,
	liked,
	currentTrackId,
	isPlaying,
	onPlayTrack,
	onToggleLike,
	onImportFiles,
	onContentScroll,
	mobileSubHeader,
}: LibraryTabProps) {
	const fileInputRef = useRef<HTMLInputElement>(null);

	return (
		<>
			<div className="pt-4 @xl:pt-5 px-4 @xl:px-6 pb-2 @xl:pb-3 shrink-0 flex items-end justify-between gap-3">
				<h1 className="text-ios-large-title @xl:text-[22px] @xl:leading-tight @xl:font-bold @xl:tracking-[-0.015em]">
					{title}
				</h1>
				<button
					type="button"
					onClick={() => fileInputRef.current?.click()}
					aria-label="Import local audio files"
					className="@xl:hidden inline-flex items-center gap-1 py-1 text-[15px] font-medium text-[#fa2d48] active:opacity-60 transition-opacity shrink-0"
				>
					<Plus aria-hidden="true" size={16} strokeWidth={2.2} />
					<span>Import Audio</span>
				</button>
				<input
					ref={fileInputRef}
					id="music-local-upload"
					name="music-local-upload"
					type="file"
					accept="audio/*,.mp3,.m4a,.wav,.ogg"
					multiple
					onChange={e => {
						onImportFiles(e.target.files);
						e.target.value = '';
					}}
					className="hidden"
				/>
			</div>
			{mobileSubHeader}
			<div
				onScroll={onContentScroll ? e => onContentScroll(e.currentTarget.scrollTop) : undefined}
				className="flex-1 overflow-y-auto pb-40 @xl:pb-6"
			>
				{tracks.length === 0 ? (
					<div className="px-6 py-14 flex flex-col items-center justify-center text-center gap-4">
						<p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs">
							{emptyLabel ?? 'No songs in your library.'}
						</p>
						{emptyActionLabel && onEmptyAction && (
							<button
								type="button"
								onClick={onEmptyAction}
								className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#fa2d48] text-white text-[13px] font-semibold shadow-xs hover:bg-[#e5233d] active:scale-[0.97] transition-all"
							>
								<SearchIcon aria-hidden="true" size={14} strokeWidth={2.2} />
								<span>{emptyActionLabel}</span>
							</button>
						)}
					</div>
				) : (
					<div
						className={`border-y border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] @xl:mx-6 @xl:rounded-xl @xl:overflow-hidden @xl:shadow-xs @xl:border ${rowCard}`}
					>
						{tracks.map(t => {
							const isCurrent = t.id === currentTrackId;
							const isFav = liked.includes(t.id);
							return (
								<div
									key={t.id}
									className="flex items-center gap-3 pl-4 pr-2 @xl:pl-3 py-2 @xl:py-1.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors"
								>
									<button
										type="button"
										onClick={() => onPlayTrack(t.id, tracks)}
										aria-label={`Play ${t.title} by ${t.artist}`}
										className="flex-1 flex items-center gap-3 text-left min-w-0 active:opacity-60 transition-opacity py-1"
									>
										<TrackArt track={t} className="w-11 h-11 @xl:w-10 @xl:h-10" />
										<span className="min-w-0 flex-1">
											<span
												className={`flex items-center gap-1.5 text-base @xl:text-[14px] truncate ${
													isCurrent ? 'text-[#fa2d48] font-medium' : 'font-normal'
												}`}
											>
												<span className="truncate">{t.title}</span>
												{isCurrent && (
													<AudioLines
														aria-hidden="true"
														size={14}
														className={`shrink-0 text-[#fa2d48] ${isPlaying ? 'animate-pulse' : 'opacity-60'}`}
													/>
												)}
											</span>
											<span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
												{t.artist} · {formatPlayerTime(t.durationSec)}
											</span>
										</span>
									</button>
									<button
										type="button"
										onClick={() => onToggleLike(t.id, t)}
										aria-label={isFav ? `Unlike ${t.title}` : `Like ${t.title}`}
										aria-pressed={isFav}
										className="w-10 h-10 flex items-center justify-center active:scale-90 transition-transform shrink-0"
									>
										<Star
											aria-hidden="true"
											size={16}
											className={isFav ? 'text-[#fa2d48]' : 'text-gray-400'}
											fill={isFav ? 'currentColor' : 'none'}
										/>
									</button>
								</div>
							);
						})}
					</div>
				)}
			</div>
		</>
	);
}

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
						<SearchIcon
							aria-hidden="true"
							size={15}
							className="text-[#8e8e93] mr-2 shrink-0"
						/>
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
						<div
							className={`border-y border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] @xl:mx-6 @xl:rounded-xl @xl:overflow-hidden @xl:shadow-xs @xl:border ${rowCard}`}
						>
							{catalogTracks.map(t => {
								const isCurrent = t.id === currentTrackId;
								const isFav = liked.includes(t.id);
								return (
									<div
										key={t.id}
										className="flex items-center gap-3 pl-4 pr-2 @xl:pl-3 py-2 @xl:py-1.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors"
									>
										<button
											type="button"
											onClick={() => onPlayTrack(t.id, catalogTracks)}
											aria-label={`Play ${t.title} by ${t.artist}`}
											className="flex-1 flex items-center gap-3 text-left min-w-0 active:opacity-60 transition-opacity py-1"
										>
											<TrackArt track={t} className="w-11 h-11 @xl:w-10 @xl:h-10" />
											<span className="min-w-0 flex-1">
												<span
													className={`flex items-center gap-1.5 text-base @xl:text-[14px] truncate ${
														isCurrent ? 'text-[#fa2d48] font-medium' : 'font-normal'
													}`}
												>
													<span className="truncate">{t.title}</span>
													{isCurrent && (
														<AudioLines
															aria-hidden="true"
															size={14}
															className={`shrink-0 text-[#fa2d48] ${isPlaying ? 'animate-pulse' : 'opacity-60'}`}
														/>
													)}
												</span>
												<span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
													{t.artist} · {t.album}
												</span>
											</span>
										</button>
										<button
											type="button"
											onClick={() => onToggleLike(t.id, t)}
											aria-label={isFav ? `Unlike ${t.title}` : `Like ${t.title}`}
											aria-pressed={isFav}
											className="w-10 h-10 flex items-center justify-center active:scale-90 transition-transform shrink-0"
										>
											<Star
												aria-hidden="true"
												size={16}
												className={isFav ? 'text-[#fa2d48]' : 'text-gray-400'}
												fill={isFav ? 'currentColor' : 'none'}
											/>
										</button>
									</div>
								);
							})}
						</div>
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
							<div
								className={`border-y border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] @xl:mx-6 @xl:rounded-xl @xl:overflow-hidden @xl:shadow-xs @xl:border ${rowCard}`}
							>
								{results.map(t => {
									const isCurrent = t.id === currentTrackId;
									const isFav = liked.includes(t.id);
									return (
										<div
											key={t.id}
											className="flex items-center gap-3 pl-4 pr-2 @xl:pl-3 py-2 @xl:py-1.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors"
										>
											<button
												type="button"
												onClick={() => onPlayTrack(t.id, results)}
												aria-label={`Play ${t.title} by ${t.artist}`}
												className="flex-1 flex items-center gap-3 text-left min-w-0 active:opacity-60 transition-opacity py-1"
											>
												<TrackArt track={t} className="w-11 h-11 @xl:w-10 @xl:h-10" />
												<span className="min-w-0 flex-1">
													<span
														className={`flex items-center gap-1.5 text-base @xl:text-[14px] truncate ${
															isCurrent ? 'text-[#fa2d48] font-medium' : 'font-normal'
														}`}
													>
														<span className="truncate">{t.title}</span>
														{isCurrent && (
															<AudioLines
																aria-hidden="true"
																size={14}
																className={`shrink-0 text-[#fa2d48] ${isPlaying ? 'animate-pulse' : 'opacity-60'}`}
															/>
														)}
													</span>
													<span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
														{t.artist}
													</span>
												</span>
											</button>
											<button
												type="button"
												onClick={() => onToggleLike(t.id, t)}
												aria-label={isFav ? `Unlike ${t.title}` : `Like ${t.title}`}
												aria-pressed={isFav}
												className="w-10 h-10 flex items-center justify-center active:scale-90 transition-transform shrink-0"
											>
												<Star
													aria-hidden="true"
													size={16}
													className={isFav ? 'text-[#fa2d48]' : 'text-gray-400'}
													fill={isFav ? 'currentColor' : 'none'}
												/>
											</button>
										</div>
									);
								})}
							</div>
						</div>
					)
				)}
			</div>
		</>
	);
}
