"use client";

import {
  type AdminHomePromo,
  type AdminHomePromosResponse,
  type AdminHomePromoStatsResponse,
  HOME_PROMO_MAX_TILES,
  HOME_PROMO_SPEED_RANGE,
  HOME_PROMO_TEMPLATE_DEFINITIONS,
  HOME_PROMO_TEMPLATES,
  type HomePromoSettings,
  homePromoSettingsSchema,
  type HomePromoTemplate,
} from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { type DealFigures, toHomePromoTile } from "@/src/domain/home-promos";
import { HomePromoRail } from "@/src/features/home/HomePromoRail";
import { usePromotionFigures } from "@/src/hooks/usePromotionFigures";
import { adminApi } from "@/src/lib/backend/admin-api";
import { useToast } from "@/src/providers/toast-provider";

import { useAdminZones } from "../AdminZonesSection";
import { HomePromoEditor } from "./HomePromoEditor";
import { diffusionLabel, formatPromoCounts, KIND_LABELS, moveId, pickedFromPromo, promoReachesZone, tileSourceOf, UNAVAILABLE_REASON_LABELS, VISIBILITY_LABELS } from "./home-promo-admin";

const QUERY_KEY = ["admin", "home-promos"];
const STATS_QUERY_KEY = ["admin", "home-promo-stats"];
const NO_COUNTS = { impressions: 0, clicks: 0 };
const INPUT = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong";
const SPEED_PRESETS = [
  { label: "Lente", value: 20 },
  { label: "Normale", value: 35 },
  { label: "Rapide", value: 60 },
];

/** The tile of a block as customers get it (its target's real name and prices included), for the preview. */
const previewTile = (promo: AdminHomePromo, figures: DealFigures | null) =>
  toHomePromoTile(promo.id, promo.content, figures, tileSourceOf(promo.kind, pickedFromPromo(promo)));

function formatPeriod(promo: AdminHomePromo): string | null {
  const format = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
  if (promo.startsAtIso && promo.endsAtIso) return `Du ${format(promo.startsAtIso)} au ${format(promo.endsAtIso)}`;
  if (promo.startsAtIso) return `À partir du ${format(promo.startsAtIso)}`;
  if (promo.endsAtIso) return `Jusqu'au ${format(promo.endsAtIso)}`;
  return null;
}

