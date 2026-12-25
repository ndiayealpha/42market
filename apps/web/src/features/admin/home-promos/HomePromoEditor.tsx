"use client";

import {
  type AdminHomePromo,
  HOME_PROMO_BADGE_ICONS,
  HOME_PROMO_COLOR_KEYS,
  HOME_PROMO_DESIGNS,
  HOME_PROMO_LAYOUTS,
  HOME_PROMO_TEMPLATE_DEFINITIONS,
  HOME_PROMO_THEMES,
  type HomePromoColorKey,
  type HomePromoContent,
  type HomePromoDesign,
  type HomePromoField,
  hasPlaceholderPromoTitle,
  homePromoContentSchema,
  homePromoImageUrlSchema,
  IMAGE_UPLOAD_RULES,
  isShapeDesign,
  type UpdateHomePromoRequest,
} from "@42markets/contracts";
import { type ReactNode, useId, useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import { PROMO_THEMES } from "@/src/components/organisms/PromoCard/PromoCard.themes";
import { type DealFigures, type HomePromoTileSource, toHomePromoTile } from "@/src/domain/home-promos";
import { HomePromoTile } from "@/src/features/home/HomePromoTile";
import { PROMO_DESIGNS } from "@/src/features/home/promo-designs";
import { adminApi } from "@/src/lib/backend/admin-api";
import { useToast } from "@/src/providers/toast-provider";

import { HomePromoDeliveryPicker } from "./HomePromoDeliveryPicker";
import { HomePromoTargetPicker } from "./HomePromoTargetPicker";
import {
  draftFromPromo,
  isoToLocalInput,
  localInputToIso,
  type PickedTarget,
  pickedFor,
  pickedFromPromo,
  type TargetingDraft,
  targetingProblem,
  tileSourceOf,
  toTargeting,
  VISIBILITY_LABELS,
} from "./home-promo-admin";

const INPUT = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong";

const LAYOUT_LABELS: Record<HomePromoContent["layout"], string> = { text: "Texte seul", "media-framed": "Texte + image encadrée", "media-bleed": "Texte + image pleine hauteur" };
const THEME_LABELS: Record<HomePromoContent["theme"], string> = { ciel: "Ciel", rose: "Rose", pistache: "Pistache", creme: "Crème", bordeaux: "Bordeaux", pierre: "Pierre" };
const ICON_LABELS: Record<(typeof HOME_PROMO_BADGE_ICONS)[number], string> = { zap: "Éclair", leaf: "Feuille", tag: "Étiquette", sparkle: "Étincelle", star: "Étoile", store: "Boutique", clock: "Horloge" };
const COLOR_LABELS: Record<HomePromoColorKey, string> = {
  bgFrom: "Fond (début du dégradé)",
  bgTo: "Fond (fin du dégradé)",
  title: "Titre",
  text: "Texte",
  badgeBg: "Fond du badge",
  badgeFg: "Texte du badge",
  ctaBg: "Fond du bouton",
  ctaFg: "Flèche du bouton",
};

interface Draft {
  content: HomePromoContent;
  startsAt: string;
  endsAt: string;
  /** Destination and diffusion, saved together with the content. */
  targeting: TargetingDraft;
  /** What the picker last showed of the chosen shop and product. */
  picked: PickedTarget;
}

/** A `#RRGGBB` for the color input, from the theme value (some are rgba()). */
function hexOrFallback(value: string | undefined): string {
  return value && /^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#000000";
}

function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor?: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-foreground-strong">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Admin thumbnails: the real tile at half size. */
function DesignThumb({ item }: { item: Parameters<typeof HomePromoTile>[0]["item"] }) {
  return (
    <div className="pointer-events-none h-[83px] w-[166px] overflow-hidden" aria-hidden>
      <div className="origin-top-left scale-50">
        <HomePromoTile item={item} preview />
      </div>
    </div>
  );
}

/**
 * The 22 Figma "Bannières" models (plus the classic themed tile), each
 * previewed with the promo's own text so the choice is made on the real result.
 */
function DesignPicker({
  promoId,
  content,
  figures,
  source,
  onPick,
}: {
  promoId: string;
  content: HomePromoContent;
  figures: DealFigures | null;
  source: HomePromoTileSource;
  onPick: (design: HomePromoDesign | null) => void;
}) {
  const option = (design: HomePromoDesign | null, label: string) => {
    const example = design ? PROMO_DESIGNS[design].shapeExample : undefined;
    const keepLines = content.shapeTop || content.shapeValue || content.shapeBottom;
    const item = toHomePromoTile(
      promoId,
      {
        ...content,
        design,
        ...(example && !keepLines ? { shapeTop: example.top || null, shapeValue: example.value || null, shapeBottom: example.bottom || null } : {}),
      },
      figures,
      source
    );
    const selected = content.design === design;
    return (
      <button
        key={design ?? "classic"}
        type="button"
        aria-pressed={selected}
        onClick={() => onPick(design)}
        className={`flex flex-col gap-1 rounded-xl border-2 p-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong ${
          selected ? "border-foreground-strong bg-surface" : "border-transparent hover:border-border"
        }`}
      >
        <DesignThumb item={item} />
        <span className="text-xs font-semibold text-foreground-strong">{label}</span>
      </button>
    );
  };
  const imageDesigns = HOME_PROMO_DESIGNS.filter((design) => !isShapeDesign(design));
  const shapeDesigns = HOME_PROMO_DESIGNS.filter((design) => isShapeDesign(design));
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">Classique</p>
        <div className="flex flex-wrap gap-1">{option(null, "Couleurs du thème")}</div>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">Avec image ({imageDesigns.length})</p>
        <div className="flex flex-wrap gap-1">{imageDesigns.map((design) => option(design, PROMO_DESIGNS[design].label))}</div>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">Sans image, avec forme ({shapeDesigns.length})</p>
        <div className="flex flex-wrap gap-1">{shapeDesigns.map((design) => option(design, PROMO_DESIGNS[design].label))}</div>
      </div>
    </div>
  );
}

