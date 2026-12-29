const SOUND_KEY = 'cricpulse_sound_enabled';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const val = window.localStorage.getItem(SOUND_KEY);
  return val === null ? true : val === 'true';
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SOUND_KEY, String(enabled));
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

/** Subtle 12ms mechanical key tick for mobile/desktop scoring taps */
export function playKeyTick(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 720, 0, 0.018, 'triangle', 0.045);
}

/** Ascending two-note broadcast chime for FOUR */
export function playFourSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.09); // C5
  playTone(ctx, 783.99, 0.09, 0.24, 'triangle', 0.11); // G5
}

/** Energetic 3-note stadium fanfare chord for SIX */
export function playSixSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.15, 'triangle', 0.09); // C5
  playTone(ctx, 659.25, 0.08, 0.18, 'triangle', 0.09); // E5
  playTone(ctx, 1046.5, 0.16, 0.38, 'triangle', 0.12); // C6
}

/** Crisp stump-impact thud + descending alert tone for WICKET */
export function playWicketSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 160, 0, 0.12, 'sawtooth', 0.11);
  playTone(ctx, 440, 0.07, 0.16, 'triangle', 0.08);
  playTone(ctx, 311.13, 0.2, 0.32, 'triangle', 0.09);
}
