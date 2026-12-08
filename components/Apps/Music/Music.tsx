'use client';

import { useCallback, useId, useRef, useState } from 'react';
import {
	Music as MusicIcon,
	Plus,
	Radio,
	Repeat,
	Repeat1,
	Search,
	Shuffle,
	Star,
} from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import { triggerHaptic } from '@/utils/haptic';
import { nextTabBarCollapsed } from '@/utils/scrollCollapse';
import {
	BackwardFillIcon,
	ForwardFillIcon,
	PauseFillIcon,
	PlayFillIcon,
	SpeakerVolumeIcon,
} from '../../Mobile/ControlCenter/ControlCenterIcons';
import { TrackArt } from './TrackArt';
import { LibraryTab, SearchTab } from './MusicTabs';
import NowPlayingModal from './NowPlayingModal';
import { useMusicPlayer } from './useMusicPlayer';

type Tab = 'library' | 'favorites' | 'search';

function MusicTabIcon({ id, isActive }: { id: Tab; isActive: boolean }) {
	const libraryMaskId = useId();
	switch (id) {
		case 'library':
			return isActive ? (
				<svg aria-hidden="true" className="w-6 h-6" viewBox="0 0 24 24" fill="none">
					<defs>
						<mask id={libraryMaskId}>
							<rect width="24" height="24" fill="white" />
							<path
								d="M11 16.9V12.2l4.5-.85v4.65"
								stroke="black"
								strokeWidth="1.45"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
							<circle cx="9.7" cy="17.1" r="1.45" fill="black" />
							<circle cx="14.2" cy="16.2" r="1.45" fill="black" />
						</mask>
					</defs>
					<path
						d="M8 3.2h8M6 5.8h12"
						stroke="currentColor"
						strokeWidth="1.8"
						strokeLinecap="round"
					/>
					<rect
						x="4"
						y="8.4"
						width="16"
						height="12.6"
						rx="2.75"
						fill="currentColor"
						mask={`url(#${libraryMaskId})`}
					/>
				</svg>
			) : (
				<svg
					aria-hidden="true"
					className="w-6 h-6"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.65"
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<path d="M8 3.2h8M6 5.8h12" />
					<rect x="4" y="8.4" width="16" height="12.6" rx="2.75" />
					<path d="M11 16.9V12.2l4.5-.85v4.65" strokeWidth="1.45" />
					<circle cx="9.7" cy="17.1" r="1.35" fill="currentColor" stroke="none" />
					<circle cx="14.2" cy="16.2" r="1.35" fill="currentColor" stroke="none" />
				</svg>
			);
		case 'favorites':
			return (
				<Star
					aria-hidden="true"
					size={24}
					strokeWidth={isActive ? 2 : 1.7}
					fill={isActive ? 'currentColor' : 'none'}
				/>
			);
		case 'search':
			return <Search aria-hidden="true" size={24} strokeWidth={isActive ? 2.4 : 1.7} />;
	}
}

