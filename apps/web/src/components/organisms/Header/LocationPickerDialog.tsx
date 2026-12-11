"use client";

import type { GeoPlaceDto } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { SegmentedControl } from "@/src/components/atoms/SegmentedControl/SegmentedControl";
import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { CURRENT_POSITION_LABEL, RADIUS_OPTIONS_KM, formatRadiusLabel, type UserPlace } from "@/src/domain/user-location";
import { waitlistRepository } from "@/src/services/waitlist.repository";

export interface LocationPickerDialogProps {
  open: boolean;
  onClose: () => void;
  place: UserPlace;
  radiusKm: number;
  onApply: (place: UserPlace, radiusKm: number) => void;
}

function toPlace(dto: GeoPlaceDto): UserPlace {
  return { label: dto.label, city: dto.city, postalCode: dto.postalCode, coordinates: { latitude: dto.latitude, longitude: dto.longitude } };
}

/** The typed text, once the visitor paused typing for a moment (one search per pause, not per key). */
function useDebounced(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * The header's "Saint-Étienne · Rayon 5 km" picker: a town, postal code or
 * address found by the place search (apps/api → Base Adresse Nationale),
 * or the browser's own position, plus the radius. Shops are then filtered
 * by real distance from that point.
 *
 * Caller must remount this on every open (`key={open}` in `HeaderLive`):
 * the draft snapshots `place`/`radiusKm` once, and the store rehydrates
 * from `localStorage` asynchronously.
 */
export function LocationPickerDialog({ open, onClose, place, radiusKm, onApply }: LocationPickerDialogProps) {
  const [draftPlace, setDraftPlace] = useState(place);
  const [draftRadiusKm, setDraftRadiusKm] = useState(radiusKm);
  const [query, setQuery] = useState("");
  const [positionState, setPositionState] = useState<"idle" | "loading" | "error">("idle");
  const debouncedQuery = useDebounced(query.trim(), 300);

  const search = useQuery({
    queryKey: ["geo-search", debouncedQuery.toLowerCase()],
    queryFn: () => waitlistRepository.searchPlaces(debouncedQuery),
    enabled: debouncedQuery.length >= 2,
    staleTime: 10 * 60_000,
  });

  function locateMe() {
    if (!("geolocation" in navigator)) {
      setPositionState("error");
      return;
    }
    setPositionState("loading");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setDraftPlace({ label: CURRENT_POSITION_LABEL, city: "", postalCode: "", coordinates: { latitude: position.coords.latitude, longitude: position.coords.longitude } });
        setPositionState("idle");
        setQuery("");
      },
      () => setPositionState("error"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 }
    );
  }

  function handleApply() {
    onApply(draftPlace, draftRadiusKm);
    onClose();
  }

  const places = search.data ?? [];

  return (
    <Dialog open={open} onClose={onClose} title="Votre position" className="max-w-md">
      <div className="flex flex-col gap-5">
        <p className="text-sm text-foreground-strong">
          Recherche autour de : <strong>{draftPlace.label}</strong>
        </p>

        <div className="flex flex-col gap-2">
          <FormField
            label="Ville, code postal ou adresse"
            placeholder="Ex. : Saint-Chamond, 42100, 12 rue de la République…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
          {debouncedQuery.length >= 2 && (
            <div aria-live="polite">
              {search.isFetching && places.length === 0 ? (
                <p className="text-xs text-muted-foreground">Recherche…</p>
              ) : search.isError ? (
                <p className="text-xs text-danger">La recherche ne répond pas. Réessayez, ou utilisez votre position.</p>
              ) : places.length === 0 ? (
                <p className="text-xs text-muted-foreground">Aucun lieu trouvé en France pour « {debouncedQuery} ».</p>
              ) : (
                <ul role="list" className="flex flex-col divide-y divide-catalog-line rounded-xl border border-catalog-line">
                  {places.map((candidate) => (
                    <li key={`${candidate.label}-${candidate.latitude}-${candidate.longitude}`}>
                      <button
                        type="button"
                        className="w-full px-3 py-2 text-left text-sm text-foreground-strong hover:bg-catalog-chip"
                        onClick={() => {
                          setDraftPlace(toPlace(candidate));
                          setQuery("");
                        }}
                      >
                        {candidate.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <button type="button" className="w-fit text-sm font-semibold text-foreground-strong underline" onClick={locateMe} disabled={positionState === "loading"}>
            {positionState === "loading" ? "Localisation…" : "Utiliser ma position actuelle"}
          </button>
          {positionState === "error" && <p className="text-xs text-danger">Position indisponible : autorisez la localisation dans le navigateur, ou tapez votre ville.</p>}
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">Rayon de recherche</span>
          <SegmentedControl
            ariaLabel="Rayon de recherche"
            value={String(draftRadiusKm)}
            onChange={(value) => setDraftRadiusKm(Number(value))}
            options={RADIUS_OPTIONS_KM.map((km) => ({ value: String(km), label: `${km} km` }))}
            className="flex-wrap"
          />
          <p className="text-xs text-muted-foreground">{formatRadiusLabel(draftRadiusKm)} autour de ce lieu.</p>
        </div>

        <Button variant="primary-lg" type="button" onClick={handleApply}>
          Appliquer
        </Button>
      </div>
    </Dialog>
  );
}
