'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MoreHorizontal, Play, Plus, Radio, Search as SearchIcon, Shuffle } from 'lucide-react';
import type { DemoTrack } from './library';
import { buildPinnedItems, groupTracksByAlbum, groupTracksByArtist } from './libraryHelpers';
import { LibraryCategoryView, type LibrarySection } from './LibraryCategoryView';
import { LibraryPinnedGrid } from './LibraryPinnedGrid';
import { PlayShuffleBar, TrackList } from './TrackRow';

export { SearchTab } from './SearchTab';

// Matches Tailwind v4 `@xl` container query width (36rem = 576px).
const DESKTOP_CONTAINER_WIDTH_PX = 576;

interface LibraryTabProps {
	title?: string;
	emptyLabel?: string;
	emptyActionLabel?: string;
	onEmptyAction?: () => void;
	tracks: DemoTrack[];
	favoriteTracks?: DemoTrack[];
	rowCard: string;
	liked: string[];
	currentTrackId: string | null;
	isPlaying: boolean;
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onPlayShuffled?: (pool: DemoTrack[]) => void;
	onToggleLike: (id: string, track?: DemoTrack) => void;
	onImportFiles: (files: FileList | null) => void;
	onOpenFavorites?: () => void;
	onContentScroll?: (scrollTop: number) => void;
	sharePlayJoined?: boolean;
	sharePlayLabel?: string;
	onToggleSharePlay?: () => void;
}

