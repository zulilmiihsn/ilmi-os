import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { triggerHaptic } from '../../../utils/haptic';
import { useNowPlayingStore, type MusicControlAction } from '../../../stores/nowPlaying';
import {
	DEMO_TRACKS,
	buildQueue,
	createCatalogCache,
	loadLikedResult,
	nextIndex,
	parseItunesResults,
	partitionLocalBlobUrls,
	prevIndex,
	saveLiked,
	toggleLiked,
	type DemoTrack,
	type RepeatMode,
} from './library';

// Shared across window reopens in the same session to avoid burning iTunes rate limits.
const appleMusicSearchCache = createCatalogCache();
// Track session local blob URLs across window close/reopen so active background tracks
// stay playable while superseded ones are still cleanly revoked.
const trackedLocalBlobUrls = new Set<string>();
import { getEnginePosition, playTrack, setEngineVolume, stopPlayback } from './audioEngine';

export function useMusicPlayer() {
	const [libraryTracks, setLibraryTracks] = useState<DemoTrack[]>(() => DEMO_TRACKS);
	const [catalogTracks, setCatalogTracks] = useState<DemoTrack[]>([]);
	const [catalogLoading, setCatalogLoading] = useState(false);
	const [catalogError, setCatalogError] = useState<string | null>(null);
	const [queue, setQueue] = useState<string[]>([]);
	const [qi, setQi] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);
	const [shuffle, setShuffle] = useState(false);
	const [repeat, setRepeat] = useState<RepeatMode>('off');
	const [volume, setVolume] = useState(0.8);
	const [position, setPosition] = useState(0);
	const [duration, setDuration] = useState(0);
	const [liked, setLiked] = useState<string[]>([]);
	const [fullPlayer, setFullPlayer] = useState(false);
	const [searchQuery, setSearchQuery] = useState('');
	const [persistError, setPersistError] = useState(false);
	const [likedCorrupted, setLikedCorrupted] = useState(false);

	const allTracks = useMemo(() => {
		const map = new Map<string, DemoTrack>();
		for (const t of libraryTracks) map.set(t.id, t);
		for (const t of catalogTracks) {
			if (!map.has(t.id)) map.set(t.id, t);
		}
		return Array.from(map.values());
	}, [libraryTracks, catalogTracks]);

	const allTracksRef = useRef(allTracks);
	allTracksRef.current = allTracks;
	const activePoolRef = useRef<DemoTrack[]>(DEMO_TRACKS);
	const mountedRef = useRef(true);
	const likedCorruptedRef = useRef(false);
	const playToken = useRef(0);
	const searchSeq = useRef(0);
	const stateRef = useRef({ queue, qi, repeat });
	stateRef.current = { queue, qi, repeat };
	const advanceRef = useRef(() => {});
	advanceRef.current = () => {
		if (!mountedRef.current) {
			const store = useNowPlayingStore.getState();
			stopPlayback();
			store.syncFromPlayer({
				currentTrack: store.currentTrack,
				isPlaying: false,
				position: 0,
				duration: store.duration,
			});
			return;
		}
		const s = stateRef.current;
		const next = nextIndex(s.queue, s.qi, s.repeat);
		if (next === null) {
			stopPlayback();
			setIsPlaying(false);
			setPosition(0);
		} else {
			void playAt(next);
		}
	};

	useEffect(() => {
		mountedRef.current = true;
		const loaded = loadLikedResult();
		setLiked(loaded.liked);
		if (loaded.status === 'invalid') {
			likedCorruptedRef.current = true;
			setLikedCorrupted(true);
		}
		const store = useNowPlayingStore.getState();
		store.setPlayerMounted(true);
		// Resume display state if a track is already playing in the background
		if (store.currentTrack) {
			const existing = store.currentTrack;
			setLibraryTracks(prev => (prev.some(t => t.id === existing.id) ? prev : [existing, ...prev]));
			setQueue([existing.id]);
			setQi(0);
			setIsPlaying(store.isPlaying);
			setDuration(store.duration || existing.durationSec);
			setPosition(getEnginePosition());
		}
		return () => {
			mountedRef.current = false;
			// Keep audio playing in the background like real iOS so Dynamic Island & Control Center stay live!
			const latestStore = useNowPlayingStore.getState();
			latestStore.setPlayerMounted(false);
			// Only revoke blob URLs that are no longer referenced by the background player.
			const { toRevoke } = partitionLocalBlobUrls(trackedLocalBlobUrls, [
				latestStore.currentTrack?.audioUrl,
			]);
			for (const url of toRevoke) {
				URL.revokeObjectURL(url);
				trackedLocalBlobUrls.delete(url);
			}
		};
	}, []);

	useEffect(() => {
		if (!isPlaying) return;
		const timer = setInterval(() => setPosition(getEnginePosition()), 500);
		return () => clearInterval(timer);
	}, [isPlaying]);

	const playAt = async (index: number, list?: string[], offset = 0) => {
		const q = list ?? stateRef.current.queue;
		const track = allTracksRef.current.find(t => t.id === q[index]);
		if (!track) return;
		const token = ++playToken.current;
		try {
			const realDuration = await playTrack(track, offset, () => advanceRef.current());
			if (token !== playToken.current || !mountedRef.current) return;
			setQueue(q);
			setQi(index);
			setDuration(realDuration);
			setPosition(offset);
			setIsPlaying(true);
		} catch {
			if (token !== playToken.current || !mountedRef.current) return;
			setQueue(q);
			setQi(index);
			setDuration(track.durationSec);
			setPosition(offset);
			setIsPlaying(false);
		}
	};

	const togglePlay = () => {
		if (queue.length === 0) return;
		triggerHaptic('light');
		if (isPlaying) {
			setPosition(getEnginePosition());
			stopPlayback();
			playToken.current++;
			setIsPlaying(false);
		} else {
			void playAt(qi, queue, position);
		}
	};

	const playNext = () => {
		triggerHaptic('light');
		const next = nextIndex(queue, qi, repeat);
		if (next === null) {
			stopPlayback();
			setIsPlaying(false);
			setPosition(0);
		} else {
			void playAt(next);
		}
	};

	const playPrev = () => {
		triggerHaptic('light');
		const prev = prevIndex(queue, qi, position, repeat);
		if (prev === 'restart') void playAt(qi, queue, 0);
		else void playAt(prev);
	};

	const playTrackId = (id: string, pool?: DemoTrack[]) => {
		triggerHaptic('light');
		const sourcePool = pool && pool.length > 0 ? pool : allTracksRef.current;
		activePoolRef.current = sourcePool;
		const q = buildQueue(sourcePool, id, shuffle);
		void playAt(0, q, 0);
	};

	const toggleShuffle = () => {
		triggerHaptic('light');
		const on = !shuffle;
		setShuffle(on);
		if (queue.length > 0) {
			const currentId = queue[qi] ?? queue[0] ?? '';
			const pool = activePoolRef.current.length > 0 ? activePoolRef.current : allTracksRef.current;
			const q = buildQueue(pool, currentId, on);
			setQueue(q);
			setQi(0);
		}
	};

	const cycleRepeat = () => {
		triggerHaptic('light');
		setRepeat(prev => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
	};

	const toggleLike = (id: string) => {
		triggerHaptic('light');
		if (likedCorruptedRef.current) {
			setPersistError(true);
			return;
		}
		const next = toggleLiked(liked, id);
		if (!saveLiked(next)) {
			setPersistError(true);
			return;
		}
		setPersistError(false);
		setLiked(next);
	};

	const seek = (value: number) => {
		setPosition(value);
		if (isPlaying) void playAt(qi, queue, value);
	};

	const changeVolume = (value: number) => {
		setVolume(value);
		setEngineVolume(value);
	};

	const importLocalFiles = useCallback((files: FileList | null) => {
		if (!files || files.length === 0) return;
		const added: DemoTrack[] = [];
		for (const file of Array.from(files)) {
			if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(file.name)) {
				continue;
			}
			const objectUrl = URL.createObjectURL(file);
			trackedLocalBlobUrls.add(objectUrl);
			const cleanTitle =
				file.name
					.replace(/\.[^/.]+$/, '')
					.replace(/[_-]+/g, ' ')
					.trim() || 'Audio';
			added.push({
				id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
				title: cleanTitle,
				artist: 'Local File',
				album: 'My Device',
				durationSec: 180,
				seed: cleanTitle.length * 13,
				hue: ['#fa2d48', '#ff6482'],
				audioUrl: objectUrl,
				source: 'local',
			});
		}
		if (added.length > 0) {
			setLibraryTracks(prev => [...added, ...prev]);
		}
	}, []);

	const searchAppleMusic = useCallback(async (rawTerm: string) => {
		const term = rawTerm.trim();
		if (!term) {
			setCatalogTracks([]);
			setCatalogError(null);
			return;
		}
		const seq = ++searchSeq.current;
		const cached = appleMusicSearchCache.get(term);
		if (cached !== null) {
			setCatalogLoading(false);
			setCatalogTracks(cached);
			setCatalogError(cached.length === 0 ? `No Apple Music songs found for "${term}".` : null);
			return;
		}

		setCatalogLoading(true);
		setCatalogError(null);
		try {
			const res = await fetch(
				`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=12`
			);
			if (res.status === 429 || res.status === 403) {
				if (seq !== searchSeq.current) return;
				setCatalogError(
					'Apple Music search limit reached — try again in a minute, or use offline library.'
				);
				return;
			}
			if (!res.ok) throw new Error('Catalog unavailable');
			const json: unknown = await res.json();
			if (seq !== searchSeq.current) return;
			const parsed = parseItunesResults(json);
			appleMusicSearchCache.set(term, parsed);
			setCatalogTracks(parsed);
			if (parsed.length === 0) setCatalogError(`No Apple Music songs found for "${term}".`);
		} catch {
			if (seq !== searchSeq.current) return;
			setCatalogError('Could not reach Apple Music catalog. Offline library is still available.');
		} finally {
			if (seq === searchSeq.current) setCatalogLoading(false);
		}
	}, []);

	const updateSearchQuery = useCallback((value: string) => {
		setSearchQuery(value);
		if (!value.trim()) {
			searchSeq.current++;
			setCatalogLoading(false);
			setCatalogTracks([]);
			setCatalogError(null);
		}
	}, []);

	// Auto-search iTunes catalog after a brief 450ms debounce (protected by 15m LRU cache)
	useEffect(() => {
		const term = searchQuery.trim();
		if (term.length < 2) return;
		if (appleMusicSearchCache.get(term) !== null) {
			void searchAppleMusic(term);
			return;
		}
		const timer = setTimeout(() => {
			void searchAppleMusic(term);
		}, 450);
		return () => clearTimeout(timer);
	}, [searchQuery, searchAppleMusic]);

	const currentId = queue[qi] ?? null;
	const current = allTracks.find(t => t.id === currentId) ?? null;

	useEffect(() => {
		if (!current) return;
		useNowPlayingStore.getState().syncFromPlayer({
			currentTrack: current,
			isPlaying,
			position,
			duration,
		});
	}, [current, isPlaying, position, duration]);

	const controlRef = useRef({ togglePlay, playNext, playPrev, playTrackId, queue, libraryTracks });
	controlRef.current = { togglePlay, playNext, playPrev, playTrackId, queue, libraryTracks };

	useEffect(() => {
		const onControl = (e: Event) => {
			const action = (e as CustomEvent<MusicControlAction>).detail;
			const c = controlRef.current;
			if (action === 'toggle') {
				if (c.queue.length === 0 && c.libraryTracks[0]) {
					c.playTrackId(c.libraryTracks[0].id, c.libraryTracks);
				} else {
					c.togglePlay();
				}
			} else if (action === 'next') {
				c.playNext();
			} else if (action === 'prev') {
				c.playPrev();
			}
		};
		window.addEventListener('ilmi:music-control', onControl);
		return () => window.removeEventListener('ilmi:music-control', onControl);
	}, []);
	const results = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return libraryTracks;
		return libraryTracks.filter(
			t => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
		);
	}, [searchQuery, libraryTracks]);

	return {
		libraryTracks,
		catalogTracks,
		catalogLoading,
		catalogError,
		isPlaying,
		shuffle,
		repeat,
		volume,
		position,
		duration,
		liked,
		fullPlayer,
		setFullPlayer,
		searchQuery,
		setSearchQuery: updateSearchQuery,
		persistError,
		likedCorrupted,
		current,
		results,
		togglePlay,
		playNext,
		playPrev,
		playTrackId,
		toggleShuffle,
		cycleRepeat,
		toggleLike,
		seek,
		changeVolume,
		importLocalFiles,
		searchAppleMusic,
	};
}
