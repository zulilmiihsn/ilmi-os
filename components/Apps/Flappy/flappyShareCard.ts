import { sanitizeCanvasText } from '@/utils/canvasUtils';
import {
	FLAPPY_MEDAL_THRESHOLDS,
	getSkyTheme,
	type FlappyMedal,
	type SkyTheme,
} from './flappyEngine';
import { FLAPPY_SPRITE_URLS } from './flappySprites';
import {
	STORY_HEIGHT,
	STORY_PALETTES,
	STORY_WIDTH,
	drawScenicBackdrop,
	type StoryPalette,
} from './flappyShareBackdrop';

export { STORY_HEIGHT, STORY_PALETTES, STORY_WIDTH };

export interface FlappyStoryLeaderboardEntry {
	rank: number;
	name: string;
	handle: string;
	bestScore: number;
	isMe: boolean;
}

export interface FlappyStoryCardOptions {
	score: number;
	bestScore: number;
	medal: FlappyMedal;
	rank: number | null;
	playerName: string;
	handle: string;
	isNewBest?: boolean;
	topEntries?: readonly FlappyStoryLeaderboardEntry[];
}

const MEDAL_STYLES: Record<
	Exclude<FlappyMedal, 'none'>,
	{ label: string; ringTop: string; ringBottom: string; text: string; bg: string; border: string }
> = {
	bronze: {
		label: 'BRONZE MEDAL',
		ringTop: '#fdba74',
		ringBottom: '#b45309',
		text: '#fed7aa',
		bg: 'rgba(180, 83, 9, 0.28)',
		border: 'rgba(251, 146, 60, 0.55)',
	},
	silver: {
		label: 'SILVER MEDAL',
		ringTop: '#f8fafc',
		ringBottom: '#94a3b8',
		text: '#f1f5f9',
		bg: 'rgba(148, 163, 184, 0.24)',
		border: 'rgba(226, 232, 240, 0.55)',
	},
	gold: {
		label: 'GOLD MEDAL',
		ringTop: '#fef08a',
		ringBottom: '#d97706',
		text: '#fef08a',
		bg: 'rgba(234, 179, 8, 0.24)',
		border: 'rgba(250, 204, 21, 0.6)',
	},
	platinum: {
		label: 'PLATINUM MEDAL',
		ringTop: '#cffafe',
		ringBottom: '#0284c7',
		text: '#a5f3fc',
		bg: 'rgba(14, 165, 233, 0.24)',
		border: 'rgba(56, 189, 248, 0.65)',
	},
};

const FONT_STACK =
	'-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif';
const MONO_STACK = '"SF Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

export function getNextMedalGoal(score: number): { target: number; label: string } | null {
	if (score < FLAPPY_MEDAL_THRESHOLDS.bronze) {
		return { target: FLAPPY_MEDAL_THRESHOLDS.bronze, label: 'Bronze Medal' };
	}
	if (score < FLAPPY_MEDAL_THRESHOLDS.silver) {
		return { target: FLAPPY_MEDAL_THRESHOLDS.silver, label: 'Silver Medal' };
	}
	if (score < FLAPPY_MEDAL_THRESHOLDS.gold) {
		return { target: FLAPPY_MEDAL_THRESHOLDS.gold, label: 'Gold Medal' };
	}
	if (score < FLAPPY_MEDAL_THRESHOLDS.platinum) {
		return { target: FLAPPY_MEDAL_THRESHOLDS.platinum, label: 'Platinum Medal' };
	}
	return null;
}

export function getPrestigeBadge(options: {
	score: number;
	rank: number | null;
	isNewBest?: boolean;
}): { text: string; isGold: boolean } {
	if (options.rank === 1) {
		return { text: '#1 WORLD RECORD', isGold: true };
	}
	if (options.rank !== null && options.rank <= 3) {
		return { text: `TOP ${options.rank} GLOBAL`, isGold: true };
	}
	if (options.isNewBest && options.score > 0) {
		return { text: 'NEW PERSONAL BEST', isGold: true };
	}
	if (options.rank !== null) {
		return { text: `GLOBAL RANK #${options.rank}`, isGold: false };
	}
	return { text: 'ARCADE RUN', isGold: false };
}

export function shouldUseVictorySprite(options: {
	medal: FlappyMedal;
	rank: number | null;
	isNewBest?: boolean;
}): boolean {
	return (
		Boolean(options.isNewBest) ||
		options.medal !== 'none' ||
		(options.rank !== null && options.rank <= 3)
	);
}

