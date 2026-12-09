import { appStorage } from '@/utils/storage';

export const FLAPPY_BEST_STORAGE_KEY = 'ilmi:flappy:best:v1';

export const GAME_WIDTH = 360;
export const GAME_HEIGHT = 540;
export const GROUND_HEIGHT = 76;
export const PLAYABLE_HEIGHT = GAME_HEIGHT - GROUND_HEIGHT;

export const BIRD_X = 96;
export const BIRD_VISUAL_RADIUS = 14.5;
export const BIRD_HIT_RADIUS = 11.5;

export const GRAVITY = 1450;
export const FLAP_VELOCITY = -420;
export const MAX_FALL_SPEED = 560;

export const PIPE_WIDTH = 58;
export const PIPE_SPACING = 210;
export const BASE_PIPE_SPEED = 148;
export const MAX_PIPE_SPEED = 205;
export const BASE_PIPE_GAP = 138;
export const MIN_PIPE_GAP = 112;
export const PIPE_EDGE_MARGIN = 66;

export type FlappyPhase = 'ready' | 'playing' | 'paused' | 'gameover';
export type FlappyMedal = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';
export type SkyTheme = 'day' | 'sunset' | 'night';

export interface FlappyPipe {
	id: number;
	x: number;
	gapY: number;
	gapHeight: number;
	passed: boolean;
}

export interface FlappyState {
	phase: FlappyPhase;
	birdY: number;
	birdVy: number;
	birdAngle: number;
	wingPhase: number;
	pipes: FlappyPipe[];
	nextPipeId: number;
	groundOffset: number;
	skyOffset: number;
	/** Continuous monotonic sky phase (0=day, 1=sunset, 2=night, 3=day...) for smooth twilight transitions. */
	skyPhase: number;
	score: number;
	elapsedMs: number;
	flashAlpha: number;
}

export interface FlappyStepResult {
	state: FlappyState;
	scored: boolean;
	died: boolean;
}

export function getPipeSpeed(score: number): number {
	return Math.min(MAX_PIPE_SPEED, BASE_PIPE_SPEED + Math.max(0, score) * 1.6);
}

export function getPipeGap(score: number): number {
	return Math.max(MIN_PIPE_GAP, BASE_PIPE_GAP - Math.max(0, score) * 0.75);
}

export const FLAPPY_MEDAL_THRESHOLDS = {
	bronze: 5,
	silver: 15,
	gold: 30,
	platinum: 50,
} as const;

export function getMedalForScore(score: number): FlappyMedal {
	if (score >= FLAPPY_MEDAL_THRESHOLDS.platinum) return 'platinum';
	if (score >= FLAPPY_MEDAL_THRESHOLDS.gold) return 'gold';
	if (score >= FLAPPY_MEDAL_THRESHOLDS.silver) return 'silver';
	if (score >= FLAPPY_MEDAL_THRESHOLDS.bronze) return 'bronze';
	return 'none';
}

export function getSkyTheme(score: number): SkyTheme {
	const bucket = Math.floor(Math.max(0, score) / 10) % 3;
	if (bucket === 1) return 'sunset';
	if (bucket === 2) return 'night';
	return 'day';
}

export function createInitialFlappyState(): FlappyState {
	return {
		phase: 'ready',
		birdY: PLAYABLE_HEIGHT * 0.45,
		birdVy: 0,
		birdAngle: 0,
		wingPhase: 0,
		pipes: [],
		nextPipeId: 1,
		groundOffset: 0,
		skyOffset: 0,
		skyPhase: 0,
		score: 0,
		elapsedMs: 0,
		flashAlpha: 0,
	};
}

export function spawnPipe(
	id: number,
	x: number,
	score: number,
	randomFn: () => number = Math.random
): FlappyPipe {
	const gapHeight = getPipeGap(score);
	const minCenter = PIPE_EDGE_MARGIN + gapHeight / 2;
	const maxCenter = PLAYABLE_HEIGHT - PIPE_EDGE_MARGIN - gapHeight / 2;
	const t = Math.max(0, Math.min(1, randomFn()));
	const gapY = minCenter + t * Math.max(1, maxCenter - minCenter);
	return {
		id,
		x,
		gapY,
		gapHeight,
		passed: false,
	};
}

