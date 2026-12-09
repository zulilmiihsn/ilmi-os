import { drawBarcodeBars } from '@/utils/canvasUtils';
import {
	drawBlurredBackdrop,
	drawCoverImage,
	drawDynamicIslandAndStatus,
	loadImage,
} from './studioCanvasHelpers';
import {
	STORY_HEIGHT,
	STORY_WIDTH,
	clampStorySubjectScale,
	computeContainRect,
	computeScaledStoryBox,
	sanitizeStudioText,
	type StoryBackgroundMode,
	type StoryFrameOptions,
} from './studioGeometry';

function drawStoryCanvasBackdrop(
	ctx: CanvasRenderingContext2D,
	img: HTMLImageElement,
	mode: StoryBackgroundMode,
	blurDimAlpha: number
): void {
	if (mode === 'none') {
		return;
	}
	if (mode === 'photo') {
		drawCoverImage(ctx, img, 0, 0, STORY_WIDTH, STORY_HEIGHT);
		ctx.fillStyle = 'rgba(9, 10, 14, 0.24)';
		ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
		return;
	}
	if (mode === 'dark') {
		const grad = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
		grad.addColorStop(0, '#121216');
		grad.addColorStop(1, '#191920');
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
		return;
	}
	if (mode === 'light') {
		const grad = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
		grad.addColorStop(0, '#f7f6f2');
		grad.addColorStop(1, '#eceae2');
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
		return;
	}
	drawBlurredBackdrop(ctx, img, STORY_WIDTH, STORY_HEIGHT, blurDimAlpha);
}

