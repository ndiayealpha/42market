"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { FEATURE_FLAGS } from "@/src/config/feature-flags";
import { formatPlaceShortLabel, formatRadiusLabel } from "@/src/domain/user-location";
import { useFavorites } from "@/src/hooks/useFavorites";
import { useUnreadNotificationsCount } from "@/src/hooks/useNotificationCounts";
import { useCartItemCount } from "@/src/lib/cart/cart.store";
import { useUserLocationActions, useUserLocationHydrated, useUserLocationState } from "@/src/lib/location/location.store";
import { routes } from "@/src/lib/routing/routes";

import { DEFAULT_HEADER_ACTIONS } from "./Header.constants";
import { Header, type HeaderProps } from "./Header";
import { LocationPickerDialog } from "./LocationPickerDialog";

/**
 * Wraps `Header` with the live counts/active-state its 3 action badges need
 * (Favoris, Notifications, Cabas) — `Header` itself stays a pure,
 * prop-driven component (unaffected, still directly storyable); only
 * `app/main/layout.tsx` needs to know this wrapper exists.
 *
 * Also wires `HeaderSearch`'s own `onSearch` (previously a dead prop — no
 * page instantiated it) to a real navigation to Page R. Minimal, additive
 * change: `Header`/`HeaderTop`/`HeaderSearch` already threaded `onSearch`
 * all the way down, so only this client boundary (which already has
 * `useRouter` available) needed a default handler — a caller can still
 * override it via its own `onSearch` prop (`props.onSearch ?? handleSearch`).
 */
export function HeaderLive(props: Omit<HeaderProps, "actions" | "onLocationClick">) {
  const pathname = usePathname();
  const router = useRouter();
  // Same total as the profile's "Favoris" figure: products, shops and recipes.
  const { favoriteIds: favoriteProducts } = useFavorites("product");
  const { favoriteIds: favoriteStores } = useFavorites("store");
  const { favoriteIds: favoriteRecipes } = useFavorites("recipe");
  const unreadNotificationsCount = useUnreadNotificationsCount();
  const cartCount = useCartItemCount();
  const { place, radiusKm } = useUserLocationState();
  const locationHydrated = useUserLocationHydrated();
  const { setLocation } = useUserLocationActions();
  const [isPickerOpen, setPickerOpen] = useState(false);

  const counts: Record<string, number> = {
    favorites: favoriteProducts.size + favoriteStores.size + favoriteRecipes.size,
    notifications: unreadNotificationsCount,
    basket: cartCount,
  };

  const actions = DEFAULT_HEADER_ACTIONS.map((action) => ({
    ...action,
    count: counts[action.key],
    isActive: pathname === action.href,
  }));

  function handleSearch(query: string) {
    router.push(`${routes.main.search}?q=${encodeURIComponent(query)}`);
  }

  return (
    <>
      <Header
        {...props}
        actions={actions}
        location={
          props.location ??
          // Neutral until the persisted place is read back — never flash the default city.
          (locationHydrated
            ? { location: formatPlaceShortLabel(place), radiusLabel: formatRadiusLabel(radiusKm) }
            : { location: "Votre position…", radiusLabel: "" })
        }
        onSearch={props.onSearch ?? handleSearch}
        onLocationClick={() => setPickerOpen(true)}
      />
      {FEATURE_FLAGS.locationPickerEnabled && (
        <LocationPickerDialog
          key={isPickerOpen ? "open" : "closed"}
          open={isPickerOpen}
          onClose={() => setPickerOpen(false)}
          place={place}
          radiusKm={radiusKm}
          onApply={setLocation}
        />
      )}
    </>
  );
}
