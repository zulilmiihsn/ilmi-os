import type { FlappyMedal } from '../Flappy/flappyEngine';

export const LOCK_WIDTH = 1080;
export const LOCK_HEIGHT = 2340;
export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;
export const STICKER_SIZE = 900;

export type LockClockFont = 'classic' | 'bold' | 'editorial' | 'mono';
export type LockNotifApp = 'Messages' | 'Mail' | 'Calendar' | 'Flappy iLmi';

export interface LockScreenOptions {
	clockFont: LockClockFont;
	clockColor: string;
	timeText: string;
	dateText: string;
	showNotif: boolean;
	notifApp: LockNotifApp;
	notifTitle: string;
	notifBody: string;
	notifTime: string;
	showWatermark: boolean;
}

export type StoryFrameStyle = 'iphone' | 'story' | 'polaroid' | 'receipt';

export interface StoryFrameOptions {
	style: StoryFrameStyle;
	caption: string;
	showDate: boolean;
	showWatermark: boolean;
}

export type StickerShape = 'rounded' | 'circle' | 'heart' | 'star' | 'stamp';
export type StickerEffect = 'classic' | 'puffy' | 'foil' | 'outline';

export interface StickerOptions {
	shape: StickerShape;
	effect: StickerEffect;
	label: string;
}

export interface FlappyStoryCardOptions {
	score: number;
	bestScore: number;
	medal: FlappyMedal;
	rank: number | null;
	playerName: string;
	handle: string;
}

export const LOCK_CLOCK_COLORS: { id: string; label: string; value: string }[] = [
	{ id: 'white', label: 'Pure White', value: '#ffffff' },
	{ id: 'cream', label: 'Warm Cream', value: '#fef3c7' },
	{ id: 'sky', label: 'Ice Blue', value: '#bae6fd' },
	{ id: 'rose', label: 'Soft Rose', value: '#fecdd3' },
	{ id: 'mint', label: 'Mint Glass', value: '#bbf7d0' },
];

export function sanitizeStudioText(raw: string, maxLen: number): string {
	return raw
		.replace(/[\u0000-\u001f\u007f]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, maxLen);
}

export function formatDefaultLockTime(date: Date = new Date()): { timeText: string; dateText: string } {
	const hh = String(date.getHours()).padStart(2, '0');
	const mm = String(date.getMinutes()).padStart(2, '0');
	const dateText = date.toLocaleDateString('en-US', {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
	});
	return { timeText: `${hh}:${mm}`, dateText };
}

export function computeCoverCrop(
	srcW: number,
	srcH: number,
	dstW: number,
	dstH: number
): { sx: number; sy: number; sw: number; sh: number } {
	if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
		return { sx: 0, sy: 0, sw: Math.max(1, srcW), sh: Math.max(1, srcH) };
	}
	const srcAspect = srcW / srcH;
	const dstAspect = dstW / dstH;
	if (srcAspect > dstAspect) {
		const sw = srcH * dstAspect;
		return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
	}
	const sh = srcW / dstAspect;
	return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

export function computeContainRect(
	srcW: number,
	srcH: number,
	boxW: number,
	boxH: number
): { w: number; h: number } {
	if (srcW <= 0 || srcH <= 0 || boxW <= 0 || boxH <= 0) {
		return { w: Math.max(1, boxW), h: Math.max(1, boxH) };
	}
	const scale = Math.min(boxW / srcW, boxH / srcH);
	return {
		w: Math.max(1, Math.round(srcW * scale)),
		h: Math.max(1, Math.round(srcH * scale)),
	};
}

function loadImage(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new window.Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error('Could not decode photo.'));
		img.src = src;
	});
}

function drawCoverImage(
	ctx: CanvasRenderingContext2D,
	img: HTMLImageElement,
	x: number,
	y: number,
	w: number,
	h: number
): void {
	const srcW = img.naturalWidth || img.width;
	const srcH = img.naturalHeight || img.height;
	const crop = computeCoverCrop(srcW, srcH, w, h);
	ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
}