/** Render 1080x1920 9:16 iPhone Titanium Mockup, IG Story, Polaroid, or Receipt. */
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
	const bgMode: StoryBackgroundMode = options.background ?? 'blur';
	const subjectScale = clampStorySubjectScale(options.subjectScale);
	const isLightBg = bgMode === 'light';
	const isTransparentBg = bgMode === 'none';
	const dateLabel = new Date().toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
	});

	if (options.style === 'iphone') {
		drawStoryCanvasBackdrop(ctx, img, bgMode, 0.36);

		const primaryFooter = caption || (options.showWatermark ? 'Shot on iLmi OS' : '');
		const hasFooter = Boolean(primaryFooter || options.showDate);

		// Centered titanium iPhone bezel (9:19.5 proportions), smoothly scaled
		const phoneScale = Math.min(1.08, Math.max(0.6, subjectScale));
		const phoneW = 706;
		const phoneH = 1530;
		const phoneCenterY = hasFooter ? 913 : STORY_HEIGHT / 2;
		const phoneX = -phoneW / 2;
		const phoneY = -phoneH / 2;
		const outerR = 104;

		ctx.save();
		ctx.translate(STORY_WIDTH / 2, phoneCenterY);
		ctx.scale(phoneScale, phoneScale);

		ctx.save();
		ctx.shadowColor = isLightBg ? 'rgba(0, 0, 0, 0.28)' : 'rgba(0, 0, 0, 0.58)';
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

		ctx.fillStyle = '#0e0e12';
		ctx.fillRect(scrX, scrY, scrW, scrH);
		const aspect = srcW / Math.max(1, srcH);
		if (aspect >= 0.48 && aspect <= 0.85) {
			drawCoverImage(ctx, img, scrX, scrY, scrW, scrH);
		} else {
			if (bgMode === 'blur') {
				ctx.save();
				ctx.filter = 'blur(36px) saturate(1.2) brightness(0.76)';
				drawCoverImage(ctx, img, scrX - 40, scrY - 40, scrW + 80, scrH + 80);
				ctx.restore();
				ctx.fillStyle = 'rgba(9, 10, 14, 0.54)';
				ctx.fillRect(scrX, scrY, scrW, scrH);
			} else if (bgMode === 'photo') {
				drawCoverImage(ctx, img, scrX, scrY, scrW, scrH);
				ctx.fillStyle = 'rgba(9, 10, 14, 0.34)';
				ctx.fillRect(scrX, scrY, scrW, scrH);
			}
			const fitted = computeContainRect(srcW, srcH, scrW - 44, scrH - 220);
			const fx = scrX + (scrW - fitted.w) / 2;
			const fy = scrY + (scrH - fitted.h) / 2;
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(fx, fy, fitted.w, fitted.h, 20);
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
		ctx.restore();

		// Footer caption / date outside iPhone
		if (hasFooter) {
			ctx.save();
			if (isTransparentBg) {
				ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
				ctx.shadowBlur = 12;
			}
			ctx.textAlign = 'center';
			if (primaryFooter) {
				ctx.fillStyle = isLightBg ? '#18181b' : 'rgba(255,255,255,0.92)';
				ctx.font = '600 32px -apple-system, BlinkMacSystemFont, sans-serif';
				ctx.fillText(primaryFooter, STORY_WIDTH / 2, 1796);
			}
			if (options.showDate) {
				ctx.fillStyle = isLightBg ? 'rgba(24,24,27,0.58)' : 'rgba(255,255,255,0.66)';
				ctx.font = '500 24px ui-monospace, SFMono-Regular, monospace';
				ctx.fillText(dateLabel, STORY_WIDTH / 2, primaryFooter ? 1840 : 1812);
			}
			ctx.restore();
		}
		return canvas.toDataURL('image/png');
	}

	if (options.style === 'polaroid') {
		drawStoryCanvasBackdrop(ctx, img, bgMode, 0.4);

		const cardW = 840;
		const photoBoxW = cardW - 76;
		const fitted = computeContainRect(srcW, srcH, photoBoxW, 980);
		const cardH = fitted.h + 230;
		const effectiveScale = Math.min(subjectScale, 980 / cardW, 1740 / cardH);

		ctx.save();
		ctx.translate(STORY_WIDTH / 2, STORY_HEIGHT / 2 - 16);
		ctx.scale(effectiveScale, effectiveScale);
		ctx.rotate(-0.04);

		ctx.shadowColor = isLightBg ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.48)';
		ctx.shadowBlur = 55;
		ctx.shadowOffsetY = 24;
		ctx.fillStyle = '#f8f7f3';
		ctx.beginPath();
		ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
		ctx.fill();
		ctx.shadowColor = 'transparent';

		if (isLightBg) {
			ctx.strokeStyle = 'rgba(24,24,27,0.12)';
			ctx.lineWidth = 2;
			ctx.stroke();
		}

		const px = -fitted.w / 2;
		const py = -cardH / 2 + 44;
		ctx.drawImage(img, px, py, fitted.w, fitted.h);

		const polaroidLabel = caption || (options.showWatermark ? 'Captured on iLmi OS' : '');
		ctx.textAlign = 'left';
		if (polaroidLabel) {
			ctx.fillStyle = '#18181b';
			ctx.font = '600 36px Georgia, serif';
			ctx.fillText(polaroidLabel, -cardW / 2 + 44, cardH / 2 - 82);
		}
		if (options.showDate) {
			ctx.fillStyle = '#71717a';
			ctx.font = '500 24px ui-monospace, SFMono-Regular, monospace';
			ctx.fillText(dateLabel, -cardW / 2 + 44, polaroidLabel ? cardH / 2 - 40 : cardH / 2 - 64);
		}
		ctx.restore();
		return canvas.toDataURL('image/png');
	}

	if (options.style === 'receipt') {
		drawStoryCanvasBackdrop(ctx, img, bgMode, 0.62);

		const recW = 760;
		const fitted = computeContainRect(srcW, srcH, recW - 96, 980);
		const recH = fitted.h + 440;
		const effectiveScale = Math.min(subjectScale, 1000 / recW, 1760 / recH);

		ctx.save();
		ctx.translate(STORY_WIDTH / 2, STORY_HEIGHT / 2);
		ctx.scale(effectiveScale, effectiveScale);

		const recX = -recW / 2;
		const recY = -recH / 2;

		ctx.save();
		ctx.shadowColor = isLightBg ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.5)';
		ctx.shadowBlur = 50;
		ctx.shadowOffsetY = 22;
		ctx.fillStyle = '#f4f3ee';
		ctx.fillRect(recX, recY, recW, recH);
		ctx.restore();

		if (isLightBg) {
			ctx.strokeStyle = 'rgba(24,24,27,0.14)';
			ctx.lineWidth = 2;
			ctx.strokeRect(recX, recY, recW, recH);
		}

		ctx.fillStyle = '#18181b';
		ctx.font = '700 34px ui-monospace, SFMono-Regular, Menlo, monospace';
		ctx.textAlign = 'center';
		ctx.fillText(
			options.showWatermark ? 'ILMI OS // PHOTO RECEIPT' : 'PHOTO RECEIPT',
			0,
			options.showDate ? recY + 72 : recY + 92
		);

		if (options.showDate) {
			ctx.fillStyle = '#52525b';
			ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
			ctx.fillText(dateLabel.toUpperCase(), 0, recY + 112);
		}

		ctx.strokeStyle = '#a1a1aa';
		ctx.lineWidth = 2;
		ctx.setLineDash([10, 8]);
		ctx.beginPath();
		ctx.moveTo(recX + 44, recY + 144);
		ctx.lineTo(recX + recW - 44, recY + 144);
		ctx.stroke();
		ctx.setLineDash([]);

		const imgX = -fitted.w / 2;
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
		ctx.fillText((caption || 'MOMENT ARCHIVED').toUpperCase(), 0, footY);

		// Crisp barcode
		const barX = recX + 120;
		const barY = footY + 34;
		const barW = recW - 240;
		drawBarcodeBars(ctx, barX, barY, barW, 78, {
			bars: 46,
			minBarWidth: 2,
			fillStyle: '#18181b',
		});

		if (options.showWatermark) {
			ctx.fillStyle = '#52525b';
			ctx.font = '500 20px ui-monospace, SFMono-Regular, monospace';
			ctx.fillText('THANK YOU FOR VISITING ILMI OS', 0, barY + 116);
		}
		ctx.restore();
		return canvas.toDataURL('image/png');
	}

	// Default: 'story' — Clean Hero Showcase (great for 4-Strips & normal shots, with or without backdrop)
	drawStoryCanvasBackdrop(ctx, img, bgMode, 0.4);
	const fitted = computeScaledStoryBox(srcW, srcH, 820, 1340, subjectScale, 1008, 1660);
	const hasFooterPill = options.showWatermark || options.showDate;
	const verticalBias = caption && hasFooterPill ? 46 : hasFooterPill || caption ? 28 : 0;
	const x = (STORY_WIDTH - fitted.w) / 2;
	const y = Math.max(
		56,
		Math.min(STORY_HEIGHT - fitted.h - 140, (STORY_HEIGHT - fitted.h) / 2 - verticalBias)
	);
	const cornerRadius = srcH / Math.max(1, srcW) > 1.85 ? 16 : 24;

	ctx.save();
	ctx.shadowColor = isLightBg ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.5)';
	ctx.shadowBlur = 54;
	ctx.shadowOffsetY = 22;
	ctx.fillStyle = isLightBg ? '#ffffff' : '#18181b';
	ctx.beginPath();
	ctx.roundRect(x, y, fitted.w, fitted.h, cornerRadius);
	ctx.fill();
	ctx.restore();

	ctx.save();
	ctx.beginPath();
	ctx.roundRect(x, y, fitted.w, fitted.h, cornerRadius);
	ctx.clip();
	ctx.drawImage(img, x, y, fitted.w, fitted.h);
	ctx.restore();

	ctx.strokeStyle = isLightBg ? 'rgba(24, 24, 27, 0.12)' : 'rgba(255, 255, 255, 0.2)';
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.roundRect(x, y, fitted.w, fitted.h, cornerRadius);
	ctx.stroke();

	if (caption) {
		ctx.save();
		if (isTransparentBg) {
			ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
			ctx.shadowBlur = 12;
		}
		ctx.fillStyle = isLightBg ? '#18181b' : '#ffffff';
		ctx.font = '600 36px -apple-system, BlinkMacSystemFont, sans-serif';
		ctx.textAlign = 'center';
		const captionY = Math.min(
			hasFooterPill ? STORY_HEIGHT - 152 : STORY_HEIGHT - 64,
			y + fitted.h + 68
		);
		ctx.fillText(caption, STORY_WIDTH / 2, captionY);
		ctx.restore();
	}

	if (hasFooterPill) {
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
		const py = STORY_HEIGHT - 116;
		ctx.fillStyle = isLightBg ? 'rgba(24, 24, 27, 0.08)' : 'rgba(20, 22, 28, 0.68)';
		ctx.strokeStyle = isLightBg ? 'rgba(24, 24, 27, 0.14)' : 'rgba(255,255,255,0.2)';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.roundRect(px, py, pw, ph, ph / 2);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = isLightBg ? '#18181b' : 'rgba(255,255,255,0.92)';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(pillText, STORY_WIDTH / 2, py + ph / 2 + 1);
		ctx.restore();
	}

	return canvas.toDataURL('image/png');
}
