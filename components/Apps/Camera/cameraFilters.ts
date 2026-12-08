import type React from 'react';
import {
	FILTER_TYPES,
	type CameraMode,
	type CameraOverlayType,
	type FilterType,
	type ZoomLevel,
} from './types';

export function getNextFilter(current: FilterType): FilterType {
	const idx = FILTER_TYPES.indexOf(current);
	if (idx === -1) return 'none';
	return FILTER_TYPES[(idx + 1) % FILTER_TYPES.length] ?? 'none';
}

export function formatDigicamDate(date: Date = new Date()): string {
	const yy = String(date.getFullYear()).slice(-2);
	const mm = String(date.getMonth() + 1).padStart(2, '0');
	const dd = String(date.getDate()).padStart(2, '0');
	return `'${yy} ${mm} ${dd}`;
}

export function getCssFilter(filter: FilterType, hdrEnabled = false): string {
	const parts: string[] = [];
	if (filter === 'ccd') {
		parts.push('contrast(1.12) saturate(1.24) sepia(16%) brightness(1.04)');
	} else if (filter === 'disposable') {
		parts.push('contrast(1.08) saturate(1.12) sepia(22%) hue-rotate(-6deg) brightness(0.98)');
	} else if (filter === 'leica') {
		parts.push('grayscale(100%) contrast(1.32) brightness(0.98)');
	} else if (filter === 'chrome') {
		parts.push('contrast(1.22) saturate(0.82) hue-rotate(8deg) brightness(1.06)');
	} else if (filter === 'grayscale') {
		parts.push('grayscale(100%)');
	} else if (filter === 'sepia') {
		parts.push('sepia(85%)');
	} else if (filter === 'vintage') {
		parts.push('sepia(35%) contrast(1.08) saturate(1.15) brightness(0.96)');
	} else if (filter === 'cool') {
		parts.push('hue-rotate(15deg) saturate(1.15) brightness(1.03)');
	}
	if (hdrEnabled) {
		parts.push('contrast(1.12) saturate(1.18)');
	}
	return parts.join(' ') || 'none';
}

export function applyCanvasFilter(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	filter: FilterType,
	hdrEnabled = false
) {
	const imageData = ctx.getImageData(0, 0, width, height);
	const data = imageData.data;

	for (let i = 0; i < data.length; i += 4) {
		// Indices stay in bounds by loop construction (i+2 <= length-2);
		// fallbacks only satisfy the type checker, never trigger.
		let r = data[i] ?? 0;
		let g = data[i + 1] ?? 0;
		let b = data[i + 2] ?? 0;

		if (filter === 'ccd') {
			// Early-2000s CCD warm highlight bloom + subtle digital grain
			const grain = ((i * 2654435761) & 15) - 7;
			r = Math.min(255, Math.max(0, r * 1.09 + 6 + grain));
			g = Math.min(255, Math.max(0, g * 1.04 + 2 + grain));
			b = Math.min(255, Math.max(0, b * 0.94 + grain));
		} else if (filter === 'disposable') {
			// 35mm disposable film green-shadow lift + warm mids
			const grain = ((i * 1597334677) & 15) - 8;
			r = Math.min(255, Math.max(0, r * 1.05 + 4 + grain));
			g = Math.min(255, Math.max(0, g * 1.06 + 6 + grain));
			b = Math.min(255, Math.max(0, b * 0.92 + 4 + grain));
		} else if (filter === 'leica') {
			const luma = 0.299 * r + 0.587 * g + 0.114 * b;
			const contrasted = Math.min(255, Math.max(0, (luma - 128) * 1.32 + 128));
			r = g = b = contrasted;
		} else if (filter === 'chrome') {
			const luma = 0.299 * r + 0.587 * g + 0.114 * b;
			r = Math.min(255, Math.max(0, (luma + (r - luma) * 0.8 - 128) * 1.2 + 132));
			g = Math.min(255, Math.max(0, (luma + (g - luma) * 0.84 - 128) * 1.2 + 134));
			b = Math.min(255, Math.max(0, (luma + (b - luma) * 0.92 - 128) * 1.2 + 140));
		} else if (filter === 'grayscale') {
			const avg = (r + g + b) / 3;
			r = g = b = avg;
		} else if (filter === 'sepia') {
			const nr = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
			const ng = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
			const nb = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
			r = nr;
			g = ng;
			b = nb;
		} else if (filter === 'vintage') {
			r = Math.min(255, r * 1.15);
			b = Math.min(255, b * 0.85);
		} else if (filter === 'cool') {
			b = Math.min(255, b * 1.18);
		}

		if (hdrEnabled) {
			// Subtle dynamic contrast + saturation lift for HDR captures.
			const contrast = 1.12;
			r = Math.min(255, Math.max(0, (r - 128) * contrast + 128));
			g = Math.min(255, Math.max(0, (g - 128) * contrast + 128));
			b = Math.min(255, Math.max(0, (b - 128) * contrast + 128));
			const luma = 0.299 * r + 0.587 * g + 0.114 * b;
			const sat = 1.16;
			r = Math.min(255, Math.max(0, luma + (r - luma) * sat));
			g = Math.min(255, Math.max(0, luma + (g - luma) * sat));
			b = Math.min(255, Math.max(0, luma + (b - luma) * sat));
		}

		data[i] = r;
		data[i + 1] = g;
		data[i + 2] = b;
	}

	ctx.putImageData(imageData, 0, 0);

	// Soft natural lens vignette for film / monochrome presets
	if (filter === 'disposable' || filter === 'leica' || filter === 'ccd') {
		const vignette = ctx.createRadialGradient(
			width / 2,
			height / 2,
			Math.min(width, height) * 0.34,
			width / 2,
			height / 2,
			Math.max(width, height) * 0.72
		);
		vignette.addColorStop(0, 'rgba(0,0,0,0)');
		vignette.addColorStop(1, filter === 'leica' ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.26)');
		ctx.fillStyle = vignette;
		ctx.fillRect(0, 0, width, height);
	}
}

