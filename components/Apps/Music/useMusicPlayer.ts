import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { triggerHaptic } from '@/utils/haptic';
import { useNowPlayingStore, type MusicControlAction } from '@/stores/nowPlaying';
import { useCloudStore } from '@/stores/cloud';
import {
	computeSyncedPosition,
	type SharePlaySession,
	type SharePlayTrack,
} from '@/utils/ilmiCloud/protocol';
import {
	DEFAULT_LIBRARY_TRACKS,
	buildQueue,
	createCatalogCache,
	loadLikedResult,
	loadSavedTracksResult,
	nextIndex,
	partitionLocalBlobUrls,
	prevIndex,
	resolveFavoriteTracks,
	saveLiked,
	saveSavedTracks,
	toggleLiked,
	type DemoTrack,
	type RepeatMode,
} from './library';
import { searchItunesCatalog } from './itunesSearch';
import { getEnginePosition, playTrack, setEngineVolume, stopPlayback } from './audioEngine';

// Shared across window reopens in the same session to avoid burning iTunes rate limits.
const appleMusicSearchCache = createCatalogCache();
// Track session local blob URLs across window close/reopen so active background tracks
// stay playable while superseded ones are still cleanly revoked.
const trackedLocalBlobUrls = new Set<string>();

export function useMusicPlayer() {
	const [localTracks, setLocalTracks] = useState<DemoTrack[]>([]);
	const [savedTracks, setSavedTracks] = useState<DemoTrack[]>([]);
	const [playingTrack, setPlayingTrack] = useState<DemoTrack | null>(null);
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
	const [sharePlayNotice, setSharePlayNotice] = useState<string | null>(null);

	const cloudHandle = useCloudStore(s => s.handle);
	const cloudConfigured = useCloudStore(s => s.configured);
	const sharePlayJoined = useCloudStore(s => s.sharePlayJoined);
	const sharePlaySession = useCloudStore(s => s.sharePlaySession);
	const joinSharePlayStore = useCloudStore(s => s.joinSharePlay);
	const leaveSharePlayStore = useCloudStore(s => s.leaveSharePlay);
	const publishSharePlay = useCloudStore(s => s.publishSharePlay);

	const applyingRemoteRef = useRef(false);
	const lastAppliedSessionTsRef = useRef(0);

	const broadcastTrackState = useCallback(
		(track: DemoTrack | undefined, playing: boolean, pos: number) => {
			if (applyingRemoteRef.current || !useCloudStore.getState().sharePlayJoined || !track) return;
			if (track.source === 'local') {
				setSharePlayNotice(
					'Local files play on this device only — pick a built-in or Apple Music song to sync.'
				);
				return;
			}
			setSharePlayNotice(null);
			const payload: SharePlayTrack = {
				id: track.id,
				title: track.title,
				artist: track.artist,
				durationSec: track.durationSec,
				seed: track.seed,
				hue: track.hue,
				album: track.album,
				audioUrl: track.audioUrl,
				artworkUrl: track.artworkUrl,
				source: track.source === 'itunes' ? 'itunes' : 'demo',
			};
			publishSharePlay(payload, playing, pos);
		},
		[publishSharePlay]
	);

	const libraryTracks = useMemo(() => {
		const map = new Map<string, DemoTrack>();
		for (const t of localTracks) map.set(t.id, t);
		for (const t of savedTracks) {
			if (!map.has(t.id)) map.set(t.id, t);
		}
		for (const t of DEFAULT_LIBRARY_TRACKS) {
			if (!map.has(t.id)) map.set(t.id, t);
		}
		return Array.from(map.values());
	}, [localTracks, savedTracks]);

	const favoriteTracks = useMemo(
		() =>
			resolveFavoriteTracks(liked, [
				savedTracks,
				DEFAULT_LIBRARY_TRACKS,
				localTracks,
				catalogTracks,
				playingTrack ? [playingTrack] : [],
			]),
		[liked, savedTracks, localTracks, catalogTracks, playingTrack]
	);

	const allTracks = useMemo(() => {
		const map = new Map<string, DemoTrack>();
		for (const t of libraryTracks) map.set(t.id, t);
		for (const t of catalogTracks) {
			if (!map.has(t.id)) map.set(t.id, t);
		}
		if (playingTrack && !map.has(playingTrack.id)) {
			map.set(playingTrack.id, playingTrack);
		}
		return Array.from(map.values());
	}, [libraryTracks, catalogTracks, playingTrack]);

	const allTracksRef = useRef(allTracks);
	allTracksRef.current = allTracks;
	const activePoolRef = useRef<DemoTrack[]>(DEFAULT_LIBRARY_TRACKS);
	const mountedRef = useRef(true);
	const likedCorruptedRef = useRef(false);
	const playToken = useRef(0);
	const searchSeq = useRef(0);
	const searchAbortRef = useRef<AbortController | null>(null);
	const inFlightTermRef = useRef<string | null>(null);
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
		const loadedSaved = loadSavedTracksResult();
		setLiked(loaded.liked);
		setSavedTracks(loadedSaved.tracks);
		if (loaded.status === 'invalid' || loadedSaved.status === 'invalid') {
			likedCorruptedRef.current = true;
			setLikedCorrupted(true);
		}
		const store = useNowPlayingStore.getState();
		store.setPlayerMounted(true);
		// Resume display state if a track is already playing in the background
		if (store.currentTrack) {
			const existing = store.currentTrack;
			setPlayingTrack(existing);
			if (existing.source === 'local') {
				setLocalTracks(prev => (prev.some(t => t.id === existing.id) ? prev : [existing, ...prev]));
			}
			setQueue([existing.id]);
			setQi(0);
			setIsPlaying(store.isPlaying);
			setDuration(store.duration || existing.durationSec);
			setPosition(getEnginePosition());
		}
		return () => {
			mountedRef.current = false;
			searchAbortRef.current?.abort();
			searchAbortRef.current = null;
			inFlightTermRef.current = null;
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
		setPlayingTrack(track);
		const token = ++playToken.current;
		try {
			const realDuration = await playTrack(track, offset, () => advanceRef.current());
			if (token !== playToken.current || !mountedRef.current) return;
			setQueue(q);
			setQi(index);
			setDuration(realDuration);
			setPosition(offset);
			setIsPlaying(true);
			broadcastTrackState(track, true, offset);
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
			const pausedAt = getEnginePosition();
			setPosition(pausedAt);
			stopPlayback();
			playToken.current++;
			setIsPlaying(false);
			const track = allTracksRef.current.find(t => t.id === queue[qi]);
			broadcastTrackState(track, false, pausedAt);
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

	const toggleLike = (id: string, trackHint?: DemoTrack) => {
		triggerHaptic('light');
		if (likedCorruptedRef.current) {
			setPersistError(true);
			return;
		}
		const nextLiked = toggleLiked(liked, id);
		const isAdding = nextLiked.includes(id);
		const resolvedTrack = trackHint ?? allTracksRef.current.find(t => t.id === id);
		const isDefaultTrack = DEFAULT_LIBRARY_TRACKS.some(t => t.id === id);
		let nextSaved = savedTracks;
		if (isAdding && resolvedTrack && resolvedTrack.source !== 'local' && !isDefaultTrack) {
			nextSaved = savedTracks.some(t => t.id === id)
				? savedTracks
				: [resolvedTrack, ...savedTracks];
		} else if (!isAdding) {
			nextSaved = savedTracks.filter(t => t.id !== id);
		}
		const savedChanged = nextSaved !== savedTracks;
		if (savedChanged && !saveSavedTracks(nextSaved)) {
			setPersistError(true);
			return;
		}
		if (!saveLiked(nextLiked)) {
			if (savedChanged) {
				saveSavedTracks(savedTracks);
			}
			setPersistError(true);
			return;
		}
		setPersistError(false);
		setSavedTracks(nextSaved);
		setLiked(nextLiked);
	};

	const seek = (value: number) => {
		setPosition(value);
		if (isPlaying) {
			void playAt(qi, queue, value);
		} else {
			const track = allTracksRef.current.find(t => t.id === queue[qi]);
			broadcastTrackState(track, false, value);
		}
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
			setLocalTracks(prev => [...added, ...prev]);
		}
	}, []);

	const searchAppleMusic = useCallback(async (rawTerm: string) => {
		const term = rawTerm.trim();
		if (term && inFlightTermRef.current === term.toLowerCase()) {
			return;
		}
		searchAbortRef.current?.abort();
		searchAbortRef.current = null;
		inFlightTermRef.current = null;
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

		const controller = new AbortController();
		searchAbortRef.current = controller;
		inFlightTermRef.current = term.toLowerCase();
		setCatalogLoading(true);
		setCatalogError(null);
		try {
			const res = await searchItunesCatalog(term, controller.signal);
			if (seq !== searchSeq.current || controller.signal.aborted || !mountedRef.current) return;
			if (res.status === 'aborted') return;
			if (res.status === 'rate_limited') {
				setCatalogError(
					'Apple Music search limit reached — try again in a minute, or use offline library.'
				);
				return;
			}
			if (res.status === 'error') {
				setCatalogError('Could not reach Apple Music catalog. Offline library is still available.');
				return;
			}
			appleMusicSearchCache.set(term, res.tracks);
			setCatalogTracks(res.tracks);
			if (res.tracks.length === 0) setCatalogError(`No Apple Music songs found for "${term}".`);
		} finally {
			if (searchAbortRef.current === controller) {
				searchAbortRef.current = null;
				inFlightTermRef.current = null;
			}
			if (seq === searchSeq.current && mountedRef.current) {
				setCatalogLoading(false);
			}
		}
	}, []);

	const updateSearchQuery = useCallback((value: string) => {
		setSearchQuery(value);
		if (!value.trim()) {
			searchSeq.current++;
			searchAbortRef.current?.abort();
			searchAbortRef.current = null;
			inFlightTermRef.current = null;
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
	// Apply incoming remote SharePlay session changes cleanly without echoing back
	const applyRemoteSessionRef = useRef<(session: SharePlaySession) => void>(() => {});
	applyRemoteSessionRef.current = (session: SharePlaySession) => {
		const remoteTrack: DemoTrack = {
			id: session.track.id,
			title: session.track.title,
			artist: session.track.artist,
			album: session.track.album,
			durationSec: session.track.durationSec,
			seed: session.track.seed,
			hue: session.track.hue,
			audioUrl: session.track.audioUrl,
			artworkUrl: session.track.artworkUrl,
			source: session.track.source,
		};
		if (!allTracksRef.current.some(t => t.id === remoteTrack.id)) {
			const nextTracks = [remoteTrack, ...allTracksRef.current];
			allTracksRef.current = nextTracks;
			setCatalogTracks(prev =>
				prev.some(t => t.id === remoteTrack.id) ? prev : [remoteTrack, ...prev]
			);
		}
		const syncedOffset = computeSyncedPosition(session);
		applyingRemoteRef.current = true;
		if (session.isPlaying) {
			void playAt(0, [remoteTrack.id], syncedOffset).finally(() => {
				applyingRemoteRef.current = false;
			});
		} else {
			stopPlayback();
			playToken.current++;
			setPlayingTrack(remoteTrack);
			setQueue([remoteTrack.id]);
			setQi(0);
			setDuration(remoteTrack.durationSec);
			setPosition(syncedOffset);
			setIsPlaying(false);
			applyingRemoteRef.current = false;
		}
	};

	useEffect(() => {
		if (!sharePlayJoined || !sharePlaySession) return;
		if (sharePlaySession.hostHandle === cloudHandle) return;
		if (sharePlaySession.updatedAt === lastAppliedSessionTsRef.current) return;
		lastAppliedSessionTsRef.current = sharePlaySession.updatedAt;
		applyRemoteSessionRef.current(sharePlaySession);
	}, [sharePlayJoined, sharePlaySession, cloudHandle]);

	const handleJoinSharePlay = useCallback(() => {
		triggerHaptic('light');
		setSharePlayNotice(null);
		const res = joinSharePlayStore();
		if (!res.ok) {
			setSharePlayNotice(res.error ?? 'Could not join SharePlay.');
			return;
		}
		const curSession = useCloudStore.getState().sharePlaySession;
		if (curSession && curSession.hostHandle !== cloudHandle) {
			lastAppliedSessionTsRef.current = curSession.updatedAt;
			applyRemoteSessionRef.current(curSession);
		} else {
			const currentTrack = allTracksRef.current.find(
				t => t.id === stateRef.current.queue[stateRef.current.qi]
			);
			if (currentTrack && currentTrack.source !== 'local') {
				broadcastTrackState(currentTrack, isPlaying, getEnginePosition());
			}
		}
	}, [joinSharePlayStore, cloudHandle, broadcastTrackState, isPlaying]);

	const handleLeaveSharePlay = useCallback(() => {
		triggerHaptic('light');
		setSharePlayNotice(null);
		leaveSharePlayStore();
	}, [leaveSharePlayStore]);

	const results = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return libraryTracks;
		return libraryTracks.filter(
			t => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
		);
	}, [searchQuery, libraryTracks]);

	const upNextTracks = useMemo(() => {
		const byId = new Map(allTracks.map(t => [t.id, t]));
		const orderedIds = queue.length > 1 ? queue.slice(qi + 1) : [];
		return orderedIds.map(id => byId.get(id)).filter((t): t is DemoTrack => Boolean(t));
	}, [allTracks, queue, qi]);

	const playQueueTrack = (id: string) => {
		const idx = queue.indexOf(id);
		if (idx >= 0) {
			triggerHaptic('light');
			void playAt(idx, queue, 0);
			return;
		}
		playTrackId(id, activePoolRef.current.length > 0 ? activePoolRef.current : libraryTracks);
	};

	const playShuffled = (pool: DemoTrack[]) => {
		if (pool.length === 0) return;
		const pick = pool[Math.floor(Math.random() * pool.length)] ?? pool[0];
		if (!pick) return;
		triggerHaptic('light');
		setShuffle(true);
		activePoolRef.current = pool;
		const q = buildQueue(pool, pick.id, true);
		void playAt(0, q, 0);
	};

	return {
		libraryTracks,
		favoriteTracks,
		upNextTracks,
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
		cloudConfigured,
		sharePlayJoined,
		sharePlaySession,
		sharePlayNotice,
		setSharePlayNotice,
		joinSharePlay: handleJoinSharePlay,
		leaveSharePlay: handleLeaveSharePlay,
		current,
		results,
		togglePlay,
		playNext,
		playPrev,
		playTrackId,
		playQueueTrack,
		playShuffled,
		toggleShuffle,
		cycleRepeat,
		toggleLike,
		seek,
		changeVolume,
		importLocalFiles,
		searchAppleMusic,
	};
}
