/**
 * The back-office's new-order ring, synthesised with the Web Audio API (no
 * sound file). Browsers only let a page play sound after the user clicked or
 * typed in it: `unlockChime()` must run inside such a gesture, and after a
 * reload the sound stays mute until the next one (`isChimeUnlocked()`).
 */
type AudioContextCtor = typeof AudioContext;

let context: AudioContext | null = null;
const listeners = new Set<() => void>();

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext ?? null;
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function isChimeSupported(): boolean {
  return audioContextCtor() !== null;
}

/** True once the browser lets this page play sound. */
export function isChimeUnlocked(): boolean {
  return context?.state === "running";
}

/** Call from a click or key handler. Resolves to whether sound can now play. */
export async function unlockChime(): Promise<boolean> {
  const Ctor = audioContextCtor();
  if (!Ctor) return false;
  if (!context) {
    context = new Ctor();
    context.addEventListener("statechange", notify);
  }
  if (context.state !== "running") await context.resume().catch(() => undefined);
  notify();
  return isChimeUnlocked();
}

/** For `useSyncExternalStore`: told when the sound gets unlocked or suspended. */
export function subscribeChime(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A two-tone "ding-dong", twice (~1.6 s). Does nothing while sound is locked. */
export function playChime(): boolean {
  if (!context || context.state !== "running") return false;
  const start = context.currentTime + 0.05;
  const notes = [988, 784, 988, 784];
  notes.forEach((frequency, index) => {
    const at = start + index * 0.4;
    const oscillator = context!.createOscillator();
    const gain = context!.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.38);
    oscillator.connect(gain).connect(context!.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.4);
  });
  return true;
}
