import { describe, expect, it } from 'vitest';
import {
	BIRD_X,
	FLAP_VELOCITY,
	GAME_WIDTH,
	MAX_PIPE_SPEED,
	MIN_PIPE_GAP,
	PIPE_WIDTH,
	PLAYABLE_HEIGHT,
	applyFlap,
	collidesWithPipe,
	createInitialFlappyState,
	getMedalForScore,
	getPipeGap,
	getPipeSpeed,
	getSkyTheme,
	stepFlappyGame,
	type FlappyPipe,
} from './flappyEngine';

import { sampleSkyPalette } from './flappyRenderer';
import { selectBirdSpriteKey } from './flappySprites';

describe('flappyEngine', () => {
	it('starts in ready state and transitions to playing on first flap', () => {
		const initial = createInitialFlappyState();
		expect(initial.phase).toBe('ready');
		expect(initial.score).toBe(0);

		const flapped = applyFlap(initial);
		expect(flapped.phase).toBe('playing');
		expect(flapped.birdVy).toBe(FLAP_VELOCITY);
	});

	it('applies gravity and ends game when bird hits the ground', () => {
		let state = applyFlap(createInitialFlappyState());
		let died = false;
		for (let i = 0; i < 80; i++) {
			const res = stepFlappyGame(state, 0.03, () => 0.5);
			state = res.state;
			if (res.died) {
				died = true;
				break;
			}
		}
		expect(died).toBe(true);
		expect(state.phase).toBe('gameover');
		expect(state.birdY).toBeLessThanOrEqual(PLAYABLE_HEIGHT);
	});

	it('increments score when bird passes pipe center without colliding', () => {
		const pipe: FlappyPipe = {
			id: 1,
			x: BIRD_X - PIPE_WIDTH / 2 + 2,
			gapY: 200,
			gapHeight: 140,
			passed: false,
		};
		const playing = {
			...createInitialFlappyState(),
			phase: 'playing' as const,
			birdY: 200,
			birdVy: 0,
			pipes: [pipe],
			nextPipeId: 2,
		};

		const step = stepFlappyGame(playing, 0.03, () => 0.5);
		expect(step.died).toBe(false);
		expect(step.scored).toBe(true);
		expect(step.state.score).toBe(1);
		expect(step.state.pipes[0]?.passed).toBe(true);
	});

	it('detects pipe collision accurately and ignores safe gap flights', () => {
		const pipe: FlappyPipe = {
			id: 1,
			x: BIRD_X - 10,
			gapY: 220,
			gapHeight: 120,
			passed: false,
		};
		expect(collidesWithPipe(BIRD_X, 220, pipe)).toBe(false);
		expect(collidesWithPipe(BIRD_X, 140, pipe)).toBe(true);
		expect(collidesWithPipe(BIRD_X, 300, pipe)).toBe(true);
		expect(collidesWithPipe(BIRD_X, 140, { ...pipe, x: GAME_WIDTH })).toBe(false);
	});

	it('scales difficulty within safe caps and maps medals & sky themes', () => {
		expect(getPipeSpeed(0)).toBeLessThan(getPipeSpeed(25));
		expect(getPipeSpeed(500)).toBe(MAX_PIPE_SPEED);
		expect(getPipeGap(0)).toBeGreaterThan(getPipeGap(25));
		expect(getPipeGap(500)).toBe(MIN_PIPE_GAP);

		expect(getMedalForScore(3)).toBe('none');
		expect(getMedalForScore(5)).toBe('bronze');
		expect(getMedalForScore(15)).toBe('silver');
		expect(getMedalForScore(30)).toBe('gold');
		expect(getMedalForScore(50)).toBe('platinum');

		expect(getSkyTheme(0)).toBe('day');
		expect(getSkyTheme(10)).toBe('sunset');
		expect(getSkyTheme(20)).toBe('night');
		expect(getSkyTheme(30)).toBe('day');
	});

	it('spawns pipes cleanly past wider viewports without mid-screen pop-in', () => {
		const started = applyFlap(createInitialFlappyState());
		const step = stepFlappyGame(started, 0.03, () => 0.5, 720);
		expect(step.state.pipes.length).toBe(1);
		expect(step.state.pipes[0]?.x).toBeGreaterThanOrEqual(720);
	});

	it('advances skyOffset monotonically without wrapping snaps and blends skyPhase smoothly', () => {
		let state = {
			...applyFlap(createInitialFlappyState()),
			birdY: 220,
			birdVy: 0,
			skyOffset: GAME_WIDTH - 1,
			score: 10,
			skyPhase: 0,
			pipes: [
				{
					id: 1,
					x: GAME_WIDTH + 200,
					gapY: 220,
					gapHeight: 140,
					passed: false,
				},
			],
		};

		const step1 = stepFlappyGame(state, 0.05, () => 0.5);
		state = step1.state;
		// Monotonic skyOffset crosses GAME_WIDTH without jumping back to 0
		expect(state.skyOffset).toBeGreaterThan(GAME_WIDTH);
		// skyPhase eases gradually instead of snapping straight from 0 to 1
		expect(state.skyPhase).toBeGreaterThan(0);
		expect(state.skyPhase).toBeLessThan(0.25);

		// Palette interpolates smoothly across day (0) -> sunset (1) -> night (2) -> day (3)
		const day = sampleSkyPalette(0);
		const duskMid = sampleSkyPalette(0.5);
		const night = sampleSkyPalette(2);
		const nextDay = sampleSkyPalette(3);
		expect(day.starAlpha).toBe(0);
		expect(duskMid.starAlpha).toBeGreaterThan(0);
		expect(duskMid.starAlpha).toBeLessThan(night.starAlpha);
		expect(night.moonAlpha).toBeGreaterThan(0.9);
		expect(nextDay.top).toBe(day.top);
	});

	it('maps bird physics states to the matching illustrated sprite key', () => {
		const base = createInitialFlappyState();
		expect(selectBirdSpriteKey({ ...base, wingPhase: Math.PI / 2 })).toBe('flap_up');
		expect(selectBirdSpriteKey({ ...base, wingPhase: 0 })).toBe('glide_mid');
		expect(selectBirdSpriteKey({ ...base, wingPhase: -Math.PI / 2 })).toBe('flap_down');
		expect(selectBirdSpriteKey({ ...base, phase: 'playing', birdVy: -350 })).toBe('ascending');
		expect(selectBirdSpriteKey({ ...base, phase: 'playing', birdVy: 400 })).toBe('diving');
		expect(selectBirdSpriteKey({ ...base, phase: 'gameover', birdY: 200, flashAlpha: 0.4 })).toBe(
			'hit_collision'
		);
		expect(
			selectBirdSpriteKey({ ...base, phase: 'gameover', birdY: PLAYABLE_HEIGHT, flashAlpha: 0 })
		).toBe('game_over');
	});
});
