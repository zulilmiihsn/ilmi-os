import type { SkyTheme } from './flappyEngine';

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export interface StoryPalette {
	skyTop: string;
	skyMid: string;
	skyBottom: string;
	skyLabel: string;
	cloudFill: string;
	cloudHighlight: string;
	cityFar: string;
	cityNear: string;
	windowAlpha: number;
	showStars: boolean;
	showMoon: boolean;
	accent: string;
	accentSoft: string;
}

export const STORY_PALETTES: Record<SkyTheme, StoryPalette> = {
	day: {
		skyTop: '#0369a1',
		skyMid: '#0ea5e9',
		skyBottom: '#7dd3fc',
		skyLabel: 'DAYLIGHT',
		cloudFill: 'rgba(255, 255, 255, 0.56)',
		cloudHighlight: 'rgba(255, 255, 255, 0.8)',
		cityFar: 'rgba(12, 74, 110, 0.24)',
		cityNear: 'rgba(8, 47, 73, 0.42)',
		windowAlpha: 0,
		showStars: false,
		showMoon: false,
		accent: '#fde047',
		accentSoft: 'rgba(253, 224, 71, 0.2)',
	},
	sunset: {
		skyTop: '#1e1b4b',
		skyMid: '#c2410c',
		skyBottom: '#fb923c',
		skyLabel: 'GOLDEN HOUR',
		cloudFill: 'rgba(254, 215, 170, 0.44)',
		cloudHighlight: 'rgba(255, 237, 213, 0.68)',
		cityFar: 'rgba(67, 20, 7, 0.38)',
		cityNear: 'rgba(28, 12, 18, 0.65)',
		windowAlpha: 0.55,
		showStars: true,
		showMoon: false,
		accent: '#fdba74',
		accentSoft: 'rgba(251, 146, 60, 0.22)',
	},
	night: {
		skyTop: '#060a18',
		skyMid: '#132048',
		skyBottom: '#1e3a5f',
		skyLabel: 'MIDNIGHT',
		cloudFill: 'rgba(148, 163, 184, 0.18)',
		cloudHighlight: 'rgba(203, 213, 225, 0.28)',
		cityFar: 'rgba(15, 23, 42, 0.58)',
		cityNear: 'rgba(2, 6, 23, 0.84)',
		windowAlpha: 0.85,
		showStars: true,
		showMoon: true,
		accent: '#7dd3fc',
		accentSoft: 'rgba(125, 211, 252, 0.18)',
	},
};

function drawCloud(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	scale: number,
	fill: string,
	highlight: string
): void {
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.arc(x, y, 42 * scale, 0, Math.PI * 2);
	ctx.arc(x + 40 * scale, y - 16 * scale, 52 * scale, 0, Math.PI * 2);
	ctx.arc(x + 88 * scale, y, 40 * scale, 0, Math.PI * 2);
	ctx.fill();

	ctx.fillStyle = highlight;
	ctx.beginPath();
	ctx.arc(x + 38 * scale, y - 24 * scale, 28 * scale, Math.PI, Math.PI * 2);
	ctx.fill();
}

function drawFramedPipe(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	capAtBottom: boolean
): void {
	if (h <= 0) return;
	const grad = ctx.createLinearGradient(x, 0, x + w, 0);
	grad.addColorStop(0, '#14532d');
	grad.addColorStop(0.24, '#4ade80');
	grad.addColorStop(0.55, '#22c55e');
	grad.addColorStop(1, '#0f3f21');

	ctx.save();
	ctx.globalAlpha = 0.9;
	ctx.fillStyle = grad;
	ctx.fillRect(x, y, w, h);

	ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
	ctx.fillRect(x + 20, y, 16, h);

	ctx.strokeStyle = 'rgba(8, 35, 18, 0.85)';
	ctx.lineWidth = 4;
	ctx.strokeRect(x, y, w, h);

	const capH = 54;
	const capW = w + 22;
	const capX = x - 11;
	const capY = capAtBottom ? y + h - capH : y;
	ctx.fillStyle = grad;
	ctx.beginPath();
	ctx.roundRect(capX, capY, capW, capH, 12);
	ctx.fill();
	ctx.stroke();

	ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
	ctx.fillRect(capX + 22, capY + 5, 18, capH - 10);
	ctx.restore();
}

