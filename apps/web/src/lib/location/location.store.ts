import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_PLACE, DEFAULT_RADIUS_KM, type UserPlace } from "@/src/domain/user-location";

/**
 * Where the current place comes from — decides what may replace it:
 * `default` (Saint-Étienne, nothing known yet) ← `ip` (town guessed from the
 * IP on arrival) ← `browser` (position the browser already allowed) ←
 * `user` (picked in the header — never overwritten automatically).
 */
export type UserPlaceSource = "default" | "ip" | "browser" | "user";

/**
 * The header's "Saint-Étienne · Rayon 5 km" control: the place the visitor
 * searches around and the radius, shared by every page that lists shops
 * (home "Épiceries près de vous", /main/epiceries) and remembered on this
 * browser (`localStorage`: a visitor's town doesn't change between visits).
 */
export interface UserLocationState {
  place: UserPlace;
  radiusKm: number;
  source: UserPlaceSource;
}

interface UserLocationActions {
  /** The visitor's own pick (header picker). */
  setLocation: (place: UserPlace, radiusKm: number) => void;
  /** A detected place (IP, browser position) — ignored once the visitor picked one. */
  setDetectedPlace: (place: UserPlace, source: Exclude<UserPlaceSource, "default" | "user">) => void;
}

const DEFAULT_STATE: UserLocationState = { place: DEFAULT_PLACE, radiusKm: DEFAULT_RADIUS_KM, source: "default" };

const useUserLocationInternal = create<{ state: UserLocationState; actions: UserLocationActions }>()(
  persist(
    (set) => ({
      state: DEFAULT_STATE,
      actions: {
        setLocation: (place, radiusKm) => set({ state: { place, radiusKm, source: "user" } }),
        setDetectedPlace: (place, source) =>
          set((current) => (current.state.source === "user" ? current : { state: { ...current.state, place, source } })),
      },
    }),
    {
      name: "42markets-user-location",
      storage: createJSONStorage(() => localStorage),
      // v1: a city name and a postal code without a position — start again from the default.
      // v2: no `source` — anything but the default place was the visitor's own pick.
      version: 3,
      migrate: (persisted, version) => {
        if (version === 2) {
          const state = (persisted as { state?: Omit<UserLocationState, "source"> }).state;
          if (state?.place) return { state: { ...state, source: state.place.label === DEFAULT_PLACE.label ? "default" : "user" } };
        }
        return { state: DEFAULT_STATE };
      },
      partialize: (store) => ({ state: store.state }),
    }
  )
);

export const useUserLocationState = (): UserLocationState => useUserLocationInternal((s) => s.state);
export const useUserLocationActions = (): UserLocationActions => useUserLocationInternal((s) => s.actions);

/** Runs `callback` once the remembered place is loaded from `localStorage` (detection must not race it). */
export function onUserLocationHydrated(callback: () => void): () => void {
  if (useUserLocationInternal.persist.hasHydrated()) {
    callback();
    return () => {};
  }
  return useUserLocationInternal.persist.onFinishHydration(callback);
}

export const getUserLocationState = (): UserLocationState => useUserLocationInternal.getState().state;
export const getUserLocationActions = (): UserLocationActions => useUserLocationInternal.getState().actions;
