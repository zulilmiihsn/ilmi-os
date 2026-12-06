import { create } from 'zustand';
import { DEMO_TRACKS, type DemoTrack } from '../components/Apps/Music/library';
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

			// Fallback when Music app is closed: drive audioEngine over DEMO_TRACKS directly
			const state = get();
			const idx = state.currentTrack
				? Math.max(
						0,
						DEMO_TRACKS.findIndex(t => t.id === state.currentTrack?.id)
					)
				: 0;

			if (action === 'toggle') {
				if (state.isPlaying) {
					playSeq += 1;
					stopPlayback();
					set({ isPlaying: false });
				} else {
					const track = state.currentTrack ?? DEMO_TRACKS[idx] ?? DEMO_TRACKS[0];
					if (!track) return;
					set({ currentTrack: track, isPlaying: true });
					startFallbackTrack(track);
				}
				return;
			}

			const nextIdx =
				action === 'next'
					? (idx + 1) % DEMO_TRACKS.length
					: (idx - 1 + DEMO_TRACKS.length) % DEMO_TRACKS.length;
			const nextTrack = DEMO_TRACKS[nextIdx];
			if (!nextTrack) return;
			set({ currentTrack: nextTrack, isPlaying: true, position: 0 });
			startFallbackTrack(nextTrack);
		},
	};
});