function loadImageSafe(src: string, timeoutMs = 2500): Promise<HTMLImageElement | null> {
	if (typeof Image === 'undefined') return Promise.resolve(null);
	return new Promise(resolve => {
		const img = new Image();
		let done = false;
		const finish = (result: HTMLImageElement | null) => {
			if (done) return;
			done = true;
			clearTimeout(timer);
			resolve(result);
		};
		const timer = setTimeout(() => finish(null), timeoutMs);
		img.onload = () => finish(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
		img.onerror = () => finish(null);
		img.src = src;
		if (img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
			finish(img);
		}
	});
}

function drawGlassPill(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	fill: string,
	border: string
): void {
	ctx.save();
	ctx.fillStyle = fill;
	ctx.strokeStyle = border;
	ctx.lineWidth = 2.5;
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, h / 2);
	ctx.fill();
	ctx.stroke();
	ctx.restore();
}

function drawMedalEmblem(
	ctx: CanvasRenderingContext2D,
	cx: number,
	cy: number,
	radius: number,
	ringTop: string,
	ringBottom: string
): void {
	const grad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
	grad.addColorStop(0, ringTop);
	grad.addColorStop(1, ringBottom);
	ctx.save();
	ctx.fillStyle = grad;
	ctx.beginPath();
	ctx.arc(cx, cy, radius, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
	ctx.lineWidth = 2.5;
	ctx.stroke();

	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	for (let i = 0; i < 8; i += 1) {
		const angle = (i * Math.PI) / 4 - Math.PI / 2;
		const r = i % 2 === 0 ? radius * 0.56 : radius * 0.22;
		const px = cx + Math.cos(angle) * r;
		const py = cy + Math.sin(angle) * r;
		if (i === 0) ctx.moveTo(px, py);
		else ctx.lineTo(px, py);
	}
	ctx.closePath();
	ctx.fill();
	ctx.restore();
}

function drawEditorialHeader(ctx: CanvasRenderingContext2D, options: FlappyStoryCardOptions): void {
	ctx.save();
	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
	ctx.shadowBlur = 12;
	ctx.shadowOffsetY = 3;
	ctx.fillStyle = '#ffffff';
	ctx.font = `900 32px ${FONT_STACK}`;
	ctx.fillText('FLAPPY iLMI', 68, 118);
	ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
	ctx.font = `700 18px ${MONO_STACK}`;
	ctx.fillText('iLMI OS ARCADE', 68, 150);
	ctx.restore();

	const badge = getPrestigeBadge(options);
	ctx.font = `800 24px ${FONT_STACK}`;
	const prestigeW = Math.max(240, Math.ceil(ctx.measureText(badge.text).width) + 56);
	const prestigeX = STORY_WIDTH - 68 - prestigeW;
	ctx.save();
	ctx.fillStyle = badge.isGold ? 'rgba(234, 179, 8, 0.24)' : 'rgba(15, 23, 42, 0.45)';
	ctx.strokeStyle = badge.isGold ? 'rgba(253, 224, 71, 0.62)' : 'rgba(255, 255, 255, 0.24)';
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.roundRect(prestigeX, 98, prestigeW, 60, 16);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = badge.isGold ? '#fef08a' : '#e2e8f0';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillText(badge.text, prestigeX + prestigeW / 2, 129);
	ctx.restore();
}

function drawMascotHero(
	ctx: CanvasRenderingContext2D,
	pal: StoryPalette,
	birdImg: HTMLImageElement | null
): void {
	const heroCenterX = STORY_WIDTH / 2;
	const mascotCenterY = 395;
	const halo = ctx.createRadialGradient(
		heroCenterX,
		mascotCenterY,
		24,
		heroCenterX,
		mascotCenterY,
		250
	);
	halo.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
	halo.addColorStop(0.5, pal.accentSoft);
	halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
	ctx.fillStyle = halo;
	ctx.beginPath();
	ctx.arc(heroCenterX, mascotCenterY, 250, 0, Math.PI * 2);
	ctx.fill();

	const sparkles = [
		[-210, -85, 8],
		[220, -70, 7],
		[-185, 85, 5.5],
		[205, 78, 6.5],
		[145, -135, 5],
		[-155, -130, 4.5],
	] as const;
	ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
	for (const [dx, dy, r] of sparkles) {
		ctx.beginPath();
		ctx.arc(heroCenterX + dx, mascotCenterY + dy, r, 0, Math.PI * 2);
		ctx.fill();
	}

	if (birdImg) {
		const targetH = 320;
		const aspect = birdImg.naturalWidth / birdImg.naturalHeight;
		const drawW = targetH * aspect;
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
		ctx.shadowBlur = 38;
		ctx.shadowOffsetY = 18;
		ctx.drawImage(birdImg, heroCenterX - drawW / 2, mascotCenterY - targetH / 2, drawW, targetH);
		ctx.restore();
	}
}

function drawScoreAndMedal(ctx: CanvasRenderingContext2D, options: FlappyStoryCardOptions): void {
	const heroCenterX = STORY_WIDTH / 2;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
	ctx.font = `700 28px ${FONT_STACK}`;
	ctx.fillText('FINAL SCORE', heroCenterX, 608);

	const scoreGrad = ctx.createLinearGradient(0, 645, 0, 865);
	scoreGrad.addColorStop(0, '#ffffff');
	scoreGrad.addColorStop(1, '#e2e8f0');
	ctx.save();
	ctx.font = `900 256px ${FONT_STACK}`;
	ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
	ctx.shadowBlur = 32;
	ctx.shadowOffsetY = 14;
	ctx.fillStyle = scoreGrad;
	ctx.fillText(String(options.score), heroCenterX, 748);
	ctx.restore();

	if (options.medal !== 'none') {
		const mStyle = MEDAL_STYLES[options.medal];
		ctx.font = `800 27px ${FONT_STACK}`;
		const labelW = Math.ceil(ctx.measureText(mStyle.label).width);
		const pillW = labelW + 114;
		const pillH = 74;
		const pillX = heroCenterX - pillW / 2;
		const pillY = 876;
		drawGlassPill(ctx, pillX, pillY, pillW, pillH, mStyle.bg, mStyle.border);
		drawMedalEmblem(ctx, pillX + 44, pillY + pillH / 2, 20, mStyle.ringTop, mStyle.ringBottom);
		ctx.fillStyle = mStyle.text;
		ctx.textAlign = 'left';
		ctx.fillText(mStyle.label, pillX + 80, pillY + pillH / 2 + 1);
	} else {
		const goal = getNextMedalGoal(options.score);
		const note = goal
			? `${Math.max(1, goal.target - options.score)} PTS TO ${goal.label.toUpperCase()}`
			: 'ARCADE CHALLENGER';
		const pillW = 420;
		const pillX = heroCenterX - pillW / 2;
		drawGlassPill(
			ctx,
			pillX,
			876,
			pillW,
			68,
			'rgba(15, 23, 42, 0.48)',
			'rgba(255, 255, 255, 0.22)'
		);
		ctx.fillStyle = '#e2e8f0';
		ctx.font = `700 24px ${FONT_STACK}`;
		ctx.textAlign = 'center';
		ctx.fillText(note, heroCenterX, 911);
	}
}

function drawPlayerAndLeaderboardCard(
	ctx: CanvasRenderingContext2D,
	options: FlappyStoryCardOptions,
	pal: StoryPalette,
	bestNow: number
): void {
	const cleanPlayer = sanitizeCanvasText(options.playerName, 26) || 'Player';
	const cleanHandle = sanitizeCanvasText(options.handle, 22) || 'guest';
	const cardX = 68;
	const cardY = 992;
	const cardW = STORY_WIDTH - 136;
	const hasLeaderboard = Boolean(options.topEntries && options.topEntries.length > 0);
	const cardH = hasLeaderboard ? 574 : 430;

	ctx.save();
	ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
	ctx.shadowBlur = 48;
	ctx.shadowOffsetY = 20;
	ctx.fillStyle = 'rgba(15, 23, 42, 0.64)';
	ctx.beginPath();
	ctx.roundRect(cardX, cardY, cardW, cardH, 46);
	ctx.fill();
	ctx.restore();

	const cardSheen = ctx.createLinearGradient(cardX, cardY, cardX, cardY + 200);
	cardSheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
	cardSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(cardX, cardY, cardW, cardH, 46);
	ctx.clip();
	ctx.fillStyle = cardSheen;
	ctx.fillRect(cardX, cardY, cardW, 200);
	ctx.restore();

	ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
	ctx.lineWidth = 2.5;
	ctx.beginPath();
	ctx.roundRect(cardX, cardY, cardW, cardH, 46);
	ctx.stroke();

	// Player identity row
	const avatarCx = cardX + 78;
	const avatarCy = cardY + 84;
	const avatarGrad = ctx.createLinearGradient(
		avatarCx - 38,
		avatarCy - 38,
		avatarCx + 38,
		avatarCy + 38
	);
	avatarGrad.addColorStop(0, '#38bdf8');
	avatarGrad.addColorStop(1, '#0284c7');
	ctx.fillStyle = avatarGrad;
	ctx.beginPath();
	ctx.arc(avatarCx, avatarCy, 38, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
	ctx.lineWidth = 3;
	ctx.stroke();

	ctx.fillStyle = '#ffffff';
	ctx.font = `800 34px ${FONT_STACK}`;
	ctx.textAlign = 'center';
	ctx.fillText(cleanPlayer.charAt(0).toUpperCase(), avatarCx, avatarCy + 2);

	ctx.textAlign = 'left';
	ctx.fillStyle = '#ffffff';
	ctx.font = `800 36px ${FONT_STACK}`;
	ctx.fillText(cleanPlayer, cardX + 136, cardY + 68);
	ctx.fillStyle = '#94a3b8';
	ctx.font = `500 24px ${MONO_STACK}`;
	ctx.fillText(`@${cleanHandle}`, cardX + 136, cardY + 108);

	const bestPillW = 196;
	const bestPillX = cardX + cardW - 40 - bestPillW;
	drawGlassPill(
		ctx,
		bestPillX,
		cardY + 48,
		bestPillW,
		72,
		'rgba(250, 204, 21, 0.16)',
		'rgba(250, 204, 21, 0.45)'
	);
	ctx.textAlign = 'center';
	ctx.fillStyle = '#fde047';
	ctx.font = `800 28px ${FONT_STACK}`;
	ctx.fillText(`BEST ${bestNow}`, bestPillX + bestPillW / 2, cardY + 85);

	ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.moveTo(cardX + 40, cardY + 152);
	ctx.lineTo(cardX + cardW - 40, cardY + 152);
	ctx.stroke();

	// 3-Column Stats Strip
	const statsY = cardY + 216;
	const colW = (cardW - 80) / 3;
	const statItems = [
		{ label: 'GLOBAL RANK', value: options.rank ? `#${options.rank}` : 'LOCAL', color: '#38bdf8' },
		{
			label: 'MEDAL TIER',
			value: options.medal === 'none' ? 'ROOKIE' : options.medal.toUpperCase(),
			color: '#fde047',
		},
		{ label: 'SKY ZONE', value: pal.skyLabel, color: '#f8fafc' },
	] as const;

	statItems.forEach((item, idx) => {
		const cx = cardX + 40 + colW * idx + colW / 2;
		ctx.textAlign = 'center';
		ctx.fillStyle = '#94a3b8';
		ctx.font = `700 20px ${FONT_STACK}`;
		ctx.fillText(item.label, cx, statsY - 22);
		ctx.fillStyle = item.color;
		ctx.font = `800 32px ${FONT_STACK}`;
		ctx.fillText(item.value, cx, statsY + 20);
		if (idx < 2) {
			ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
			ctx.beginPath();
			ctx.moveTo(cardX + 40 + colW * (idx + 1), statsY - 34);
			ctx.lineTo(cardX + 40 + colW * (idx + 1), statsY + 34);
			ctx.stroke();
		}
	});

	ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
	ctx.beginPath();
	ctx.moveTo(cardX + 40, cardY + 276);
	ctx.lineTo(cardX + cardW - 40, cardY + 276);
	ctx.stroke();

	if (hasLeaderboard && options.topEntries) {
		ctx.textAlign = 'left';
		ctx.fillStyle = '#cbd5e1';
		ctx.font = `700 22px ${FONT_STACK}`;
		ctx.fillText('LIVE LEADERBOARD TOP 3', cardX + 44, cardY + 314);

		options.topEntries.slice(0, 3).forEach((entry, idx) => {
			const rowY = cardY + 344 + idx * 72;
			const rowH = 60;
			const rowX = cardX + 40;
			const rowW = cardW - 80;

			ctx.fillStyle = entry.isMe ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.06)';
			ctx.strokeStyle = entry.isMe ? 'rgba(125, 211, 252, 0.55)' : 'rgba(255, 255, 255, 0.08)';
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.roundRect(rowX, rowY, rowW, rowH, 18);
			ctx.fill();
			ctx.stroke();

			const rankColor = entry.rank === 1 ? '#fde047' : entry.rank === 2 ? '#e2e8f0' : '#fdba74';
			ctx.textAlign = 'center';
			ctx.fillStyle = rankColor;
			ctx.font = `800 26px ${FONT_STACK}`;
			ctx.fillText(`#${entry.rank}`, rowX + 44, rowY + rowH / 2 + 1);

			const entryName = sanitizeCanvasText(entry.name || entry.handle, 20) || 'Player';
			ctx.textAlign = 'left';
			ctx.fillStyle = '#ffffff';
			ctx.font = `700 26px ${FONT_STACK}`;
			ctx.fillText(entry.isMe ? `${entryName} (You)` : entryName, rowX + 92, rowY + rowH / 2 + 1);

			ctx.textAlign = 'right';
			ctx.fillStyle = entry.isMe ? '#fef08a' : '#f8fafc';
			ctx.font = `800 30px ${FONT_STACK}`;
			ctx.fillText(String(entry.bestScore), rowX + rowW - 28, rowY + rowH / 2 + 1);
		});
		return;
	}

	// Offline mode: next-tier challenge progress bar
	const goal = getNextMedalGoal(bestNow);
	const pct = goal ? Math.min(1, bestNow / goal.target) : 1;
	const barX = cardX + 44;
	const barY = cardY + 344;
	const barW = cardW - 88;

	ctx.textAlign = 'left';
	ctx.fillStyle = '#e2e8f0';
	ctx.font = `700 24px ${FONT_STACK}`;
	ctx.fillText(
		goal ? `NEXT MILESTONE: ${goal.label.toUpperCase()}` : 'PLATINUM TIER UNLOCKED',
		barX,
		cardY + 318
	);
	ctx.textAlign = 'right';
	ctx.fillStyle = '#fde047';
	ctx.fillText(goal ? `${bestNow} / ${goal.target}` : `${bestNow} PTS`, barX + barW, cardY + 318);

	ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
	ctx.beginPath();
	ctx.roundRect(barX, barY, barW, 24, 12);
	ctx.fill();

	const progGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
	progGrad.addColorStop(0, '#38bdf8');
	progGrad.addColorStop(1, '#fde047');
	ctx.fillStyle = progGrad;
	ctx.beginPath();
	ctx.roundRect(barX, barY, Math.max(24, barW * pct), 24, 12);
	ctx.fill();
}

function drawChallengeFooter(ctx: CanvasRenderingContext2D, score: number): void {
	const heroCenterX = STORY_WIDTH / 2;
	const ctaY = 1630;
	const ctaText = score > 0 ? `CAN YOU BEAT MY ${score}?` : 'TRY BEATING FLAPPY iLMI';
	ctx.font = `900 40px ${FONT_STACK}`;
	const ctaW = Math.min(STORY_WIDTH - 120, Math.max(600, ctx.measureText(ctaText).width + 116));
	const ctaX = heroCenterX - ctaW / 2;

	ctx.save();
	ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
	ctx.shadowBlur = 32;
	ctx.shadowOffsetY = 12;
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(ctaX, ctaY, ctaW, 100, 50);
	ctx.fill();
	ctx.restore();

	ctx.fillStyle = '#0f172a';
	ctx.textAlign = 'center';
	ctx.fillText(ctaText, heroCenterX, ctaY + 52);

	ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
	ctx.font = `700 30px ${MONO_STACK}`;
	ctx.fillText('ilmi-os.pages.dev', heroCenterX, 1796);
	ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
	ctx.font = `600 22px ${FONT_STACK}`;
	ctx.fillText('PLAY FREE IN BROWSER · NO DOWNLOAD', heroCenterX, 1842);
}

/**
 * Renders a vibrant, full-bleed 1080x1920 9:16 Story Card PNG for Flappy iLmi,
 * complete with the illustrated Ilmi-bird mascot, dynamic score-matched sky world,
 * medal tier showcase, and live Top-3 leaderboard snapshot.
 */
export async function renderFlappyScoreStoryCard(options: FlappyStoryCardOptions): Promise<string> {
	const canvas = document.createElement('canvas');
	canvas.width = STORY_WIDTH;
	canvas.height = STORY_HEIGHT;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas 2D context unavailable.');

	const bestNow = Math.max(options.score, options.bestScore);
	const theme: SkyTheme = getSkyTheme(options.score);
	const pal = STORY_PALETTES[theme];

	const spriteUrl = shouldUseVictorySprite(options)
		? FLAPPY_SPRITE_URLS.highscore_victory
		: FLAPPY_SPRITE_URLS.flap_up;
	const birdImg = await loadImageSafe(spriteUrl);

	drawScenicBackdrop(ctx, theme);
	drawEditorialHeader(ctx, options);
	drawMascotHero(ctx, pal, birdImg);
	drawScoreAndMedal(ctx, options);
	drawPlayerAndLeaderboardCard(ctx, options, pal, bestNow);
	drawChallengeFooter(ctx, options.score);

	return canvas.toDataURL('image/png');
}
