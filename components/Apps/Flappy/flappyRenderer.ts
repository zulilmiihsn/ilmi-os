import {
	BIRD_VISUAL_RADIUS,
	BIRD_X,
	GAME_HEIGHT,
	GAME_WIDTH,
	GROUND_HEIGHT,
	PIPE_WIDTH,
	PLAYABLE_HEIGHT,
	type FlappyState,
} from './flappyEngine';
import { selectBirdSpriteKey, type FlappySpriteMap } from './flappySprites';

export interface FlappyParticle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	radius: number;
	color: string;
	life: number;
	maxLife: number;
}

type Rgba = readonly [number, number, number, number];

interface SkyKeyframe {
	top: Rgba;
	mid: Rgba;
	bottom: Rgba;
	cloud: Rgba;
	cloudHighlight: Rgba;
	cityFar: Rgba;
	cityNear: Rgba;
	starAlpha: number;
	windowAlpha: number;
	sunAlpha: number;
	moonAlpha: number;
}

export interface SampledSkyPalette {
	top: string;
	mid: string;
	bottom: string;
	cloud: string;
	cloudHighlight: string;
	cityFar: string;
	cityNear: string;
	starAlpha: number;
	windowAlpha: number;
	sunAlpha: number;
	moonAlpha: number;
}

// Keyframes ordered cyclically: 0 = day, 1 = sunset, 2 = night (wraps smoothly back to 0 = day)
const SKY_KEYFRAMES: readonly [SkyKeyframe, SkyKeyframe, SkyKeyframe] = [
	{
		// Day
		top: [2, 132, 199, 1],
		mid: [56, 189, 248, 1],
		bottom: [186, 230, 253, 1],
		cloud: [255, 255, 255, 0.72],
		cloudHighlight: [255, 255, 255, 0.92],
		cityFar: [14, 116, 144, 0.2],
		cityNear: [12, 74, 110, 0.3],
		starAlpha: 0,
		windowAlpha: 0,
		sunAlpha: 0.9,
		moonAlpha: 0,
	},
	{
		// Golden Sunset
		top: [30, 27, 75, 1],
		mid: [194, 65, 12, 1],
		bottom: [253, 186, 116, 1],
		cloud: [254, 215, 170, 0.58],
		cloudHighlight: [255, 237, 213, 0.78],
		cityFar: [67, 20, 7, 0.32],
		cityNear: [41, 15, 18, 0.52],
		starAlpha: 0.2,
		windowAlpha: 0.45,
		sunAlpha: 0.75,
		moonAlpha: 0.12,
	},
	{
		// Starry Night
		top: [9, 13, 31, 1],
		mid: [23, 37, 84, 1],
		bottom: [30, 58, 95, 1],
		cloud: [148, 163, 184, 0.22],
		cloudHighlight: [203, 213, 225, 0.32],
		cityFar: [15, 23, 42, 0.48],
		cityNear: [2, 6, 23, 0.72],
		starAlpha: 0.92,
		windowAlpha: 0.85,
		sunAlpha: 0,
		moonAlpha: 0.95,
	},
];

function positiveMod(value: number, period: number): number {
	return ((value % period) + period) % period;
}

function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

function lerpRgba(a: Rgba, b: Rgba, t: number): string {
	const r = Math.round(lerp(a[0], b[0], t));
	const g = Math.round(lerp(a[1], b[1], t));
	const bl = Math.round(lerp(a[2], b[2], t));
	const al = lerp(a[3], b[3], t);
	if (al >= 0.999) return `rgb(${r}, ${g}, ${bl})`;
	return `rgba(${r}, ${g}, ${bl}, ${al.toFixed(3)})`;
}

let cachedSkyBucket = -1;
let cachedSkyPalette: SampledSkyPalette | null = null;

/**
 * Samples a smoothly interpolated sky/city/cloud palette for any continuous `skyPhase`.
 * 0 = Day, 1 = Sunset, 2 = Night, 3 = Day (periodic with smoothstep twilight blending).
 */
