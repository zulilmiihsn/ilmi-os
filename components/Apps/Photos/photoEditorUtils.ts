import { MAX_SHARED_PHOTO_DATA_CHARS } from '../../../utils/ilmiCloud/protocol';

export type PhotoEditPreset = 'original' | 'vivid' | 'noir' | 'warm' | 'cool';

export interface PhotoEditState {
	brightness: number; // 50..150
	contrast: number; // 50..150
	saturate: number; // 0..200
	rotation: number; // 0 | 90 | 180 | 270
	preset: PhotoEditPreset;
}

export const DEFAULT_PHOTO_EDIT: PhotoEditState = {
	brightness: 100,
	contrast: 100,
	saturate: 100,
	rotation: 0,
	preset: 'original',
};

export const PHOTO_EDIT_PRESETS: Record<
	PhotoEditPreset,
	{ label: string; brightness: number; contrast: number; saturate: number; extra: string }
> = {
	original: { label: 'Original', brightness: 100, contrast: 100, saturate: 100, extra: '' },
	vivid: { label: 'Vivid', brightness: 106, contrast: 114, saturate: 135, extra: '' },
	noir: { label: 'Noir', brightness: 102, contrast: 125, saturate: 0, extra: 'grayscale(100%)' },
	warm: { label: 'Warm', brightness: 104, contrast: 105, saturate: 118, extra: 'sepia(24%)' },
	cool: { label: 'Cool', brightness: 100, contrast: 108, saturate: 95, extra: 'hue-rotate(14deg)' },
};

/** Build a deterministic CSS/Canvas filter string from editor controls. Pure & testable. */
export function buildEditorCssFilter(state: PhotoEditState): string {
	const b = Math.max(50, Math.min(150, Math.round(state.brightness)));
	const c = Math.max(50, Math.min(150, Math.round(state.contrast)));
	const s = Math.max(0, Math.min(200, Math.round(state.saturate)));
	const extra = PHOTO_EDIT_PRESETS[state.preset]?.extra ?? '';
	const parts = [`brightness(${b}%)`, `contrast(${c}%)`, `saturate(${s}%)`];
	if (extra) parts.push(extra);
	return parts.join(' ');
}

export function hasPhotoEdits(state: PhotoEditState): boolean {
	return (
		state.brightness !== 100 ||
		state.contrast !== 100 ||
		state.saturate !== 100 ||
		state.rotation % 360 !== 0 ||
		state.preset !== 'original'
	);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const img = new window.Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error('Could not decode photo for processing.'));
		img.src = src;
	});
}

/** Render an edited (filtered + rotated) photo into a compressed JPEG/WebP data URL. */
export async function renderEditedPhotoDataUrl(
	sourceUrl: string,
	state: PhotoEditState,
	maxDim = 1280
): Promise<string> {
	const img = await loadImageElement(sourceUrl);
	const rawW = img.naturalWidth || img.width;
	const rawH = img.naturalHeight || img.height;
	if (rawW <= 0 || rawH <= 0) throw new Error('Invalid image dimensions.');

	const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
	const drawW = Math.max(1, Math.round(rawW * scale));
	const drawH = Math.max(1, Math.round(rawH * scale));
	const quarterTurns = (((Math.round(state.rotation / 90) % 4) + 4) % 4);
	const swap = quarterTurns % 2 === 1;

	const canvas = document.createElement('canvas');
	canvas.width = swap ? drawH : drawW;
	canvas.height = swap ? drawW : drawH;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas 2D context unavailable.');

	ctx.save();
	ctx.filter = buildEditorCssFilter(state);
	ctx.translate(canvas.width / 2, canvas.height / 2);
	ctx.rotate((quarterTurns * Math.PI) / 2);
	ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
	ctx.restore();

	return canvas.toDataURL('image/jpeg', 0.86);
}

/** Compress any photo into a lightweight raster data URL guaranteed under Supabase Wall limits. */
export async function compressPhotoForWall(sourceUrl: string): Promise<string> {
	const img = await loadImageElement(sourceUrl);
	const rawW = img.naturalWidth || img.width;
	const rawH = img.naturalHeight || img.height;
	if (rawW <= 0 || rawH <= 0) throw new Error('Invalid image dimensions.');

	const attempts: { maxDim: number; quality: number }[] = [
		{ maxDim: 720, quality: 0.78 },
		{ maxDim: 560, quality: 0.7 },
		{ maxDim: 440, quality: 0.62 },
	];

	for (const { maxDim, quality } of attempts) {
		const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
		const w = Math.max(1, Math.round(rawW * scale));
		const h = Math.max(1, Math.round(rawH * scale));
		const canvas = document.createElement('canvas');
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('Canvas 2D context unavailable.');
		ctx.drawImage(img, 0, 0, w, h);

		const webp = canvas.toDataURL('image/webp', quality);
		const candidate = webp.startsWith('data:image/webp')
			? webp
			: canvas.toDataURL('image/jpeg', quality);
		if (candidate.length <= MAX_SHARED_PHOTO_DATA_CHARS) {
			return candidate;
		}
	}

	throw new Error('Photo is too large to share even after compression.');
}
