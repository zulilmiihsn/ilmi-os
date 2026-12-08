import { create } from 'zustand';
import {
	DEFAULT_LIBRARY_TRACKS,
	loadSavedTracksResult,
	type DemoTrack,
} from '../components/Apps/Music/library';
import { playTrack, stopPlayback } from '../components/Apps/Music/audioEngine';

export type MusicControlAction = 'toggle' | 'next' | 'prev';

interface NowPlayingState {
	currentTrack: DemoTrack | null;
	isPlaying: boolean;
	position: number;
	duration: number;
	playerMounted: boolean;
	setPlayerMounted: (mounted: boolean) => void;
	syncFromPlayer: (patch: {
		currentTrack: DemoTrack | null;
		isPlaying: boolean;
		position: number;
		duration: number;
	}) => void;
	dispatchControl: (action: MusicControlAction) => void;
}

let playSeq = 0;

export const useNowPlayingStore = create<NowPlayingState>((set, get) => {
	const startFallbackTrack = (track: DemoTrack) => {
		const seq = ++playSeq;
		void playTrack(track, 0, () => {
			if (seq !== playSeq) return;
			set({ isPlaying: false, position: 0 });
		})
			.then(dur => {
				if (seq !== playSeq) return;
				set({ duration: dur });
			})
			.catch(() => {
				if (seq !== playSeq) return;
				set({ isPlaying: false });
			});
	};

	return {
		currentTrack: null,
		isPlaying: false,
		position: 0,
		duration: 0,
		playerMounted: false,

		setPlayerMounted: mounted => set({ playerMounted: mounted }),

		syncFromPlayer: patch => {
			playSeq += 1;
			set(patch);
		},

		dispatchControl: action => {
			if (get().playerMounted && typeof window !== 'undefined') {
				playSeq += 1;
				window.dispatchEvent(
					new CustomEvent<MusicControlAction>('ilmi:music-control', { detail: action })
				);
				return;
			}

			// Fallback when Music app is closed: drive audioEngine over saved favorites + default library
			const state = get();
			const saved = loadSavedTracksResult().tracks;
			const fallbackPool = [
				...saved,
				...DEFAULT_LIBRARY_TRACKS.filter(t => !saved.some(s => s.id === t.id)),
			];
			const idx = state.currentTrack
				? Math.max(
						0,
						fallbackPool.findIndex(t => t.id === state.currentTrack?.id)
					)
				: 0;

			if (action === 'toggle') {
				if (state.isPlaying) {
					playSeq += 1;
					stopPlayback();
					set({ isPlaying: false });
				} else {
					const track = state.currentTrack ?? fallbackPool[idx] ?? fallbackPool[0];
					if (!track) return;
					set({ currentTrack: track, isPlaying: true });
					startFallbackTrack(track);
				}
				return;
			}

			if (fallbackPool.length === 0) return;
			const nextIdx =
				action === 'next'
					? (idx + 1) % fallbackPool.length
					: (idx - 1 + fallbackPool.length) % fallbackPool.length;
			const nextTrack = fallbackPool[nextIdx];
			if (!nextTrack) return;
			set({ currentTrack: nextTrack, isPlaying: true, position: 0 });
			startFallbackTrack(nextTrack);
		},
	};
});