export function sampleSkyPalette(skyPhase: number): SampledSkyPalette {
	const wrapped = positiveMod(skyPhase, SKY_KEYFRAMES.length);
	// Quantize to 1/240 step (~0.004) to avoid per-frame RGBA string allocations during steady sky phases.
	const bucket = Math.round(wrapped * 240);
	if (bucket === cachedSkyBucket && cachedSkyPalette) {
		return cachedSkyPalette;
	}
	const quantized = bucket / 240;
	const idxA = Math.floor(quantized) % SKY_KEYFRAMES.length;
	const idxB = (idxA + 1) % SKY_KEYFRAMES.length;
	const rawT = quantized - Math.floor(quantized);
	// Smoothstep easing prevents harsh linear corner inflection when transitions start/finish
	const t = rawT * rawT * (3 - 2 * rawT);

	const a = SKY_KEYFRAMES[idxA] ?? SKY_KEYFRAMES[0];
	const b = SKY_KEYFRAMES[idxB] ?? SKY_KEYFRAMES[0];

	const palette: SampledSkyPalette = {
		top: lerpRgba(a.top, b.top, t),
		mid: lerpRgba(a.mid, b.mid, t),
		bottom: lerpRgba(a.bottom, b.bottom, t),
		cloud: lerpRgba(a.cloud, b.cloud, t),
		cloudHighlight: lerpRgba(a.cloudHighlight, b.cloudHighlight, t),
		cityFar: lerpRgba(a.cityFar, b.cityFar, t),
		cityNear: lerpRgba(a.cityNear, b.cityNear, t),
		starAlpha: lerp(a.starAlpha, b.starAlpha, t),
		windowAlpha: lerp(a.windowAlpha, b.windowAlpha, t),
		sunAlpha: lerp(a.sunAlpha, b.sunAlpha, t),
		moonAlpha: lerp(a.moonAlpha, b.moonAlpha, t),
	};
	cachedSkyBucket = bucket;
	cachedSkyPalette = palette;
	return palette;
}

const STARS = [
	{ x: 34, y: 42, r: 1.3, twinkle: 0.4 },
	{ x: 92, y: 28, r: 1.6, twinkle: 1.7 },
	{ x: 146, y: 66, r: 1.1, twinkle: 3.1 },
	{ x: 204, y: 34, r: 1.5, twinkle: 4.4 },
	{ x: 268, y: 52, r: 1.2, twinkle: 2.3 },
	{ x: 322, y: 26, r: 1.7, twinkle: 5.2 },
	{ x: 64, y: 98, r: 1.2, twinkle: 0.9 },
	{ x: 184, y: 112, r: 1.1, twinkle: 3.8 },
	{ x: 298, y: 102, r: 1.4, twinkle: 2.8 },
];

const FAR_CITY_PERIOD = 420;
const FAR_SKYLINE_BLOCKS = [
	{ x: 0, w: 38, h: 78 },
	{ x: 42, w: 28, h: 118 },
	{ x: 74, w: 48, h: 66 },
	{ x: 126, w: 32, h: 136 },
	{ x: 164, w: 40, h: 92 },
	{ x: 208, w: 30, h: 112 },
	{ x: 244, w: 52, h: 74 },
	{ x: 302, w: 34, h: 128 },
	{ x: 342, w: 44, h: 88 },
	{ x: 390, w: 30, h: 102 },
];

const NEAR_CITY_PERIOD = 380;
const NEAR_SKYLINE_BLOCKS = [
	{ x: 6, w: 34, h: 52, cols: 2 },
	{ x: 46, w: 26, h: 82, cols: 2 },
	{ x: 78, w: 42, h: 44, cols: 3 },
	{ x: 126, w: 30, h: 94, cols: 2 },
	{ x: 162, w: 38, h: 62, cols: 3 },
	{ x: 206, w: 28, h: 76, cols: 2 },
	{ x: 242, w: 46, h: 48, cols: 3 },
	{ x: 294, w: 32, h: 86, cols: 2 },
	{ x: 332, w: 42, h: 58, cols: 3 },
];

