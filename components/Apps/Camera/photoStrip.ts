export const STRIP_SHOT_COUNT = 4;

export interface StripLayout {
	canvasWidth: number;
	canvasHeight: number;
	padding: number;
	gap: number;
	footerHeight: number;
	frameWidth: number;
	frameHeight: number;
	frameY: number[];
}

/** Pure layout calculator for a vertical 4-shot Photo Booth film strip. */
export function computeStripLayout(
	rawFrameWidth: number,
	rawFrameHeight: number,
	count: number = STRIP_SHOT_COUNT
): StripLayout {
	const safeCount = Math.max(1, Math.min(6, Math.round(count)));
	const targetFrameWidth = 440;
	const aspect = rawFrameWidth > 0 && rawFrameHeight > 0 ? rawFrameHeight / rawFrameWidth : 0.75;
	const clampedAspect = Math.max(0.55, Math.min(1.2, aspect));
	const frameWidth = targetFrameWidth;
	const frameHeight = Math.round(frameWidth * clampedAspect);
	const padding = 24;
	const gap = 16;
	const footerHeight = 64;

	const frameY: number[] = [];
	for (let i = 0; i < safeCount; i += 1) {
		frameY.push(padding + i * (frameHeight + gap));
	}

	const canvasWidth = frameWidth + padding * 2;
	const canvasHeight =
		padding + safeCount * frameHeight + Math.max(0, safeCount - 1) * gap + footerHeight;

	return {
		canvasWidth,
		canvasHeight,
		padding,
		gap,
		footerHeight,
		frameWidth,
		frameHeight,
		frameY,
	};
}

/** Stitch captured frame canvases into a single classic Photo Booth strip JPEG data URL. */
export function stitchPhotoStrip(
	frames: readonly HTMLCanvasElement[],
	dateLabel?: string
): string | null {
	const first = frames[0];
	if (!first || typeof document === 'undefined') return null;

	const layout = computeStripLayout(first.width, first.height, frames.length);
	const strip = document.createElement('canvas');
	strip.width = layout.canvasWidth;
	strip.height = layout.canvasHeight;
	const ctx = strip.getContext('2d');
	if (!ctx) return null;

	// Warm off-white archival film paper backdrop
	ctx.fillStyle = '#f8f7f4';
	ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);

	frames.forEach((frame, idx) => {
		const y = layout.frameY[idx];
		if (y === undefined) return;
		ctx.fillStyle = '#18181b';
		ctx.fillRect(layout.padding - 2, y - 2, layout.frameWidth + 4, layout.frameHeight + 4);
		ctx.drawImage(frame, layout.padding, y, layout.frameWidth, layout.frameHeight);
	});

	// Footer stamp
	const label =
		dateLabel ??
		new Date().toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
		});
	const footerCenterY = layout.canvasHeight - layout.footerHeight / 2 + 4;
	ctx.fillStyle = '#27272a';
	ctx.font = '600 15px system-ui, -apple-system, sans-serif';
	ctx.textAlign = 'left';
	ctx.fillText('iLmi Photo Booth', layout.padding, footerCenterY);
	ctx.fillStyle = '#71717a';
	ctx.font = '500 13px ui-monospace, SFMono-Regular, monospace';
	ctx.textAlign = 'right';
	ctx.fillText(label, layout.canvasWidth - layout.padding, footerCenterY);

	return strip.toDataURL('image/jpeg', 0.86);
}
