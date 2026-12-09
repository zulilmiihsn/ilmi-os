import { afterEach, describe, expect, it, vi } from 'vitest';
import { FLAPPY_MEDAL_THRESHOLDS, getMedalForScore, getSkyTheme } from './flappyEngine';
import {
	STORY_HEIGHT,
	STORY_PALETTES,
	STORY_WIDTH,
	getNextMedalGoal,
	getPrestigeBadge,
	renderFlappyScoreStoryCard,
	shouldUseVictorySprite,
} from './flappyShareCard';

function createStubCanvas(withContext = true) {
	const drawnTexts: string[] = [];
	const grad = { addColorStop: vi.fn() };
	const ctx = {
		fillStyle: '',
		strokeStyle: '',
		lineWidth: 1,
		globalAlpha: 1,
		shadowColor: '',
		shadowBlur: 0,
		shadowOffsetY: 0,
		font: '',
		textAlign: 'left',
		textBaseline: 'alphabetic',
		createLinearGradient: vi.fn(() => grad),
		createRadialGradient: vi.fn(() => grad),
		fillRect: vi.fn(),
		strokeRect: vi.fn(),
		beginPath: vi.fn(),
		closePath: vi.fn(),
		arc: vi.fn(),
		moveTo: vi.fn(),
		lineTo: vi.fn(),
		roundRect: vi.fn(),
		fill: vi.fn(),
		stroke: vi.fn(),
		clip: vi.fn(),
		save: vi.fn(),
		restore: vi.fn(),
		drawImage: vi.fn(),
		measureText: vi.fn((text: string) => ({ width: text.length * 14 })),
		fillText: vi.fn((text: string) => {
			drawnTexts.push(text);
		}),
	};

	const canvas = {
		width: 0,
		height: 0,
		getContext: vi.fn(() => (withContext ? ctx : null)),
		toDataURL: vi.fn(() => 'data:image/png;base64,MOCK'),
	};

	return { canvas, ctx, drawnTexts };
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('flappyShareCard', () => {
	it('computes next medal goal directly from shared FLAPPY_MEDAL_THRESHOLDS', () => {
		expect(getNextMedalGoal(0)).toEqual({
			target: FLAPPY_MEDAL_THRESHOLDS.bronze,
			label: 'Bronze Medal',
		});
		expect(getNextMedalGoal(FLAPPY_MEDAL_THRESHOLDS.bronze - 1)?.target).toBe(
			FLAPPY_MEDAL_THRESHOLDS.bronze
		);
		expect(getNextMedalGoal(FLAPPY_MEDAL_THRESHOLDS.bronze)).toEqual({
			target: FLAPPY_MEDAL_THRESHOLDS.silver,
			label: 'Silver Medal',
		});
		expect(getNextMedalGoal(FLAPPY_MEDAL_THRESHOLDS.silver)).toEqual({
			target: FLAPPY_MEDAL_THRESHOLDS.gold,
			label: 'Gold Medal',
		});
		expect(getNextMedalGoal(FLAPPY_MEDAL_THRESHOLDS.gold)).toEqual({
			target: FLAPPY_MEDAL_THRESHOLDS.platinum,
			label: 'Platinum Medal',
		});
		expect(getNextMedalGoal(FLAPPY_MEDAL_THRESHOLDS.platinum)).toBeNull();
		expect(getNextMedalGoal(120)).toBeNull();
	});

	it('prioritizes prestige badges cleanly for world record, top 3, personal best, ranked, and arcade runs', () => {
		expect(getPrestigeBadge({ score: 50, rank: 1, isNewBest: true })).toEqual({
			text: '#1 WORLD RECORD',
			isGold: true,
		});
		expect(getPrestigeBadge({ score: 30, rank: 3, isNewBest: false })).toEqual({
			text: 'TOP 3 GLOBAL',
			isGold: true,
		});
		expect(getPrestigeBadge({ score: 12, rank: 8, isNewBest: true })).toEqual({
			text: 'NEW PERSONAL BEST',
			isGold: true,
		});
		expect(getPrestigeBadge({ score: 0, rank: null, isNewBest: true })).toEqual({
			text: 'ARCADE RUN',
			isGold: false,
		});
		expect(getPrestigeBadge({ score: 9, rank: 14, isNewBest: false })).toEqual({
			text: 'GLOBAL RANK #14',
			isGold: false,
		});
	});

	it('selects victory sprite on new best, medal earned, or top-3 rank', () => {
		expect(shouldUseVictorySprite({ medal: 'none', rank: null, isNewBest: false })).toBe(false);
		expect(shouldUseVictorySprite({ medal: 'bronze', rank: null, isNewBest: false })).toBe(true);
		expect(shouldUseVictorySprite({ medal: 'none', rank: 2, isNewBest: false })).toBe(true);
		expect(shouldUseVictorySprite({ medal: 'none', rank: 10, isNewBest: true })).toBe(true);
	});

	it('defines palettes for every sky theme bucket', () => {
		expect(STORY_PALETTES[getSkyTheme(0)].skyLabel).toBe('DAYLIGHT');
		expect(STORY_PALETTES[getSkyTheme(12)].skyLabel).toBe('GOLDEN HOUR');
		expect(STORY_PALETTES[getSkyTheme(24)].skyLabel).toBe('MIDNIGHT');
	});

	it('renders a 1080x1920 PNG card with offline milestone progress and leaderboard top 3', async () => {
		const offlineStub = createStubCanvas(true);
		vi.stubGlobal('document', { createElement: vi.fn(() => offlineStub.canvas) });

		const offlineUrl = await renderFlappyScoreStoryCard({
			score: 3,
			bestScore: 4,
			medal: getMedalForScore(3),
			rank: null,
			playerName: '  Ilmi\nDev  ',
			handle: 'ilmi_os',
		});

		expect(offlineUrl).toBe('data:image/png;base64,MOCK');
		expect(offlineStub.canvas.width).toBe(STORY_WIDTH);
		expect(offlineStub.canvas.height).toBe(STORY_HEIGHT);
		expect(offlineStub.drawnTexts).toContain('NEXT MILESTONE: BRONZE MEDAL');
		expect(offlineStub.drawnTexts).toContain('Ilmi Dev');
		expect(offlineStub.drawnTexts).toContain('CAN YOU BEAT MY 3?');

		const onlineStub = createStubCanvas(true);
		vi.stubGlobal('document', { createElement: vi.fn(() => onlineStub.canvas) });

		await renderFlappyScoreStoryCard({
			score: 34,
			bestScore: 34,
			medal: getMedalForScore(34),
			rank: 1,
			playerName: 'Alya',
			handle: 'alya',
			isNewBest: true,
			topEntries: [
				{ rank: 1, name: 'Alya', handle: 'alya', bestScore: 34, isMe: true },
				{ rank: 2, name: 'Bima', handle: 'bima', bestScore: 28, isMe: false },
			],
		});

		expect(onlineStub.drawnTexts).toContain('#1 WORLD RECORD');
		expect(onlineStub.drawnTexts).toContain('GOLD MEDAL');
		expect(onlineStub.drawnTexts).toContain('LIVE LEADERBOARD TOP 3');
		expect(onlineStub.drawnTexts).toContain('Alya (You)');
	});

	it('throws when Canvas 2D context is unavailable', async () => {
		const stub = createStubCanvas(false);
		vi.stubGlobal('document', { createElement: vi.fn(() => stub.canvas) });

		await expect(
			renderFlappyScoreStoryCard({
				score: 10,
				bestScore: 10,
				medal: 'bronze',
				rank: null,
				playerName: 'Player',
				handle: 'guest',
			})
		).rejects.toThrow('Canvas 2D context unavailable.');
	});
});
