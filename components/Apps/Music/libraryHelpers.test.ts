import { describe, expect, it } from 'vitest';
import { DEFAULT_LIBRARY_TRACKS, type DemoTrack } from './library';
import { buildPinnedItems, groupTracksByAlbum, groupTracksByArtist } from './libraryHelpers';

function makeTrack(
	overrides: Partial<DemoTrack> & { id: string; title: string; artist: string }
): DemoTrack {
	return {
		album: 'Default Album',
		durationSec: 180,
		seed: 1,
		hue: ['#111111', '#222222'],
		...overrides,
	};
}

describe('Music libraryHelpers', () => {
	it('groups curated library tracks into albums and artists without losing tracks', () => {
		const albums = groupTracksByAlbum(DEFAULT_LIBRARY_TRACKS);
		expect(albums.length).toBe(4);
		const totalAlbumTracks = albums.reduce((sum, a) => sum + a.tracks.length, 0);
		expect(totalAlbumTracks).toBe(DEFAULT_LIBRARY_TRACKS.length);

		const artists = groupTracksByArtist(DEFAULT_LIBRARY_TRACKS);
		expect(artists.length).toBe(1);
		expect(artists[0]?.artist).toBe('One Direction');
		expect(artists[0]?.tracks.length).toBe(DEFAULT_LIBRARY_TRACKS.length);
	});

	it('builds up to 6 pinned cards with a circular artist card in slot 3', () => {
		const pins = buildPinnedItems(DEFAULT_LIBRARY_TRACKS);
		expect(pins.length).toBe(6);
		expect(pins[0]?.shape).toBe('rounded');
		expect(pins[1]?.shape).toBe('rounded');
		expect(pins[2]?.kind).toBe('artist');
		expect(pins[2]?.shape).toBe('circle');
		expect(pins[2]?.title).toBe('One Direction');
	});

	it('handles an empty track list safely', () => {
		expect(groupTracksByAlbum([])).toEqual([]);
		expect(groupTracksByArtist([])).toEqual([]);
		expect(buildPinnedItems([])).toEqual([]);
	});

	it('groups multiple artists, falls back to Singles, and backfills missing artwork', () => {
		const tracks: DemoTrack[] = [
			makeTrack({ id: 't1', title: 'Track 1', artist: 'Tulus', album: '   ' }),
			makeTrack({
				id: 't2',
				title: 'Track 2',
				artist: 'Tulus',
				album: '',
				artworkUrl: 'https://example.com/tulus.jpg',
			}),
			makeTrack({
				id: 't3',
				title: 'Track 3',
				artist: 'Hindia',
				album: 'Menari Dengan Bayangan (Deluxe Edition)',
				artworkUrl: 'https://example.com/hindia.jpg',
			}),
		];

		const albums = groupTracksByAlbum(tracks);
		expect(albums).toHaveLength(2);
		expect(albums[0]?.album).toBe('Singles');
		expect(albums[0]?.artworkUrl).toBe('https://example.com/tulus.jpg');
		expect(albums[1]?.album).toBe('Menari Dengan Bayangan (Deluxe Edition)');

		const artists = groupTracksByArtist(tracks);
		expect(artists).toHaveLength(2);
		expect(artists[0]?.artist).toBe('Tulus');
		expect(artists[0]?.artworkUrl).toBe('https://example.com/tulus.jpg');
		expect(artists[1]?.artist).toBe('Hindia');
	});

	it('strips Deluxe/Ultimate suffixes, uses singular song label, and handles fewer than 6 pins', () => {
		const solo: DemoTrack[] = [
			makeTrack({
				id: 's1',
				title: 'Solo Track',
				artist: 'Coldplay',
				album: 'Parachutes (Deluxe Edition)',
			}),
		];

		const pins = buildPinnedItems(solo);
		expect(pins.length).toBeLessThan(6);
		expect(pins[0]?.kind).toBe('album');
		expect(pins[0]?.title).toBe('Parachutes');
		const artistPin = pins.find(p => p.kind === 'artist');
		expect(artistPin?.subtitle).toBe('1 song');

		const duo: DemoTrack[] = [
			...solo,
			makeTrack({
				id: 's2',
				title: 'Second Track',
				artist: 'Coldplay',
				album: 'Rush of Blood (The Ultimate Mix)',
			}),
		];
		const duoPins = buildPinnedItems(duo);
		expect(duoPins.find(p => p.title === 'Rush of Blood')).toBeDefined();
		expect(duoPins.find(p => p.kind === 'artist')?.subtitle).toBe('2 songs');
	});
});
