'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
	Award,
	Pause,
	Play,
	RotateCcw,
	Share2,
	Smartphone,
	Trophy,
	Volume2,
	VolumeX,
} from 'lucide-react';
import { useCloudStore } from '@/stores/cloud';
import { useSettingsStore } from '@/stores/settings';
import { useFocusTrap, useRestoreFocus } from '@/utils/hooks';
import { useAnimatedPresence } from '@/utils/hooks/useAnimatedPresence';
import { shareOrDownloadDataUrl } from '@/utils/shareFile';
import { renderFlappyScoreStoryCard } from './flappyShareCard';
import {
	BIRD_VISUAL_RADIUS,
	BIRD_X,
	GAME_HEIGHT,
	GAME_WIDTH,
	PLAYABLE_HEIGHT,
	applyFlap,
	createInitialFlappyState,
	getMedalForScore,
	loadLocalFlappyBest,
	saveLocalFlappyBest,
	stepFlappyGame,
	type FlappyMedal,
	type FlappyPhase,
	type FlappyState,
} from './flappyEngine';
import {
	renderFlappyFrame,
	spawnFlapParticles,
	spawnScoreParticles,
	stepParticlesInPlace,
	type FlappyParticle,
} from './flappyRenderer';
import { playFlapSound, playHitSound, playNewBestSound, playScoreSound } from './flappySound';
import { FLAPPY_SPRITE_URLS, loadFlappyBirdSprites } from './flappySprites';
import { FlappyLeaderboard } from './FlappyLeaderboard';

const RESTART_COOLDOWN_MS = 450;

const MEDAL_LABELS: Record<Exclude<FlappyMedal, 'none'>, { label: string; style: string }> = {
	bronze: {
		label: 'Bronze Medal',
		style: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35',
	},
	silver: {
		label: 'Silver Medal',
		style: 'bg-zinc-400/20 text-zinc-700 dark:text-zinc-200 border-zinc-400/40',
	},
	gold: {
		label: 'Gold Medal',
		style: 'bg-amber-400/20 text-amber-700 dark:text-amber-300 border-amber-400/45',
	},
	platinum: {
		label: 'Platinum Medal',
		style: 'bg-cyan-400/20 text-cyan-700 dark:text-cyan-200 border-cyan-400/45',
	},
};

