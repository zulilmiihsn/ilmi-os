import { computeCoverCrop, drawBarcodeBars, type CoverCropRect } from '@/utils/canvasUtils';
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
		for (let i = 0; i < safeCount; i += 1) {
			const col = i % cols;
			const row = Math.floor(i / cols);
			const x = padding + col * (frameWidth + gap);
			const y = padding + row * (frameHeight + gap);
			frameRects.push({ x, y, w: frameWidth, h: frameHeight });
		}
		return {
			canvasWidth: padding * 2 + cols * frameWidth + gap,
			canvasHeight: padding + rows * frameHeight + Math.max(0, rows - 1) * gap + footerHeight,
			padding,
			gap,
			footerHeight,
			frameWidth,
			frameHeight,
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

	const frameRects: { x: number; y: number; w: number; h: number }[] = [];
	for (let i = 0; i < safeCount; i += 1) {
		const y = headerOffset + padding + i * (frameHeight + gap);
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
		frameRects,
	};
}

export type StripCoverCrop = CoverCropRect;

export const computeStripCoverCrop = computeCoverCrop;

function drawCoverFrame(
	ctx: CanvasRenderingContext2D,
	frame: HTMLCanvasElement,
	rect: { x: number; y: number; w: number; h: number }
): void {
	const crop = computeCoverCrop(frame.width, frame.height, rect.w, rect.h);
	if (crop.sw <= 0 || crop.sh <= 0) return;
	ctx.drawImage(frame, crop.sx, crop.sy, crop.sw, crop.sh, rect.x, rect.y, rect.w, rect.h);
}

/** Stitch captured frame canvases into a themed Photo Booth strip JPEG data URL. */
export function stitchPhotoStrip(
	frames: readonly HTMLCanvasElement[],
	options?: { dateLabel?: string; theme?: StripTheme; caption?: string }
): string | null {
	const first = frames[0];
	if (!first || typeof document === 'undefined') return null;

	const theme: StripTheme = options?.theme ?? 'film';
	const dateLabel = options?.dateLabel;
	const caption = options?.caption?.trim() ?? '';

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
		ctx.fillText(
			`TERMINAL 01  ·  ${frames.length}-FRAME THERMAL PRINT`,
			layout.canvasWidth / 2,
			54
		);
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
			drawCoverFrame(ctx, frame, rect);
			ctx.restore();
			ctx.strokeStyle = 'rgba(255,255,255,0.28)';
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
			ctx.stroke();
		} else if (theme === 'receipt') {
			ctx.save();
			ctx.filter = 'grayscale(100%) contrast(1.38)';
			drawCoverFrame(ctx, frame, rect);
			ctx.restore();
			ctx.strokeStyle = '#27272a';
			ctx.lineWidth = 1.5;
			ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
		} else {
			ctx.fillStyle = theme === 'midnight' ? '#27272a' : '#18181b';
			ctx.fillRect(rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4);
			drawCoverFrame(ctx, frame, rect);
		}
	});

	// Footer stamp
	const label =
		dateLabel ??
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

		drawBarcodeBars(
			ctx,
			layout.padding + 60,
			dashY + 14,
			layout.canvasWidth - (layout.padding + 60) * 2,
			34,
			{ bars: 38, minBarWidth: 1.5, fillStyle: '#18181b' }
		);
		ctx.fillStyle = '#3f3f46';
		ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
		ctx.textAlign = 'center';
		ctx.fillText(
			`${caption || 'SHOT ON ILMI OS'} · ${label.toUpperCase()}`,
			layout.canvasWidth / 2,
			layout.canvasHeight - 16
		);
	} else {
		const isDark = theme === 'midnight' || theme === 'glass';
		const footerCenterY = layout.canvasHeight - layout.footerHeight / 2 + 4;
		ctx.fillStyle = isDark ? '#f4f4f5' : '#27272a';
		ctx.font = '600 15px system-ui, -apple-system, sans-serif';
		ctx.textAlign = 'left';
		ctx.fillText(caption || 'iLmi Photo Booth', layout.padding, footerCenterY);
		ctx.fillStyle = isDark ? '#a1a1aa' : '#71717a';
		ctx.font = '500 13px ui-monospace, SFMono-Regular, monospace';
		ctx.textAlign = 'right';
		ctx.fillText(label, layout.canvasWidth - layout.padding, footerCenterY);
	}

	return strip.toDataURL('image/jpeg', 0.88);
}
