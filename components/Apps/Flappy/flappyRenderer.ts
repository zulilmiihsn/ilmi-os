import {
	BIRD_VISUAL_RADIUS,
	BIRD_X,
	GAME_HEIGHT,
	GAME_WIDTH,
	GROUND_HEIGHT,
	PIPE_WIDTH,
	PLAYABLE_HEIGHT,
	getSkyTheme,
	type FlappyState,
	type SkyTheme,
} from './flappyEngine';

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

const SKY_PALETTES: Record<
	SkyTheme,
	{
		top: string;
		mid: string;
		bottom: string;
		cloud: string;
		cityFar: string;
		cityNear: string;
		stars: boolean;
	}
> = {
	day: {
		top: '#0284c7',
		mid: '#38bdf8',
		bottom: '#bae6fd',
		cloud: 'rgba(255, 255, 255, 0.72)',
		cityFar: 'rgba(14, 116, 144, 0.25)',
		cityNear: 'rgba(12, 74, 110, 0.32)',
		stars: false,
	},
	sunset: {
		top: '#1e1b4b',
		mid: '#c2410c',
		bottom: '#fdba74',
		cloud: 'rgba(254, 215, 170, 0.55)',
		cityFar: 'rgba(67, 20, 7, 0.35)',
		cityNear: 'rgba(41, 15, 18, 0.45)',
		stars: false,
	},
	night: {
		top: '#090d1f',
		mid: '#172554',
		bottom: '#1e3a5f',
		cloud: 'rgba(148, 163, 184, 0.24)',
		cityFar: 'rgba(15, 23, 42, 0.5)',
		cityNear: 'rgba(2, 6, 23, 0.65)',
		stars: true,
	},
};

const STARS = [
	{ x: 34, y: 42, r: 1.3 },
	{ x: 92, y: 28, r: 1.6 },
	{ x: 146, y: 66, r: 1.1 },
	{ x: 204, y: 34, r: 1.5 },
	{ x: 268, y: 52, r: 1.2 },
	{ x: 322, y: 26, r: 1.7 },
	{ x: 64, y: 98, r: 1.2 },
	{ x: 184, y: 112, r: 1.1 },
	{ x: 298, y: 102, r: 1.4 },
];

const SKYLINE_BLOCKS = [
	{ x: 0, w: 32, h: 64 },
	{ x: 34, w: 22, h: 96 },
	{ x: 58, w: 40, h: 52 },
	{ x: 102, w: 26, h: 110 },
	{ x: 132, w: 34, h: 72 },
	{ x: 170, w: 28, h: 88 },
	{ x: 202, w: 46, h: 58 },
	{ x: 252, w: 24, h: 104 },
	{ x: 280, w: 36, h: 76 },
	{ x: 320, w: 40, h: 62 },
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

function drawCloud(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	scale: number,
	fill: string
) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.arc(x, y, 16 * scale, 0, Math.PI * 2);
	ctx.arc(x + 15 * scale, y - 6 * scale, 19 * scale, 0, Math.PI * 2);
	ctx.arc(x + 33 * scale, y, 15 * scale, 0, Math.PI * 2);
	ctx.fill();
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

	const bodyGrad = ctx.createLinearGradient(x, 0, x + w, 0);
	bodyGrad.addColorStop(0, '#15803d');
	bodyGrad.addColorStop(0.24, '#4ade80');
	bodyGrad.addColorStop(0.55, '#22c55e');
	bodyGrad.addColorStop(1, '#14532d');

	ctx.fillStyle = bodyGrad;
	ctx.fillRect(x, y, w, h);

	// Crisp highlight streak
	ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
	ctx.fillRect(x + 8, y, 6, h);

	ctx.strokeStyle = '#0f3f21';
	ctx.lineWidth = 2;
	ctx.strokeRect(x, y, w, h);

	// Pipe collar cap
	const capH = 22;
	const capW = w + 8;
	const capX = x - 4;
	const capY = capAtBottom ? y + h - capH : y;

	ctx.fillStyle = bodyGrad;
	ctx.beginPath();
	ctx.roundRect(capX, capY, capW, capH, 4);
	ctx.fill();
	ctx.stroke();

	ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
	ctx.fillRect(capX + 8, capY + 2, 7, capH - 4);
}