function drawBlurredBackdrop(
	ctx: CanvasRenderingContext2D,
	img: HTMLImageElement,
	width: number,
	height: number,
	dimAlpha = 0.42
): void {
	ctx.save();
	ctx.filter = 'blur(42px) saturate(1.25) brightness(0.82)';
	drawCoverImage(ctx, img, -60, -60, width + 120, height + 120);
	ctx.restore();
	ctx.fillStyle = `rgba(9, 10, 14, ${dimAlpha})`;
	ctx.fillRect(0, 0, width, height);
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
	ctx.arc(islandX + islandW - 39 * scale, islandY + islandH / 2 - 3 * scale, 3.5 * scale, 0, Math.PI * 2);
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

function getLockFontSpec(font: LockClockFont): string {
	if (font === 'bold') return '900 228px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
	if (font === 'editorial') return '700 218px Georgia, "Times New Roman", serif';
	if (font === 'mono') return '700 198px ui-monospace, SFMono-Regular, Menlo, monospace';
	return '600 222px -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif';
}

const NOTIF_ACCENT: Record<LockNotifApp, string> = {
	Messages: '#34c759',
	Mail: '#0a84ff',
	Calendar: '#ff3b30',
	'Flappy iLmi': '#f59e0b',
};

const NOTIF_ICON_PATH: Record<LockNotifApp, string> = {
	Messages: '/media/Message.webp',
	Mail: '/media/Mail.webp',
	Calendar: '/media/Calendar.webp',
	'Flappy iLmi': '/media/Flappy.svg',
};

async function tryLoadOptionalImage(src: string): Promise<HTMLImageElement | null> {
	try {
		return await loadImage(src);
	} catch {
		return null;
	}
}

/** Feature #2: Render 1080x2340 (9:19.5) authentic modern iPhone Lock Screen Poster Card. */
export async function renderLockScreenCard(
	sourceUrl: string,
	options: LockScreenOptions
): Promise<string> {
	const img = await loadImage(sourceUrl);
	const canvas = document.createElement('canvas');
	canvas.width = LOCK_WIDTH;
	canvas.height = LOCK_HEIGHT;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas 2D context unavailable.');

	// Full-bleed wallpaper
	drawCoverImage(ctx, img, 0, 0, LOCK_WIDTH, LOCK_HEIGHT);

	// Top & bottom subtle readability scrims (iOS wallpaper legibility gradient)
	const topGrad = ctx.createLinearGradient(0, 0, 0, 780);
	topGrad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
	topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
	ctx.fillStyle = topGrad;
	ctx.fillRect(0, 0, LOCK_WIDTH, 780);

	const botGrad = ctx.createLinearGradient(0, LOCK_HEIGHT - 620, 0, LOCK_HEIGHT);
	botGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
	botGrad.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
	ctx.fillStyle = botGrad;
	ctx.fillRect(0, LOCK_HEIGHT - 620, LOCK_WIDTH, 620);

	drawDynamicIslandAndStatus(ctx, 0, 0, LOCK_WIDTH, 1);

	// Date & Poster Clock
	const safeDate = sanitizeStudioText(options.dateText, 40) || 'Monday, December 7';
	const safeTime = sanitizeStudioText(options.timeText, 10) || '09:41';

	ctx.save();
	ctx.textAlign = 'center';
	ctx.fillStyle = options.clockColor;
	ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
	ctx.shadowBlur = 24;
	ctx.font = '600 44px -apple-system, BlinkMacSystemFont, sans-serif';
	ctx.globalAlpha = 0.92;
	ctx.fillText(safeDate, LOCK_WIDTH / 2, 278);

	ctx.globalAlpha = 0.96;
	ctx.font = getLockFontSpec(options.clockFont);
	ctx.fillText(safeTime, LOCK_WIDTH / 2, 492);
	ctx.restore();

	// Custom Liquid Glass iOS Notification Card
	if (options.showNotif) {
		const appIconImg = await tryLoadOptionalImage(NOTIF_ICON_PATH[options.notifApp]);
		const cardX = 60;
		const cardY = LOCK_HEIGHT - 560;
		const cardW = LOCK_WIDTH - cardX * 2;
		const cardH = 224;
		ctx.save();
		ctx.fillStyle = 'rgba(28, 28, 32, 0.68)';
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.roundRect(cardX, cardY, cardW, cardH, 44);
		ctx.fill();
		ctx.stroke();

		// Real iOS App Icon badge (squircle clipped)
		const iconX = cardX + 34;
		const iconY = cardY + 62;
		const iconSize = 100;
		if (appIconImg) {
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(iconX, iconY, iconSize, iconSize, 22);
			ctx.clip();
			drawCoverImage(ctx, appIconImg, iconX, iconY, iconSize, iconSize);
			ctx.restore();
		} else {
			ctx.fillStyle = NOTIF_ACCENT[options.notifApp];
			ctx.beginPath();
			ctx.roundRect(iconX, iconY, iconSize, iconSize, 22);
			ctx.fill();
		}

		const textX = iconX + iconSize + 26;
		const title = sanitizeStudioText(options.notifTitle, 32) || options.notifApp;
		const body = sanitizeStudioText(options.notifBody, 90) || 'Hey, check out iLmi OS!';
		const timeLabel = sanitizeStudioText(options.notifTime, 14) || 'now';

		ctx.textAlign = 'left';
		ctx.textBaseline = 'alphabetic';
		ctx.fillStyle = '#ffffff';
		ctx.font = '700 34px -apple-system, BlinkMacSystemFont, sans-serif';
		ctx.fillText(title, textX, cardY + 86);

		ctx.textAlign = 'right';
		ctx.fillStyle = 'rgba(255,255,255,0.68)';
		ctx.font = '500 28px -apple-system, BlinkMacSystemFont, sans-serif';
		ctx.fillText(timeLabel, cardX + cardW - 36, cardY + 84);

		// Wrap notification body into up to 2 clean lines
		ctx.textAlign = 'left';
		ctx.fillStyle = 'rgba(255,255,255,0.92)';
		ctx.font = '400 32px -apple-system, BlinkMacSystemFont, sans-serif';
		const maxLineW = cardW - (textX - cardX) - 36;
		const words = body.split(' ');
		const lines: string[] = [];
		let line = '';
		for (const word of words) {
			const test = line ? `${line} ${word}` : word;
			if (ctx.measureText(test).width > maxLineW && line) {
				lines.push(line);
				line = word;
				if (lines.length === 1) break;
			} else {
				line = test;
			}
		}
		if (line) lines.push(line);
		lines.slice(0, 2).forEach((ln, idx) => {
			ctx.fillText(ln, textX, cardY + 138 + idx * 42);
		});
		ctx.restore();
	}

	// Bottom iconic iOS Flashlight & Camera glass buttons
	const btnY = LOCK_HEIGHT - 190;
	const leftBtnX = 162;
	const rightBtnX = LOCK_WIDTH - 162;
	ctx.save();
	for (const bx of [leftBtnX, rightBtnX]) {
		ctx.fillStyle = 'rgba(20, 22, 28, 0.52)';
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(bx, btnY, 54, 0, Math.PI * 2);
		ctx.fill();
		ctx.stroke();
	}
	// Authentic iOS Lock Screen Camera glyph on right button
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(rightBtnX - 24, btnY - 12, 48, 32, 8);
	ctx.fill();
	ctx.beginPath();
	ctx.roundRect(rightBtnX - 12, btnY - 19, 24, 9, 4);
	ctx.fill();
	ctx.fillStyle = '#1c1c1e';
	ctx.beginPath();
	ctx.arc(rightBtnX, btnY + 4, 9, 0, Math.PI * 2);
	ctx.fill();

	// Authentic iOS Lock Screen Flashlight glyph on left button (tapered head + body + switch dot)
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(leftBtnX - 14, btnY - 27, 28, 7, 2);
	ctx.fill();
	ctx.beginPath();
	ctx.moveTo(leftBtnX - 13, btnY - 18);
	ctx.lineTo(leftBtnX + 13, btnY - 18);
	ctx.lineTo(leftBtnX + 8, btnY - 8);
	ctx.lineTo(leftBtnX - 8, btnY - 8);
	ctx.closePath();
	ctx.fill();
	ctx.beginPath();
	ctx.roundRect(leftBtnX - 8, btnY - 7, 16, 33, 4);
	ctx.fill();
	ctx.fillStyle = '#1c1c1e';
	ctx.beginPath();
	ctx.arc(leftBtnX, btnY + 5, 3, 0, Math.PI * 2);
	ctx.fill();

	// Subtle watermark & Home Indicator
	if (options.showWatermark) {
		ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
		ctx.font = '600 24px -apple-system, BlinkMacSystemFont, sans-serif';
		ctx.textAlign = 'center';
		ctx.fillText('Made on iLmi OS', LOCK_WIDTH / 2, LOCK_HEIGHT - 104);
	}

	ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
	ctx.beginPath();
	ctx.roundRect((LOCK_WIDTH - 376) / 2, LOCK_HEIGHT - 40, 376, 12, 6);
	ctx.fill();
	ctx.restore();

	return canvas.toDataURL('image/png');
}

/** Features #1b & #5: Render 1080x1920 9:16 iPhone Titanium Mockup, IG Story Blur, Polaroid, or Receipt. */
export async function renderStoryMockupCard(
	sourceUrl: string,
	options: StoryFrameOptions
): Promise<string> {
	const img = await loadImage(sourceUrl);
	const srcW = img.naturalWidth || img.width;
	const srcH = img.naturalHeight || img.height;

	const canvas = document.createElement('canvas');
	canvas.width = STORY_WIDTH;
	canvas.height = STORY_HEIGHT;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas 2D context unavailable.');

	const caption = sanitizeStudioText(options.caption, 60);
	const dateLabel = new Date().toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
	});

	if (options.style === 'iphone') {
		drawBlurredBackdrop(ctx, img, STORY_WIDTH, STORY_HEIGHT, 0.36);

		// Centered iPhone 17 Pro Titanium Bezel (authentic 9:19.5 proportions)
		const phoneW = 706;
		const phoneH = 1530;
		const phoneX = (STORY_WIDTH - phoneW) / 2;
		const phoneY = 148;
		const outerR = 104;

		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
		ctx.shadowBlur = 70;
		ctx.shadowOffsetY = 30;
		const bezelGrad = ctx.createLinearGradient(phoneX, phoneY, phoneX + phoneW, phoneY + phoneH);
		bezelGrad.addColorStop(0, '#44444a');
		bezelGrad.addColorStop(0.5, '#1c1c20');
		bezelGrad.addColorStop(1, '#36363c');
		ctx.fillStyle = bezelGrad;
		ctx.beginPath();
		ctx.roundRect(phoneX, phoneY, phoneW, phoneH, outerR);
		ctx.fill();
		ctx.restore();

		// Titanium rim specular stroke
		ctx.strokeStyle = 'rgba(255,255,255,0.28)';
		ctx.lineWidth = 4;
		ctx.beginPath();
		ctx.roundRect(phoneX + 2, phoneY + 2, phoneW - 4, phoneH - 4, outerR);
		ctx.stroke();

		// Inner display viewport
		const pad = 22;
		const scrX = phoneX + pad;
		const scrY = phoneY + pad;
		const scrW = phoneW - pad * 2;
		const scrH = phoneH - pad * 2;
		ctx.save();
		ctx.beginPath();
		ctx.roundRect(scrX, scrY, scrW, scrH, outerR - 20);
		ctx.clip();

		// Dark background + contained or covered photo (cover if near portrait, contain for strips/wide)
		ctx.fillStyle = '#09090b';
		ctx.fillRect(scrX, scrY, scrW, scrH);
		const aspect = srcW / Math.max(1, srcH);
		if (aspect >= 0.48 && aspect <= 0.85) {
			drawCoverImage(ctx, img, scrX, scrY, scrW, scrH);
		} else {
			drawBlurredBackdrop(ctx, img, STORY_WIDTH, STORY_HEIGHT, 0.55);
			const fitted = computeContainRect(srcW, srcH, scrW - 44, scrH - 220);
			const fx = scrX + (scrW - fitted.w) / 2;
			const fy = scrY + (scrH - fitted.h) / 2;
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(fx, fy, fitted.w, fitted.h, 24);
			ctx.clip();
			ctx.drawImage(img, fx, fy, fitted.w, fitted.h);
			ctx.restore();
		}

		drawDynamicIslandAndStatus(ctx, scrX, scrY, scrW, 0.63);

		// Home indicator
		ctx.fillStyle = 'rgba(255,255,255,0.85)';
		ctx.beginPath();
		ctx.roundRect(scrX + (scrW - 240) / 2, scrY + scrH - 28, 240, 8, 4);
		ctx.fill();
		ctx.restore();

		// Footer caption pill outside iPhone
		if (caption || options.showWatermark) {
			ctx.fillStyle = 'rgba(255,255,255,0.92)';
			ctx.font = '600 32px -apple-system, BlinkMacSystemFont, sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText(caption || 'Shot on iLmi OS', STORY_WIDTH / 2, 1782);
			if (options.showDate) {
				ctx.fillStyle = 'rgba(255,255,255,0.62)';
				ctx.font = '500 24px ui-monospace, SFMono-Regular, monospace';
				ctx.fillText(dateLabel, STORY_WIDTH / 2, 1826);
			}
		}
		return canvas.toDataURL('image/png');
	}

	if (options.style === 'polaroid') {
		drawBlurredBackdrop(ctx, img, STORY_WIDTH, STORY_HEIGHT, 0.4);

		ctx.save();
		ctx.translate(STORY_WIDTH / 2, STORY_HEIGHT / 2 - 20);
		ctx.rotate(-0.04);

		const cardW = 840;
		const photoBoxW = cardW - 76;
		const fitted = computeContainRect(srcW, srcH, photoBoxW, 980);
		const cardH = fitted.h + 230;

		ctx.shadowColor = 'rgba(0,0,0,0.48)';
		ctx.shadowBlur = 55;
		ctx.shadowOffsetY = 24;
		ctx.fillStyle = '#f8f7f3';
		ctx.beginPath();
		ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
		ctx.fill();
		ctx.shadowColor = 'transparent';

		const px = -fitted.w / 2;
		const py = -cardH / 2 + 44;
		ctx.drawImage(img, px, py, fitted.w, fitted.h);

		ctx.fillStyle = '#18181b';
		ctx.font = '600 36px Georgia, serif';
		ctx.textAlign = 'left';
		ctx.fillText(caption || 'Captured on iLmi OS', -cardW / 2 + 44, cardH / 2 - 82);
		if (options.showDate) {
			ctx.fillStyle = '#71717a';
			ctx.font = '500 24px ui-monospace, SFMono-Regular, monospace';
			ctx.fillText(dateLabel, -cardW / 2 + 44, cardH / 2 - 40);
		}
		ctx.restore();
		return canvas.toDataURL('image/png');
	}

	if (options.style === 'receipt') {
		drawBlurredBackdrop(ctx, img, STORY_WIDTH, STORY_HEIGHT, 0.62);

		const recW = 760;
		const fitted = computeContainRect(srcW, srcH, recW - 96, 980);
		const recH = fitted.h + 440;
		const recX = (STORY_WIDTH - recW) / 2;
		const recY = Math.max(90, (STORY_HEIGHT - recH) / 2);

		ctx.save();
		ctx.shadowColor = 'rgba(0,0,0,0.5)';
		ctx.shadowBlur = 50;
		ctx.shadowOffsetY = 22;
		ctx.fillStyle = '#f4f3ee';
		ctx.fillRect(recX, recY, recW, recH);
		ctx.restore();

		ctx.fillStyle = '#18181b';
		ctx.font = '700 34px ui-monospace, SFMono-Regular, Menlo, monospace';
		ctx.textAlign = 'center';
		ctx.fillText('ILMI OS // PHOTO RECEIPT', STORY_WIDTH / 2, recY + 72);

		ctx.fillStyle = '#52525b';
		ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
		ctx.fillText(dateLabel.toUpperCase(), STORY_WIDTH / 2, recY + 112);

		ctx.strokeStyle = '#a1a1aa';
		ctx.lineWidth = 2;
		ctx.setLineDash([10, 8]);
		ctx.beginPath();
		ctx.moveTo(recX + 44, recY + 144);
		ctx.lineTo(recX + recW - 44, recY + 144);
		ctx.stroke();
		ctx.setLineDash([]);

		const imgX = STORY_WIDTH / 2 - fitted.w / 2;
		const imgY = recY + 178;
		ctx.save();
		ctx.filter = 'grayscale(100%) contrast(1.36)';
		ctx.drawImage(img, imgX, imgY, fitted.w, fitted.h);
		ctx.restore();
		ctx.strokeStyle = '#27272a';
		ctx.lineWidth = 2;
		ctx.strokeRect(imgX, imgY, fitted.w, fitted.h);

		const footY = imgY + fitted.h + 44;
		ctx.fillStyle = '#18181b';
		ctx.font = '600 24px ui-monospace, SFMono-Regular, monospace';
		ctx.fillText((caption || 'MOMENT ARCHIVED').toUpperCase(), STORY_WIDTH / 2, footY);

		// Crisp barcode
		const barX = recX + 120;
		const barY = footY + 34;
		const barW = recW - 240;
		const bars = 46;
		const step = barW / bars;
		for (let i = 0; i < bars; i += 1) {
			const weight = (i * 7 + 3) % 4 === 0 ? 0.72 : (i * 5 + 1) % 3 === 0 ? 0.45 : 0.28;
			ctx.fillRect(barX + i * step, barY, Math.max(2, step * weight), 78);
		}

		ctx.fillStyle = '#52525b';
		ctx.font = '500 20px ui-monospace, SFMono-Regular, monospace';
		ctx.fillText('THANK YOU FOR VISITING ILMI OS', STORY_WIDTH / 2, barY + 116);
		return canvas.toDataURL('image/png');
	}

	// Default: 'story' — IG Story Ambient Blur Frame (great for 4-Strips & normal shots!)
	drawBlurredBackdrop(ctx, img, STORY_WIDTH, STORY_HEIGHT, 0.4);
	const fitted = computeContainRect(srcW, srcH, 860, 1380);
	const x = (STORY_WIDTH - fitted.w) / 2;
	const y = (STORY_HEIGHT - fitted.h) / 2 - 24;

	ctx.save();
	ctx.shadowColor = 'rgba(0,0,0,0.52)';
	ctx.shadowBlur = 64;
	ctx.shadowOffsetY = 24;
	ctx.fillStyle = '#111114';
	ctx.beginPath();
	ctx.roundRect(x - 10, y - 10, fitted.w + 20, fitted.h + 20, 34);
	ctx.fill();
	ctx.restore();

	ctx.save();
	ctx.beginPath();
	ctx.roundRect(x, y, fitted.w, fitted.h, 26);
	ctx.clip();
	ctx.drawImage(img, x, y, fitted.w, fitted.h);
	ctx.restore();

	ctx.strokeStyle = 'rgba(255,255,255,0.22)';
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.roundRect(x, y, fitted.w, fitted.h, 26);
	ctx.stroke();

	if (caption) {
		ctx.fillStyle = '#ffffff';
		ctx.font = '600 36px -apple-system, BlinkMacSystemFont, sans-serif';
		ctx.textAlign = 'center';
		ctx.fillText(caption, STORY_WIDTH / 2, y + fitted.h + 76);
	}

	if (options.showWatermark || options.showDate) {
		const pillText = [
			options.showWatermark ? 'Shot on iLmi OS' : '',
			options.showDate ? dateLabel : '',
		]
			.filter(Boolean)
			.join('  ·  ');
		ctx.save();
		ctx.font = '600 24px -apple-system, BlinkMacSystemFont, sans-serif';
		const tw = ctx.measureText(pillText).width;
		const pw = tw + 56;
		const ph = 54;
		const px = (STORY_WIDTH - pw) / 2;
		const py = STORY_HEIGHT - 120;
		ctx.fillStyle = 'rgba(20, 22, 28, 0.62)';
		ctx.strokeStyle = 'rgba(255,255,255,0.2)';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.roundRect(px, py, pw, ph, ph / 2);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = 'rgba(255,255,255,0.92)';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(pillText, STORY_WIDTH / 2, py + ph / 2 + 1);
		ctx.restore();
	}

	return canvas.toDataURL('image/png');
}

