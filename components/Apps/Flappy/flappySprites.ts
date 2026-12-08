import { BIRD_VISUAL_RADIUS, PLAYABLE_HEIGHT, type FlappyState } from './flappyEngine';

export type FlappySpriteKey =
	| 'menu_idle'
	| 'flap_up'
	| 'glide_mid'
	| 'flap_down'
	| 'ascending'
	| 'diving'
	| 'hit_collision'
	| 'game_over'
	| 'highscore_victory';

export const FLAPPY_SPRITE_URLS: Readonly<Record<FlappySpriteKey, string>> = {
	menu_idle: '/media/flappy/menu_idle.svg',
	flap_up: '/media/flappy/flap_up.svg',
	glide_mid: '/media/flappy/glide_mid.svg',
	flap_down: '/media/flappy/flap_down.svg',
	ascending: '/media/flappy/ascending.svg',
	diving: '/media/flappy/diving.svg',
	hit_collision: '/media/flappy/hit_collision.svg',
	game_over: '/media/flappy/game_over.svg',
	highscore_victory: '/media/flappy/highscore_victory.svg',
};

export type FlappySpriteMap = Partial<Record<FlappySpriteKey, HTMLImageElement>>;

const GAMEPLAY_SPRITE_KEYS: readonly FlappySpriteKey[] = [
	'menu_idle',
	'flap_up',
	'glide_mid',
	'flap_down',
	'ascending',
	'diving',
	'hit_collision',
	'game_over',
];

/**
 * Selects the matching illustrated bird sprite for the current physics state.
 */
export function selectBirdSpriteKey(state: FlappyState): FlappySpriteKey {
	if (state.phase === 'gameover') {
		const isAirborne = state.birdY < PLAYABLE_HEIGHT - BIRD_VISUAL_RADIUS - 2;
		return state.flashAlpha > 0.05 || isAirborne ? 'hit_collision' : 'game_over';
	}

	if (state.phase === 'playing' || state.phase === 'paused') {
		if (state.birdVy > 320) return 'diving';
		if (state.birdVy < -240) return 'ascending';
	}

	const wing = Math.sin(state.wingPhase);
	if (wing > 0.35) return 'flap_up';
	if (wing < -0.35) return 'flap_down';
	return 'glide_mid';
}

/**
 * Loads all gameplay SVG sprites into an image cache for zero-allocation 60fps canvas draws.
 * Safe no-op in non-DOM/SSR environments.
 */
export function loadFlappyBirdSprites(): FlappySpriteMap {
	const sprites: FlappySpriteMap = {};
	if (typeof Image === 'undefined') return sprites;

	for (const key of GAMEPLAY_SPRITE_KEYS) {
		const img = new Image();
		img.decoding = 'async';
		img.onload = () => {
			if (img.naturalWidth > 0 && img.naturalHeight > 0) {
				sprites[key] = img;
			}
		};
		img.src = FLAPPY_SPRITE_URLS[key];
		if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
			sprites[key] = img;
		}
	}

	return sprites;
}
