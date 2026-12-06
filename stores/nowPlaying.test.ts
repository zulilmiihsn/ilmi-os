import { describe, it, expect, beforeEach, vi } from 'vitest';

const playTrackMock = vi.fn();
const stopPlaybackMock = vi.fn();

vi.mock('../components/Apps/Music/audioEngine', () => ({
	playTrack: (...args: unknown[]) => playTrackMock(...args),
	stopPlayback: (...args: unknown[]) => stopPlaybackMock(...args),
}));

import { useNowPlayingStore } from './nowPlaying';

describe('nowPlaying store', () => {
	beforeEach(() => {
		playTrackMock.mockReset();
		stopPlaybackMock.mockReset();
		useNowPlayingStore.setState({
			currentTrack: null,
			isPlaying: false,
			position: 0,
			duration: 0,
			playerMounted: false,
		});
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
