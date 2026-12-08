import type { StripTheme } from './types';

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
	frameRects: { x: number; y: number; w: number; h: number }[];
}

/** Pure layout calculator for a vertical 4-shot Photo Booth film strip or 2x2 grid. */
export function computeStripLayout(
	rawFrameWidth: number,
	rawFrameHeight: number,
	count: number = STRIP_SHOT_COUNT,
	theme: StripTheme = 'film'
): StripLayout {
	const safeCount = Math.max(1, Math.min(6, Math.round(count)));
	const aspect = rawFrameWidth > 0 && rawFrameHeight > 0 ? rawFrameHeight / rawFrameWidth : 0.75;
	const clampedAspect = Math.max(0.55, Math.min(1.2, aspect));

	if (theme === 'polaroid2x2') {
		const frameWidth = 340;
		const frameHeight = Math.round(frameWidth * clampedAspect);
		const padding = 28;
		const gap = 16;
		const footerHeight = 84;
		const cols = 2;
		const rows = Math.ceil(safeCount / cols);
		const frameRects: { x: number; y: number; w: number; h: number }[] = [];
		const frameY: number[] = [];
		for (let i = 0; i < safeCount; i += 1) {
			const col = i % cols;
			const row = Math.floor(i / cols);
			const x = padding + col * (frameWidth + gap);
			const y = padding + row * (frameHeight + gap);
			frameRects.push({ x, y, w: frameWidth, h: frameHeight });
			frameY.push(y);
		}
		return {
			canvasWidth: padding * 2 + cols * frameWidth + gap,
			canvasHeight: padding + rows * frameHeight + Math.max(0, rows - 1) * gap + footerHeight,
			padding,
			gap,
			footerHeight,
			frameWidth,
			frameHeight,
			frameY,
			frameRects,
		};
	}

	const headerOffset = theme === 'receipt' ? 76 : 0;
	const targetFrameWidth = 440;
	const frameWidth = targetFrameWidth;
	const frameHeight = Math.round(frameWidth * clampedAspect);
	const padding = 24;
	const gap = 16;
	const footerHeight = theme === 'receipt' ? 92 : 64;

	const frameY: number[] = [];
	const frameRects: { x: number; y: number; w: number; h: number }[] = [];
	for (let i = 0; i < safeCount; i += 1) {
		const y = headerOffset + padding + i * (frameHeight + gap);
		frameY.push(y);
		frameRects.push({ x: padding, y, w: frameWidth, h: frameHeight });
	}

	const canvasWidth = frameWidth + padding * 2;
	const canvasHeight =
		headerOffset +
		padding +
		safeCount * frameHeight +
		Math.max(0, safeCount - 1) * gap +
		footerHeight;

	return {
		canvasWidth,
		canvasHeight,
		padding,
		gap,
		footerHeight,
		frameWidth,
		frameHeight,
		frameY,
		frameRects,
	};
}

function drawReceiptBarcode(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	width: number,
	height: number
) {
	ctx.fillStyle = '#18181b';
	const bars = 38;
	const step = width / bars;
	for (let i = 0; i < bars; i += 1) {
		const weight = (i * 7 + 3) % 4 === 0 ? 0.72 : (i * 5 + 1) % 3 === 0 ? 0.45 : 0.28;
		ctx.fillRect(x + i * step, y, Math.max(1.5, step * weight), height);
	}
}