export default function Music() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const [tab, setTab] = useState<Tab>('library');
	const [tabBarCollapsed, setTabBarCollapsed] = useState(false);
	const lastScrollTopRef = useRef(0);
	const sidebarUploadRef = useRef<HTMLInputElement>(null);
	const player = useMusicPlayer();

	const handleContentScroll = useCallback((scrollTop: number) => {
		setTabBarCollapsed(prev => nextTabBarCollapsed(prev, scrollTop, lastScrollTopRef.current));
		lastScrollTopRef.current = scrollTop;
	}, []);

	const selectTab = useCallback((next: Tab) => {
		setTabBarCollapsed(false);
		lastScrollTopRef.current = 0;
		setTab(next);
	}, []);

	const rowCard = darkMode
		? 'bg-transparent @xl:bg-white/[0.04] @xl:border-white/8'
		: 'bg-transparent @xl:bg-white @xl:border-black/5';

	const favoriteTracks = player.favoriteTracks;
	const progressPct =
		player.duration > 0 ? Math.min(100, Math.max(0, (player.position / player.duration) * 100)) : 0;

	return (
		<div className="music-app @container w-full h-full overflow-hidden font-sans select-none">
			<div
				className={`w-full h-full flex flex-col @xl:flex-row overflow-hidden transition-colors duration-300 ${
					darkMode ? 'bg-black @xl:bg-[#1e1e20] text-white' : 'bg-white text-black'
				}`}
			>
				{/* macOS Desktop Left Sidebar */}
				<aside
					className={`hidden @xl:flex w-[204px] shrink-0 flex-col justify-between p-3 border-r ${
						darkMode
							? 'bg-[#161618] border-white/10 text-white'
							: 'bg-[#f5f5f7] border-black/8 text-gray-900'
					}`}
				>
					<div className="space-y-4">
						<div role="tablist" aria-label="Music sections" className="space-y-4">
							<div>
								<div className="px-2.5 pb-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
									Apple Music
								</div>
								<button
									type="button"
									role="tab"
									aria-selected={tab === 'search'}
									aria-label="Search"
									onClick={() => {
										triggerHaptic('light');
										setTab('search');
									}}
									className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
										tab === 'search'
											? 'bg-[#fa2d48]/15 text-[#fa2d48]'
											: darkMode
												? 'text-gray-200 hover:bg-white/8'
												: 'text-gray-700 hover:bg-black/5'
									}`}
								>
									<Search aria-hidden="true" size={15} className="text-[#fa2d48] shrink-0" />
									<span>Search</span>
								</button>
							</div>

							<div>
								<div className="px-2.5 pb-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
									Library
								</div>
								<div className="space-y-0.5">
									<button
										type="button"
										role="tab"
										aria-selected={tab === 'library'}
										aria-label="Library"
										onClick={() => {
											triggerHaptic('light');
											setTab('library');
										}}
										className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
											tab === 'library'
												? 'bg-[#fa2d48]/15 text-[#fa2d48]'
												: darkMode
													? 'text-gray-200 hover:bg-white/8'
													: 'text-gray-700 hover:bg-black/5'
										}`}
									>
										<span className="flex items-center gap-2.5">
											<MusicIcon aria-hidden="true" size={15} className="text-[#fa2d48] shrink-0" />
											<span>Songs</span>
										</span>
										<span className="text-[11px] opacity-60 tabular-nums">
											{player.libraryTracks.length}
										</span>
									</button>

									<button
										type="button"
										role="tab"
										aria-selected={tab === 'favorites'}
										aria-label="Favorites"
										onClick={() => {
											triggerHaptic('light');
											setTab('favorites');
										}}
										className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
											tab === 'favorites'
												? 'bg-[#fa2d48]/15 text-[#fa2d48]'
												: darkMode
													? 'text-gray-200 hover:bg-white/8'
													: 'text-gray-700 hover:bg-black/5'
										}`}
									>
										<span className="flex items-center gap-2.5">
											<Star aria-hidden="true" size={15} className="text-[#fa2d48] shrink-0" />
											<span>Favorites</span>
										</span>
										{favoriteTracks.length > 0 && (
											<span className="text-[11px] opacity-60 tabular-nums">
												{favoriteTracks.length}
											</span>
										)}
									</button>
								</div>
							</div>
						</div>
					</div>

					{/* Sidebar bottom SharePlay + Import Audio */}
					<div className="space-y-2">
						<div
							className={`rounded-xl p-2.5 border ${
								player.sharePlayJoined
									? 'bg-[#fa2d48]/12 border-[#fa2d48]/30'
									: darkMode
										? 'bg-white/[0.04] border-white/10'
										: 'bg-black/[0.03] border-black/8'
							}`}
						>
							<div className="flex items-center justify-between gap-1.5">
								<span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
									<Radio
										aria-hidden="true"
										size={12}
										className={
											player.sharePlayJoined ? 'text-[#fa2d48] animate-pulse' : 'text-[#fa2d48]'
										}
									/>
									<span>SharePlay</span>
								</span>
								{player.sharePlayJoined ? (
									<button
										type="button"
										onClick={player.leaveSharePlay}
										className="text-[10px] font-semibold text-[#fa2d48] hover:underline"
									>
										Leave
									</button>
								) : (
									<button
										type="button"
										onClick={player.joinSharePlay}
										aria-label="Join SharePlay"
										className="px-2 py-0.5 rounded-full bg-[#fa2d48] text-white text-[10px] font-semibold active:scale-95 transition-transform"
									>
										{player.sharePlaySession ? 'Join' : 'Start'}
									</button>
								)}
							</div>
							<p className="mt-1 text-[10.5px] text-gray-500 dark:text-gray-400 leading-snug truncate">
								{player.sharePlayJoined
									? player.sharePlaySession
										? `Synced · ${player.sharePlaySession.track.title}`
										: 'Live · Pick a song to sync'
									: player.sharePlaySession
										? `@${player.sharePlaySession.hostHandle}: ${player.sharePlaySession.track.title}`
										: 'Listen together with visitors'}
							</p>
						</div>
						<button
							type="button"
							onClick={() => sidebarUploadRef.current?.click()}
							aria-label="Import local audio files"
							className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
								darkMode
									? 'bg-white/8 hover:bg-white/14 text-gray-200'
									: 'bg-black/5 hover:bg-black/10 text-gray-700'
							}`}
						>
							<Plus aria-hidden="true" size={14} className="text-[#fa2d48]" />
							<span>Import Audio</span>
						</button>
						<input
							ref={sidebarUploadRef}
							type="file"
							accept="audio/*,.mp3,.m4a,.wav,.ogg"
							multiple
							onChange={e => {
								player.importLocalFiles(e.target.files);
								e.target.value = '';
							}}
							className="hidden"
						/>
					</div>
				</aside>

				{/* Main Column (Desktop Top Player Bar + Content + Mobile Bottom Controls) */}
				<div className="relative flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
					{/* macOS Desktop Top Playback Bar */}
					<div
						className={`hidden @xl:flex h-[54px] shrink-0 items-center justify-between gap-4 px-4 border-b ${
							darkMode
								? 'bg-[#1c1c1e]/90 border-white/10 text-white'
								: 'bg-[#fafafa]/95 border-black/8 text-gray-900'
						}`}
					>
						{/* Transport Controls */}
						<div className="flex items-center gap-1 shrink-0">
							<button
								type="button"
								onClick={player.toggleShuffle}
								aria-label="Shuffle"
								aria-pressed={player.shuffle}
								className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
									player.shuffle
										? 'text-[#fa2d48] bg-[#fa2d48]/12'
										: 'text-gray-400 hover:text-current'
								}`}
							>
								<Shuffle aria-hidden="true" size={13} />
							</button>
							<button
								type="button"
								onClick={player.playPrev}
								aria-label="Previous track"
								className="w-7 h-7 rounded-md flex items-center justify-center text-current/80 hover:text-current active:scale-90 transition-transform"
							>
								<BackwardFillIcon size={15} />
							</button>
							<button
								type="button"
								onClick={() => {
									if (!player.current) {
										const first = player.libraryTracks[0];
										if (first) player.playTrackId(first.id, player.libraryTracks);
										else selectTab('search');
										return;
									}
									player.togglePlay();
								}}
								aria-label={player.isPlaying ? 'Pause' : 'Play'}
								className="w-8 h-8 rounded-md flex items-center justify-center text-current hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition-all"
							>
								{player.isPlaying ? <PauseFillIcon size={17} /> : <PlayFillIcon size={17} />}
							</button>
							<button
								type="button"
								onClick={player.playNext}
								aria-label="Next track"
								className="w-7 h-7 rounded-md flex items-center justify-center text-current/80 hover:text-current active:scale-90 transition-transform"
							>
								<ForwardFillIcon size={15} />
							</button>
							<button
								type="button"
								onClick={player.cycleRepeat}
								aria-label="Repeat"
								aria-pressed={player.repeat !== 'off'}
								className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
									player.repeat !== 'off'
										? 'text-[#fa2d48] bg-[#fa2d48]/12'
										: 'text-gray-400 hover:text-current'
								}`}
							>
								{player.repeat === 'one' ? (
									<Repeat1 aria-hidden="true" size={13} />
								) : (
									<Repeat aria-hidden="true" size={13} />
								)}
							</button>
						</div>

						{/* Centered macOS LCD Now Playing Capsule */}
						<div
							className={`relative flex-1 max-w-[360px] h-[38px] rounded-lg border overflow-hidden flex items-center ${
								darkMode ? 'bg-white/[0.06] border-white/10' : 'bg-black/[0.04] border-black/8'
							}`}
						>
							{player.current ? (
								<>
									<button
										type="button"
										onClick={() => {
											triggerHaptic('light');
											player.setFullPlayer(true);
										}}
										aria-label={`Open now playing: ${player.current.title}`}
										className="w-full h-full flex items-center gap-2.5 px-2 text-left min-w-0 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors"
									>
										<TrackArt track={player.current} className="w-7 h-7 rounded-[5px]" />
										<span className="flex-1 min-w-0 leading-tight">
											<span className="block text-[12px] font-semibold truncate">
												{player.current.title}
											</span>
											<span className="block text-[10.5px] text-gray-500 dark:text-gray-400 truncate">
												{player.current.artist}
											</span>
										</span>
									</button>
									<div className="absolute bottom-0 left-0 right-0 h-[2px] bg-black/10 dark:bg-white/10 pointer-events-none">
										<div
											className="h-full bg-[#fa2d48] transition-[width] duration-200"
											style={{ width: `${progressPct}%` }}
										/>
									</div>
								</>
							) : (
								<div className="w-full flex items-center justify-center text-gray-400">
									<MusicIcon aria-hidden="true" size={15} className="opacity-50" />
								</div>
							)}
						</div>

						{/* Volume Control */}
						<div className="flex items-center gap-2 w-[108px] shrink-0">
							<SpeakerVolumeIcon
								value={Math.round(player.volume * 100)}
								size={14}
								className="text-gray-400 shrink-0"
							/>
							<input
								type="range"
								min={0}
								max={1}
								step={0.05}
								value={player.volume}
								aria-label="Music volume"
								onChange={e => player.changeVolume(Number(e.target.value))}
								className="w-full h-1 accent-[#fa2d48] cursor-pointer"
							/>
						</div>
					</div>

					{player.sharePlayNotice && (
						<div
							role="alert"
							className="shrink-0 mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-[#fa2d48]/12 text-[#fa2d48] flex items-center justify-between gap-2"
						>
							<span>{player.sharePlayNotice}</span>
							<button
								type="button"
								onClick={() => player.setSharePlayNotice(null)}
								className="font-semibold underline shrink-0"
							>
								Dismiss
							</button>
						</div>
					)}

					{(player.likedCorrupted || player.persistError) && (
						<div
							role="alert"
							className="shrink-0 mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
						>
							{player.likedCorrupted
								? 'Stored likes data is corrupted. Likes are read-only so your saved data is not overwritten.'
								: 'Could not save likes. Storage may be unavailable — changes will be lost on reload.'}
						</div>
					)}

					{tab === 'library' && (
						<LibraryTab
							title="Library"
							tracks={player.libraryTracks}
							rowCard={rowCard}
							liked={player.liked}
							currentTrackId={player.current?.id ?? null}
							isPlaying={player.isPlaying}
							onPlayTrack={player.playTrackId}
							onToggleLike={player.toggleLike}
							onImportFiles={player.importLocalFiles}
							onContentScroll={handleContentScroll}
							emptyLabel="No songs in your library yet. Search Apple Music or import local audio files."
							emptyActionLabel="Search Apple Music"
							onEmptyAction={() => selectTab('search')}
							mobileSubHeader={
								<div className="@xl:hidden px-4 pb-2.5 flex items-center justify-between gap-2">
									<div className="flex items-center gap-1.5 min-w-0 text-xs text-gray-500 dark:text-gray-400">
										<Radio
											aria-hidden="true"
											size={13}
											className={`text-[#fa2d48] shrink-0 ${player.sharePlayJoined ? 'animate-pulse' : ''}`}
										/>
										<span className="truncate">
											{player.sharePlayJoined
												? player.sharePlaySession
													? `SharePlay · ${player.sharePlaySession.track.title}`
													: 'SharePlay Live · Pick a song'
												: player.sharePlaySession
													? `@${player.sharePlaySession.hostHandle} playing ${player.sharePlaySession.track.title}`
													: 'SharePlay Listening Party'}
										</span>
									</div>
									{player.sharePlayJoined ? (
										<button
											type="button"
											onClick={player.leaveSharePlay}
											className="px-2.5 py-1 rounded-full bg-[#fa2d48]/15 text-[#fa2d48] text-[11px] font-semibold shrink-0 active:scale-95"
										>
											Leave
										</button>
									) : (
										<button
											type="button"
											onClick={player.joinSharePlay}
											aria-label="Join SharePlay"
											className="px-2.5 py-1 rounded-full bg-[#fa2d48] text-white text-[11px] font-semibold shrink-0 active:scale-95"
										>
											{player.sharePlaySession ? 'Join' : 'Start'}
										</button>
									)}
								</div>
							}
						/>
					)}

					{tab === 'favorites' && (
						<LibraryTab
							title="Favorites"
							tracks={favoriteTracks}
							rowCard={rowCard}
							liked={player.liked}
							currentTrackId={player.current?.id ?? null}
							isPlaying={player.isPlaying}
							onPlayTrack={player.playTrackId}
							onToggleLike={player.toggleLike}
							onImportFiles={player.importLocalFiles}
							onContentScroll={handleContentScroll}
							emptyLabel="No favorite songs yet. Search Apple Music and tap the star icon on any track."
							emptyActionLabel="Search Apple Music"
							onEmptyAction={() => selectTab('search')}
						/>
					)}

					{tab === 'search' && (
						<SearchTab
							rowCard={rowCard}
							searchQuery={player.searchQuery}
							results={player.results}
							catalogTracks={player.catalogTracks}
							catalogLoading={player.catalogLoading}
							catalogError={player.catalogError}
							liked={player.liked}
							currentTrackId={player.current?.id ?? null}
							isPlaying={player.isPlaying}
							onSearchChange={player.setSearchQuery}
							onSearchAppleMusic={player.searchAppleMusic}
							onPlayTrack={player.playTrackId}
							onToggleLike={player.toggleLike}
							onContentScroll={handleContentScroll}
						/>
					)}

					{/* Floating iOS 26 Liquid Glass Overlay: MiniPlayer + Tab Bar */}
					<div className="@xl:hidden absolute bottom-0 inset-x-0 z-20 pointer-events-none ios-floating-dock-inset pb-safe px-3.5 pt-2 flex flex-col gap-2">
						{/* Authentic iOS 26 Liquid Glass MiniPlayer Capsule */}
						<div className="ios-glass-pill pointer-events-auto rounded-full flex items-center gap-1 pl-2 pr-1.5 py-1.5 shadow-lg">
							{player.current ? (
								<>
									<button
										type="button"
										onClick={() => {
											triggerHaptic('light');
											player.setFullPlayer(true);
										}}
										aria-label={`Open now playing: ${player.current.title}`}
										className="flex-1 flex items-center gap-3 text-left min-w-0 active:opacity-60 transition-opacity py-0.5"
									>
										<TrackArt track={player.current} className="w-10 h-10 rounded-full!" />
										<span className="flex-1 min-w-0">
											<span className="block text-sm font-medium truncate">
												{player.current.title}
											</span>
											<span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
												{player.current.artist}
											</span>
										</span>
									</button>
									<button
										type="button"
										onClick={player.togglePlay}
										aria-label={player.isPlaying ? 'Pause' : 'Play'}
										className="w-10 h-10 flex items-center justify-center shrink-0 active:opacity-50 transition-opacity"
									>
										{player.isPlaying ? <PauseFillIcon size={19} /> : <PlayFillIcon size={19} />}
									</button>
									<button
										type="button"
										onClick={player.playNext}
										aria-label="Next track"
										className="w-10 h-10 flex items-center justify-center shrink-0 active:opacity-50 transition-opacity"
									>
										<ForwardFillIcon size={18} />
									</button>
								</>
							) : (
								<>
									<div className="flex-1 flex items-center gap-3 min-w-0 py-0.5">
										<div className="w-10 h-10 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-gray-400 shrink-0">
											<MusicIcon aria-hidden="true" size={18} />
										</div>
										<span className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
											Not Playing
										</span>
									</div>
									<button
										type="button"
										onClick={() => {
											const first = player.libraryTracks[0];
											if (first) player.playTrackId(first.id);
											else selectTab('search');
										}}
										aria-label="Play first track"
										className="w-10 h-10 flex items-center justify-center shrink-0 text-gray-700 dark:text-gray-200 active:opacity-50 transition-opacity"
									>
										<PlayFillIcon size={19} />
									</button>
									<button
										type="button"
										disabled
										aria-label="Next track"
										className="w-10 h-10 flex items-center justify-center shrink-0 text-gray-300 dark:text-gray-600"
									>
										<ForwardFillIcon size={18} />
									</button>
								</>
							)}
						</div>

						{/* iOS 26/27 Liquid Glass Floating Pill Tab Bar + detached circular Search role */}
						<div
							role="tablist"
							aria-label="Music sections"
							data-collapsed={tabBarCollapsed ? 'true' : 'false'}
							className="pointer-events-auto select-none flex items-center justify-center gap-2.5"
						>
							<div
								className={`ios-glass-pill relative rounded-full p-1 grid grid-cols-2 items-center transition-[height,flex-basis,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
									tabBarCollapsed ? 'h-[44px] w-[176px]' : 'flex-1 h-[58px]'
								}`}
							>
								<span
									aria-hidden="true"
									className="ios-glass-tab-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
									style={{
										transform: `translate3d(${tab === 'favorites' ? 100 : 0}%, 0, 0)`,
										opacity: tab === 'search' ? 0 : 1,
									}}
								/>
								{(
									[
										{ id: 'library', label: 'Library' },
										{ id: 'favorites', label: 'Favorites' },
									] as const
								).map(({ id, label }) => {
									const isActive = tab === id;
									return (
										<button
											key={id}
											type="button"
											role="tab"
											aria-selected={isActive}
											aria-label={label}
											onClick={() => {
												triggerHaptic('light');
												selectTab(id);
											}}
											className={`relative z-10 h-full rounded-full flex flex-col items-center justify-center gap-[2px] transition-colors duration-200 active:scale-95 ${
												isActive ? 'text-[#fa2d48]' : 'text-ios-gray'
											}`}
										>
											<MusicTabIcon id={id} isActive={isActive} />
											<span
												className={`text-[10px] font-medium leading-[12px] tracking-tight overflow-hidden transition-[max-height,opacity] duration-200 ${
													tabBarCollapsed ? 'max-h-0 opacity-0' : 'max-h-[14px] opacity-100'
												}`}
											>
												{label}
											</span>
										</button>
									);
								})}
							</div>
							<button
								type="button"
								role="tab"
								aria-selected={tab === 'search'}
								aria-label="Search"
								onClick={() => {
									triggerHaptic('light');
									selectTab('search');
								}}
								className={`ios-glass-circle rounded-full shrink-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90 ${
									tabBarCollapsed ? 'w-[44px] h-[44px]' : 'w-[58px] h-[58px]'
								} ${tab === 'search' ? 'text-[#fa2d48]' : 'text-ios-gray'}`}
							>
								<MusicTabIcon id="search" isActive={tab === 'search'} />
							</button>
						</div>
					</div>
				</div>
			</div>

			{/* Now Playing Modal */}
			{player.current && player.fullPlayer && (
				<NowPlayingModal
					current={player.current}
					isPlaying={player.isPlaying}
					isLiked={player.liked.includes(player.current.id)}
					position={player.position}
					duration={player.duration}
					volume={player.volume}
					shuffle={player.shuffle}
					repeat={player.repeat}
					onClose={() => player.setFullPlayer(false)}
					onToggleLike={id => player.toggleLike(id, player.current ?? undefined)}
					onSeek={player.seek}
					onPrev={player.playPrev}
					onTogglePlay={player.togglePlay}
					onNext={player.playNext}
					onChangeVolume={player.changeVolume}
					onToggleShuffle={player.toggleShuffle}
					onCycleRepeat={player.cycleRepeat}
				/>
			)}
		</div>
	);
}
