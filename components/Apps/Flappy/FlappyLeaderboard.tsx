'use client';

import React, { useMemo } from 'react';
import { Crown, RefreshCw, Trophy, WifiOff, X } from 'lucide-react';
import type { GameLeaderboardEntry } from '../../../utils/ilmiCloud/protocol';

interface FlappyLeaderboardProps {
	entries: readonly GameLeaderboardEntry[];
	myHandle: string;
	localBest: number;
	onlineHandles: ReadonlySet<string>;
	avatarsByHandle: ReadonlyMap<string, string>;
	configured: boolean;
	connected: boolean;
	loading: boolean;
	onRefresh: () => void;
	forceDark?: boolean;
	onClose?: () => void;
}

const RANK_BADGE_STYLES: Record<number, string> = {
	1: 'bg-amber-400/20 text-amber-500 dark:text-amber-300 border-amber-400/40',
	2: 'bg-zinc-300/25 text-zinc-600 dark:text-zinc-300 border-zinc-400/40',
	3: 'bg-orange-400/20 text-orange-600 dark:text-orange-300 border-orange-400/40',
};

const RANK_BADGE_DARK_STYLES: Record<number, string> = {
	1: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
	2: 'bg-zinc-400/20 text-zinc-200 border-zinc-400/35',
	3: 'bg-orange-400/20 text-orange-300 border-orange-400/40',
};

function initialsFor(name: string): string {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return '?';
	const first = parts[0]?.charAt(0) ?? '?';
	const second = parts[1]?.charAt(0) ?? '';
	return (first + second).toUpperCase();
}

