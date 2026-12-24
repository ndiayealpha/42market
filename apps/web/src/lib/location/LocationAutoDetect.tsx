"use client";

import { useEffect } from "react";

import { CURRENT_POSITION_LABEL } from "@/src/domain/user-location";
import { getUserLocationActions, getUserLocationState, onUserLocationHydrated } from "@/src/lib/location/location.store";
import { waitlistRepository } from "@/src/services/waitlist.repository";

/** One IP guess per tab session at most — an unknown IP (VPN, abroad) isn't asked again on every page. */
const IP_GUESS_TRIED_KEY = "42markets-location-ip-tried";

/**
 * Opens the site on the visitor's own area instead of Saint-Étienne, until
 * they pick a place themselves (which always wins):
 * 1. the browser's position, when the visitor already allowed it for this
 *    site — never prompts (that is the picker's "Autour de moi" button);
 * 2. otherwise, on a first visit, the town guessed from their IP (apps/api,
 *    local database — city-level, sometimes wrong, hence only a start).
 * Renders nothing.
 */
export function LocationAutoDetect() {
  useEffect(() => {
    // No "cancelled" guard: the result goes to a global store, and React's dev
    // double-mount would otherwise drop the one answer the session asks for.
    async function detect() {
      if (getUserLocationState().source === "user") return;

      if (await isGeolocationGranted()) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            getUserLocationActions().setDetectedPlace(
              { label: CURRENT_POSITION_LABEL, city: "", postalCode: "", coordinates: { latitude: position.coords.latitude, longitude: position.coords.longitude } },
              "browser"
            );
          },
          // Allowed but no fix (indoors, timeout…): fall back to the IP guess.
          () => void guessFromIp(),
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 }
        );
        return;
      }

      await guessFromIp();
    }

    async function guessFromIp() {
      if (getUserLocationState().source !== "default" || sessionStorage.getItem(IP_GUESS_TRIED_KEY)) return;
      sessionStorage.setItem(IP_GUESS_TRIED_KEY, "1");
      const place = await waitlistRepository.approximatePlace().catch(() => null);
      if (!place) return;
      getUserLocationActions().setDetectedPlace(
        { label: place.label, city: place.city, postalCode: place.postalCode, coordinates: { latitude: place.latitude, longitude: place.longitude } },
        "ip"
      );
    }

    return onUserLocationHydrated(() => void detect());
  }, []);

  return null;
}

async function isGeolocationGranted(): Promise<boolean> {
  if (!navigator.geolocation || !navigator.permissions?.query) return false;
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state === "granted";
  } catch {
    return false;
  }
}