function buildStickerShapePath(
	ctx: CanvasRenderingContext2D,
	shape: StickerShape,
	cx: number,
	cy: number,
	radius: number
): void {
	ctx.beginPath();
	if (shape === 'circle') {
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.closePath();
		return;
	}
	if (shape === 'rounded') {
		const size = radius * 1.88;
		ctx.roundRect(cx - size / 2, cy - size / 2, size, size, radius * 0.42);
		ctx.closePath();
		return;
	}
	if (shape === 'stamp') {
		const size = radius * 1.82;
		ctx.roundRect(cx - size / 2, cy - size / 2, size, size, 28);
		ctx.closePath();
		return;
	}
	if (shape === 'heart') {
		const s = radius * 0.96;
		ctx.moveTo(cx, cy + s * 0.88);
		ctx.bezierCurveTo(cx - s * 1.35, cy + s * 0.12, cx - s * 1.12, cy - s * 1.05, cx, cy - s * 0.34);
		ctx.bezierCurveTo(cx + s * 1.12, cy - s * 1.05, cx + s * 1.35, cy + s * 0.12, cx, cy + s * 0.88);
		ctx.closePath();
		return;
	}
	// Star (5-point rounded arcade star)
	const spikes = 5;
	const outerR = radius * 1.04;
	const innerR = radius * 0.56;
	for (let i = 0; i < spikes * 2; i += 1) {
		const r = i % 2 === 0 ? outerR : innerR;
		const angle = (i * Math.PI) / spikes - Math.PI / 2;
		const px = cx + Math.cos(angle) * r;
		const py = cy + Math.sin(angle) * r;
		if (i === 0) ctx.moveTo(px, py);
		else ctx.lineTo(px, py);
	}
	ctx.closePath();
}

