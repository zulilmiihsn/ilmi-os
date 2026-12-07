/**
 * Lightweight Web Audio synthesizer for crisp arcade sound effects.
 * Zero external audio assets; lazy-initialized on user interaction.
 */

let sharedCtx: AudioContext | null = null;

interface WindowWithWebkitAudio extends Window {
	webkitAudioContext?: typeof AudioContext;
}

function getAudioContext(): AudioContext | null {
	if (typeof window === 'undefined') return null;
	if (!sharedCtx) {
		const win: WindowWithWebkitAudio = window;
		const Ctor = window.AudioContext ?? win.webkitAudioContext;
		if (!Ctor) return null;
		try {
			sharedCtx = new Ctor();
		} catch {
			return null;
		}
	}
	if (sharedCtx.state === 'suspended') {
		void sharedCtx.resume().catch(() => {});
	}
	return sharedCtx;
}

function playTone(
	freqStart: number,
	freqEnd: number,
	durationSec: number,
	type: OscillatorType,
	volume: number,
	delaySec = 0
): void {
	const ctx = getAudioContext();
	if (!ctx) return;
	const now = ctx.currentTime + delaySec;
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(freqStart, now);
	osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

	gain.gain.setValueAtTime(0.0001, now);
	gain.gain.linearRampToValueAtTime(volume, now + 0.012);
	gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

	osc.connect(gain);
	gain.connect(ctx.destination);
	osc.start(now);
	osc.stop(now + durationSec + 0.02);
}

export function playFlapSound(muted: boolean): void {
	if (muted) return;
	playTone(320, 580, 0.085, 'triangle', 0.11);
}

export function playScoreSound(muted: boolean): void {
	if (muted) return;
	playTone(660, 660, 0.075, 'sine', 0.11, 0);
	playTone(990, 990, 0.12, 'sine', 0.11, 0.065);
}

export function playHitSound(muted: boolean): void {
	if (muted) return;
	playTone(210, 62, 0.18, 'sawtooth', 0.13);
}

export function playNewBestSound(muted: boolean): void {
	if (muted) return;
	playTone(523.25, 523.25, 0.09, 'triangle', 0.12, 0);
	playTone(659.25, 659.25, 0.09, 'triangle', 0.12, 0.08);
	playTone(783.99, 1046.5, 0.2, 'triangle', 0.13, 0.16);
}
