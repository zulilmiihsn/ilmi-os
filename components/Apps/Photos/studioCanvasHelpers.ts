import { computeCoverCrop } from '@/utils/canvasUtils';

export function loadImage(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new window.Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error('Could not decode photo.'));
		img.src = src;
	});
}

export async function tryLoadOptionalImage(src: string): Promise<HTMLImageElement | null> {
	try {
		return await loadImage(src);
	} catch {
		return null;
	}
}

export function drawCoverImage(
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
	if (crop.sw <= 0 || crop.sh <= 0) return;
	ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
}

export function drawBlurredBackdrop(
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

export function drawDynamicIslandAndStatus(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	scale = 1
): void {
	const islandW = 268 * scale;
	const islandH = 70 * scale;
	const islandX = x + (w - islandW) / 2;
	const islandY = y + 36 * scale;
	const centerY = islandY + islandH / 2;

	ctx.save();
	ctx.fillStyle = '#050507';
	ctx.beginPath();
	ctx.roundRect(islandX, islandY, islandW, islandH, islandH / 2);
	ctx.fill();

	// Camera lens glint inside Dynamic Island
	ctx.fillStyle = '#182438';
	ctx.beginPath();
	ctx.arc(islandX + islandW - 36 * scale, centerY, 11 * scale, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = '#38bdf8';
	ctx.globalAlpha = 0.45;
	ctx.beginPath();
	ctx.arc(islandX + islandW - 39 * scale, centerY - 3 * scale, 3.5 * scale, 0, Math.PI * 2);
	ctx.fill();
	ctx.globalAlpha = 1;

	// Signal bars, 5G, and battery anchored inside the top-right rounded-corner safe area
	const statusRightEdge = x + w - 88 * scale;
	const batW = 44 * scale;
	const batH = 24 * scale;
	const batX = statusRightEdge - batW - 5 * scale;
	const batY = centerY - batH / 2;

	// 4 cellular signal bars
	const barsStartX = batX - 96 * scale;
	const barBaseY = centerY + 10.5 * scale;
	ctx.fillStyle = '#ffffff';
	for (let i = 0; i < 4; i += 1) {
		const bh = (8 + i * 4.5) * scale;
		ctx.beginPath();
		ctx.roundRect(barsStartX + i * 9 * scale, barBaseY - bh, 5.5 * scale, bh, 2 * scale);
		ctx.fill();
	}

	// 5G label (right-aligned against battery for exact spacing across font metrics)
	ctx.font = `700 ${Math.round(24 * scale)}px -apple-system, BlinkMacSystemFont, sans-serif`;
	ctx.textAlign = 'right';
	ctx.textBaseline = 'middle';
	ctx.fillText('5G', batX - 13 * scale, centerY + 1 * scale);

	// Battery shell, fill, and positive terminal cap
	ctx.strokeStyle = 'rgba(255,255,255,0.78)';
	ctx.lineWidth = 2.5 * scale;
	ctx.beginPath();
	ctx.roundRect(batX, batY, batW, batH, 6 * scale);
	ctx.stroke();
	ctx.fillStyle = '#ffffff';
	ctx.beginPath();
	ctx.roundRect(batX + 4 * scale, batY + 4 * scale, 32 * scale, 16 * scale, 3 * scale);
	ctx.fill();
	ctx.fillStyle = 'rgba(255,255,255,0.78)';
	ctx.beginPath();
	ctx.roundRect(batX + batW + 2 * scale, centerY - 5 * scale, 3.5 * scale, 10 * scale, 2 * scale);
	ctx.fill();
	ctx.restore();
}