/** Section-wide settings: on/off, title, auto-scroll and its speed. */
function SettingsCard({ settings, onSaved }: { settings: HomePromoSettings; onSaved: (settings: HomePromoSettings) => void }) {
  const id = useId();
  const toast = useToast();
  const [form, setForm] = useState(settings);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof HomePromoSettings>(key: K, value: HomePromoSettings[K]) => setForm((current) => ({ ...current, [key]: value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(settings);

  const save = useMutation({
    mutationFn: (body: HomePromoSettings) => adminApi<HomePromoSettings>("home-promos/settings", { method: "PUT", body }),
    onSuccess: (saved) => {
      toast.show("Réglages de la section enregistrés.", "success");
      onSaved(saved);
    },
    onError: (failure) => toast.show(failure.message, "error"),
  });

  function submit() {
    const parsed = homePromoSettingsSchema.safeParse(form);
    setError(parsed.success ? null : (parsed.error.issues[0]?.message ?? "Réglages invalides."));
    if (parsed.success) save.mutate(parsed.data);
  }

  return (
    <Card variant="elevated" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-extrabold text-foreground-strong">Section « {settings.title} »</h2>
          <p className="text-sm text-muted-foreground">{form.enabled ? "Affichée sur la page d'accueil." : "Masquée : elle n'apparaît plus du tout sur la page d'accueil."}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Section active</span>
          <Switch checked={form.enabled} onChange={(value) => set("enabled", value)} aria-label="Afficher la section sur la page d'accueil" tone="success" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-semibold text-foreground-strong" htmlFor={`${id}-title`}>
          Titre de la section
          <input id={`${id}-title`} className={INPUT} value={form.title} maxLength={80} onChange={(event) => set("title", event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-foreground-strong" htmlFor={`${id}-see-all`}>
          Lien « Voir tout » : texte
          <input id={`${id}-see-all`} className={INPUT} value={form.seeAllLabel} maxLength={40} onChange={(event) => set("seeAllLabel", event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-foreground-strong" htmlFor={`${id}-see-all-href`}>
          Lien « Voir tout » : destination
          <input id={`${id}-see-all-href`} className={INPUT} value={form.seeAllHref} onChange={(event) => set("seeAllHref", event.target.value)} />
        </label>
      </div>

      <fieldset className="flex flex-col gap-3 rounded-2xl border border-border p-4">
        <legend className="px-1 text-sm font-bold text-foreground-strong">Carrousel</legend>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm">Défilement automatique (en boucle, coupé si le visiteur a demandé moins d&apos;animations)</span>
          <Switch checked={form.autoScroll} onChange={(value) => set("autoScroll", value)} aria-label="Défilement automatique" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor={`${id}-speed`} className="text-sm font-semibold">
            Vitesse : {form.speedPxPerSecond} px/s
          </label>
          <input
            id={`${id}-speed`}
            type="range"
            min={HOME_PROMO_SPEED_RANGE.min}
            max={HOME_PROMO_SPEED_RANGE.max}
            step={5}
            value={form.speedPxPerSecond}
            disabled={!form.autoScroll}
            onChange={(event) => set("speedPxPerSecond", Number(event.target.value))}
            className="w-48"
          />
          {SPEED_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              disabled={!form.autoScroll}
              onClick={() => set("speedPxPerSecond", preset.value)}
              className={`rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${form.speedPxPerSecond === preset.value ? "bg-foreground-strong text-white" : "bg-catalog-chip"}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm">Pause au survol de la souris</span>
          <Switch checked={form.pauseOnHover} onChange={(value) => set("pauseOnHover", value)} aria-label="Pause au survol" disabled={!form.autoScroll} />
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {dirty && (
          <Button variant="soft" onClick={() => setForm(settings)} disabled={save.isPending}>
            Annuler
          </Button>
        )}
        <Button variant="primary" onClick={submit} disabled={!dirty || save.isPending}>
          Enregistrer les réglages
        </Button>
      </div>
    </Card>
  );
}

/** A block's impressions, clicks and click rate over the last 7 and 30 days (public visits only: the preview isn't measured). */
function PromoStats({ stats }: { stats: AdminHomePromoStatsResponse["stats"][number] | undefined }) {
  return (
    <span className="mt-1 flex flex-col text-xs text-muted-foreground">
      <span>
        <span className="font-semibold text-foreground-strong">7 jours</span> : {formatPromoCounts(stats?.last7Days ?? NO_COUNTS)}
      </span>
      <span>
        <span className="font-semibold text-foreground-strong">30 jours</span> : {formatPromoCounts(stats?.last30Days ?? NO_COUNTS)}
      </span>
    </span>
  );
}

/** The template library: pick a model, get a draft filled with its defaults. */
function TemplatePicker({ onPick, busy }: { onPick: (template: HomePromoTemplate) => void; busy: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {HOME_PROMO_TEMPLATES.map((template) => {
        const definition = HOME_PROMO_TEMPLATE_DEFINITIONS[template];
        return (
          <button
            key={template}
            type="button"
            disabled={busy}
            onClick={() => onPick(template)}
            className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4 text-left hover:border-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong disabled:opacity-50"
          >
            <span className="font-heading text-base font-extrabold text-foreground-strong">{definition.label}</span>
            <span className="text-xs text-muted-foreground">{definition.description}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Admin › Page d'accueil: the "Offres en cours & Arrivages" rail — section
 * settings, the blocks (create from a template, edit, duplicate, delete,
 * enable, reorder by drag-and-drop) and a preview of what visitors see.
 */
export function AdminHomePromosView() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: () => adminApi<AdminHomePromosResponse>("home-promos") });
  // Beside the list, never in its way: without figures (still loading, or failed) the rows just don't show them.
  const statsQuery = useQuery({ queryKey: STATS_QUERY_KEY, queryFn: () => adminApi<AdminHomePromoStatsResponse>("home-promos/stats") });
  const statsById = new Map(statsQuery.data?.stats.map((entry) => [entry.promoId, entry]));
  // Whole-network figures (the preview is not tied to a visitor's location).
  const networkFigures = usePromotionFigures();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [previewDrafts, setPreviewDrafts] = useState(false);
  const [zoneFilter, setZoneFilter] = useState("");
  const zones = useAdminZones();

  const figures: DealFigures | null = networkFigures.isLoading
    ? null
    : { promoCount: networkFigures.promoCount, maxDiscountPercent: networkFigures.maxDiscountPercent };

  const setData = (update: (data: AdminHomePromosResponse) => AdminHomePromosResponse) =>
    queryClient.setQueryData<AdminHomePromosResponse>(QUERY_KEY, (data) => (data ? update(data) : data));
  const replacePromo = (promo: AdminHomePromo) => setData((data) => ({ ...data, promos: data.promos.map((item) => (item.id === promo.id ? promo : item)) }));
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    // The public rail too, should the admin open the home page next.
    queryClient.invalidateQueries({ queryKey: ["home-promos"] });
  };
  const onError = (failure: Error) => toast.show(failure.message, "error");

  const create = useMutation({
    mutationFn: (template: HomePromoTemplate) => adminApi<AdminHomePromo>("home-promos", { method: "POST", body: { template } }),
    onSuccess: (promo) => {
      setData((data) => ({ ...data, promos: [...data.promos, promo] }));
      setPicking(false);
      setEditingId(promo.id);
      toast.show("Brouillon créé : personnalisez-le puis publiez-le.", "success");
    },
    onError,
  });
  const toggleActive = useMutation({
    mutationFn: (promo: AdminHomePromo) => adminApi<AdminHomePromo>(`home-promos/${encodeURIComponent(promo.id)}`, { method: "PATCH", body: { isActive: !promo.isActive } }),
    onSuccess: (promo) => {
      replacePromo(promo);
      refresh();
    },
    onError,
  });
  const duplicate = useMutation({
    mutationFn: (id: string) => adminApi<AdminHomePromo>(`home-promos/${encodeURIComponent(id)}/duplicate`, { method: "POST" }),
    onSuccess: () => {
      toast.show("Bloc dupliqué (en brouillon).", "success");
      refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi<unknown>(`home-promos/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: (_data, id) => {
      if (editingId === id) setEditingId(null);
      toast.show("Bloc supprimé.", "success");
      refresh();
    },
    onError,
  });
  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminApi<AdminHomePromosResponse>("home-promos/order", { method: "PUT", body: { ids } }),
    onSuccess: (data) => {
      queryClient.setQueryData(QUERY_KEY, data);
      queryClient.invalidateQueries({ queryKey: ["home-promos"] });
    },
    onError: (failure: Error) => {
      onError(failure);
      refresh();
    },
  });

  function move(id: string, targetId: string) {
    const data = query.data;
    if (!data) return;
    const ids = moveId(
      data.promos.map((promo) => promo.id),
      id,
      targetId
    );
    // Optimistic: the list moves right away; a failure reloads it.
    setData((current) => ({ ...current, promos: ids.map((promoId) => current.promos.find((promo) => promo.id === promoId)!) }));
    reorder.mutate(ids);
  }

  if (query.isError) return <p className="text-sm text-danger">{query.error.message}</p>;
  if (!query.data) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  const { settings, promos } = query.data;
  const editing = promos.find((promo) => promo.id === editingId) ?? null;
  // The zone filter answers « what does a visitor of this zone get? » (diffusion only: a hidden target is flagged on its row).
  const shown = zoneFilter ? promos.filter((promo) => promoReachesZone(promo, zoneFilter)) : promos;
  const previewPromos = promos.filter((promo) => promo.visibility === "LIVE" || (previewDrafts && (promo.visibility === "DRAFT" || promo.visibility === "SCHEDULED")));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted-foreground">
          Les blocs « {settings.title} » : seuls les blocs publiés, activés et dans leur période apparaissent aux visiteurs, {HOME_PROMO_MAX_TILES} au plus. Les campagnes (liens) passent en premier, dans l&apos;ordre ci-dessous ; les
          blocs Épicerie et Produit, une fois par épicerie au plus, changent d&apos;ordre chaque jour.
        </p>
      </div>

      <SettingsCard
        key={JSON.stringify(settings)}
        settings={settings}
        onSaved={(saved) => {
          setData((data) => ({ ...data, settings: saved }));
          queryClient.invalidateQueries({ queryKey: ["home-promos"] });
        }}
      />

      <section aria-labelledby="promo-blocks" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="promo-blocks" className="font-heading text-lg font-extrabold text-foreground-strong">
            Blocs ({promos.length})
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-foreground-strong">
              Zone
              <select className={`${INPUT} w-auto`} value={zoneFilter} onChange={(event) => setZoneFilter(event.target.value)}>
                <option value="">Toutes les zones</option>
                {zones.data?.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                    {zone.isActive ? "" : " (inactive)"}
                  </option>
                ))}
              </select>
            </label>
            <Button variant="primary" onClick={() => setPicking((value) => !value)}>
              {picking ? "Annuler" : "Nouveau bloc"}
            </Button>
          </div>
        </div>
        {picking && <TemplatePicker onPick={(template) => create.mutate(template)} busy={create.isPending} />}

        {promos.length === 0 ? (
          <Card variant="elevated">
            <p className="text-sm text-muted-foreground">Aucun bloc : la section n&apos;apparaît pas sur la page d&apos;accueil tant qu&apos;aucun bloc n&apos;est publié.</p>
          </Card>
        ) : shown.length === 0 ? (
          <Card variant="elevated">
            <p className="text-sm text-muted-foreground">Aucun bloc n&apos;est diffusé dans cette zone.</p>
          </Card>
        ) : (
          <ol className="flex flex-col gap-2" aria-label="Ordre d'affichage (glisser-déposer, ou boutons monter/descendre)">
            {shown.map((promo, index) => {
              const period = formatPeriod(promo);
              const visibility = VISIBILITY_LABELS[promo.visibility];
              return (
                <li
                  key={promo.id}
                  draggable
                  onDragStart={(event) => {
                    setDragId(promo.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(event) => {
                    if (dragId && dragId !== promo.id) event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragId) move(dragId, promo.id);
                    setDragId(null);
                  }}
                  onDragEnd={() => setDragId(null)}
                  className={`flex flex-wrap items-center gap-3 rounded-2xl border bg-surface p-3 ${dragId === promo.id ? "border-foreground-strong opacity-60" : "border-border"} ${editingId === promo.id ? "ring-2 ring-foreground-strong" : ""}`}
                >
                  <span aria-hidden className="cursor-grab select-none px-1 text-lg text-muted-foreground">
                    ⋮⋮
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold text-foreground-strong">{promo.content.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {HOME_PROMO_TEMPLATE_DEFINITIONS[promo.template].label}
                      {period && ` · ${period}`}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded-full bg-catalog-chip px-2 py-0.5 font-semibold text-foreground-strong">{KIND_LABELS[promo.kind]}</span>
                      <span className="rounded-full bg-catalog-chip px-2 py-0.5 font-semibold text-foreground-strong">{diffusionLabel(promo)}</span>
                    </span>
                    {promo.targetInfo && (
                      <span className="truncate text-xs text-muted-foreground">
                        → {promo.targetInfo.product ? `${promo.targetInfo.product.name} · ${promo.targetInfo.shop.name}` : promo.targetInfo.shop.name}
                      </span>
                    )}
                    {statsQuery.data && <PromoStats stats={statsById.get(promo.id)} />}
                    {promo.targetInfo?.unavailableReason && (
                      <span role="alert" className="text-xs font-semibold text-danger">
                        Cible indisponible : {UNAVAILABLE_REASON_LABELS[promo.targetInfo.unavailableReason]}
                      </span>
                    )}
                    {promo.scope === "LOCAL" && promo.targetInfo && !promo.targetInfo.shop.zone && (
                      <span role="alert" className="text-xs font-semibold text-danger">
                        L&apos;épicerie n&apos;a pas de zone : ce bloc n&apos;est montré à personne.
                      </span>
                    )}
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${visibility.className}`}>{visibility.label}</span>
                  <div className="flex items-center gap-2">
                    <Switch checked={promo.isActive} onChange={() => toggleActive.mutate(promo)} aria-label={`${promo.isActive ? "Désactiver" : "Activer"} « ${promo.content.title} »`} />
                    <div className="flex">
                      <button type="button" className="rounded-lg px-2 py-1 text-sm disabled:opacity-30" disabled={index === 0 || reorder.isPending} onClick={() => move(promo.id, shown[index - 1]!.id)} aria-label={`Monter « ${promo.content.title} »`}>
                        ↑
                      </button>
                      <button
                        type="button"
                        className="rounded-lg px-2 py-1 text-sm disabled:opacity-30"
                        disabled={index === shown.length - 1 || reorder.isPending}
                        onClick={() => move(promo.id, shown[index + 1]!.id)}
                        aria-label={`Descendre « ${promo.content.title} »`}
                      >
                        ↓
                      </button>
                    </div>
                    <button type="button" className="rounded-lg bg-catalog-chip px-3 py-1 text-sm font-semibold hover:bg-catalog-chip-hover" onClick={() => setEditingId(promo.id)}>
                      Modifier
                    </button>
                    <button type="button" className="rounded-lg px-3 py-1 text-sm font-semibold hover:bg-catalog-chip" onClick={() => duplicate.mutate(promo.id)} disabled={duplicate.isPending}>
                      Dupliquer
                    </button>
                    <button
                      type="button"
                      className="rounded-lg px-3 py-1 text-sm font-semibold text-danger hover:bg-danger/10"
                      onClick={() => {
                        if (window.confirm(`Supprimer définitivement « ${promo.content.title} » ?`)) remove.mutate(promo.id);
                      }}
                      disabled={remove.isPending}
                    >
                      Supprimer
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {editing && (
        <HomePromoEditor
          key={editing.id}
          promo={editing}
          figures={figures}
          onSaved={(promo) => {
            replacePromo(promo);
            refresh();
          }}
          onClose={() => setEditingId(null)}
        />
      )}

      <section aria-labelledby="promo-preview" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="promo-preview" className="font-heading text-lg font-extrabold text-foreground-strong">
            Aperçu de la section
          </h2>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={previewDrafts} onChange={setPreviewDrafts} aria-label="Inclure les brouillons et blocs programmés" />
            Inclure brouillons et blocs programmés
          </label>
        </div>
        {!settings.enabled ? (
          <Card variant="elevated">
            <p className="text-sm text-muted-foreground">La section est masquée : rien n&apos;apparaît sur la page d&apos;accueil.</p>
          </Card>
        ) : previewPromos.length === 0 ? (
          <Card variant="elevated">
            <p className="text-sm text-muted-foreground">Aucun bloc visible pour l&apos;instant : la section n&apos;apparaît pas sur la page d&apos;accueil.</p>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="overflow-hidden rounded-2xl border border-border bg-mk-page p-4">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Ordinateur (à partir de 1024 px)</p>
              <HomePromoRail
                title={settings.title}
                items={previewPromos.map((promo) => previewTile(promo, figures))}
                autoScroll={{ enabled: settings.autoScroll, speedPxPerSecond: settings.speedPxPerSecond, pauseOnHover: settings.pauseOnHover }}
                preview
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-border bg-background">
              <p className="px-4 pt-4 text-xs font-semibold text-muted-foreground">Mobile et tablette</p>
              <div className="mk-type-native max-w-[390px] p-4">
                <HomePromoRail
                  title={settings.title}
                  items={previewPromos.map((promo) => previewTile(promo, figures))}
                  autoScroll={{ enabled: settings.autoScroll, speedPxPerSecond: settings.speedPxPerSecond, pauseOnHover: settings.pauseOnHover }}
                  scale={0.8}
                  preview
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
