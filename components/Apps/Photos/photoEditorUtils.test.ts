import { describe, expect, it } from 'vitest';
import {
	buildEditorCssFilter,
	DEFAULT_PHOTO_EDIT,
	hasPhotoEdits,
	PHOTO_EDIT_PRESETS,
} from './photoEditorUtils';

describe('photoEditorUtils', () => {
	it('builds clamped CSS filter strings with preset extras', () => {
		expect(buildEditorCssFilter(DEFAULT_PHOTO_EDIT)).toBe(
			'brightness(100%) contrast(100%) saturate(100%)'
		);
		expect(
			buildEditorCssFilter({
				brightness: 250,
				contrast: 10,
				saturate: -20,
				rotation: 90,
				preset: 'noir',
			})
		).toBe('brightness(150%) contrast(50%) saturate(0%) grayscale(100%)');
		expect(
			buildEditorCssFilter({ ...DEFAULT_PHOTO_EDIT, ...PHOTO_EDIT_PRESETS.warm, preset: 'warm' })
		).toContain('sepia(24%)');
	});

	it('detects whether any edits are active', () => {
		expect(hasPhotoEdits(DEFAULT_PHOTO_EDIT)).toBe(false);
		expect(hasPhotoEdits({ ...DEFAULT_PHOTO_EDIT, rotation: 360 })).toBe(false);
		expect(hasPhotoEdits({ ...DEFAULT_PHOTO_EDIT, rotation: 90 })).toBe(true);
		expect(hasPhotoEdits({ ...DEFAULT_PHOTO_EDIT, brightness: 112 })).toBe(true);
	});
});
