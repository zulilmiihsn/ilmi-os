import { drawCoverImage, loadImage } from './studioCanvasHelpers';
import { sanitizeStudioText, type StickerOptions, type StickerShape } from './studioGeometry';

const STICKER_SIZE = 900;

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
		ctx.bezierCurveTo(
			cx - s * 1.35,
			cy + s * 0.12,
			cx - s * 1.12,
			cy - s * 1.05,
			cx,
			cy - s * 0.34
		);
		ctx.bezierCurveTo(
			cx + s * 1.12,
			cy - s * 1.05,
			cx + s * 1.35,
			cy + s * 0.12,
			cx,
			cy + s * 0.88
		);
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

/** Render 900x900 transparent PNG iOS Die-Cut Sticker with Puffy/Foil/Outline effect. */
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

	// Outer die-cut white sticker backing + peel drop shadow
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
		// Holographic foil iridescent diagonal sheen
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
