import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SAVED_TRACKS_KEY, type DemoTrack } from '../components/Apps/Music/library';
import { installMemoryStorage } from '../utils/testStorage';

const playTrackMock = vi.fn();
const stopPlaybackMock = vi.fn();

vi.mock('../components/Apps/Music/audioEngine', () => ({
	playTrack: (...args: unknown[]) => playTrackMock(...args),
	stopPlayback: (...args: unknown[]) => stopPlaybackMock(...args),
}));

import { useNowPlayingStore } from './nowPlaying';

const SAVED_FIXTURES: DemoTrack[] = [
	{
		id: 'itunes-1',
		title: 'Hati-Hati di Jalan',
		artist: 'Tulus',
		album: 'Manusia',
		durationSec: 30,
		seed: 1,
		hue: ['#fa2d48', '#ff6482'],
		audioUrl: 'https://audio-ssl.itunes.apple.com/preview-1.m4a',
		source: 'itunes',
	},
	{
		id: 'itunes-2',
		title: 'Evaluasi',
		artist: 'Hindia',
		album: 'Menari dengan Bayangan',
		durationSec: 30,
		seed: 2,
		hue: ['#5e5ce6', '#0a84ff'],
		audioUrl: 'https://audio-ssl.itunes.apple.com/preview-2.m4a',
		source: 'itunes',
	},
];

describe('nowPlaying store', () => {
	let restoreStorage: (() => void) | null = null;

	beforeEach(() => {
		playTrackMock.mockReset();
		stopPlaybackMock.mockReset();
		({ restore: restoreStorage } = installMemoryStorage({
			initial: { [SAVED_TRACKS_KEY]: JSON.stringify(SAVED_FIXTURES) },
		}));
		useNowPlayingStore.setState({
			currentTrack: null,
			isPlaying: false,
			position: 0,
			duration: 0,
			playerMounted: false,
		});
	});

	afterEach(() => {
		restoreStorage?.();
		restoreStorage = null;
	});

	it('ignores superseded playTrack resolutions so stale durations never overwrite active track', async () => {
		let resolveFirst: ((dur: number) => void) | undefined;
		let resolveSecond: ((dur: number) => void) | undefined;

		playTrackMock
			.mockImplementationOnce(
				() =>
					new Promise<number>(resolve => {
						resolveFirst = resolve;
					})
			)
			.mockImplementationOnce(
				() =>
					new Promise<number>(resolve => {
						resolveSecond = resolve;
					})
			);

		useNowPlayingStore.getState().dispatchControl('toggle');
		useNowPlayingStore.getState().dispatchControl('next');

		resolveSecond?.(240);
		await Promise.resolve();
		expect(useNowPlayingStore.getState().duration).toBe(240);

		resolveFirst?.(999);
		await Promise.resolve();
		expect(useNowPlayingStore.getState().duration).toBe(240);
	});

	it('sets isPlaying to false cleanly when playTrack rejects', async () => {
		playTrackMock.mockRejectedValueOnce(new Error('Audio decode failed'));

		useNowPlayingStore.getState().dispatchControl('toggle');
		expect(useNowPlayingStore.getState().isPlaying).toBe(true);

		await Promise.resolve();
		await Promise.resolve();
		expect(useNowPlayingStore.getState().isPlaying).toBe(false);
	});
});
