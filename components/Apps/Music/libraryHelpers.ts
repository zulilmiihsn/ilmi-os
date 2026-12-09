import type { DemoTrack } from './library';

export interface AlbumGroup {
	id: string;
	album: string;
	artist: string;
	artworkUrl?: string;
	hue: [string, string];
	tracks: DemoTrack[];
}

export interface ArtistGroup {
	id: string;
	artist: string;
	artworkUrl?: string;
	hue: [string, string];
	tracks: DemoTrack[];
}

export interface PinnedLibraryItem {
	id: string;
	kind: 'track' | 'album' | 'artist';
	shape: 'rounded' | 'circle';
	title: string;
	subtitle: string;
	artworkUrl?: string;
	hue: [string, string];
	/** Primary track to play when tapped. */
	track: DemoTrack;
	/** Playback pool for this pinned card. */
	tracks: DemoTrack[];
}

/** Group tracks into distinct albums preserving library order. */
export function groupTracksByAlbum(tracks: readonly DemoTrack[]): AlbumGroup[] {
	const map = new Map<string, AlbumGroup>();
	for (const track of tracks) {
		const albumName = track.album?.trim() || 'Singles';
		const key = `${albumName.toLowerCase()}::${track.artist.toLowerCase()}`;
		const existing = map.get(key);
		if (existing) {
			existing.tracks.push(track);
			if (!existing.artworkUrl && track.artworkUrl) {
				existing.artworkUrl = track.artworkUrl;
			}
		} else {
			map.set(key, {
				id: `album-${key}`,
				album: albumName,
				artist: track.artist,
				artworkUrl: track.artworkUrl,
				hue: track.hue,
				tracks: [track],
			});
		}
	}
	return Array.from(map.values());
}

/** Group tracks into distinct artists preserving library order. */
export function groupTracksByArtist(tracks: readonly DemoTrack[]): ArtistGroup[] {
	const map = new Map<string, ArtistGroup>();
	for (const track of tracks) {
		const key = track.artist.trim().toLowerCase();
		const existing = map.get(key);
		if (existing) {
			existing.tracks.push(track);
			if (!existing.artworkUrl && track.artworkUrl) {
				existing.artworkUrl = track.artworkUrl;
			}
		} else {
			map.set(key, {
				id: `artist-${key}`,
				artist: track.artist,
				artworkUrl: track.artworkUrl,
				hue: track.hue,
				tracks: [track],
			});
		}
	}
	return Array.from(map.values());
}

/**
 * Build up to 6 Pinned Library cards (3x2 grid) with a circular
 * Artist pin placed in slot #3 (top-right) when tracks are available.
 */
export function buildPinnedItems(tracks: readonly DemoTrack[]): PinnedLibraryItem[] {
	if (tracks.length === 0) return [];
	const artists = groupTracksByArtist(tracks);
	const albums = groupTracksByAlbum(tracks);
	const items: PinnedLibraryItem[] = [];
	const usedTrackIds = new Set<string>();

	const pushAlbum = (album: AlbumGroup) => {
		const first = album.tracks[0];
		if (!first) return;
		usedTrackIds.add(first.id);
		items.push({
			id: `pin-${album.id}`,
			kind: 'album',
			shape: 'rounded',
			title: album.album.replace(/\s*\((?:The Ultimate|Deluxe)[^)]*\)/i, ''),
			subtitle: album.artist,
			artworkUrl: album.artworkUrl,
			hue: album.hue,
			track: first,
			tracks: album.tracks,
		});
	};

	const pushTrack = (track: DemoTrack) => {
		usedTrackIds.add(track.id);
		items.push({
			id: `pin-track-${track.id}`,
			kind: 'track',
			shape: 'rounded',
			title: track.title,
			subtitle: track.artist,
			artworkUrl: track.artworkUrl,
			hue: track.hue,
			track,
			tracks: [...tracks],
		});
	};

	// Slots 1 & 2: top albums
	if (albums[0]) pushAlbum(albums[0]);
	if (albums[1]) pushAlbum(albums[1]);

	// Slot 3 (top-right): circular Artist pin for the mobile Library grid
	const leadArtist = artists[0];
	if (leadArtist && leadArtist.tracks[0]) {
		items.push({
			id: `pin-${leadArtist.id}`,
			kind: 'artist',
			shape: 'circle',
			title: leadArtist.artist,
			subtitle: `${leadArtist.tracks.length} ${leadArtist.tracks.length === 1 ? 'song' : 'songs'}`,
			artworkUrl: leadArtist.artworkUrl,
			hue: leadArtist.hue,
			track: leadArtist.tracks[0],
			tracks: leadArtist.tracks,
		});
	}

	// Remaining slots up to 6: remaining albums, then remaining tracks
	for (let i = 2; i < albums.length && items.length < 6; i += 1) {
		const album = albums[i];
		if (album) pushAlbum(album);
	}
	for (const track of tracks) {
		if (items.length >= 6) break;
		if (!usedTrackIds.has(track.id)) {
			pushTrack(track);
		}
	}

	return items.slice(0, 6);
}