/** Feature #3: Render 900x900 transparent PNG iOS Die-Cut Sticker with Puffy/Foil/Outline effect. */
export async function renderIosStickerDataUrl(
	sourceUrl: string,
	options: StickerOptions
): Promise<string> {
	const img = await loadImage(sourceUrl);
	const canvas = document.createElement('canvas');
	canvas.width = STICKER_SIZE;
	canvas.height = STICKER_SIZE;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas 2D context unavailable.');

	const cx = STICKER_SIZE / 2;
	const cy = STICKER_SIZE / 2 - (options.label.trim() ? 18 : 0);
	const radius = 340;

	// Outer die-cut white sticker backing + realistic peel drop shadow
	ctx.save();
	ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
	ctx.shadowBlur = 38;
	ctx.shadowOffsetY = 18;
	buildStickerShapePath(ctx, options.shape, cx, cy, radius + 24);
	ctx.fillStyle = '#ffffff';
	ctx.fill();
	ctx.restore();

	// Outline ink accent when 'outline' effect chosen
	if (options.effect === 'outline') {
		ctx.save();
		buildStickerShapePath(ctx, options.shape, cx, cy, radius + 26);
		ctx.strokeStyle = '#18181b';
		ctx.lineWidth = 10;
		ctx.stroke();
		ctx.restore();
	}

	// Clipped photo subject
	ctx.save();
	buildStickerShapePath(ctx, options.shape, cx, cy, radius);
	ctx.clip();
	drawCoverImage(ctx, img, cx - radius * 1.1, cy - radius * 1.1, radius * 2.2, radius * 2.2);

	if (options.effect === 'puffy') {
		// 3D glossy dome specular reflection
		const gloss = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
		gloss.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
		gloss.addColorStop(0.32, 'rgba(255, 255, 255, 0.08)');
		gloss.addColorStop(0.75, 'rgba(0, 0, 0, 0)');
		gloss.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
		ctx.fillStyle = gloss;
		ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);
	} else if (options.effect === 'foil') {
		// Authentic iOS holographic foil iridescent diagonal sheen
		const foil = ctx.createLinearGradient(0, 0, STICKER_SIZE, STICKER_SIZE);
		foil.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
		foil.addColorStop(0.28, 'rgba(244, 114, 182, 0.24)');
		foil.addColorStop(0.52, 'rgba(253, 224, 71, 0.34)');
		foil.addColorStop(0.76, 'rgba(52, 211, 153, 0.26)');
		foil.addColorStop(1, 'rgba(129, 140, 248, 0.30)');
		ctx.globalCompositeOperation = 'screen';
		ctx.fillStyle = foil;
		ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);

		// Diagonal specular highlight bar
		const sheen = ctx.createLinearGradient(160, 0, 560, STICKER_SIZE);
		sheen.addColorStop(0.38, 'rgba(255,255,255,0)');
		sheen.addColorStop(0.5, 'rgba(255,255,255,0.42)');
		sheen.addColorStop(0.62, 'rgba(255,255,255,0)');
		ctx.fillStyle = sheen;
		ctx.fillRect(0, 0, STICKER_SIZE, STICKER_SIZE);
	}
	ctx.restore();

	// Optional sticker badge text
	const cleanLabel = sanitizeStudioText(options.label, 22);
	if (cleanLabel) {
		ctx.save();
		ctx.font = '800 44px -apple-system, BlinkMacSystemFont, sans-serif';
		const tw = ctx.measureText(cleanLabel).width;
		const pw = tw + 68;
		const ph = 78;
		const px = (STICKER_SIZE - pw) / 2;
		const py = STICKER_SIZE - 122;

		ctx.shadowColor = 'rgba(0,0,0,0.32)';
		ctx.shadowBlur = 18;
		ctx.shadowOffsetY = 8;
		ctx.fillStyle = '#ffffff';
		ctx.beginPath();
		ctx.roundRect(px, py, pw, ph, ph / 2);
		ctx.fill();

		ctx.shadowColor = 'transparent';
		ctx.fillStyle = '#18181b';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(cleanLabel, STICKER_SIZE / 2, py + ph / 2 + 2);
		ctx.restore();
	}

	return canvas.toDataURL('image/png');
}

