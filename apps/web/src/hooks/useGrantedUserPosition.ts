"use client";

import { useEffect, useState } from "react";

import type { Coordinates } from "@/src/domain/geolocation";

/**
 * The visitor's real position, but only when they already allowed
 * geolocation for this site — never prompts (a distance badge isn't worth a
 * permission dialog). `null` otherwise: callers then show no distance at
 * all, rather than one measured from a default city centre.
 */
export function useGrantedUserPosition(): Coordinates | null {
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation || !navigator.permissions?.query) return;
    let cancelled = false;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (cancelled || status.state !== "granted") return;
        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (!cancelled) setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude });
          },
          () => {},
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 }
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return coordinates;
}
