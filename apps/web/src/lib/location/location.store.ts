import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_CITY } from "@/src/domain/user-location";

/**
 * The header's "Saint-Étienne · Rayon 3 km" control, previously a static
 * label with a dead `onClick` (no page ever wired one) — this is the one
 * shared, persisted source of truth for it, read by the header everywhere
 * and by any page that wants to actually filter by distance (see
 * `filterStoresByRadius` in `store-listing.ts`, used by the épiceries
 * listing) or by city (`filterStoresByCity`, used there and by the home
 * page's "Épiceries près de vous"). Persisted to `sessionStorage`, same
 * tab-scoped convention as `cart-lines.store.ts`.
 */
export interface UserLocationState {
  city: string;
  postalCode: string;
  radiusKm: number;
}

interface UserLocationActions {
  setLocation: (city: string, postalCode: string, radiusKm: number) => void;
}

const DEFAULT_STATE: UserLocationState = { city: DEFAULT_CITY, postalCode: "42000", radiusKm: 3 };

const useUserLocationInternal = create<{ state: UserLocationState; actions: UserLocationActions }>()(
  persist(
    (set) => ({
      state: DEFAULT_STATE,
      actions: {
        setLocation: (city, postalCode, radiusKm) => set({ state: { city, postalCode, radiusKm } }),
      },
    }),
    {
      name: "42markets-user-location",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (store) => ({ state: store.state }),
    }
  )
);

export const useUserLocationState = (): UserLocationState => useUserLocationInternal((s) => s.state);
export const useUserLocationActions = (): UserLocationActions => useUserLocationInternal((s) => s.actions);