export const FlappyLeaderboard: React.FC<FlappyLeaderboardProps> = ({
	entries,
	myHandle,
	localBest,
	onlineHandles,
	avatarsByHandle,
	configured,
	connected,
	loading,
	onRefresh,
	forceDark = false,
	onClose,
}) => {
	const meLower = myHandle.trim().toLowerCase();

	const myRankIndex = useMemo(
		() => entries.findIndex(e => e.ownerHandle.toLowerCase() === meLower),
		[entries, meLower]
	);

	const myCloudBest = myRankIndex >= 0 ? (entries[myRankIndex]?.bestScore ?? 0) : 0;
	const displayBest = Math.max(localBest, myCloudBest);

	return (
		<aside
			aria-label="Live Leaderboard"
			className={`flex h-full flex-col font-sans ${
				forceDark
					? 'bg-[#141416] text-white'
					: 'bg-[#f2f2f7] dark:bg-[#1c1c1e] text-black dark:text-white'
			}`}
		>
			{/* Header */}
			<div
				className={`flex items-center justify-between border-b px-4 py-3 ${
					forceDark
						? 'border-white/10 bg-[#1c1c1e]/90'
						: 'border-black/8 dark:border-white/10'
				}`}
			>
				<div className="flex items-center gap-2 min-w-0">
					<Trophy className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
					<h2 className="text-[15px] @xl:text-[14px] font-semibold tracking-tight truncate">
						Live Leaderboard
					</h2>
				</div>
				<div className="flex items-center gap-2 shrink-0">
					{configured ? (
						<span
							className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
								connected
									? forceDark
										? 'bg-emerald-500/20 text-emerald-300'
										: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
									: forceDark
										? 'bg-amber-500/20 text-amber-300'
										: 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
							}`}
						>
							<span
								className={`h-1.5 w-1.5 rounded-full ${
									connected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
								}`}
								aria-hidden="true"
							/>
							{connected ? 'Live' : 'Syncing'}
						</span>
					) : (
						<span
							className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
								forceDark
									? 'bg-white/10 text-zinc-300'
									: 'bg-zinc-200/80 dark:bg-white/10 text-zinc-600 dark:text-zinc-400'
							}`}
						>
							<WifiOff className="w-3 h-3" aria-hidden="true" />
							Local
						</span>
					)}
					{configured && (
						<button
							type="button"
							onClick={onRefresh}
							disabled={loading}
							aria-label="Refresh leaderboard"
							className={`p-1.5 rounded-full transition active:scale-[0.96] disabled:opacity-50 ${
								forceDark
									? 'ios-glass-circle-dark w-8 h-8 flex items-center justify-center text-white/85 hover:text-white'
									: 'rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
							}`}
						>
							<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
						</button>
					)}
					{onClose && (
						<button
							type="button"
							onClick={onClose}
							aria-label="Close leaderboard"
							className="ios-glass-circle-dark w-9 h-9 flex items-center justify-center rounded-full text-white transition active:scale-[0.94]"
						>
							<X className="w-4 h-4" aria-hidden="true" />
						</button>
					)}
				</div>
			</div>

			{/* Player Summary Strip */}
			<div
				className={`mx-3 mt-3 rounded-xl border px-3.5 py-2.5 flex items-center justify-between ${
					forceDark
						? 'border-white/10 bg-[#1c1c1e]'
						: 'border-black/8 dark:border-white/10 bg-white dark:bg-zinc-900/90'
				}`}
			>
				<div className="min-w-0">
					<p
						className={`text-[11px] uppercase tracking-wider font-medium ${
							forceDark ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
						}`}
					>
						Your Best
					</p>
					<p
						className={`text-[20px] font-bold tabular-nums leading-tight ${
							forceDark ? 'text-white' : 'text-zinc-900 dark:text-white'
						}`}
					>
						{displayBest}
					</p>
				</div>
				<div className="text-right">
					<p
						className={`text-[11px] uppercase tracking-wider font-medium ${
							forceDark ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
						}`}
					>
						Global Rank
					</p>
					<p className="text-[15px] font-semibold tabular-nums text-ios-blue">
						{myRankIndex >= 0 ? `#${myRankIndex + 1}` : configured ? 'Unranked' : 'Offline'}
					</p>
				</div>
			</div>

			{/* Scores List */}
			<div
				className={`flex-1 overflow-y-auto px-3 py-3 space-y-1.5 ${
					forceDark ? 'pb-safe ios-floating-dock-inset' : ''
				}`}
			>
				{!configured ? (
					<div
						className={`rounded-xl border border-dashed p-4 text-center space-y-1.5 ${
							forceDark
								? 'border-white/15 bg-[#1c1c1e]/60'
								: 'border-black/12 dark:border-white/15'
						}`}
					>
						<p
							className={`text-[13px] font-medium ${
								forceDark ? 'text-zinc-200' : 'text-zinc-700 dark:text-zinc-300'
							}`}
						>
							Offline Arcade Mode
						</p>
						<p
							className={`text-[12px] leading-relaxed ${
								forceDark ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
							}`}
						>
							High scores stay saved on this device. Connect Supabase to compete globally.
						</p>
					</div>
				) : loading && entries.length === 0 ? (
					<div className="space-y-2" aria-label="Loading leaderboard">
						{[0, 1, 2, 3].map(idx => (
							<div
								key={idx}
								className={`h-12 rounded-xl animate-pulse ${
									forceDark ? 'bg-white/8' : 'bg-black/5 dark:bg-white/6'
								}`}
							/>
						))}
					</div>
				) : entries.length === 0 ? (
					<div
						className={`rounded-xl border border-dashed p-5 text-center space-y-1 ${
							forceDark
								? 'border-white/15 bg-[#1c1c1e]/60'
								: 'border-black/12 dark:border-white/15'
						}`}
					>
						<p
							className={`text-[13px] font-semibold ${
								forceDark ? 'text-zinc-100' : 'text-zinc-800 dark:text-zinc-200'
							}`}
						>
							No scores yet
						</p>
						<p
							className={`text-[12px] ${
								forceDark ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
							}`}
						>
							Clear at least 1 pipe to claim #1 on the live board.
						</p>
					</div>
				) : (
					entries.map((entry, idx) => {
						const rank = idx + 1;
						const lower = entry.ownerHandle.toLowerCase();
						const isMe = lower === meLower;
						const isOnline = onlineHandles.has(lower) || (isMe && connected);
						const avatar = avatarsByHandle.get(lower);
						const badgeClass = forceDark
							? (RANK_BADGE_DARK_STYLES[rank] ?? 'bg-white/8 text-zinc-300 border-transparent')
							: (RANK_BADGE_STYLES[rank] ??
								'bg-black/5 dark:bg-white/8 text-zinc-600 dark:text-zinc-400 border-transparent');

						return (
							<div
								key={entry.ownerHandle}
								className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 border transition ${
									isMe
										? 'bg-ios-blue/15 border-ios-blue/40'
										: forceDark
											? 'bg-[#1c1c1e] border-white/8'
											: 'bg-white/90 dark:bg-[#2c2c2e]/75 border-black/5 dark:border-white/6'
								}`}
							>
								<div
									className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[12px] font-bold tabular-nums shrink-0 ${badgeClass}`}
								>
									{rank === 1 ? <Crown className="w-3.5 h-3.5" aria-hidden="true" /> : rank}
								</div>

								<div className="relative shrink-0">
									{avatar ? (
										// eslint-disable-next-line @next/next/no-img-element
										<img
											src={avatar}
											alt=""
											className={`w-8 h-8 rounded-full object-cover border ${
												forceDark ? 'border-white/15' : 'border-black/10 dark:border-white/15'
											}`}
										/>
									) : (
										<div className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-cyan-600 text-white text-[11px] font-bold flex items-center justify-center">
											{initialsFor(entry.ownerName)}
										</div>
									)}
									{isOnline && (
										<span
											title="Online now"
											className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ${
												forceDark ? 'ring-[#1c1c1e]' : 'ring-white dark:ring-zinc-900'
											}`}
										/>
									)}
								</div>

								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-1.5">
										<span
											className={`text-[13px] font-semibold truncate ${
												forceDark ? 'text-white' : 'text-zinc-900 dark:text-zinc-100'
											}`}
										>
											{entry.ownerName}
										</span>
										{isMe && (
											<span
												className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
													forceDark
														? 'bg-sky-500/20 text-sky-300'
														: 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
												}`}
											>
												You
											</span>
										)}
									</div>
									<p
										className={`text-[11px] truncate ${
											forceDark ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
										}`}
									>
										@{entry.ownerHandle} · {entry.plays} {entry.plays === 1 ? 'run' : 'runs'}
									</p>
								</div>

								<div className="text-right shrink-0 pl-1">
									<span
										className={`text-[16px] font-bold tabular-nums ${
											forceDark ? 'text-white' : 'text-zinc-900 dark:text-white'
										}`}
									>
										{entry.bestScore}
									</span>
								</div>
							</div>
						);
					})
				)}
			</div>

			{/* Footer hint (desktop only) */}
			{!forceDark && (
				<div className="hidden @xl:flex border-t border-black/8 dark:border-white/10 px-4 py-2 text-[11px] text-zinc-500 dark:text-zinc-400 items-center justify-between">
					<span>Space / Tap to flap</span>
					<span>P Pause · M Sound</span>
				</div>
			)}
		</aside>
	);
};
