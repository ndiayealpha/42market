"use client";

import { useEffect, useState } from "react";

import type { Coordinates } from "@/src/domain/geolocation";

export type UserGeolocationStatus = "idle" | "loading" | "success" | "error" | "unsupported";

export interface UserGeolocationResult {
  coordinates: Coordinates | null;
  status: UserGeolocationStatus;
}

/**
 * Real browser position (`navigator.geolocation`) — no mock/fabricated
 * coordinates. Resolves once on mount; a consumer sees `coordinates: null`
 * while `status` is "loading"/"error"/"unsupported" and should fall back
 * to each store's static `distanceMeters` (see `withComputedDistance`),
 * per "comportement de fallback cohérent".
 */
function isGeolocationSupported(): boolean {
  return typeof navigator !== "undefined" && Boolean(navigator.geolocation);
}

export function useUserGeolocation(): UserGeolocationResult {
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [status, setStatus] = useState<UserGeolocationStatus>(() => (isGeolocationSupported() ? "loading" : "unsupported"));

  useEffect(() => {
    if (!isGeolocationSupported()) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setStatus("success");
      },
      () => {
        setStatus("error");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
    );
  }, []);

  return { coordinates, status };
}