export function renderFlappyFrame(
	ctx: CanvasRenderingContext2D,
	state: FlappyState,
	particles: readonly FlappyParticle[],
	viewWidth: number = GAME_WIDTH
): void {
	const width = Math.max(1, viewWidth);
	const theme = getSkyTheme(state.score);
	const pal = SKY_PALETTES[theme];

	// Sky gradient across full visible width
	const skyGrad = ctx.createLinearGradient(0, 0, 0, PLAYABLE_HEIGHT);
	skyGrad.addColorStop(0, pal.top);
	skyGrad.addColorStop(0.55, pal.mid);
	skyGrad.addColorStop(1, pal.bottom);
	ctx.fillStyle = skyGrad;
	ctx.fillRect(0, 0, width, PLAYABLE_HEIGHT);

	// Tiled stars at night
	if (pal.stars) {
		ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
		for (let tileX = 0; tileX < width; tileX += GAME_WIDTH) {
			for (const star of STARS) {
				ctx.beginPath();
				ctx.arc(tileX + star.x, star.y, star.r, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	}

	// Parallax clouds tiled seamlessly across full viewport width
	const cloudShift = state.skyOffset;
	const cloudSpan = Math.max(GAME_WIDTH, width) + 90;
	const cloudLayers = [
		{ baseX: 60, y: 86, scale: 0.9, speed: 1 },
		{ baseX: 220, y: 134, scale: 0.72, speed: 0.7 },
		{ baseX: 330, y: 62, scale: 0.65, speed: 1.15 },
	];
	for (let tileX = 0; tileX < cloudSpan; tileX += GAME_WIDTH) {
		for (const c of cloudLayers) {
			const cx =
				((((tileX + c.baseX - cloudShift * c.speed) % cloudSpan) + cloudSpan) % cloudSpan) - 45;
			if (cx < width + 60) {
				drawCloud(ctx, cx, c.y, c.scale, pal.cloud);
			}
		}
	}

	// Parallax distant skyline tiled edge-to-edge
	const cityShift = (state.skyOffset * 0.5) % GAME_WIDTH;
	ctx.fillStyle = pal.cityFar;
	for (let offset = -cityShift; offset < width; offset += GAME_WIDTH) {
		for (const b of SKYLINE_BLOCKS) {
			ctx.fillRect(offset + b.x, PLAYABLE_HEIGHT - b.h, b.w, b.h);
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

	// Grass rim + diagonal stripes
	ctx.fillStyle = '#22c55e';
	ctx.fillRect(0, PLAYABLE_HEIGHT, width, 16);
	ctx.fillStyle = '#4ade80';
	for (let x = -24; x < width + 24; x += 24) {
		const sx = x - state.groundOffset;
		ctx.beginPath();
		ctx.moveTo(sx, PLAYABLE_HEIGHT + 16);
		ctx.lineTo(sx + 10, PLAYABLE_HEIGHT + 16);
		ctx.lineTo(sx + 18, PLAYABLE_HEIGHT + 2);
		ctx.lineTo(sx + 8, PLAYABLE_HEIGHT + 2);
		ctx.closePath();
		ctx.fill();
	}
	ctx.fillStyle = '#15803d';
	ctx.fillRect(0, PLAYABLE_HEIGHT + 15, width, 3);
	ctx.fillStyle = '#c4a259';
	ctx.fillRect(0, PLAYABLE_HEIGHT + 24, width, 3);

	// Particles
	for (const p of particles) {
		ctx.save();
		ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
		ctx.fillStyle = p.color;
		ctx.beginPath();
		ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}

	// Bird
	ctx.save();
	ctx.translate(BIRD_X, state.birdY);
	ctx.rotate(state.birdAngle);

	// Body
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

	// Soft belly highlight
	ctx.fillStyle = '#fef9c3';
	ctx.beginPath();
	ctx.ellipse(2, 5, 10, 5.5, 0, 0, Math.PI * 2);
	ctx.fill();

	// Animated wing
	const wingLift = Math.sin(state.wingPhase) * 3.5;
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.ellipse(-6, 1 + wingLift * 0.6, 8.5, 5.2, -0.2 + wingLift * 0.08, 0, Math.PI * 2);
	ctx.fill();
	ctx.stroke();

	// Eye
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

	// Beak
	ctx.fillStyle = '#f97316';
	ctx.beginPath();
	ctx.moveTo(13, -1.5);
	ctx.lineTo(22.5, 2);
	ctx.lineTo(13, 6);
	ctx.closePath();
	ctx.fill();
	ctx.stroke();

	ctx.restore();

	// Hit impact flash
	if (state.flashAlpha > 0.01) {
		ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha.toFixed(3)})`;
		ctx.fillRect(0, 0, width, GAME_HEIGHT);
	}
}