/** Stitch captured frame canvases into a themed Photo Booth strip JPEG data URL. */
export function stitchPhotoStrip(
	frames: readonly HTMLCanvasElement[],
	options?: { dateLabel?: string; theme?: StripTheme; caption?: string } | string
): string | null {
	const first = frames[0];
	if (!first || typeof document === 'undefined') return null;

	const resolved =
		typeof options === 'string'
			? { dateLabel: options, theme: 'film' as StripTheme, caption: '' }
			: {
					dateLabel: options?.dateLabel,
					theme: options?.theme ?? ('film' as StripTheme),
					caption: options?.caption?.trim() ?? '',
				};

	const theme = resolved.theme;
	const layout = computeStripLayout(first.width, first.height, frames.length, theme);
	const strip = document.createElement('canvas');
	strip.width = layout.canvasWidth;
	strip.height = layout.canvasHeight;
	const ctx = strip.getContext('2d');
	if (!ctx) return null;

	// Backdrop styling per theme
	if (theme === 'midnight') {
		ctx.fillStyle = '#111114';
		ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
	} else if (theme === 'glass') {
		const grad = ctx.createLinearGradient(0, 0, layout.canvasWidth, layout.canvasHeight);
		grad.addColorStop(0, '#0f172a');
		grad.addColorStop(0.5, '#1e293b');
		grad.addColorStop(1, '#0c1526');
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
		// Specular inner border
		ctx.strokeStyle = 'rgba(255,255,255,0.22)';
		ctx.lineWidth = 3;
		ctx.strokeRect(8, 8, layout.canvasWidth - 16, layout.canvasHeight - 16);
	} else if (theme === 'receipt') {
		ctx.fillStyle = '#f4f3ee';
		ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
		// Thermal receipt header
		ctx.fillStyle = '#18181b';
		ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
		ctx.textAlign = 'center';
		ctx.fillText('ILMI OS // PHOTO BOOTH', layout.canvasWidth / 2, 34);
		ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
		ctx.fillStyle = '#52525b';
		ctx.fillText('TERMINAL 01  ·  4-FRAME THERMAL PRINT', layout.canvasWidth / 2, 54);
		ctx.strokeStyle = '#a1a1aa';
		ctx.setLineDash([5, 5]);
		ctx.beginPath();
		ctx.moveTo(layout.padding, 68);
		ctx.lineTo(layout.canvasWidth - layout.padding, 68);
		ctx.stroke();
		ctx.setLineDash([]);
	} else {
		// Warm off-white archival film / polaroid paper backdrop
		ctx.fillStyle = '#f8f7f4';
		ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
	}

	frames.forEach((frame, idx) => {
		const rect = layout.frameRects[idx];
		if (!rect) return;

		if (theme === 'glass') {
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
			ctx.clip();
			ctx.drawImage(frame, rect.x, rect.y, rect.w, rect.h);
			ctx.restore();
			ctx.strokeStyle = 'rgba(255,255,255,0.28)';
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
			ctx.stroke();
		} else if (theme === 'receipt') {
			ctx.save();
			ctx.filter = 'grayscale(100%) contrast(1.38)';
			ctx.drawImage(frame, rect.x, rect.y, rect.w, rect.h);
			ctx.restore();
			ctx.strokeStyle = '#27272a';
			ctx.lineWidth = 1.5;
			ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
		} else {
			ctx.fillStyle = theme === 'midnight' ? '#27272a' : '#18181b';
			ctx.fillRect(rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4);
			ctx.drawImage(frame, rect.x, rect.y, rect.w, rect.h);
		}
	});

	// Footer stamp
	const label =
		resolved.dateLabel ??
		new Date().toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
		});

	if (theme === 'receipt') {
		const dashY = layout.canvasHeight - layout.footerHeight + 14;
		ctx.strokeStyle = '#a1a1aa';
		ctx.setLineDash([5, 5]);
		ctx.beginPath();
		ctx.moveTo(layout.padding, dashY);
		ctx.lineTo(layout.canvasWidth - layout.padding, dashY);
		ctx.stroke();
		ctx.setLineDash([]);

		drawReceiptBarcode(
			ctx,
			layout.padding + 60,
			dashY + 14,
			layout.canvasWidth - (layout.padding + 60) * 2,
			34
		);
		ctx.fillStyle = '#3f3f46';
		ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
		ctx.textAlign = 'center';
		ctx.fillText(
			`${resolved.caption || 'SHOT ON ILMI OS'} · ${label.toUpperCase()}`,
			layout.canvasWidth / 2,
			layout.canvasHeight - 16
		);
	} else {
		const isDark = theme === 'midnight' || theme === 'glass';
		const footerCenterY = layout.canvasHeight - layout.footerHeight / 2 + 4;
		ctx.fillStyle = isDark ? '#f4f4f5' : '#27272a';
		ctx.font = '600 15px system-ui, -apple-system, sans-serif';
		ctx.textAlign = 'left';
		ctx.fillText(resolved.caption || 'iLmi Photo Booth', layout.padding, footerCenterY);
		ctx.fillStyle = isDark ? '#a1a1aa' : '#71717a';
		ctx.font = '500 13px ui-monospace, SFMono-Regular, monospace';
		ctx.textAlign = 'right';
		ctx.fillText(label, layout.canvasWidth - layout.padding, footerCenterY);
	}

	return strip.toDataURL('image/jpeg', 0.88);
}