/** Bake optional digicam date stamp, 4K viewfinder reticle, or instant film border onto capture. */
export function applyCameraOverlay(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
	overlay: CameraOverlayType,
	filter: FilterType
): void {
	const shouldStampDate =
		overlay === 'date' || (overlay === 'none' && (filter === 'ccd' || filter === 'disposable'));

	if (shouldStampDate) {
		const fontSize = Math.max(16, Math.round(Math.min(width, height) * 0.044));
		ctx.save();
		ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
		ctx.textAlign = 'right';
		ctx.textBaseline = 'bottom';
		ctx.shadowColor = 'rgba(255, 115, 0, 0.78)';
		ctx.shadowBlur = 10;
		ctx.fillStyle = '#ff9f1c';
		ctx.fillText(
			formatDigicamDate(),
			width - Math.round(width * 0.045),
			height - Math.round(height * 0.04)
		);
		ctx.restore();
		return;
	}

	if (overlay === 'viewfinder') {
		const pad = Math.round(Math.min(width, height) * 0.055);
		const arm = Math.round(Math.min(width, height) * 0.065);
		ctx.save();
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
		ctx.lineWidth = Math.max(2, Math.round(width * 0.0035));
		// Corner brackets
		const corners: [number, number, number, number][] = [
			[pad, pad, 1, 1],
			[width - pad, pad, -1, 1],
			[pad, height - pad, 1, -1],
			[width - pad, height - pad, -1, -1],
		];
		for (const [cx, cy, dx, dy] of corners) {
			ctx.beginPath();
			ctx.moveTo(cx + dx * arm, cy);
			ctx.lineTo(cx, cy);
			ctx.lineTo(cx, cy + dy * arm);
			ctx.stroke();
		}
		// Subtle center focus cross
		const midX = width / 2;
		const midY = height / 2;
		ctx.strokeStyle = 'rgba(255, 214, 10, 0.75)';
		ctx.beginPath();
		ctx.moveTo(midX - 10, midY);
		ctx.lineTo(midX + 10, midY);
		ctx.moveTo(midX, midY - 10);
		ctx.lineTo(midX, midY + 10);
		ctx.stroke();

		const hudSize = Math.max(12, Math.round(width * 0.022));
		ctx.font = `600 ${hudSize}px ui-monospace, SFMono-Regular, monospace`;
		ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
		ctx.textAlign = 'left';
		ctx.fillText('RAW · 4K 60', pad + 10, pad + hudSize + 6);
		ctx.textAlign = 'right';
		ctx.fillText('iLmi OS CAM', width - pad - 10, height - pad - 10);
		ctx.restore();
		return;
	}

	if (overlay === 'polaroid') {
		const side = Math.round(width * 0.05);
		const bottom = Math.round(height * 0.14);
		ctx.save();
		ctx.fillStyle = '#f8f7f3';
		ctx.fillRect(0, 0, width, side);
		ctx.fillRect(0, 0, side, height);
		ctx.fillRect(width - side, 0, side, height);
		ctx.fillRect(0, height - bottom, width, bottom);

		ctx.strokeStyle = 'rgba(0,0,0,0.08)';
		ctx.lineWidth = 2;
		ctx.strokeRect(side, side, width - side * 2, height - side - bottom);

		const capSize = Math.max(14, Math.round(width * 0.03));
		ctx.fillStyle = '#27272a';
		ctx.font = `600 ${capSize}px system-ui, -apple-system, sans-serif`;
		ctx.textAlign = 'left';
		ctx.textBaseline = 'middle';
		ctx.fillText('iLmi Instant', side, height - bottom / 2);
		ctx.fillStyle = '#71717a';
		ctx.font = `500 ${Math.round(capSize * 0.82)}px ui-monospace, SFMono-Regular, monospace`;
		ctx.textAlign = 'right';
		ctx.fillText(formatDigicamDate(), width - side, height - bottom / 2);
		ctx.restore();
	}
}

export function getVideoStyle(
	mode: CameraMode,
	rotation: number,
	filter: FilterType = 'none',
	zoom: ZoomLevel = 1,
	hdrEnabled = false
): React.CSSProperties {
	const visualScale = zoom === 0.5 ? 0.88 : zoom;
	const style: React.CSSProperties = {
		transform: `rotate(${rotation}deg) scale(${visualScale})`,
		filter: getCssFilter(filter, hdrEnabled),
		objectFit: zoom === 0.5 ? 'contain' : 'cover',
		width: '100%',
		height: '100%',
	};

	if (mode === 'PANO') {
		style.objectFit = 'contain';
		style.width = '100%';
		style.height = '40%';
	}

	return style;
}
