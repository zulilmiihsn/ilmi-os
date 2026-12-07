export type CameraMode = 'SLO-MO' | 'VIDEO' | 'PHOTO' | 'STRIP' | 'SQUARE' | 'PANO';
export type FilterType =
	| 'none'
	| 'ccd'
	| 'disposable'
	| 'leica'
	| 'chrome'
	| 'grayscale'
	| 'sepia'
	| 'vintage'
	| 'cool';
export type CameraOverlayType = 'none' | 'date' | 'viewfinder' | 'polaroid';
export type StripTheme = 'film' | 'receipt' | 'glass' | 'midnight' | 'polaroid2x2';
export type ZoomLevel = 0.5 | 1 | 2;

export const CAMERA_MODES: CameraMode[] = ['SLO-MO', 'VIDEO', 'PHOTO', 'STRIP', 'SQUARE', 'PANO'];
export const ZOOM_LEVELS: ZoomLevel[] = [0.5, 1, 2];
export const FILTER_TYPES: FilterType[] = [
	'none',
	'ccd',
	'disposable',
	'leica',
	'chrome',
	'grayscale',
	'sepia',
	'vintage',
	'cool',
];

export const FILTER_LABELS: Record<FilterType, string> = {
	none: 'Original',
	ccd: "CCD '04",
	disposable: '35mm',
	leica: 'Leica B&W',
	chrome: 'Chrome',
	grayscale: 'Noir',
	sepia: 'Warm',
	vintage: 'Vintage',
	cool: 'Cool',
};

export const CAMERA_OVERLAYS: { id: CameraOverlayType; label: string }[] = [
	{ id: 'none', label: 'Clean' },
	{ id: 'date', label: 'Date Stamp' },
	{ id: 'viewfinder', label: '4K HUD' },
	{ id: 'polaroid', label: 'Instant' },
];

export const STRIP_THEMES: { id: StripTheme; label: string }[] = [
	{ id: 'film', label: 'Classic Film' },
	{ id: 'receipt', label: 'Receipt' },
	{ id: 'glass', label: 'Liquid Glass' },
	{ id: 'midnight', label: 'Midnight' },
	{ id: 'polaroid2x2', label: '2x2 Grid' },
];
