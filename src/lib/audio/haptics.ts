const HAPTICS_KEY = 'cricpulse_haptics_enabled';

export function isHapticsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const val = window.localStorage.getItem(HAPTICS_KEY);
  return val === null ? true : val === 'true';
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(HAPTICS_KEY, String(enabled));
}

export function triggerHaptic(type: 'tap' | 'boundary' | 'wicket'): void {
  if (typeof window === 'undefined' || !isHapticsEnabled()) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (type === 'tap') {
      navigator.vibrate(12);
    } else if (type === 'boundary') {
      navigator.vibrate([20, 30, 35]);
    } else {
      navigator.vibrate([40, 30, 40]);
    }
  } catch {
    // Ignore on unsupported devices
  }
}
