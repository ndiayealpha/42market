import type { HomePromoVisibility } from "@42markets/contracts";

export const VISIBILITY_LABELS: Record<HomePromoVisibility, { label: string; className: string }> = {
  LIVE: { label: "En ligne", className: "bg-success/15 text-foreground-strong" },
  SCHEDULED: { label: "Programmé", className: "bg-info/15 text-foreground-strong" },
  EXPIRED: { label: "Expiré", className: "bg-catalog-chip text-muted-foreground" },
  DRAFT: { label: "Brouillon", className: "bg-warning/20 text-foreground-strong" },
  INACTIVE: { label: "Désactivé", className: "bg-catalog-chip text-muted-foreground" },
  UNAVAILABLE: { label: "Masqué : destination indisponible", className: "bg-danger/15 text-foreground-strong" },
};

/** ISO instant → the value of an `<input type="datetime-local">` (the admin's own time zone). */
export function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `<input type="datetime-local">` value → ISO instant (null when empty or invalid). */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Moves `id` to sit where `targetId` is (drag-and-drop or up/down buttons). */
export function moveId(ids: string[], id: string, targetId: string): string[] {
  const from = ids.indexOf(id);
  const to = ids.indexOf(targetId);
  if (from === -1 || to === -1 || from === to) return ids;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** Internal pages offered as button destinations (any /path or https:// URL is accepted too). */
export const DESTINATION_SUGGESTIONS = [
  { href: "/main/bons-plans", label: "Bons plans" },
  { href: "/main/bons-plans?remise=20", label: "Bons plans -20 % et plus" },
  { href: "/main/nouveaux-arrivages", label: "Nouveaux arrivages" },
  { href: "/main/epiceries", label: "Toutes les épiceries" },
  { href: "/main/recettes", label: "Recettes" },
  { href: "/main/carnet-du-terroir", label: "Carnet du terroir" },
  { href: "/main/commercants/ouvrir-une-boutique", label: "Ouvrir une boutique" },
];