/**
 * Configures one promo: only the fields its template exposes, a live preview
 * (the real home tile), then save as draft / publish. Dates are in the admin's
 * own time zone.
 */
export function HomePromoEditor({
  promo,
  figures,
  onSaved,
  onClose,
}: {
  promo: AdminHomePromo;
  figures: DealFigures | null;
  onSaved: (promo: AdminHomePromo) => void;
  onClose: () => void;
}) {
  const definition = HOME_PROMO_TEMPLATE_DEFINITIONS[promo.template];
  const has = (field: HomePromoField) => definition.fields.includes(field);
  const toast = useToast();
  const id = useId();
  const [draft, setDraft] = useState<Draft>({
    content: promo.content,
    startsAt: isoToLocalInput(promo.startsAtIso),
    endsAt: isoToLocalInput(promo.endsAtIso),
    targeting: draftFromPromo(promo),
    picked: pickedFromPromo(promo),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const content = draft.content;
  const { targeting } = draft;
  const picked = pickedFor(targeting, draft.picked);
  // The preview shows what customers will see: the picked shop or product's own name and prices.
  const source = tileSourceOf(targeting.kind, picked);
  const isProduct = targeting.kind === "PRODUCT";
  const set = <K extends keyof HomePromoContent>(key: K, value: HomePromoContent[K]) => setDraft((current) => ({ ...current, content: { ...current.content, [key]: value } }));
  const themeTokens = PROMO_THEMES[content.theme];

  async function uploadImage(file: File) {
    if (file.size > IMAGE_UPLOAD_RULES.maxBytes) {
      toast.show("Image trop lourde : 5 Mo maximum.", "error");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const { url } = await adminApi<{ url: string }>("home-promos/images", { method: "POST", body });
      setDraft((current) => ({ ...current, content: { ...current.content, imageUrl: url, layout: current.content.layout === "text" ? "media-framed" : current.content.layout } }));
    } catch (error) {
      toast.show((error as Error).message, "error");
    } finally {
      setUploading(false);
    }
  }

  async function save(status?: "DRAFT" | "PUBLISHED") {
    const parsed = homePromoContentSchema.safeParse(content);
    const startsAtIso = localInputToIso(draft.startsAt);
    const endsAtIso = localInputToIso(draft.endsAt);
    const nextErrors: Record<string, string> = {};
    if (!parsed.success) for (const issue of parsed.error.issues) nextErrors[String(issue.path[0])] ??= issue.message;
    if (startsAtIso && endsAtIso && new Date(endsAtIso) <= new Date(startsAtIso)) nextErrors.endsAtIso = "La fin doit être après le début.";
    const problem = targetingProblem(targeting);
    if (problem) nextErrors.target = problem;
    // Same rule as the API: a placeholder title never reaches the home page.
    if (parsed.success && (status ?? promo.status) === "PUBLISHED" && promo.isActive && hasPlaceholderPromoTitle(promo.template, parsed.data)) {
      nextErrors.title = "Remplacez « Votre titre » avant de publier.";
    }
    setErrors(nextErrors);
    if (!parsed.success || Object.keys(nextErrors).length > 0) {
      toast.show("Certains champs sont à corriger.", "error");
      return;
    }

    const body: UpdateHomePromoRequest = { content: parsed.data, targeting: toTargeting(targeting)!, startsAtIso, endsAtIso, ...(status ? { status } : {}) };
    setSaving(true);
    try {
      const saved = await adminApi<AdminHomePromo>(`home-promos/${encodeURIComponent(promo.id)}`, { method: "PATCH", body });
      toast.show(status === "PUBLISHED" ? "Bloc publié." : status === "DRAFT" ? "Bloc repassé en brouillon." : "Modifications enregistrées.", "success");
      onSaved(saved);
    } catch (error) {
      toast.show((error as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  const designSpec = content.design ? PROMO_DESIGNS[content.design] : null;

  function pickDesign(design: HomePromoDesign | null) {
    setDraft((current) => {
      const example = design ? PROMO_DESIGNS[design].shapeExample : undefined;
      const { shapeTop, shapeValue, shapeBottom } = current.content;
      // A shape model starts with its Figma example lines, to be rewritten; lines already typed are kept.
      const lines = example && !shapeTop && !shapeValue && !shapeBottom ? { shapeTop: example.top || null, shapeValue: example.value || null, shapeBottom: example.bottom || null } : {};
      return { ...current, content: { ...current.content, design, ...lines } };
    });
  }

  return (
    <Card variant="elevated" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Template · {definition.label}</p>
          <h2 className="font-heading text-xl font-extrabold text-foreground-strong">Modifier le bloc</h2>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${VISIBILITY_LABELS[promo.visibility].className}`}>{VISIBILITY_LABELS[promo.visibility].label}</span>
      </div>

      {/* Live preview: the very tile the home page renders (full size ≥1024px, shrunk to 80% below). */}
      <div className="flex flex-col gap-4 overflow-x-auto rounded-2xl bg-mk-page p-4" aria-label="Aperçu en direct">
        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Ordinateur</p>
          <HomePromoTile item={toHomePromoTile(promo.id, content, figures, source)} preview />
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Mobile et tablette</p>
          {/* Same tile as the computer, shrunk like the home page's phone rail. */}
          <div style={{ zoom: 0.8 }}>
            <HomePromoTile item={toHomePromoTile(promo.id, content, figures, source)} preview />
          </div>
        </div>
        {content.liveFigures && (
          <p className="mt-2 text-xs text-muted-foreground">
            {figures && figures.promoCount > 0 ? "Chiffres réels affichés : ils suivent les promotions en cours." : "Aucune promotion en cours : le titre saisi est affiché."}
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Badge" htmlFor={`${id}-badge`} error={errors.badgeLabel}>
          <input id={`${id}-badge`} className={INPUT} value={content.badgeLabel} maxLength={40} onChange={(event) => set("badgeLabel", event.target.value)} />
        </Field>
        {has("badgeIcon") && (
          <Field label="Icône du badge" htmlFor={`${id}-icon`}>
            <select id={`${id}-icon`} className={INPUT} value={content.badgeIcon ?? ""} onChange={(event) => set("badgeIcon", (event.target.value || null) as HomePromoContent["badgeIcon"])}>
              <option value="">Aucune</option>
              {HOME_PROMO_BADGE_ICONS.map((icon) => (
                <option key={icon} value={icon}>
                  {ICON_LABELS[icon]}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Surtitre (petites capitales, ordinateur uniquement)" htmlFor={`${id}-eyebrow`} error={errors.eyebrow}>
          <input id={`${id}-eyebrow`} className={INPUT} value={content.eyebrow ?? ""} maxLength={60} onChange={(event) => set("eyebrow", event.target.value || null)} />
        </Field>
        <Field label="Titre" htmlFor={`${id}-title`} error={errors.title} hint={content.liveFigures ? "Remplacé par « Jusqu'à -X % » quand des promotions sont en cours." : undefined}>
          <input id={`${id}-title`} className={INPUT} value={content.title} maxLength={80} onChange={(event) => set("title", event.target.value)} />
        </Field>
        {has("highlight") && !isProduct && (
          <Field label="Mise en avant (ex. « -30 % »)" htmlFor={`${id}-highlight`} error={errors.highlight}>
            <input id={`${id}-highlight`} className={INPUT} value={content.highlight ?? ""} maxLength={20} onChange={(event) => set("highlight", event.target.value || null)} />
          </Field>
        )}
        {isProduct ? (
          <p className="text-xs text-muted-foreground md:col-span-2">
            Bloc produit : la tuile affiche le nom, le prix promo, le prix barré et la remise réels du produit. La mise en avant, la description et le surtitre saisis ne sont pas utilisés.
          </p>
        ) : (
          <div className="md:col-span-2">
            <Field label="Description" htmlFor={`${id}-description`} error={errors.description}>
              <textarea id={`${id}-description`} className={INPUT} rows={2} value={content.description ?? ""} maxLength={160} onChange={(event) => set("description", event.target.value || null)} />
            </Field>
          </div>
        )}
        <Field label="Étiquette (petite pastille en bas)" htmlFor={`${id}-tag`} error={errors.tag}>
          <input id={`${id}-tag`} className={INPUT} value={content.tag ?? ""} maxLength={40} onChange={(event) => set("tag", event.target.value || null)} />
        </Field>
        {has("liveFigures") && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2">
            <span className="text-sm font-semibold text-foreground-strong">Afficher les chiffres réels des promotions</span>
            <Switch checked={content.liveFigures} onChange={(value) => set("liveFigures", value)} aria-label="Afficher les chiffres réels des promotions" />
          </div>
        )}
      </div>

      <fieldset className="grid gap-4 rounded-2xl border border-border p-4 md:grid-cols-2">
        <legend className="px-1 text-sm font-bold text-foreground-strong">Bouton et destination</legend>
        <div className="flex items-center justify-between gap-3 md:col-span-2">
          <span className="text-sm text-foreground">Afficher le bouton flèche (le bloc reste cliquable sans lui)</span>
          <Switch checked={content.ctaEnabled} onChange={(value) => set("ctaEnabled", value)} aria-label="Afficher le bouton" />
        </div>
        <Field label="Texte du bouton (lu par les lecteurs d'écran)" htmlFor={`${id}-cta`} error={errors.ctaLabel}>
          <input id={`${id}-cta`} className={INPUT} value={content.ctaLabel} maxLength={40} onChange={(event) => set("ctaLabel", event.target.value)} />
        </Field>
        <HomePromoTargetPicker
          draft={targeting}
          picked={draft.picked}
          href={content.href}
          hrefError={errors.href ?? errors.target}
          canUseImage={has("imageUrl")}
          onDraftChange={(next) => setDraft((current) => ({ ...current, targeting: next }))}
          onPick={(next) => setDraft((current) => ({ ...current, picked: next }))}
          onHrefChange={(href) => set("href", href)}
          onUseDetails={({ name, imageUrl }) =>
            setDraft((current) => {
              const image = imageUrl && homePromoImageUrlSchema.safeParse(imageUrl).success ? imageUrl : null;
              return {
                ...current,
                content: {
                  ...current.content,
                  title: name.slice(0, 80),
                  ...(image ? { imageUrl: image, imageAlt: name.slice(0, 120), layout: current.content.layout === "text" ? "media-framed" : current.content.layout } : {}),
                },
              };
            })
          }
        />
      </fieldset>

      <HomePromoDeliveryPicker
        draft={targeting}
        shopZoneName={picked.shop?.zone?.name ?? null}
        shopChosen={picked.shop !== null}
        onChange={(next) => setDraft((current) => ({ ...current, targeting: next }))}
      />

      {has("design") && (
        <fieldset className="flex flex-col gap-4 rounded-2xl border border-border p-4">
          <legend className="px-1 text-sm font-bold text-foreground-strong">Modèle visuel (ordinateur)</legend>
          <p className="text-xs text-muted-foreground">
            Le modèle fixe les couleurs du bloc sur ordinateur. Sur mobile et tablette, le bloc garde le thème et la mise en page choisis dans « Apparence ».
          </p>
          <DesignPicker promoId={promo.id} content={content} figures={figures} source={source} onPick={pickDesign} />
          {designSpec && !designSpec.shape && !content.imageUrl && (
            <p className="text-xs font-semibold text-foreground-strong">Ce modèle affiche une image à droite : ajoutez-en une dans « Image ». Sans image, le texte prend toute la largeur.</p>
          )}
          {designSpec?.shape && has("shape") && (
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Forme : ligne du haut" htmlFor={`${id}-shape-top`} error={errors.shapeTop}>
                <input id={`${id}-shape-top`} className={INPUT} value={content.shapeTop ?? ""} maxLength={24} onChange={(event) => set("shapeTop", event.target.value || null)} />
              </Field>
              <Field label="Forme : valeur (grande)" htmlFor={`${id}-shape-value`} error={errors.shapeValue} hint={isProduct ? "Remplacée par la remise réelle du produit." : "12 caractères maximum."}>
                <input id={`${id}-shape-value`} className={INPUT} value={content.shapeValue ?? ""} maxLength={12} onChange={(event) => set("shapeValue", event.target.value || null)} />
              </Field>
              <Field label="Forme : ligne du bas" htmlFor={`${id}-shape-bottom`} error={errors.shapeBottom}>
                <input id={`${id}-shape-bottom`} className={INPUT} value={content.shapeBottom ?? ""} maxLength={24} onChange={(event) => set("shapeBottom", event.target.value || null)} />
              </Field>
              <p className="text-xs text-muted-foreground md:col-span-3">Les trois lignes vides : la forme est masquée.</p>
            </div>
          )}
        </fieldset>
      )}

      <fieldset className="grid gap-4 rounded-2xl border border-border p-4 md:grid-cols-2">
        <legend className="px-1 text-sm font-bold text-foreground-strong">Apparence{designSpec ? " (mobile et tablette)" : ""}</legend>
        <Field label="Thème de couleurs" htmlFor={`${id}-theme`}>
          <select id={`${id}-theme`} className={INPUT} value={content.theme} onChange={(event) => setDraft((current) => ({ ...current, content: { ...current.content, theme: event.target.value as HomePromoContent["theme"], colors: {} } }))}>
            {HOME_PROMO_THEMES.map((theme) => (
              <option key={theme} value={theme}>
                {THEME_LABELS[theme]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Mise en page" htmlFor={`${id}-layout`} hint={content.imageUrl ? undefined : "Sans image, le bloc s'affiche en « Texte seul »."}>
          <select id={`${id}-layout`} className={INPUT} value={content.layout} onChange={(event) => set("layout", event.target.value as HomePromoContent["layout"])}>
            {HOME_PROMO_LAYOUTS.map((layout) => (
              <option key={layout} value={layout}>
                {LAYOUT_LABELS[layout]}
              </option>
            ))}
          </select>
        </Field>
        <details className="md:col-span-2">
          <summary className="cursor-pointer text-sm font-semibold text-foreground-strong">Couleurs personnalisées</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {HOME_PROMO_COLOR_KEYS.map((key) => (
              <div key={key} className="flex items-center gap-2">
                <input
                  id={`${id}-color-${key}`}
                  type="color"
                  className="h-9 w-12 cursor-pointer rounded-lg border border-border"
                  value={hexOrFallback(content.colors[key] ?? themeTokens[key])}
                  onChange={(event) => set("colors", { ...content.colors, [key]: event.target.value })}
                />
                <label htmlFor={`${id}-color-${key}`} className="flex-1 text-sm">
                  {COLOR_LABELS[key]}
                </label>
                {content.colors[key] && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline"
                    onClick={() => set("colors", Object.fromEntries(Object.entries(content.colors).filter(([colorKey]) => colorKey !== key)))}
                  >
                    Thème
                  </button>
                )}
              </div>
            ))}
          </div>
          {errors.colors && <p className="mt-2 text-xs text-danger">{errors.colors}</p>}
        </details>
      </fieldset>

      {has("imageUrl") && (
        <fieldset className="grid gap-4 rounded-2xl border border-border p-4 md:grid-cols-2">
          <legend className="px-1 text-sm font-bold text-foreground-strong">Image</legend>
          <div className="flex flex-wrap items-center gap-2 md:col-span-2">
            <PhotoPickButton onPick={uploadImage} disabled={uploading} className="rounded-xl bg-catalog-chip px-4 py-2 text-sm font-bold text-foreground-strong hover:bg-catalog-chip-hover">
              {uploading ? "Envoi…" : content.imageUrl ? "Remplacer l'image" : "Ajouter une image"}
            </PhotoPickButton>
            {content.imageUrl && (
              <button type="button" className="text-sm text-danger underline" onClick={() => setDraft((current) => ({ ...current, content: { ...current.content, imageUrl: null, imageAlt: null } }))}>
                Retirer l&apos;image
              </button>
            )}
            <p className="w-full text-xs text-muted-foreground">JPEG, PNG ou WebP, 5 Mo maximum. Format paysage conseillé (4:3).</p>
          </div>
          {content.imageUrl && (
            <div className="md:col-span-2">
              <Field label="Description de l'image (accessibilité)" htmlFor={`${id}-alt`} error={errors.imageAlt}>
                <input id={`${id}-alt`} className={INPUT} value={content.imageAlt ?? ""} maxLength={120} onChange={(event) => set("imageAlt", event.target.value || null)} />
              </Field>
            </div>
          )}
        </fieldset>
      )}

      <fieldset className="grid gap-4 rounded-2xl border border-border p-4 md:grid-cols-2">
        <legend className="px-1 text-sm font-bold text-foreground-strong">Publication</legend>
        <Field label="Début (facultatif)" htmlFor={`${id}-start`} hint="Vide : dès la publication.">
          <input id={`${id}-start`} type="datetime-local" className={INPUT} value={draft.startsAt} onChange={(event) => setDraft((current) => ({ ...current, startsAt: event.target.value }))} />
        </Field>
        <Field label="Fin (facultatif)" htmlFor={`${id}-end`} hint="Vide : sans date de fin." error={errors.endsAtIso}>
          <input id={`${id}-end`} type="datetime-local" className={INPUT} value={draft.endsAt} onChange={(event) => setDraft((current) => ({ ...current, endsAt: event.target.value }))} />
        </Field>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="soft" onClick={onClose} disabled={saving}>
          Fermer
        </Button>
        {promo.status === "PUBLISHED" && (
          <Button variant="soft" onClick={() => save("DRAFT")} disabled={saving}>
            Repasser en brouillon
          </Button>
        )}
        <Button variant="soft" onClick={() => save()} disabled={saving}>
          {promo.status === "PUBLISHED" ? "Enregistrer" : "Enregistrer le brouillon"}
        </Button>
        {promo.status === "DRAFT" && (
          <Button variant="primary" onClick={() => save("PUBLISHED")} disabled={saving}>
            Publier
          </Button>
        )}
      </div>
    </Card>
  );
}