export function applyFlap(state: FlappyState): FlappyState {
	if (state.phase === 'gameover' || state.phase === 'paused') return state;
	return {
		...state,
		phase: 'playing',
		birdVy: FLAP_VELOCITY,
		birdAngle: -0.45,
		wingPhase: 1,
	};
}

export function collidesWithPipe(birdX: number, birdY: number, pipe: FlappyPipe): boolean {
	const r = BIRD_HIT_RADIUS;
	const topHeight = pipe.gapY - pipe.gapHeight / 2;
	const bottomY = pipe.gapY + pipe.gapHeight / 2;

	// Horizontal overlap check first
	if (birdX + r < pipe.x || birdX - r > pipe.x + PIPE_WIDTH) {
		return false;
	}

	// Circle vs top pipe rectangle [pipe.x, 0, PIPE_WIDTH, topHeight]
	const closestX = Math.max(pipe.x, Math.min(birdX, pipe.x + PIPE_WIDTH));
	const topClosestY = Math.max(0, Math.min(birdY, topHeight));
	const dxTop = birdX - closestX;
	const dyTop = birdY - topClosestY;
	if (dxTop * dxTop + dyTop * dyTop < r * r) {
		return true;
	}

	// Circle vs bottom pipe rectangle [pipe.x, bottomY, PIPE_WIDTH, PLAYABLE_HEIGHT - bottomY]
	const botClosestY = Math.max(bottomY, Math.min(birdY, PLAYABLE_HEIGHT));
	const dxBot = birdX - closestX;
	const dyBot = birdY - botClosestY;
	return dxBot * dxBot + dyBot * dyBot < r * r;
}