const CLOUD_LAYERS = [
	{ baseX: 48, y: 66, scale: 0.62, speed: 0.34, bobAmp: 2.2, bobFreq: 0.018, phase: 0.4 },
	{ baseX: 215, y: 122, scale: 0.78, speed: 0.56, bobAmp: 3.0, bobFreq: 0.022, phase: 2.1 },
	{ baseX: 115, y: 92, scale: 0.94, speed: 0.84, bobAmp: 3.6, bobFreq: 0.026, phase: 4.3 },
	{ baseX: 332, y: 54, scale: 0.68, speed: 0.46, bobAmp: 2.6, bobFreq: 0.02, phase: 5.5 },
];

export function spawnFlapParticles(x: number, y: number): FlappyParticle[] {
	const out: FlappyParticle[] = [];
	for (let i = 0; i < 5; i++) {
		out.push({
			x: x - 10 + (Math.random() - 0.5) * 6,
			y: y + 4 + (Math.random() - 0.5) * 6,
			vx: -45 - Math.random() * 55,
			vy: 20 + (Math.random() - 0.5) * 55,
			radius: 2 + Math.random() * 2.2,
			color: i % 2 === 0 ? '#fef9c3' : '#ffffff',
			life: 0.34,
			maxLife: 0.34,
		});
	}
	return out;
}

export function spawnScoreParticles(x: number, y: number): FlappyParticle[] {
	const out: FlappyParticle[] = [];
	for (let i = 0; i < 10; i++) {
		const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.25;
		const speed = 55 + Math.random() * 65;
		out.push({
			x,
			y,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed,
			radius: 2.2 + Math.random() * 2,
			color: i % 2 === 0 ? '#fde047' : '#38bdf8',
			life: 0.48,
			maxLife: 0.48,
		});
	}
	return out;
}

export function stepParticles(particles: FlappyParticle[], dt: number): FlappyParticle[] {
	const next: FlappyParticle[] = [];
	for (const p of particles) {
		const life = p.life - dt;
		if (life <= 0) continue;
		next.push({
			...p,
			x: p.x + p.vx * dt,
			y: p.y + p.vy * dt,
			vy: p.vy + 140 * dt,
			life,
		});
	}
	return next;
}

/** Zero-allocation in-place particle stepper for the 60fps gameplay loop. */
export function stepParticlesInPlace(particles: FlappyParticle[], dt: number): void {
	let write = 0;
	for (let i = 0; i < particles.length; i += 1) {
		const p = particles[i];
		if (!p) continue;
		p.life -= dt;
		if (p.life <= 0) continue;
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.vy += 140 * dt;
		if (write !== i) {
			particles[write] = p;
		}
		write += 1;
	}
	particles.length = write;
}

function drawCloud(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	scale: number,
	fill: string,
	highlight: string
) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.arc(x, y, 16 * scale, 0, Math.PI * 2);
	ctx.arc(x + 15 * scale, y - 6 * scale, 19 * scale, 0, Math.PI * 2);
	ctx.arc(x + 33 * scale, y, 15 * scale, 0, Math.PI * 2);
	ctx.fill();

	// Soft upper rim highlight for subtle volumetric depth
	ctx.fillStyle = highlight;
	ctx.beginPath();
	ctx.arc(x + 14 * scale, y - 9 * scale, 11 * scale, Math.PI, Math.PI * 2);
	ctx.fill();
}

const pipeGradientCache = new WeakMap<CanvasRenderingContext2D, CanvasGradient>();

function getPipeGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
	const cached = pipeGradientCache.get(ctx);
	if (cached) return cached;
	const grad = ctx.createLinearGradient(0, 0, PIPE_WIDTH, 0);
	grad.addColorStop(0, '#15803d');
	grad.addColorStop(0.24, '#4ade80');
	grad.addColorStop(0.55, '#22c55e');
	grad.addColorStop(1, '#14532d');
	pipeGradientCache.set(ctx, grad);
	return grad;
}