export function LibraryTab({
	title = 'Library',
	emptyLabel,
	emptyActionLabel,
	onEmptyAction,
	tracks,
	favoriteTracks = [],
	rowCard,
	liked,
	currentTrackId,
	isPlaying,
	onPlayTrack,
	onPlayShuffled,
	onToggleLike,
	onImportFiles,
	onOpenFavorites,
	onContentScroll,
	sharePlayJoined = false,
	sharePlayLabel,
	onToggleSharePlay,
}: LibraryTabProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const moreMenuRef = useRef<HTMLDivElement>(null);
	const moreBtnRef = useRef<HTMLButtonElement>(null);
	const [section, setSection] = useState<LibrarySection>({ kind: 'home' });
	const [moreMenuOpen, setMoreMenuOpen] = useState(false);

	const isLibraryRoot = title === 'Library';
	const pinnedItems = useMemo(() => buildPinnedItems(tracks), [tracks]);
	const albums = useMemo(() => groupTracksByAlbum(tracks), [tracks]);
	const artists = useMemo(() => groupTracksByArtist(tracks), [tracks]);

	// Reset mobile drill-down and overflow menu cleanly when resized to desktop `@xl` width.
	useEffect(() => {
		const el = rootRef.current;
		if (!el || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(entries => {
			const width = entries[0]?.contentRect.width ?? el.clientWidth;
			if (width >= DESKTOP_CONTAINER_WIDTH_PX) {
				setSection(prev => (prev.kind === 'home' ? prev : { kind: 'home' }));
				setMoreMenuOpen(false);
			}
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	// Dismiss mobile options menu on Escape (restoring focus) or outside click.
	useEffect(() => {
		if (!moreMenuOpen) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				setMoreMenuOpen(false);
				moreBtnRef.current?.focus();
			}
		};
		const onPointerDown = (e: MouseEvent) => {
			const target = e.target;
			if (target instanceof Node && !moreMenuRef.current?.contains(target)) {
				setMoreMenuOpen(false);
			}
		};
		document.addEventListener('keydown', onKeyDown);
		document.addEventListener('mousedown', onPointerDown);
		return () => {
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('mousedown', onPointerDown);
		};
	}, [moreMenuOpen]);

	return (
		<div ref={rootRef} className="flex-1 flex flex-col min-h-0 overflow-hidden">
			{isLibraryRoot && section.kind !== 'home' ? (
				<LibraryCategoryView
					section={section}
					tracks={tracks}
					favoriteTracks={favoriteTracks}
					albums={albums}
					artists={artists}
					rowCard={rowCard}
					liked={liked}
					currentTrackId={currentTrackId}
					isPlaying={isPlaying}
					onSelectSection={setSection}
					onPlayTrack={onPlayTrack}
					onPlayShuffled={onPlayShuffled}
					onToggleLike={onToggleLike}
					onOpenFavorites={onOpenFavorites}
					onContentScroll={onContentScroll}
				/>
			) : (
				<>
					<div className="relative pt-4 @xl:pt-5 px-4 @xl:px-6 pb-2 @xl:pb-3 shrink-0 flex items-center justify-between gap-3">
						<h1 className="text-ios-large-title @xl:text-[22px] @xl:leading-tight @xl:font-bold @xl:tracking-[-0.015em]">
							{title}
						</h1>

						{/* Mobile Top-Right Controls: More (•••) + Profile Avatar */}
						<div className="flex items-center gap-2 shrink-0">
							{isLibraryRoot && tracks.length > 0 && (
								<div className="hidden @xl:flex items-center gap-2">
									<button
										type="button"
										onClick={() => {
											const first = tracks[0];
											if (first) onPlayTrack(first.id, tracks);
										}}
										className="h-7 px-3 rounded-full bg-[#fa2d48] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-110 active:scale-95 transition-all"
									>
										<Play aria-hidden="true" size={12} fill="currentColor" />
										<span>Play</span>
									</button>
									<button
										type="button"
										onClick={() => {
											if (onPlayShuffled) onPlayShuffled(tracks);
											else if (tracks[0]) onPlayTrack(tracks[0].id, tracks);
										}}
										className="h-7 px-3 rounded-full bg-[#fa2d48]/14 text-[#fa2d48] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#fa2d48]/20 active:scale-95 transition-all"
									>
										<Shuffle aria-hidden="true" size={12} />
										<span>Shuffle</span>
									</button>
								</div>
							)}

							<div ref={moreMenuRef} className="@xl:hidden relative flex items-center gap-2">
								<button
									ref={moreBtnRef}
									type="button"
									onClick={() => setMoreMenuOpen(prev => !prev)}
									aria-label="Library options"
									aria-haspopup="menu"
									aria-expanded={moreMenuOpen}
									className="w-8 h-8 rounded-full flex items-center justify-center text-gray-800 dark:text-white active:scale-90 transition-transform"
								>
									<MoreHorizontal aria-hidden="true" size={20} strokeWidth={2.2} />
								</button>
								<button
									type="button"
									onClick={() => {
										if (onToggleSharePlay) onToggleSharePlay();
									}}
									aria-label={sharePlayJoined ? 'SharePlay active' : 'Join SharePlay'}
									className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold text-white shadow-xs active:scale-90 transition-transform ${
										sharePlayJoined
											? 'bg-[#fa2d48] ring-2 ring-[#fa2d48]/40'
											: 'bg-gradient-to-br from-[#6366f1] to-[#ec4899]'
									}`}
								>
									I
								</button>

								{moreMenuOpen && (
									<div
										role="menu"
										aria-label="Library options"
										className="motion-fast-enter ios-glass-notification absolute right-0 top-10 z-40 w-52 rounded-[16px] p-1.5 text-gray-900 dark:text-white"
									>
										<button
											type="button"
											role="menuitem"
											onClick={() => {
												setMoreMenuOpen(false);
												fileInputRef.current?.click();
											}}
											className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10 text-left"
										>
											<Plus aria-hidden="true" size={15} className="text-[#fa2d48]" />
											<span>Import Audio</span>
										</button>
										{onPlayShuffled && tracks.length > 0 && (
											<button
												type="button"
												role="menuitem"
												onClick={() => {
													setMoreMenuOpen(false);
													onPlayShuffled(tracks);
												}}
												className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10 text-left"
											>
												<Shuffle aria-hidden="true" size={15} className="text-[#fa2d48]" />
												<span>Shuffle All</span>
											</button>
										)}
										{onToggleSharePlay && (
											<button
												type="button"
												role="menuitem"
												onClick={() => {
													setMoreMenuOpen(false);
													onToggleSharePlay();
												}}
												className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium hover:bg-black/5 dark:hover:bg-white/10 text-left"
											>
												<Radio aria-hidden="true" size={15} className="text-[#fa2d48]" />
												<span className="truncate">
													{sharePlayJoined
														? 'Leave SharePlay'
														: sharePlayLabel || 'Start SharePlay'}
												</span>
											</button>
										)}
									</div>
								)}
							</div>
						</div>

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

					<div
						onScroll={onContentScroll ? e => onContentScroll(e.currentTarget.scrollTop) : undefined}
						className="flex-1 overflow-y-auto pb-44 @xl:pb-6"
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
						) : isLibraryRoot ? (
							<LibraryPinnedGrid
								tracks={tracks}
								pinnedItems={pinnedItems}
								albums={albums}
								artists={artists}
								rowCard={rowCard}
								liked={liked}
								currentTrackId={currentTrackId}
								isPlaying={isPlaying}
								onSelectSection={setSection}
								onPlayTrack={onPlayTrack}
								onToggleLike={onToggleLike}
							/>
						) : (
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
					</div>
				</>
			)}
		</div>
	);
}