export function stepFlappyGame(
	state: FlappyState,
	rawDtSec: number,
	randomFn: () => number = Math.random,
	worldWidth: number = GAME_WIDTH
): FlappyStepResult {
	const dt = Math.max(0, Math.min(0.05, rawDtSec));
	if (dt === 0) return { state, scored: false, died: false };

	if (state.phase === 'ready') {
		const nextWing = (state.wingPhase + dt * 5.2) % (Math.PI * 2);
		const bobY = PLAYABLE_HEIGHT * 0.45 + Math.sin(nextWing) * 7;
		return {
			state: {
				...state,
				birdY: bobY,
				birdAngle: Math.cos(nextWing) * 0.08,
				wingPhase: nextWing,
				groundOffset: (state.groundOffset + BASE_PIPE_SPEED * 0.65 * dt) % 24,
				// Monotonic offset avoids modulo jump artifacts across parallax layers with different speeds.
				skyOffset: state.skyOffset + 18 * dt,
			},
			scored: false,
			died: false,
		};
	}

	if (state.phase === 'paused') {
		return { state, scored: false, died: false };
	}

	if (state.phase === 'gameover') {
		const nextFlash = Math.max(0, state.flashAlpha - dt * 2.8);
		const nextSkyOffset = state.skyOffset + 6 * dt;
		const groundedY = PLAYABLE_HEIGHT - BIRD_VISUAL_RADIUS;
		if (state.birdY < groundedY) {
			const nextVy = Math.min(MAX_FALL_SPEED, state.birdVy + GRAVITY * dt);
			const nextY = Math.min(groundedY, state.birdY + nextVy * dt);
			return {
				state: {
					...state,
					birdY: nextY,
					birdVy: nextVy,
					birdAngle: Math.min(Math.PI / 2, state.birdAngle + dt * 5),
					skyOffset: nextSkyOffset,
					flashAlpha: nextFlash,
				},
				scored: false,
				died: false,
			};
		}
		return {
			state: { ...state, skyOffset: nextSkyOffset, flashAlpha: nextFlash },
			scored: false,
			died: false,
		};
	}

	// Active playing tick
	const speed = getPipeSpeed(state.score);
	const nextVy = Math.min(MAX_FALL_SPEED, state.birdVy + GRAVITY * dt);
	let nextY = state.birdY + nextVy * dt;
	if (nextY < BIRD_VISUAL_RADIUS) {
		nextY = BIRD_VISUAL_RADIUS;
	}

	const targetAngle =
		nextVy < 0 ? -0.45 : Math.min(Math.PI / 2.2, (nextVy / MAX_FALL_SPEED) * 1.35);
	const nextAngle = state.birdAngle + (targetAngle - state.birdAngle) * Math.min(1, dt * 11);
	const nextWing = (state.wingPhase + dt * (nextVy < 0 ? 18 : 8)) % (Math.PI * 2);

	let nextScore = state.score;
	let scored = false;
	const movedPipes: FlappyPipe[] = [];
	for (const pipe of state.pipes) {
		const nextX = pipe.x - speed * dt;
		if (nextX + PIPE_WIDTH < -12) continue;
		let passed = pipe.passed;
		if (!passed && nextX + PIPE_WIDTH / 2 < BIRD_X) {
			passed = true;
			nextScore += 1;
			scored = true;
		}
		movedPipes.push({ ...pipe, x: nextX, passed });
	}

	let nextPipeId = state.nextPipeId;
	const spawnEdge = Math.max(GAME_WIDTH, worldWidth);
	const lastPipe = movedPipes[movedPipes.length - 1];
	if (!lastPipe) {
		movedPipes.push(spawnPipe(nextPipeId++, spawnEdge + 40, nextScore, randomFn));
	}
	while ((movedPipes[movedPipes.length - 1]?.x ?? 0) <= spawnEdge - PIPE_SPACING) {
		const prevPipe = movedPipes[movedPipes.length - 1];
		if (!prevPipe) break;
		movedPipes.push(spawnPipe(nextPipeId++, prevPipe.x + PIPE_SPACING, nextScore, randomFn));
	}

	// Ground or pipe collision check
	let died = false;
	if (nextY + BIRD_HIT_RADIUS >= PLAYABLE_HEIGHT) {
		nextY = PLAYABLE_HEIGHT - BIRD_VISUAL_RADIUS;
		died = true;
	} else {
		for (const pipe of movedPipes) {
			if (collidesWithPipe(BIRD_X, nextY, pipe)) {
				died = true;
				break;
			}
		}
	}

	const targetSkyPhase = Math.floor(Math.max(0, nextScore) / 10);
	const skyDiff = targetSkyPhase - state.skyPhase;
	const nextSkyPhase =
		Math.abs(skyDiff) < 0.0005
			? targetSkyPhase
			: state.skyPhase + skyDiff * (1 - Math.exp(-dt * 1.45));
	const parallaxRate = 20 + (speed - BASE_PIPE_SPEED) * 0.28;

	return {
		state: {
			phase: died ? 'gameover' : 'playing',
			birdY: nextY,
			birdVy: died ? Math.max(0, nextVy) : nextVy,
			birdAngle: nextAngle,
			wingPhase: nextWing,
			pipes: movedPipes,
			nextPipeId,
			groundOffset: (state.groundOffset + speed * dt) % 24,
			skyOffset: state.skyOffset + parallaxRate * dt,
			skyPhase: nextSkyPhase,
			score: nextScore,
			elapsedMs: state.elapsedMs + dt * 1000,
			flashAlpha: died ? 0.65 : Math.max(0, state.flashAlpha - dt * 3),
		},
		scored,
		died,
	};
}

export function loadLocalFlappyBest(): number {
	const stored = appStorage.load<unknown>(FLAPPY_BEST_STORAGE_KEY, 0);
	if (typeof stored === 'number' && Number.isInteger(stored) && stored >= 0 && stored <= 999) {
		return stored;
	}
	return 0;
}

export function saveLocalFlappyBest(score: number): boolean {
	const clean = Math.max(0, Math.min(999, Math.floor(score)));
	return appStorage.save(FLAPPY_BEST_STORAGE_KEY, clean);
}