export const Flappy: React.FC = () => {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const stageRef = useRef<HTMLDivElement | null>(null);
	const rootRef = useRef<HTMLDivElement | null>(null);
	const mobileBoardRef = useRef<HTMLDivElement | null>(null);
	const viewWidthRef = useRef<number>(GAME_WIDTH);

	const gameRef = useRef<FlappyState>(createInitialFlappyState());
	const particlesRef = useRef<FlappyParticle[]>([]);
	const diedAtRef = useRef<number>(0);
	const mutedRef = useRef<boolean>(false);
	const wakeLoopRef = useRef<() => void>(() => {});

	const [phase, setPhase] = useState<FlappyPhase>('ready');
	const [score, setScore] = useState<number>(0);
	const [localBest, setLocalBest] = useState<number>(() => loadLocalFlappyBest());
	const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
	const [muted, setMuted] = useState<boolean>(false);
	const [syncNote, setSyncNote] = useState<string>('');
	const [sharedToLounge, setSharedToLounge] = useState<boolean>(false);
	const [mobileBoardOpen, setMobileBoardOpen] = useState<boolean>(false);
	const [refreshing, setRefreshing] = useState<boolean>(false);
	const [exporting, setExporting] = useState<boolean>(false);

	const configured = useCloudStore(s => s.configured);
	const status = useCloudStore(s => s.status);
	const handle = useCloudStore(s => s.handle);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const directory = useCloudStore(s => s.directory);
	const leaderboard = useCloudStore(s => s.flappyLeaderboard);
	const refreshFlappyLeaderboard = useCloudStore(s => s.refreshFlappyLeaderboard);
	const submitFlappyScore = useCloudStore(s => s.submitFlappyScore);
	const sendLoungeMessage = useCloudStore(s => s.sendLoungeMessage);
	const connectCloud = useCloudStore(s => s.connect);
	const myAvatar = useSettingsStore(s => s.userAvatar);
	const myUserName = useSettingsStore(s => s.userName);

	const onlineHandles = useMemo(() => {
		const set = new Set<string>();
		for (const p of onlinePeers) set.add(p.handle.toLowerCase());
		return set;
	}, [onlinePeers]);

	const avatarsByHandle = useMemo(() => {
		const map = new Map<string, string>();
		for (const d of directory) {
			if (d.avatarUrl) map.set(d.handle.toLowerCase(), d.avatarUrl);
		}
		if (handle && myAvatar) {
			map.set(handle.toLowerCase(), myAvatar);
		}
		return map;
	}, [directory, handle, myAvatar]);

	useEffect(() => {
		mutedRef.current = muted;
	}, [muted]);

	const handleRefreshBoard = useCallback(async () => {
		if (!configured) return;
		setRefreshing(true);
		try {
			await refreshFlappyLeaderboard();
		} finally {
			setRefreshing(false);
		}
	}, [configured, refreshFlappyLeaderboard]);

	useEffect(() => {
		if (!configured) return;
		if (status === 'idle') {
			void connectCloud();
		}
		void handleRefreshBoard();
	}, [configured, status, connectCloud, handleRefreshBoard]);

	const handleGameOver = useCallback(
		(finalScore: number, elapsedMs: number) => {
			diedAtRef.current = performance.now();
			setPhase('gameover');
			setScore(finalScore);
			setSharedToLounge(false);

			const prevLocal = loadLocalFlappyBest();
			const beatLocal = finalScore > prevLocal;
			let localSaveFailed = false;
			if (beatLocal) {
				const savedLocally = saveLocalFlappyBest(finalScore);
				if (!savedLocally) {
					localSaveFailed = true;
				}
				setLocalBest(finalScore);
				setIsNewRecord(true);
				playNewBestSound(mutedRef.current);
			} else {
				setIsNewRecord(false);
				playHitSound(mutedRef.current);
			}

			if (finalScore <= 0) {
				setSyncNote('Clear 1 pipe to enter the Live Leaderboard.');
				return;
			}

			if (!configured) {
				setSyncNote(
					localSaveFailed
						? 'New best reached, but local storage could not save it.'
						: beatLocal
							? 'New local personal best!'
							: 'Saved locally.'
				);
				return;
			}

			setSyncNote('Syncing score...');
			void submitFlappyScore(finalScore, Math.round(elapsedMs)).then(res => {
				if (res.ok) {
					setSyncNote(
						localSaveFailed
							? 'Synced to Live Leaderboard (local storage unavailable).'
							: res.isNewBest
								? 'New Global Personal Best synced!'
								: 'Score recorded on Live Leaderboard.'
					);
				} else {
					setSyncNote(
						localSaveFailed
							? 'Could not sync or save score locally.'
							: (res.error ?? 'Saved locally (offline).')
					);
				}
			});
		},
		[configured, submitFlappyScore]
	);

	const handleGameOverRef = useRef(handleGameOver);
	handleGameOverRef.current = handleGameOver;

	const triggerFlap = useCallback(() => {
		const current = gameRef.current;
		if (current.phase === 'paused') return;
		if (current.phase === 'gameover') {
			if (performance.now() - diedAtRef.current < RESTART_COOLDOWN_MS) return;
			const fresh = applyFlap(createInitialFlappyState());
			gameRef.current = fresh;
			particlesRef.current = spawnFlapParticles(BIRD_X, fresh.birdY);
			setPhase('playing');
			setScore(0);
			setIsNewRecord(false);
			setSyncNote('');
			setSharedToLounge(false);
			playFlapSound(mutedRef.current);
			wakeLoopRef.current();
			return;
		}
		const next = applyFlap(current);
		gameRef.current = next;
		particlesRef.current.push(...spawnFlapParticles(BIRD_X, next.birdY));
		if (current.phase === 'ready') {
			setPhase('playing');
			setScore(0);
			setSyncNote('');
		}
		playFlapSound(mutedRef.current);
		wakeLoopRef.current();
	}, []);

	const restartGame = useCallback(() => {
		gameRef.current = createInitialFlappyState();
		particlesRef.current = [];
		setPhase('ready');
		setScore(0);
		setIsNewRecord(false);
		setSyncNote('');
		setSharedToLounge(false);
		wakeLoopRef.current();
		rootRef.current?.focus();
	}, []);

	const togglePause = useCallback(() => {
		const current = gameRef.current;
		if (current.phase === 'playing') {
			gameRef.current = { ...current, phase: 'paused' };
			setPhase('paused');
		} else if (current.phase === 'paused') {
			gameRef.current = { ...current, phase: 'playing' };
			setPhase('playing');
			wakeLoopRef.current();
		}
	}, []);

	const handleShareScore = useCallback(async () => {
		if (!configured || score <= 0 || sharedToLounge) return;
		const medal = getMedalForScore(score);
		const medalSuffix = medal === 'none' ? '' : ` (${MEDAL_LABELS[medal].label})`;
		const res = await sendLoungeMessage(
			`Scored ${score} in Flappy iLmi${medalSuffix}! Can you beat it?`
		);
		if (res.ok) {
			setSharedToLounge(true);
			setSyncNote('Shared to iLmi Lounge!');
		}
	}, [configured, score, sharedToLounge, sendLoungeMessage]);

	const handleExportStoryCard = useCallback(async () => {
		if (exporting) return;
		setExporting(true);
		try {
			const rankIdx = leaderboard.findIndex(
				e => e.ownerHandle.toLowerCase() === handle.toLowerCase()
			);
			const bestNow = Math.max(
				score,
				localBest,
				rankIdx >= 0 ? (leaderboard[rankIdx]?.bestScore ?? 0) : 0
			);
			const topEntries = leaderboard.slice(0, 3).map((entry, idx) => ({
				rank: idx + 1,
				name: entry.ownerName || entry.ownerHandle,
				handle: entry.ownerHandle,
				bestScore: entry.bestScore,
				isMe: entry.ownerHandle.toLowerCase() === handle.toLowerCase(),
			}));
			const cardUrl = await renderFlappyScoreStoryCard({
				score,
				bestScore: bestNow,
				medal: getMedalForScore(score),
				rank: rankIdx >= 0 ? rankIdx + 1 : null,
				playerName: myUserName || handle || 'Player',
				handle: handle || 'guest',
				isNewBest: isNewRecord,
				topEntries,
			});
			const outcome = await shareOrDownloadDataUrl(
				cardUrl,
				`flappy-ilmi-score-${score}.png`,
				`Scored ${score} in Flappy iLmi!`
			);
			if (outcome === 'shared') {
				setSyncNote('Opened Share Sheet.');
			} else if (outcome === 'downloaded') {
				setSyncNote('Saved 9:16 Story Card PNG.');
			}
		} catch {
			setSyncNote('Could not export Story Card.');
		} finally {
			setExporting(false);
		}
	}, [exporting, leaderboard, handle, score, localBest, myUserName, isNewRecord]);

	// Main 60fps full-bleed responsive canvas loop (vertical world locked at GAME_HEIGHT for fair physics)
	useEffect(() => {
		const canvas = canvasRef.current;
		const stage = stageRef.current;
		if (!canvas || !stage) return;
		const ctx = canvas.getContext('2d', { alpha: false });
		if (!ctx) return;

		let syncedCssWidth = 0;
		let syncedCssHeight = 0;
		let syncedDpr = 0;

		const syncCanvasSize = () => {
			// Use un-transformed layout dimensions (clientWidth/clientHeight), not
			// getBoundingClientRect(), so iOS/macOS scale-from-icon open animations
			// never lock the backing buffer to a tiny scaled-down size.
			const cssWidth = stage.clientWidth || stage.offsetWidth || GAME_WIDTH;
			const cssHeight = stage.clientHeight || stage.offsetHeight || GAME_HEIGHT;
			const dpr = Math.min(window.devicePixelRatio || 1, 3);
			if (cssWidth === syncedCssWidth && cssHeight === syncedCssHeight && dpr === syncedDpr) {
				return;
			}
			syncedCssWidth = cssWidth;
			syncedCssHeight = cssHeight;
			syncedDpr = dpr;

			const scale = cssHeight / GAME_HEIGHT;
			viewWidthRef.current = Math.max(180, cssWidth / scale);
			canvas.width = Math.max(1, Math.round(cssWidth * dpr));
			canvas.height = Math.max(1, Math.round(cssHeight * dpr));
			ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = 'high';
		};

		syncCanvasSize();
		const sprites = loadFlappyBirdSprites();

		let rafId = 0;
		let lastTime = performance.now();
		let disposed = false;

		const isSceneSettled = (state: FlappyState): boolean => {
			if (state.phase === 'paused') return true;
			if (state.phase === 'gameover') {
				const onGround = state.birdY >= PLAYABLE_HEIGHT - BIRD_VISUAL_RADIUS - 0.5;
				return onGround && state.flashAlpha <= 0.01 && particlesRef.current.length === 0;
			}
			return false;
		};

		const scheduleNextFrame = () => {
			if (disposed || rafId !== 0) return;
			if (typeof document !== 'undefined' && document.hidden) return;
			rafId = requestAnimationFrame(loop);
		};

		const wakeLoop = () => {
			if (disposed) return;
			lastTime = performance.now();
			scheduleNextFrame();
		};
		wakeLoopRef.current = wakeLoop;

		const observer =
			typeof ResizeObserver !== 'undefined'
				? new ResizeObserver(() => {
						syncCanvasSize();
						renderFlappyFrame(
							ctx,
							gameRef.current,
							particlesRef.current,
							viewWidthRef.current,
							sprites
						);
					})
				: null;
		observer?.observe(stage);

		const loop = (now: number) => {
			rafId = 0;
			if (disposed || (typeof document !== 'undefined' && document.hidden)) return;
			syncCanvasSize();
			const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
			lastTime = now;

			const viewWidth = viewWidthRef.current;
			const step = stepFlappyGame(gameRef.current, dt, Math.random, viewWidth);
			gameRef.current = step.state;
			stepParticlesInPlace(particlesRef.current, dt);

			if (step.scored) {
				setScore(step.state.score);
				particlesRef.current.push(...spawnScoreParticles(BIRD_X + 12, step.state.birdY - 12));
				playScoreSound(mutedRef.current);
			}

			if (step.died) {
				handleGameOverRef.current(step.state.score, step.state.elapsedMs);
			}

			renderFlappyFrame(ctx, gameRef.current, particlesRef.current, viewWidth, sprites);
			if (!isSceneSettled(gameRef.current)) {
				scheduleNextFrame();
			}
		};

		const onVisibilityChange = () => {
			if (typeof document !== 'undefined' && !document.hidden && !isSceneSettled(gameRef.current)) {
				wakeLoop();
			}
		};
		if (typeof document !== 'undefined') {
			document.addEventListener('visibilitychange', onVisibilityChange);
		}

		scheduleNextFrame();
		return () => {
			disposed = true;
			wakeLoopRef.current = () => {};
			if (rafId !== 0) cancelAnimationFrame(rafId);
			observer?.disconnect();
			if (typeof document !== 'undefined') {
				document.removeEventListener('visibilitychange', onVisibilityChange);
			}
		};
	}, []);

	const handleKeyDown = useCallback(
		(e: React.KeyboardEvent<HTMLDivElement>) => {
			if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
				e.preventDefault();
				if (mobileBoardOpen) return;
				triggerFlap();
			} else if (e.code === 'KeyP' || e.code === 'Escape') {
				if (mobileBoardOpen) {
					setMobileBoardOpen(false);
				} else {
					togglePause();
				}
			} else if (e.code === 'KeyM') {
				setMuted(prev => !prev);
			} else if (e.code === 'KeyR' && gameRef.current.phase !== 'ready') {
				restartGame();
			}
		},
		[mobileBoardOpen, restartGame, togglePause, triggerFlap]
	);

	useEffect(() => {
		rootRef.current?.focus();
	}, []);

	useFocusTrap(mobileBoardOpen, mobileBoardRef);
	useRestoreFocus(mobileBoardOpen, mobileBoardRef);

	useEffect(() => {
		if (!mobileBoardOpen) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				setMobileBoardOpen(false);
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [mobileBoardOpen]);

	const pausedPresence = useAnimatedPresence(phase === 'paused', 170);
	const gameOverPresence = useAnimatedPresence(phase === 'gameover', 170);
	const mobileBoardPresence = useAnimatedPresence(mobileBoardOpen, 190);

	const medal = getMedalForScore(score);
	const displayBest = Math.max(
		localBest,
		leaderboard.find(e => e.ownerHandle.toLowerCase() === handle.toLowerCase())?.bestScore ?? 0
	);

	return (
		<div
			ref={rootRef}
			tabIndex={0}
			onKeyDown={handleKeyDown}
			aria-label="Flappy iLmi game"
			className="flappy-app @container relative h-full w-full overflow-hidden bg-[#141416] text-white outline-none select-none font-sans"
		>
			<div className="relative flex h-full w-full flex-col @xl:flex-row overflow-hidden">
				{/* Full-Bleed Playable Arcade Stage (edge-to-edge on both macOS & iOS) */}
				<div
					ref={stageRef}
					onPointerDown={e => {
						e.preventDefault();
						rootRef.current?.focus();
						triggerFlap();
					}}
					className="relative flex-1 h-full w-full overflow-hidden min-h-0 bg-[#0284c7] touch-none cursor-pointer"
				>
					<canvas
						ref={canvasRef}
						width={GAME_WIDTH}
						height={GAME_HEIGHT}
						className="block h-full w-full"
					/>

					{/* Top Floating HUD */}
					<div
						onPointerDown={e => e.stopPropagation()}
						className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-3.5 pt-[max(env(safe-area-inset-top),54px)] @xl:pt-3"
					>
						<div className="pointer-events-auto ios-glass-pill-dark flex items-center gap-1.5 rounded-full h-10 @xl:h-auto px-3.5 @xl:px-3 @xl:py-1 text-[13px] @xl:text-[12px] font-semibold text-white">
							<Trophy className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
							<span className="tabular-nums">Best {displayBest}</span>
						</div>

						<div className="pointer-events-auto flex items-center gap-2 @xl:gap-1.5">
							<button
								type="button"
								onClick={() => setMobileBoardOpen(true)}
								aria-label="Open Live Leaderboard"
								className="@xl:hidden ios-glass-pill-dark inline-flex items-center gap-1.5 h-10 rounded-full px-3.5 text-[12px] font-semibold text-white transition active:scale-[0.95]"
							>
								<Trophy className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
								<span>Ranks</span>
							</button>

							{(phase === 'playing' || phase === 'paused') && (
								<button
									type="button"
									onClick={togglePause}
									aria-label={phase === 'paused' ? 'Resume game' : 'Pause game'}
									className="ios-glass-circle-dark w-10 h-10 @xl:w-8 @xl:h-8 flex items-center justify-center rounded-full text-white transition active:scale-[0.95]"
								>
									{phase === 'paused' ? (
										<Play className="w-4 h-4 @xl:w-3.5 @xl:h-3.5" aria-hidden="true" />
									) : (
										<Pause className="w-4 h-4 @xl:w-3.5 @xl:h-3.5" aria-hidden="true" />
									)}
								</button>
							)}

							<button
								type="button"
								onClick={() => setMuted(prev => !prev)}
								aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
								className="ios-glass-circle-dark w-10 h-10 @xl:w-8 @xl:h-8 flex items-center justify-center rounded-full text-white transition active:scale-[0.95]"
							>
								{muted ? (
									<VolumeX
										className="w-4 h-4 @xl:w-3.5 @xl:h-3.5 text-zinc-300"
										aria-hidden="true"
									/>
								) : (
									<Volume2 className="w-4 h-4 @xl:w-3.5 @xl:h-3.5" aria-hidden="true" />
								)}
							</button>
						</div>
					</div>

					{/* Live Score Counter */}
					{phase !== 'ready' && (
						<div
							aria-live="polite"
							className="pointer-events-none absolute top-[calc(max(env(safe-area-inset-top),54px)+48px)] @xl:top-14 left-1/2 -translate-x-1/2 z-20 text-[48px] font-black tabular-nums tracking-tight text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.55)]"
						>
							{score}
						</div>
					)}

					{/* Ready Start Overlay */}
					{phase === 'ready' && (
						<div className="motion-fast-enter pointer-events-none absolute inset-0 flex flex-col items-center justify-between pt-[calc(max(env(safe-area-inset-top),54px)+64px)] pb-[calc(max(env(safe-area-inset-bottom),16px)+44px)] @xl:py-16 px-6 text-center">
							<div className="space-y-1.5">
								<span className="ios-glass-pill-dark inline-flex items-center justify-center rounded-full px-3.5 py-1 text-[11px] leading-none font-semibold uppercase tracking-widest text-amber-200">
									iLmi Arcade
								</span>
								<h1 className="text-[32px] font-black tracking-tight text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.45)]">
									Flappy iLmi
								</h1>
							</div>

							<div className="ios-glass-pill-dark inline-flex items-center justify-center rounded-full px-5 h-10 text-[13px] leading-none font-semibold text-white">
								<span>
									Tap <span className="hidden @xl:inline">or press Space </span>to fly
								</span>
							</div>
						</div>
					)}

					{/* Paused Overlay */}
					{pausedPresence.mounted && (
						<div
							role="dialog"
							aria-modal="true"
							aria-label="Game paused"
							aria-hidden={pausedPresence.exiting || undefined}
							onPointerDown={e => e.stopPropagation()}
							className={`${pausedPresence.exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-30 flex items-center justify-center bg-black/48 backdrop-blur-xs p-5`}
						>
							<div
								className={`${pausedPresence.exiting ? 'motion-alert-exit' : 'motion-alert-enter'} w-full max-w-[244px] rounded-[24px] bg-[#16171d]/86 backdrop-blur-2xl border border-white/16 shadow-[0_24px_60px_rgba(0,0,0,0.52)] p-5 text-center space-y-3`}
							>
								<h2 className="text-[18px] font-bold text-white">Paused</h2>
								<button
									type="button"
									onClick={togglePause}
									className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-ios-blue hover:brightness-110 px-4 py-2.5 text-[13px] font-semibold text-white transition active:scale-[0.98]"
								>
									<Play className="w-4 h-4" aria-hidden="true" />
									Resume
								</button>
								<button
									type="button"
									onClick={restartGame}
									className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white/12 hover:bg-white/18 px-4 py-2 text-[13px] font-medium text-white transition active:scale-[0.98]"
								>
									<RotateCcw className="w-4 h-4" aria-hidden="true" />
									Restart
								</button>
							</div>
						</div>
					)}

					{/* Game Over Overlay */}
					{gameOverPresence.mounted && (
						<div
							role="dialog"
							aria-modal="true"
							aria-label="Game over"
							aria-hidden={gameOverPresence.exiting || undefined}
							onPointerDown={e => e.stopPropagation()}
							className={`${gameOverPresence.exiting ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-30 flex items-center justify-center bg-black/48 backdrop-blur-xs p-4`}
						>
							<div
								className={`${gameOverPresence.exiting ? 'motion-alert-exit' : 'motion-alert-enter'} w-full max-w-[274px] rounded-[26px] bg-[#16171d]/86 backdrop-blur-2xl border border-white/16 shadow-[0_24px_60px_rgba(0,0,0,0.52)] p-5 text-center space-y-3.5`}
							>
								<div className="flex flex-col items-center gap-1">
									<Image
										src={
											isNewRecord && score > 0
												? FLAPPY_SPRITE_URLS.highscore_victory
												: FLAPPY_SPRITE_URLS.game_over
										}
										alt=""
										aria-hidden="true"
										width={72}
										height={62}
										unoptimized
										className="h-14 w-auto object-contain drop-shadow-md"
									/>
									<p className="text-[11px] font-semibold uppercase tracking-widest text-rose-400">
										Game Over
									</p>
									{isNewRecord && score > 0 && (
										<span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
											<Trophy className="w-3 h-3" aria-hidden="true" />
											New Personal Best
										</span>
									)}
								</div>

								<div className="grid grid-cols-2 gap-2.5">
									<div className="rounded-xl bg-white/[0.08] border border-white/10 py-2.5 px-2">
										<p className="text-[10px] uppercase tracking-wider text-white/60">Score</p>
										<p className="text-[26px] font-black tabular-nums leading-tight text-white">
											{score}
										</p>
									</div>
									<div className="rounded-xl bg-white/[0.08] border border-white/10 py-2.5 px-2">
										<p className="text-[10px] uppercase tracking-wider text-white/60">Best</p>
										<p className="text-[26px] font-black tabular-nums leading-tight text-amber-300">
											{displayBest}
										</p>
									</div>
								</div>

								{medal !== 'none' && (
									<div
										className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${MEDAL_LABELS[medal].style}`}
									>
										<Award className="w-3.5 h-3.5" aria-hidden="true" />
										{MEDAL_LABELS[medal].label}
									</div>
								)}

								{syncNote && <p className="text-[11px] text-white/65 leading-snug">{syncNote}</p>}

								<div className="space-y-2 pt-0.5">
									<button
										type="button"
										onClick={restartGame}
										className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-ios-blue hover:brightness-110 px-4 py-2.5 text-[13px] font-semibold text-white transition active:scale-[0.98]"
									>
										<RotateCcw className="w-4 h-4" aria-hidden="true" />
										Play Again
									</button>

									<button
										type="button"
										onClick={() => void handleExportStoryCard()}
										disabled={exporting}
										className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white/12 hover:bg-white/18 disabled:opacity-55 px-4 py-2 text-[12px] font-medium text-white transition active:scale-[0.98]"
									>
										<Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
										{exporting ? 'Exporting Story Card...' : 'Export 9:16 Story Card'}
									</button>

									{configured && score > 0 && (
										<button
											type="button"
											onClick={() => void handleShareScore()}
											disabled={sharedToLounge}
											className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white/12 hover:bg-white/18 disabled:opacity-55 px-4 py-2 text-[12px] font-medium text-white transition active:scale-[0.98]"
										>
											<Share2 className="w-3.5 h-3.5" aria-hidden="true" />
											{sharedToLounge ? 'Shared to iLmi Lounge' : 'Share Score to Lounge'}
										</button>
									)}
								</div>
							</div>
						</div>
					)}
				</div>

				{/* Desktop Live Leaderboard Sidebar */}
				<div className="hidden @xl:block w-[290px] shrink-0 border-l border-black/10 dark:border-white/10 h-full">
					<FlappyLeaderboard
						entries={leaderboard}
						myHandle={handle}
						localBest={localBest}
						onlineHandles={onlineHandles}
						avatarsByHandle={avatarsByHandle}
						configured={configured}
						connected={status === 'connected'}
						loading={refreshing}
						onRefresh={() => void handleRefreshBoard()}
					/>
				</div>

				{/* Mobile / Narrow Live Leaderboard Sheet */}
				{mobileBoardPresence.mounted && (
					<div
						ref={mobileBoardRef}
						role="dialog"
						aria-modal="true"
						aria-label="Live Leaderboard"
						aria-hidden={mobileBoardPresence.exiting || undefined}
						className={`${mobileBoardPresence.exiting ? 'motion-smooth-sheet-exit pointer-events-none' : 'motion-smooth-sheet'} @xl:hidden absolute inset-0 z-40 flex flex-col bg-[#141416] text-white`}
					>
						<div className="flex-1 min-h-0">
							<FlappyLeaderboard
								entries={leaderboard}
								myHandle={handle}
								localBest={localBest}
								onlineHandles={onlineHandles}
								avatarsByHandle={avatarsByHandle}
								configured={configured}
								connected={status === 'connected'}
								loading={refreshing}
								onRefresh={() => void handleRefreshBoard()}
								forceDark
								onClose={() => setMobileBoardOpen(false)}
							/>
						</div>
					</div>
				)}
			</div>
		</div>
	);
};

export default Flappy;
