"use client";

import type { AdminZoneDto, AdminZonesResponse } from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { adminApi, AdminApiError } from "@/src/lib/backend/admin-api";
import { useToast } from "@/src/providers/toast-provider";

import { AdminCard, AdminCardHeader, AdminEmpty, AdminError, AdminPill, AdminSkeletonBlock, AdminTable, adminButtonClass, ConfirmDialog, Td, Th } from "./ui/admin-ui";

/** The one query every zone screen shares (this list, and the zone choice on a shop row). */
export const ADMIN_ZONES_KEY = ["admin", "zones"] as const;

export function useAdminZones() {
  return useQuery({ queryKey: ADMIN_ZONES_KEY, queryFn: async () => (await adminApi<AdminZonesResponse>("zones")).zones });
}

/** "Saint-Étienne" → "saint-etienne". */
function slugOf(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const toNumber = (value: string) => Number(value.trim().replace(",", "."));

/** Launch zones: a circle around a city. Shops join one on their own once geolocated; the team can correct it from the shop list. */
export function AdminZonesSection() {
  const zones = useAdminZones();
  const [editing, setEditing] = useState<AdminZoneDto | "new" | null>(null);

  return (
    <AdminCard aria-labelledby="geo-zones-title">
      <AdminCardHeader
        id="geo-zones-title"
        title="Zones"
        subtitle="Les zones de lancement : un centre et un rayon autour d'une ville. Une épicerie géolocalisée rejoint seule la zone qui la contient ; les zones ne se suppriment pas, on les désactive."
        action={
          <button type="button" onClick={() => setEditing("new")} className={adminButtonClass("dark", "sm")}>
            Nouvelle zone
          </button>
        }
      />
      {zones.isError ? (
        <div className="p-6">
          <AdminError onRetry={() => zones.refetch()}>Impossible de charger les zones.</AdminError>
        </div>
      ) : zones.isPending ? (
        <div className="p-6">
          <AdminSkeletonBlock className="h-32" />
        </div>
      ) : zones.data.length === 0 ? (
        <AdminEmpty title="Aucune zone pour l'instant" icon="location" />
      ) : (
        <AdminTable caption="Zones de lancement" minWidth={720}>
          <thead>
            <tr>
              <Th>Zone</Th>
              <Th>Centre</Th>
              <Th align="right">Rayon</Th>
              <Th align="right">Épiceries</Th>
              <Th>Statut</Th>
              <Th align="right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {zones.data.map((zone) => (
              <tr key={zone.id} className="border-t border-(--merchant-line-soft)">
                <Td>
                  <p className="font-semibold text-(--merchant-ink)">{zone.name}</p>
                  <p className="text-xs text-ink-muted">{zone.slug}</p>
                </Td>
                <Td className="text-sm tabular-nums text-ink-muted">
                  {zone.latitude.toFixed(4)}, {zone.longitude.toFixed(4)}
                </Td>
                <Td align="right" className="tabular-nums">
                  {zone.radiusKm} km
                </Td>
                <Td align="right" className="tabular-nums">
                  {zone.shopCount}
                </Td>
                <Td>
                  <AdminPill tone={zone.isActive ? "success" : "neutral"} dot>
                    {zone.isActive ? "Active" : "Inactive"}
                  </AdminPill>
                </Td>
                <Td align="right">
                  <button type="button" onClick={() => setEditing(zone)} className={adminButtonClass("outline", "sm")}>
                    Modifier<span className="sr-only"> la zone {zone.name}</span>
                  </button>
                </Td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
      {editing && <ZoneDialog key={editing === "new" ? "new" : editing.id} zone={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </AdminCard>
  );
}

function ZoneDialog({ zone, onClose }: { zone: AdminZoneDto | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(zone?.name ?? "");
  const [slug, setSlug] = useState(zone?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(zone !== null);
  const [latitude, setLatitude] = useState(zone ? String(zone.latitude) : "");
  const [longitude, setLongitude] = useState(zone ? String(zone.longitude) : "");
  const [radiusKm, setRadiusKm] = useState(zone ? String(zone.radiusKm) : "25");
  const [isActive, setIsActive] = useState(zone?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), slug: slug.trim(), latitude: toNumber(latitude), longitude: toNumber(longitude), radiusKm: toNumber(radiusKm), isActive };
      return adminApi<AdminZoneDto>(zone ? `zones/${zone.id}` : "zones", { method: zone ? "PATCH" : "POST", body });
    },
    onSuccess: (saved) => {
      toast.show(zone ? `Zone « ${saved.name} » mise à jour.` : `Zone « ${saved.name} » créée.`, "success");
      onClose();
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => {
      if (error instanceof AdminApiError && error.fieldErrors.length > 0) {
        setErrors(Object.fromEntries(error.fieldErrors.map((fieldError) => [fieldError.field, fieldError.message])));
      } else {
        toast.show(error.message, "error");
      }
    },
  });

  return (
    <ConfirmDialog
      open
      title={zone ? `Modifier la zone « ${zone.name} »` : "Nouvelle zone"}
      confirmLabel={zone ? "Enregistrer" : "Créer la zone"}
      tone="dark"
      pending={mutation.isPending}
      onClose={onClose}
      onConfirm={() => {
        setErrors({});
        mutation.mutate();
      }}
    >
      <div className="grid gap-x-4 sm:grid-cols-2">
        <FormField
          label="Nom"
          value={name}
          error={errors.name}
          onChange={(event) => {
            setName(event.target.value);
            if (!slugTouched) setSlug(slugOf(event.target.value));
          }}
        />
        <FormField
          label="Slug"
          value={slug}
          error={errors.slug}
          onChange={(event) => {
            setSlug(event.target.value);
            setSlugTouched(true);
          }}
        />
        <FormField label="Latitude du centre" inputMode="decimal" placeholder="45.4397" value={latitude} error={errors.latitude} onChange={(event) => setLatitude(event.target.value)} />
        <FormField label="Longitude du centre" inputMode="decimal" placeholder="4.3872" value={longitude} error={errors.longitude} onChange={(event) => setLongitude(event.target.value)} />
        <FormField label="Rayon (km)" inputMode="numeric" value={radiusKm} error={errors.radiusKm} onChange={(event) => setRadiusKm(event.target.value)} />
      </div>
      <label className="mt-1 flex items-center gap-2 text-sm text-(--merchant-ink)">
        <Checkbox checked={isActive} onChange={() => setIsActive((current) => !current)} />
        Zone active (reconnue lorsqu&apos;on cherche la zone d&apos;un lieu)
      </label>
    </ConfirmDialog>
  );
}
