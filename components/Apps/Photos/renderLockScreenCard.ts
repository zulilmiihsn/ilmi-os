import {
	drawCoverImage,
	drawDynamicIslandAndStatus,
	loadImage,
	tryLoadOptionalImage,
} from './studioCanvasHelpers';
import {
	LOCK_HEIGHT,
	LOCK_WIDTH,
	NOTIF_ICON_PATH,
	sanitizeStudioText,
	wrapCanvasTextLines,
	type LockClockFont,
	type LockNotifApp,
	type LockScreenOptions,
} from './studioGeometry';

const NOTIF_ACCENT: Record<LockNotifApp, string> = {
	Messages: '#34c759',
	Mail: '#0a84ff',
	Calendar: '#ff3b30',
	'Flappy iLmi': '#f59e0b',
};

function getLockFontSpec(font: LockClockFont): string {
	if (font === 'bold')
		return '900 228px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
	if (font === 'editorial') return '700 218px Georgia, "Times New Roman", serif';
	if (font === 'mono') return '700 198px ui-monospace, SFMono-Regular, Menlo, monospace';
	return '600 222px -apple-system, BlinkMacSystemFont, "SF Pro Rounded", sans-serif';
}

/** Render 1080x2340 (9:19.5) modern iPhone Lock Screen Poster Card. */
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

	// Top & bottom subtle readability scrims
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

	// Frosted glass notification banner with wallpaper refraction
	if (options.showNotif) {
		const appIconImg = await tryLoadOptionalImage(NOTIF_ICON_PATH[options.notifApp]);
		const cardX = 60;
		const cardY = LOCK_HEIGHT - 560;
		const cardW = LOCK_WIDTH - cardX * 2;
		const cardH = 224;
		const cardR = 48;

		ctx.save();
		ctx.save();
		ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
		ctx.shadowBlur = 32;
		ctx.shadowOffsetY = 10;
		ctx.fillStyle = 'rgba(24, 26, 32, 0.2)';
		ctx.beginPath();
		ctx.roundRect(cardX, cardY, cardW, cardH, cardR);
		ctx.fill();
		ctx.restore();

		ctx.save();
		ctx.beginPath();
		ctx.roundRect(cardX, cardY, cardW, cardH, cardR);
		ctx.clip();

		ctx.save();
		ctx.filter = 'blur(18px) saturate(2.05) brightness(1.06)';
		drawCoverImage(ctx, img, -40, -40, LOCK_WIDTH + 80, LOCK_HEIGHT + 80);
		ctx.restore();

		ctx.fillStyle = 'rgba(24, 26, 32, 0.2)';
		ctx.fillRect(cardX, cardY, cardW, cardH);
		ctx.restore();

		ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.roundRect(cardX + 1, cardY + 1, cardW - 2, cardH - 2, cardR);
		ctx.stroke();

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

		// Wrap notification body into up to 2 clean lines with ellipsis overflow handling
		ctx.textAlign = 'left';
		ctx.fillStyle = 'rgba(255,255,255,0.92)';
		ctx.font = '400 32px -apple-system, BlinkMacSystemFont, sans-serif';
		const maxLineW = cardW - (textX - cardX) - 36;
		const lines = wrapCanvasTextLines(body, maxLineW, 2, value => ctx.measureText(value).width);
		lines.forEach((ln, idx) => {
			ctx.fillText(ln, textX, cardY + 138 + idx * 42);
		});
		ctx.restore();
	}

	// Bottom Flashlight & Camera glass buttons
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
	// Camera glyph on right button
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

	// Flashlight glyph on left button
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