/** Feature #5 Bonus: 1080x1920 9:16 iPhone Mockup Score Story Card for Flappy iLmi. */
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
	ctx.fillText(`PERSONAL BEST · ${Math.max(options.score, options.bestScore)}`, STORY_WIDTH / 2, sy + 600);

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

	const cleanPlayer = sanitizeStudioText(options.playerName, 32) || 'Player';
	const cleanHandle = sanitizeStudioText(options.handle, 24) || 'guest';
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

/** Share via native mobile Share Sheet when supported, otherwise trigger instant PNG download. */
export async function shareOrDownloadDataUrl(
	dataUrl: string,
	filename: string,
	title: string
): Promise<'shared' | 'downloaded'> {
	const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '-');
	if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
		try {
			const res = await fetch(dataUrl);
			const blob = await res.blob();
			const file = new File([blob], safeName, { type: blob.type || 'image/png' });
			if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
				await navigator.share({ files: [file], title });
				return 'shared';
			}
		} catch (err) {
			// User cancelled native share sheet -> do not force fallback download
			if (err instanceof Error && err.name === 'AbortError') {
				return 'shared';
			}
		}
	}

	const link = document.createElement('a');
	link.href = dataUrl;
	link.download = safeName;
	link.click();
	return 'downloaded';
}