export function drawScenicBackdrop(ctx: CanvasRenderingContext2D, theme: SkyTheme): void {
	const pal = STORY_PALETTES[theme];
	const groundY = 1715;

	// Full-bleed sky gradient
	const sky = ctx.createLinearGradient(0, 0, 0, groundY);
	sky.addColorStop(0, pal.skyTop);
	sky.addColorStop(0.54, pal.skyMid);
	sky.addColorStop(1, pal.skyBottom);
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

	// Atmospheric celestial body (sun glow or crescent moon)
	if (pal.showMoon) {
		const mx = 860;
		const my = 310;
		const glow = ctx.createRadialGradient(mx, my, 20, mx, my, 150);
		glow.addColorStop(0, 'rgba(226, 232, 240, 0.36)');
		glow.addColorStop(1, 'rgba(226, 232, 240, 0)');
		ctx.fillStyle = glow;
		ctx.beginPath();
		ctx.arc(mx, my, 150, 0, Math.PI * 2);
		ctx.fill();

		ctx.fillStyle = '#f8fafc';
		ctx.beginPath();
		ctx.arc(mx, my, 50, 0, Math.PI * 2);
		ctx.fill();
		ctx.fillStyle = pal.skyTop;
		ctx.beginPath();
		ctx.arc(mx + 20, my - 12, 44, 0, Math.PI * 2);
		ctx.fill();
	} else {
		const sx = 860;
		const sy = theme === 'sunset' ? 680 : 320;
		const sunGlow = ctx.createRadialGradient(sx, sy, 20, sx, sy, 260);
		sunGlow.addColorStop(0, 'rgba(254, 249, 195, 0.72)');
		sunGlow.addColorStop(0.45, 'rgba(253, 224, 71, 0.25)');
		sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
		ctx.fillStyle = sunGlow;
		ctx.beginPath();
		ctx.arc(sx, sy, 260, 0, Math.PI * 2);
		ctx.fill();
	}

	// Twinkling stars for sunset & night
	if (pal.showStars) {
		const stars = [
			[110, 190, 3.2],
			[240, 145, 4.0],
			[380, 260, 2.8],
			[520, 165, 3.5],
			[690, 220, 4.2],
			[930, 175, 3.4],
			[160, 380, 2.6],
			[980, 390, 3.0],
			[450, 340, 2.5],
			[760, 420, 3.2],
		] as const;
		ctx.fillStyle = theme === 'night' ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.35)';
		for (const [x, y, r] of stars) {
			ctx.beginPath();
			ctx.arc(x, y, r, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	// Layered volumetric clouds
	drawCloud(ctx, 84, 310, 1.35, pal.cloudFill, pal.cloudHighlight);
	drawCloud(ctx, 790, 465, 1.15, pal.cloudFill, pal.cloudHighlight);
	drawCloud(ctx, 210, 560, 0.9, pal.cloudFill, pal.cloudHighlight);

	// Iconic Flappy green pipes framing left & right edges
	drawFramedPipe(ctx, -46, 0, 142, 410, true);
	drawFramedPipe(ctx, STORY_WIDTH - 96, 0, 142, 275, true);
	drawFramedPipe(ctx, -46, 1340, 142, groundY - 1340, false);
	drawFramedPipe(ctx, STORY_WIDTH - 96, 1265, 142, groundY - 1265, false);

	// Far & near city skyline silhouettes
	const farBlocks = [
		[0, 110, 220],
		[118, 86, 310],
		[214, 134, 185],
		[358, 96, 355],
		[464, 126, 250],
		[602, 92, 325],
		[706, 144, 210],
		[862, 104, 340],
		[976, 112, 240],
	] as const;
	ctx.fillStyle = pal.cityFar;
	for (const [x, w, h] of farBlocks) {
		ctx.fillRect(x, groundY - h, w, h);
	}

	const nearBlocks = [
		[16, 100, 155],
		[130, 82, 230],
		[228, 124, 140],
		[370, 92, 260],
		[476, 118, 175],
		[610, 88, 220],
		[714, 132, 150],
		[864, 98, 245],
		[978, 102, 170],
	] as const;
	ctx.fillStyle = pal.cityNear;
	for (const [x, w, h] of nearBlocks) {
		ctx.fillRect(x, groundY - h, w, h);
	}

	if (pal.windowAlpha > 0.05) {
		ctx.fillStyle = `rgba(253, 224, 71, ${(0.55 * pal.windowAlpha).toFixed(2)})`;
		nearBlocks.forEach(([x, w, h], bi) => {
			for (let wy = groundY - h + 22; wy < groundY - 26; wy += 30) {
				for (let wx = x + 16; wx < x + w - 18; wx += 26) {
					if ((bi * 5 + wy + wx) % 3 === 0) continue;
					ctx.fillRect(wx, wy, 10, 14);
				}
			}
		});
	}

	// Lush Flappy grass rim + warm sand ground
	ctx.fillStyle = '#e7c982';
	ctx.fillRect(0, groundY, STORY_WIDTH, STORY_HEIGHT - groundY);
	ctx.fillStyle = '#22c55e';
	ctx.fillRect(0, groundY, STORY_WIDTH, 42);
	ctx.fillStyle = '#4ade80';
	ctx.beginPath();
	for (let x = -48; x < STORY_WIDTH + 60; x += 56) {
		ctx.moveTo(x, groundY + 42);
		ctx.lineTo(x + 24, groundY + 42);
		ctx.lineTo(x + 42, groundY + 4);
		ctx.lineTo(x + 18, groundY + 4);
		ctx.closePath();
	}
	ctx.fill();
	ctx.fillStyle = '#15803d';
	ctx.fillRect(0, groundY + 39, STORY_WIDTH, 7);
	ctx.fillStyle = '#c4a259';
	ctx.fillRect(0, groundY + 60, STORY_WIDTH, 6);

	// Soft top & bottom contrast scrim so glass cards and typography read cleanly
	const scrim = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
	scrim.addColorStop(0, 'rgba(6, 10, 24, 0.34)');
	scrim.addColorStop(0.28, 'rgba(6, 10, 24, 0.08)');
	scrim.addColorStop(0.62, 'rgba(6, 10, 24, 0.36)');
	scrim.addColorStop(1, 'rgba(6, 10, 24, 0.72)');
	ctx.fillStyle = scrim;
	ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
}
