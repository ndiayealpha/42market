import { useSyncExternalStore } from "react";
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
        // Only a new place is the visitor's own pick: changing the radius alone
        // keeps the current source, so a detected (or default) place can still
        // be replaced by the IP guess or the browser's position later.
        setLocation: (place, radiusKm) =>
          set((current) => ({ state: { place, radiusKm, source: samePlace(current.state.place, place) ? current.state.source : "user" } })),
        setDetectedPlace: (place, source) =>
          set((current) => (current.state.source === "user" ? current : { state: { ...current.state, place, source } })),
      },
    }),
    {
      name: "42markets-user-location",
      storage: createJSONStorage(() => localStorage),
      // v1: a city name and a postal code without a position — start again from the default.
      // v2: no `source` — anything but the default place was the visitor's own pick.
      // v3: a radius-only change marked the default place as "user", which
      // froze it forever — the default place is never a pick.
      version: 4,
      migrate: migrateUserLocation,
      partialize: (store) => ({ state: store.state }),
    }
  )
);

/** Persisted state from an older version → the current one (see `version` above). */
export function migrateUserLocation(persisted: unknown, version: number): { state: UserLocationState } {
  if (version === 2 || version === 3) {
    const state = (persisted as { state?: Partial<UserLocationState> } | null)?.state;
    if (state?.place && typeof state.radiusKm === "number") {
      const isDefault = samePlace(state.place, DEFAULT_PLACE);
      const source: UserPlaceSource = isDefault ? "default" : version === 2 ? "user" : (state.source ?? "user");
      return { state: { place: state.place, radiusKm: state.radiusKm, source } };
    }
  }
  return { state: DEFAULT_STATE };
}

/** Same place: same label at the same position (the picker re-sends the current place when only the radius changes). */
export function samePlace(a: UserPlace, b: UserPlace): boolean {
  return a.label === b.label && a.coordinates.latitude === b.coordinates.latitude && a.coordinates.longitude === b.coordinates.longitude;
}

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

/**
 * False on the server render and until the remembered place is read from
 * `localStorage`: place-dependent text (header, breadcrumbs, "à Rennes",
 * neighbourhoods) shows a neutral state meanwhile instead of flashing the
 * default Saint-Étienne first.
 */
export function useUserLocationHydrated(): boolean {
  return useSyncExternalStore(subscribeToHydration, () => useUserLocationInternal.persist.hasHydrated(), () => false);
}

function subscribeToHydration(onChange: () => void): () => void {
  return useUserLocationInternal.persist.onFinishHydration(onChange);
}

export const getUserLocationState = (): UserLocationState => useUserLocationInternal.getState().state;
export const getUserLocationActions = (): UserLocationActions => useUserLocationInternal.getState().actions;
