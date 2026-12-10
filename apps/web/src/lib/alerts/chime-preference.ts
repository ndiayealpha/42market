import { useSyncExternalStore } from "react";

const STORAGE_KEY = "42m.merchant.orderChime";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

/** Remembered on this browser only: the ring is about the device on the counter, not the account. */
export function setChimeEnabled(enabled: boolean): void {
  try {
    if (enabled) window.localStorage.setItem(STORAGE_KEY, "on");
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode without storage: the choice lasts until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Whether the team turned the new-order ring on in this browser (false on the server). */
export function useChimeEnabled(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
