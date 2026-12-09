export interface CoverCropRect {
	sx: number;
	sy: number;
	sw: number;
	sh: number;
}

/**
 * Computes a centered `object-cover` source crop rectangle so an image/frame whose
 * aspect ratio differs from the destination slot fills it cleanly without stretching.
 */
export function computeCoverCrop(
	srcW: number,
	srcH: number,
	dstW: number,
	dstH: number
): CoverCropRect {
	if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
		return { sx: 0, sy: 0, sw: Math.max(0, srcW), sh: Math.max(0, srcH) };
	}
	const srcAspect = srcW / srcH;
	const dstAspect = dstW / dstH;
	if (Math.abs(srcAspect - dstAspect) < 0.0001) {
		return { sx: 0, sy: 0, sw: srcW, sh: srcH };
	}
	if (srcAspect > dstAspect) {
		const sw = srcH * dstAspect;
		return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
	}
	const sh = srcW / dstAspect;
	return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

/**
 * Strips ASCII control characters, collapses repeated whitespace, trims,
 * and caps length for safe single-line canvas typography.
 */
export function sanitizeCanvasText(raw: string, maxLen: number): string {
	const limit = Math.max(0, Math.floor(maxLen));
	return raw
		.replace(/[\u0000-\u001f\u007f]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, limit);
}

export interface BarcodeDrawOptions {
	bars?: number;
	minBarWidth?: number;
	fillStyle?: string;
}

export type BarcodeCanvasContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect'>;

/**
 * Draws a deterministic thermal-receipt barcode across the given rectangle.
 */
export function drawBarcodeBars(
	ctx: BarcodeCanvasContext,
	x: number,
	y: number,
	width: number,
	height: number,
	options: BarcodeDrawOptions = {}
): void {
	const bars = Math.max(1, Math.floor(options.bars ?? 38));
	const minBarWidth = options.minBarWidth ?? 1.5;
	if (width <= 0 || height <= 0) return;
	if (options.fillStyle !== undefined) {
		ctx.fillStyle = options.fillStyle;
	}
	const step = width / bars;
	for (let i = 0; i < bars; i += 1) {
		const weight = (i * 7 + 3) % 4 === 0 ? 0.72 : (i * 5 + 1) % 3 === 0 ? 0.45 : 0.28;
		ctx.fillRect(x + i * step, y, Math.max(minBarWidth, step * weight), height);
	}
}
