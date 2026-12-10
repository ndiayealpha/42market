import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_PLACE, DEFAULT_RADIUS_KM, type UserPlace } from "@/src/domain/user-location";

/**
 * The header's "Saint-Étienne · Rayon 5 km" control: the place the visitor
 * searches around and the radius, shared by every page that lists shops
 * (home "Épiceries près de vous", /main/epiceries) and remembered on this
 * browser (`localStorage`: a visitor's town doesn't change between visits).
 */
export interface UserLocationState {
  place: UserPlace;
  radiusKm: number;
}

interface UserLocationActions {
  setLocation: (place: UserPlace, radiusKm: number) => void;
}

const DEFAULT_STATE: UserLocationState = { place: DEFAULT_PLACE, radiusKm: DEFAULT_RADIUS_KM };

const useUserLocationInternal = create<{ state: UserLocationState; actions: UserLocationActions }>()(
  persist(
    (set) => ({
      state: DEFAULT_STATE,
      actions: {
        setLocation: (place, radiusKm) => set({ state: { place, radiusKm } }),
      },
    }),
    {
      name: "42markets-user-location",
      storage: createJSONStorage(() => localStorage),
      // v1 stored a city name and a postal code without a position: start again from the default.
      version: 2,
      migrate: () => ({ state: DEFAULT_STATE }),
      partialize: (store) => ({ state: store.state }),
    }
  )
);

export const useUserLocationState = (): UserLocationState => useUserLocationInternal((s) => s.state);
export const useUserLocationActions = (): UserLocationActions => useUserLocationInternal((s) => s.actions);
