import type { FlappyMedal } from './flappyEngine';

const STORY_WIDTH = 1080;
const STORY_HEIGHT = 1920;

export interface FlappyStoryCardOptions {
	score: number;
	bestScore: number;
	medal: FlappyMedal;
	rank: number | null;
	playerName: string;
	handle: string;
}

function sanitizeCardText(raw: string, maxLen: number): string {
	return raw
		.replace(/[\u0000-\u001f\u007f]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, maxLen);
}

function drawDynamicIslandAndStatus(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	scale = 1
): void {
	const islandW = 268 * scale;
	const islandH = 70 * scale;
	const islandX = x + (w - islandW) / 2;
	const islandY = y + 30 * scale;

	ctx.save();
	ctx.fillStyle = '#050507';
	ctx.beginPath();
	ctx.roundRect(islandX, islandY, islandW, islandH, islandH / 2);
	ctx.fill();

	// Camera lens glint inside Dynamic Island
	ctx.fillStyle = '#182438';
	ctx.beginPath();
	ctx.arc(islandX + islandW - 36 * scale, islandY + islandH / 2, 11 * scale, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = '#38bdf8';
	ctx.globalAlpha = 0.45;
	ctx.beginPath();
	ctx.arc(
		islandX + islandW - 39 * scale,
		islandY + islandH / 2 - 3 * scale,
		3.5 * scale,
		0,
		Math.PI * 2
	);
	ctx.fill();
	ctx.globalAlpha = 1;

	// Signal bars & battery on right
	const rightX = x + w - 58 * scale;
	const barBaseY = islandY + islandH / 2 + 8 * scale;
	ctx.fillStyle = '#ffffff';
	for (let i = 0; i < 4; i += 1) {
		const bh = (8 + i * 4.5) * scale;
		ctx.beginPath();
		ctx.roundRect(rightX - 108 * scale + i * 9 * scale, barBaseY - bh, 5.5 * scale, bh, 2 * scale);
		ctx.fill();
	}
	// 5G label
	ctx.font = `700 ${Math.round(24 * scale)}px -apple-system, BlinkMacSystemFont, sans-serif`;
	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.fillText('5G', rightX - 66 * scale, islandY + islandH / 2);

	// Battery icon
	const batX = rightX - 16 * scale;
	const batY = islandY + islandH / 2 - 12 * scale;
	ctx.strokeStyle = 'rgba(255,255,255,0.75)';
	ctx.lineWidth = 2.5 * scale;
	ctx.beginPath();
	ctx.roundRect(batX, batY, 44 * scale, 24 * scale, 6 * scale);
	ctx.stroke();
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(batX + 4 * scale, batY + 4 * scale, 32 * scale, 16 * scale, 3 * scale);
	ctx.fill();
	ctx.restore();
}

/** Render 1080x1920 9:16 iPhone Mockup Score Story Card for Flappy iLmi. */
export function renderFlappyScoreStoryCard(options: FlappyStoryCardOptions): string {
	const canvas = document.createElement('canvas');
	canvas.width = STORY_WIDTH;
	canvas.height = STORY_HEIGHT;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas 2D context unavailable.');

	// Deep twilight sky gradient
	const bg = ctx.createLinearGradient(0, 0, STORY_WIDTH, STORY_HEIGHT);
	bg.addColorStop(0, '#0c192e');
	bg.addColorStop(0.5, '#0369a1');
	bg.addColorStop(1, '#0f172a');
	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

	// Titanium iPhone mockup card (authentic 9:19.5 proportions)
	const phoneW = 684;
	const phoneH = 1482;
	const phoneX = (STORY_WIDTH - phoneW) / 2;
	const phoneY = 172;

	ctx.save();
	ctx.shadowColor = 'rgba(0,0,0,0.55)';
	ctx.shadowBlur = 70;
	ctx.shadowOffsetY = 28;
	ctx.fillStyle = '#1c1c20';
	ctx.beginPath();
	ctx.roundRect(phoneX, phoneY, phoneW, phoneH, 100);
	ctx.fill();
	ctx.restore();

	ctx.strokeStyle = 'rgba(255,255,255,0.26)';
	ctx.lineWidth = 4;
	ctx.beginPath();
	ctx.roundRect(phoneX + 2, phoneY + 2, phoneW - 4, phoneH - 4, 100);
	ctx.stroke();

	// Screen
	const sx = phoneX + 22;
	const sy = phoneY + 22;
	const sw = phoneW - 44;
	const sh = phoneH - 44;

	ctx.save();
	ctx.beginPath();
	ctx.roundRect(sx, sy, sw, sh, 80);
	ctx.clip();

	const scrGrad = ctx.createLinearGradient(0, sy, 0, sy + sh);
	scrGrad.addColorStop(0, '#0284c7');
	scrGrad.addColorStop(0.68, '#38bdf8');
	scrGrad.addColorStop(1, '#0f172a');
	ctx.fillStyle = scrGrad;
	ctx.fillRect(sx, sy, sw, sh);

	drawDynamicIslandAndStatus(ctx, sx, sy, sw, 0.61);

	ctx.textAlign = 'center';
	ctx.fillStyle = 'rgba(255,255,255,0.85)';
	ctx.font = '700 30px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.fillText('ILMI ARCADE · FLAPPY ILMI', STORY_WIDTH / 2, sy + 210);

	// Giant score readout
	ctx.fillStyle = '#ffffff';
	ctx.shadowColor = 'rgba(0,0,0,0.35)';
	ctx.shadowBlur = 24;
	ctx.font = '900 240px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.fillText(String(options.score), STORY_WIDTH / 2, sy + 520);
	ctx.shadowColor = 'transparent';

	ctx.fillStyle = 'rgba(255,255,255,0.9)';
	ctx.font = '600 34px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.fillText(
		`PERSONAL BEST · ${Math.max(options.score, options.bestScore)}`,
		STORY_WIDTH / 2,
		sy + 600
	);

	if (options.medal !== 'none') {
		const medalName = `${options.medal.toUpperCase()} MEDAL`;
		ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
		ctx.beginPath();
		ctx.roundRect(STORY_WIDTH / 2 - 175, sy + 650, 350, 74, 37);
		ctx.fill();
		ctx.fillStyle = '#fde047';
		ctx.font = '700 30px -apple-system, BlinkMacSystemFont, sans-serif';
		ctx.fillText(medalName, STORY_WIDTH / 2, sy + 698);
	}

	// Player card
	ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
	ctx.strokeStyle = 'rgba(255,255,255,0.22)';
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.roundRect(sx + 44, sy + 880, sw - 88, 230, 36);
	ctx.fill();
	ctx.stroke();

	const cleanPlayer = sanitizeCardText(options.playerName, 32) || 'Player';
	const cleanHandle = sanitizeCardText(options.handle, 24) || 'guest';
	ctx.fillStyle = '#ffffff';
	ctx.font = '700 40px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.fillText(cleanPlayer, STORY_WIDTH / 2, sy + 965);
	ctx.fillStyle = '#7dd3fc';
	ctx.font = '500 28px ui-monospace, SFMono-Regular, monospace';
	ctx.fillText(`@${cleanHandle}@ilmi.os`, STORY_WIDTH / 2, sy + 1015);
	ctx.fillStyle = '#fde047';
	ctx.font = '700 30px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.fillText(
		options.rank ? `GLOBAL LEADERBOARD #${options.rank}` : 'CAN YOU BEAT THIS SCORE?',
		STORY_WIDTH / 2,
		sy + 1072
	);

	// Bottom CTA inside phone
	ctx.fillStyle = 'rgba(255,255,255,0.85)';
	ctx.font = '600 28px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.fillText('Play inside iLmi OS Simulator', STORY_WIDTH / 2, sy + sh - 86);
	ctx.restore();

	ctx.fillStyle = 'rgba(255,255,255,0.88)';
	ctx.font = '600 30px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.textAlign = 'center';
	ctx.fillText('iLmi OS · Interactive macOS & iOS Web Simulator', STORY_WIDTH / 2, 1775);

	return canvas.toDataURL('image/png');
}
