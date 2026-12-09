'use client';

import { AudioLines, Play, Shuffle, Star } from 'lucide-react';
import { formatPlayerTime, type DemoTrack } from './library';
import { TrackArt } from './TrackArt';

interface TrackRowProps {
	track: DemoTrack;
	pool: DemoTrack[];
	index: number;
	compact?: boolean;
	subtitleMode?: 'duration' | 'album' | 'artist';
	titleClassName?: string;
	artClassName?: string;
	isCurrent: boolean;
	isPlaying: boolean;
	isFav: boolean;
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onToggleLike: (id: string, track?: DemoTrack) => void;
}

export function TrackRow({
	track,
	pool,
	index,
	compact = false,
	subtitleMode = 'duration',
	titleClassName = 'text-[15px] @xl:text-[14px]',
	artClassName = 'w-11 h-11 @xl:w-10 @xl:h-10 rounded-[8px]',
	isCurrent,
	isPlaying,
	isFav,
	onPlayTrack,
	onToggleLike,
}: TrackRowProps) {
	const subtitle =
		subtitleMode === 'album'
			? `${track.artist} · ${track.album}`
			: subtitleMode === 'artist'
				? track.artist
				: `${track.artist} · ${formatPlayerTime(track.durationSec)}`;

	return (
		<div className="flex items-center gap-3 pl-4 pr-2 @xl:pl-3 py-2 @xl:py-1.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors">
			<button
				type="button"
				onClick={() => onPlayTrack(track.id, pool)}
				aria-label={`Play ${track.title} by ${track.artist}`}
				className="flex-1 flex items-center gap-3 text-left min-w-0 active:opacity-60 transition-opacity py-1"
			>
				{compact ? (
					<span className="w-5 text-center text-xs tabular-nums text-gray-400 shrink-0">
						{index + 1}
					</span>
				) : (
					<TrackArt track={track} className={artClassName} />
				)}
				<span className="min-w-0 flex-1">
					<span
						className={`flex items-center gap-1.5 ${titleClassName} truncate ${
							isCurrent ? 'text-[#fa2d48] font-medium' : 'font-normal'
						}`}
					>
						<span className="truncate">{track.title}</span>
						{isCurrent && (
							<AudioLines
								aria-hidden="true"
								size={14}
								className={`shrink-0 text-[#fa2d48] ${isPlaying ? 'animate-pulse' : 'opacity-60'}`}
							/>
						)}
					</span>
					<span className="block text-xs text-gray-500 dark:text-gray-400 truncate">
						{subtitle}
					</span>
				</span>
			</button>
			<button
				type="button"
				onClick={() => onToggleLike(track.id, track)}
				aria-label={isFav ? `Unlike ${track.title}` : `Like ${track.title}`}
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
}

interface TrackListProps {
	tracks: DemoTrack[];
	rowCard: string;
	liked: string[];
	currentTrackId: string | null;
	isPlaying: boolean;
	compact?: boolean;
	subtitleMode?: 'duration' | 'album' | 'artist';
	titleClassName?: string;
	artClassName?: string;
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onToggleLike: (id: string, track?: DemoTrack) => void;
}

export function TrackList({
	tracks,
	rowCard,
	liked,
	currentTrackId,
	isPlaying,
	compact = false,
	subtitleMode = 'duration',
	titleClassName,
	artClassName,
	onPlayTrack,
	onToggleLike,
}: TrackListProps) {
	return (
		<div
			className={`border-y border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08] @xl:mx-6 @xl:rounded-xl @xl:overflow-hidden @xl:shadow-xs @xl:border ${rowCard}`}
		>
			{tracks.map((track, index) => (
				<TrackRow
					key={track.id}
					track={track}
					pool={tracks}
					index={index}
					compact={compact}
					subtitleMode={subtitleMode}
					titleClassName={titleClassName}
					artClassName={artClassName}
					isCurrent={track.id === currentTrackId}
					isPlaying={isPlaying}
					isFav={liked.includes(track.id)}
					onPlayTrack={onPlayTrack}
					onToggleLike={onToggleLike}
				/>
			))}
		</div>
	);
}

interface PlayShuffleBarProps {
	pool: DemoTrack[];
	onPlayTrack: (id: string, pool?: DemoTrack[]) => void;
	onPlayShuffled?: (pool: DemoTrack[]) => void;
}

export function PlayShuffleBar({ pool, onPlayTrack, onPlayShuffled }: PlayShuffleBarProps) {
	if (pool.length === 0) return null;
	return (
		<div className="grid grid-cols-2 gap-2.5 px-4 @xl:px-6 pb-3">
			<button
				type="button"
				onClick={() => {
					const first = pool[0];
					if (first) onPlayTrack(first.id, pool);
				}}
				className="h-[42px] @xl:h-9 rounded-[12px] bg-[#fa2d48]/12 hover:bg-[#fa2d48]/18 text-[#fa2d48] font-semibold text-[15px] @xl:text-[13px] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
			>
				<Play aria-hidden="true" size={16} fill="currentColor" />
				<span>Play</span>
			</button>
			<button
				type="button"
				onClick={() => {
					if (onPlayShuffled) onPlayShuffled(pool);
					else if (pool[0]) onPlayTrack(pool[0].id, pool);
				}}
				className="h-[42px] @xl:h-9 rounded-[12px] bg-[#fa2d48]/12 hover:bg-[#fa2d48]/18 text-[#fa2d48] font-semibold text-[15px] @xl:text-[13px] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
			>
				<Shuffle aria-hidden="true" size={16} />
				<span>Shuffle</span>
			</button>
		</div>
	);
}
