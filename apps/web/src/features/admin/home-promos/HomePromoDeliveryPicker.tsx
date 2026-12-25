"use client";

import { useId } from "react";

import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";

import { useAdminZones } from "../AdminZonesSection";
import { SCOPE_LABELS, type TargetingDraft } from "./home-promo-admin";

/**
 * Who sees the block: customers in the target shop's zone, in chosen zones,
 * or everyone. A campaign has no shop, so « Zone de l'épicerie » isn't offered.
 */
export function HomePromoDeliveryPicker({
  draft,
  shopZoneName,
  shopChosen,
  onChange,
}: {
  draft: TargetingDraft;
  /** The picked shop's zone (null: it has none, or none is picked yet). */
  shopZoneName: string | null;
  shopChosen: boolean;
  onChange: (next: TargetingDraft) => void;
}) {
  const id = useId();
  const zones = useAdminZones();
  const campaign = draft.kind === "LINK";

  function toggleZone(zoneId: string) {
    onChange({ ...draft, zoneIds: draft.zoneIds.includes(zoneId) ? draft.zoneIds.filter((value) => value !== zoneId) : [...draft.zoneIds, zoneId] });
  }

  const option = (scope: TargetingDraft["scope"], hint: string, disabled = false) => (
    <label key={scope} className={`flex items-start gap-2 text-sm ${disabled ? "opacity-50" : ""}`}>
      <input type="radio" name={`${id}-scope`} className="mt-1" checked={draft.scope === scope} disabled={disabled} onChange={() => onChange({ ...draft, scope })} />
      <span>
        <span className="font-semibold text-foreground-strong">{SCOPE_LABELS[scope]}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );

  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl border border-border p-4">
      <legend className="px-1 text-sm font-bold text-foreground-strong">Diffusion</legend>
      {option(
        "LOCAL",
        campaign
          ? "Indisponible : une campagne n'a pas d'épicerie."
          : shopChosen
            ? shopZoneName
              ? `Visible seulement des visiteurs de la zone ${shopZoneName}.`
              : "Cette épicerie n'a pas de zone : le bloc ne serait montré à personne. Rattachez-la à une zone, ou choisissez une autre diffusion."
            : "Visible seulement des visiteurs de la zone de l'épicerie choisie.",
        campaign
      )}
      {option("ZONES", "Visible seulement des visiteurs des zones cochées, où que soit l'épicerie.")}
      {draft.scope === "ZONES" && (
        <div className="ml-6 flex flex-col gap-1.5" role="group" aria-label="Zones choisies">
          {zones.isPending && <p className="text-xs text-muted-foreground">Chargement des zones…</p>}
          {zones.isError && <p className="text-xs text-danger">Impossible de charger les zones.</p>}
          {zones.data?.map((zone) => (
            <label key={zone.id} className={`flex items-center gap-2 text-sm ${zone.isActive ? "" : "opacity-50"}`}>
              <Checkbox checked={draft.zoneIds.includes(zone.id)} disabled={!zone.isActive && !draft.zoneIds.includes(zone.id)} onChange={() => toggleZone(zone.id)} />
              {zone.name}
              {!zone.isActive && <span className="text-xs text-muted-foreground">(inactive : ne correspond à aucun visiteur)</span>}
            </label>
          ))}
        </div>
      )}
      {option("NATIONAL", "Visible partout, même d'un visiteur sans position.")}
    </fieldset>
  );
}