function drawPipeBody(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	capAtBottom: boolean
) {
	if (h <= 0) return;

	const bodyGrad = getPipeGradient(ctx);
	ctx.save();
	ctx.translate(x, 0);

	ctx.fillStyle = bodyGrad;
	ctx.fillRect(0, y, w, h);

	// Crisp highlight streak
	ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
	ctx.fillRect(8, y, 6, h);

	ctx.strokeStyle = '#0f3f21';
	ctx.lineWidth = 2;
	ctx.strokeRect(0, y, w, h);

	// Pipe collar cap
	const capH = 22;
	const capW = w + 8;
	const capX = -4;
	const capY = capAtBottom ? y + h - capH : y;

	ctx.fillStyle = bodyGrad;
	ctx.beginPath();
	ctx.roundRect(capX, capY, capW, capH, 4);
	ctx.fill();
	ctx.stroke();

	ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
	ctx.fillRect(capX + 8, capY + 2, 7, capH - 4);
	ctx.restore();
}

export function renderFlappyFrame(
	ctx: CanvasRenderingContext2D,
	state: FlappyState,
	particles: readonly FlappyParticle[],
	viewWidth: number = GAME_WIDTH,
	sprites?: FlappySpriteMap
): void {
	const width = Math.max(1, viewWidth);
	const pal = sampleSkyPalette(state.skyPhase);
	const cyclePos = positiveMod(state.skyPhase, SKY_KEYFRAMES.length);

	// Sky gradient across full visible width
	const skyGrad = ctx.createLinearGradient(0, 0, 0, PLAYABLE_HEIGHT);
	skyGrad.addColorStop(0, pal.top);
	skyGrad.addColorStop(0.55, pal.mid);
	skyGrad.addColorStop(1, pal.bottom);
	ctx.fillStyle = skyGrad;
	ctx.fillRect(0, 0, width, PLAYABLE_HEIGHT);

	// Soft Sun (sinks gently toward the horizon from Day -> Sunset)
	if (pal.sunAlpha > 0.01) {
		const sunProgress = Math.min(1.4, cyclePos);
		const sunX = width * 0.78;
		const sunY = 92 + sunProgress * 125;
		const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 64);
		glow.addColorStop(0, `rgba(254, 249, 195, ${(0.85 * pal.sunAlpha).toFixed(3)})`);
		glow.addColorStop(0.45, `rgba(253, 224, 71, ${(0.32 * pal.sunAlpha).toFixed(3)})`);
		glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
		ctx.fillStyle = glow;
		ctx.beginPath();
		ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
		ctx.fill();
	}

	// Soft Crescent Moon (rises gently during Night)
	if (pal.moonAlpha > 0.01) {
		const moonX = width * 0.76;
		const moonY = 96;
		const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 44);
		moonGlow.addColorStop(0, `rgba(226, 232, 240, ${(0.4 * pal.moonAlpha).toFixed(3)})`);
		moonGlow.addColorStop(1, 'rgba(226, 232, 240, 0)');
		ctx.fillStyle = moonGlow;
		ctx.beginPath();
		ctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
		ctx.fill();

		ctx.save();
		ctx.globalAlpha = pal.moonAlpha;
		ctx.fillStyle = '#f8fafc';
		ctx.beginPath();
		ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = pal.top;
		ctx.beginPath();
		ctx.arc(moonX + 6, moonY - 4, 13, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}

	// Twinkling stars (fade in smoothly during dusk -> night -> dawn)
	if (pal.starAlpha > 0.01) {
		const starDrift = positiveMod(state.skyOffset * 0.08, GAME_WIDTH);
		for (let tileX = -starDrift; tileX < width + GAME_WIDTH; tileX += GAME_WIDTH) {
			for (const star of STARS) {
				const sx = tileX + star.x;
				if (sx < -4 || sx > width + 4) continue;
				const twinkle = 0.65 + 0.35 * Math.sin(state.skyOffset * 0.09 + star.twinkle);
				ctx.fillStyle = `rgba(255, 255, 255, ${(pal.starAlpha * twinkle).toFixed(3)})`;
				ctx.beginPath();
				ctx.arc(sx, star.y, star.r, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	}

	// Multi-depth dynamic clouds (independent seamless wrapping per layer + gentle vertical bob)
	const cloudTileCount = Math.ceil((width + 180) / GAME_WIDTH);
	const cloudSpan = cloudTileCount * GAME_WIDTH + 120;
	for (let tile = 0; tile < cloudTileCount; tile += 1) {
		const tileX = tile * GAME_WIDTH;
		for (const c of CLOUD_LAYERS) {
			const cx = positiveMod(tileX + c.baseX - state.skyOffset * c.speed, cloudSpan) - 60;
			if (cx > width + 60) continue;
			const cy = c.y + Math.sin(state.skyOffset * c.bobFreq + c.phase + tile * 1.3) * c.bobAmp;
			drawCloud(ctx, cx, cy, c.scale, pal.cloud, pal.cloudHighlight);
		}
	}

	// Far parallax city skyline (slower layer, seamless tile period)
	const farShift = positiveMod(state.skyOffset * 0.26, FAR_CITY_PERIOD);
	ctx.fillStyle = pal.cityFar;
	for (let offset = -farShift; offset < width; offset += FAR_CITY_PERIOD) {
		for (const b of FAR_SKYLINE_BLOCKS) {
			ctx.fillRect(offset + b.x, PLAYABLE_HEIGHT - b.h, b.w, b.h);
		}
	}

	// Near parallax city skyline (faster foreground silhouettes + twilight windows)
	const nearShift = positiveMod(state.skyOffset * 0.52, NEAR_CITY_PERIOD);
	ctx.fillStyle = pal.cityNear;
	for (let offset = -nearShift; offset < width; offset += NEAR_CITY_PERIOD) {
		for (const b of NEAR_SKYLINE_BLOCKS) {
			ctx.fillRect(offset + b.x, PLAYABLE_HEIGHT - b.h, b.w, b.h);
		}
	}

	if (pal.windowAlpha > 0.02) {
		ctx.fillStyle = `rgba(253, 224, 71, ${(0.55 * pal.windowAlpha).toFixed(3)})`;
		for (let offset = -nearShift; offset < width; offset += NEAR_CITY_PERIOD) {
			for (let bi = 0; bi < NEAR_SKYLINE_BLOCKS.length; bi += 1) {
				const b = NEAR_SKYLINE_BLOCKS[bi];
				if (!b) continue;
				const topY = PLAYABLE_HEIGHT - b.h;
				for (let wy = topY + 8; wy < PLAYABLE_HEIGHT - 12; wy += 12) {
					for (let col = 0; col < b.cols; col += 1) {
						// Deterministic lit pattern so windows stay steady without flickering
						if ((bi * 7 + wy * 3 + col * 5) % 4 === 0) continue;
						const wx = offset + b.x + 6 + col * 10;
						if (wx + 4 < offset + b.x + b.w - 3) {
							ctx.fillRect(wx, wy, 4, 5);
						}
					}
				}
			}
		}
	}

	// Pipes
	for (const pipe of state.pipes) {
		const topHeight = Math.max(0, pipe.gapY - pipe.gapHeight / 2);
		const bottomY = pipe.gapY + pipe.gapHeight / 2;
		const bottomHeight = Math.max(0, PLAYABLE_HEIGHT - bottomY);
		drawPipeBody(ctx, pipe.x, 0, PIPE_WIDTH, topHeight, true);
		drawPipeBody(ctx, pipe.x, bottomY, PIPE_WIDTH, bottomHeight, false);
	}

	// Scrolling ground across full width
	ctx.fillStyle = '#e7c982';
	ctx.fillRect(0, PLAYABLE_HEIGHT, width, GROUND_HEIGHT);

	// Grass rim + diagonal stripes (batched into one fill call)
	ctx.fillStyle = '#22c55e';
	ctx.fillRect(0, PLAYABLE_HEIGHT, width, 16);
	ctx.fillStyle = '#4ade80';
	ctx.beginPath();
	for (let x = -24; x < width + 24; x += 24) {
		const sx = x - state.groundOffset;
		ctx.moveTo(sx, PLAYABLE_HEIGHT + 16);
		ctx.lineTo(sx + 10, PLAYABLE_HEIGHT + 16);
		ctx.lineTo(sx + 18, PLAYABLE_HEIGHT + 2);
		ctx.lineTo(sx + 8, PLAYABLE_HEIGHT + 2);
		ctx.closePath();
	}
	ctx.fill();
	ctx.fillStyle = '#15803d';
	ctx.fillRect(0, PLAYABLE_HEIGHT + 15, width, 3);
	ctx.fillStyle = '#c4a259';
	ctx.fillRect(0, PLAYABLE_HEIGHT + 24, width, 3);

	// Particles (single save/restore across all active particles)
	if (particles.length > 0) {
		ctx.save();
		for (const p of particles) {
			ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
			ctx.fillStyle = p.color;
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();
	}

	// Bird (illustrated SVG sprite with seamless fallback until decoded)
	const spriteKey = selectBirdSpriteKey(state);
	const sprite = sprites?.[spriteKey] ?? sprites?.glide_mid ?? sprites?.flap_up;

	ctx.save();
	ctx.translate(BIRD_X, state.birdY);

	if (sprite && sprite.width > 0 && sprite.height > 0) {
		const rotation =
			spriteKey === 'game_over'
				? 0
				: spriteKey === 'hit_collision' || spriteKey === 'diving' || spriteKey === 'ascending'
					? state.birdAngle * 0.55
					: state.birdAngle * 0.85;
		ctx.rotate(rotation);

		const targetHeight = 46;
		const aspect = sprite.width / sprite.height;
		const drawWidth = targetHeight * aspect;
		const drawHeight = targetHeight;
		// Shift slightly left so the head/torso aligns centered on the circular hitbox while wings trail behind.
		ctx.drawImage(sprite.source, -drawWidth * 0.54, -drawHeight * 0.5, drawWidth, drawHeight);
	} else {
		ctx.rotate(state.birdAngle);

		// Fallback procedural bird while SVG sprites decode on cold load
		const birdGrad = ctx.createLinearGradient(0, -BIRD_VISUAL_RADIUS, 0, BIRD_VISUAL_RADIUS);
		birdGrad.addColorStop(0, '#fde047');
		birdGrad.addColorStop(1, '#f59e0b');
		ctx.fillStyle = birdGrad;
		ctx.strokeStyle = '#78350f';
		ctx.lineWidth = 2.2;
		ctx.beginPath();
		ctx.ellipse(0, 0, BIRD_VISUAL_RADIUS + 2.5, BIRD_VISUAL_RADIUS - 1, 0, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();

		ctx.fillStyle = '#fef9c3';
		ctx.beginPath();
		ctx.ellipse(2, 5, 10, 5.5, 0, 0, Math.PI * 2);
		ctx.fill();

		const wingLift = Math.sin(state.wingPhase) * 3.5;
		ctx.fillStyle = '#ffffff';
		ctx.beginPath();
		ctx.ellipse(-6, 1 + wingLift * 0.6, 8.5, 5.2, -0.2 + wingLift * 0.08, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();

		ctx.fillStyle = '#ffffff';
		ctx.beginPath();
		ctx.arc(7, -4.5, 5, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();

		ctx.fillStyle = '#18181b';
		ctx.beginPath();
		ctx.arc(8.6, -4.5, 2.2, 0, Math.PI * 2);
		ctx.fill();

		ctx.fillStyle = '#ffffff';
		ctx.beginPath();
		ctx.arc(9.4, -5.4, 0.8, 0, Math.PI * 2);
		ctx.fill();

		ctx.fillStyle = '#f97316';
		ctx.beginPath();
		ctx.moveTo(13, -1.5);
		ctx.lineTo(22.5, 2);
		ctx.lineTo(13, 6);
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
	}

	ctx.restore();

	// Hit impact flash
	if (state.flashAlpha > 0.01) {
		ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha.toFixed(3)})`;
		ctx.fillRect(0, 0, width, GAME_HEIGHT);
	}
}
