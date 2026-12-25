"use client";

import { exceedsMaxPromoDiscount, MAX_PROMO_DISCOUNT_PERCENT, PROMO_DISCOUNT_WARNING_PERCENT } from "@42markets/contracts";
import { useRouter } from "next/navigation";
import { forwardRef, useState, type FormEvent, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { applyDiscountPercent, type MerchantStockItem } from "@/src/domain/merchant-stock";
import { useMerchantStockItem, useMerchantStockPage } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { parseDecimal } from "./MerchantProductFormFields";
import { MerchantStockIcon } from "./MerchantStockIcons";
import { StockButton } from "./MerchantStockUi";

type Mechanic = "percent" | "price" | "anti-gaspi";

/**
 * The Figma "Mécanique d'offre" list. Only what the product model can
 * really run is selectable (a crossed-out price, set as a % or as the final
 * price, and the anti-gaspi flow); every other mechanic is listed, disabled,
 * as coming soon — nothing pretends to work.
 */
const MECHANIC_GROUPS: ReadonlyArray<{ label: string; options: ReadonlyArray<{ value: Mechanic | string; label: string; enabled: boolean }> }> = [
  {
    label: "Remises & Prix",
    options: [
      { value: "percent", label: "Remise immédiate (%)", enabled: true },
      { value: "price", label: "Prix barré / Prix choc / Prix rond", enabled: true },
      { value: "anti-gaspi", label: "Anti-gaspillage / Date courte", enabled: true },
      { value: "flash", label: "Vente flash / Promo week-end", enabled: false },
      { value: "destockage", label: "Déstockage / Fin de série", enabled: false },
    ],
  },
  {
    label: "Lots & Quantités",
    options: [
      { value: "1+1", label: "1 acheté = 1 offert", enabled: false },
      { value: "2+1", label: "2 achetés = 1 offert", enabled: false },
      { value: "2e-50", label: "2e produit à -50 %", enabled: false },
      { value: "pack", label: "Lot économique / Pack / Offre duo", enabled: false },
      { value: "volume", label: "Prix dégressifs / Remise sur volume", enabled: false },
    ],
  },
  {
    label: "Fidélité & Codes",
    options: [
      { value: "fidelite", label: "Cagnottage / Fidélité", enabled: false },
      { value: "code", label: "Code promo / Coupon digital", enabled: false },
    ],
  },
  {
    label: "Saisonnier & Animations",
    options: [
      { value: "lancement", label: "Lancement / Découverte / Dégustation", enabled: false },
      { value: "fetes", label: "Fêtes & saisons / Soldes", enabled: false },
    ],
  },
];

const CHANNELS = [
  { value: "click-collect", label: "Click & Collect", enabled: true },
  { value: "drive", label: "Offre Drive", enabled: false },
  { value: "magasin", label: "Exclusif en magasin", enabled: false },
  { value: "tous", label: "Tous canaux", enabled: false },
];

const SELECT =
  "h-10 w-full appearance-none border border-catalog-line-strong bg-auth-input-tint bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23210d0b%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_10px_center] bg-no-repeat pr-9 pl-3 text-[15px] text-foreground-strong focus:border-foreground-strong focus:outline-none";

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] text-catalog-text-secondary">
        {label}
      </label>
      {children}
    </div>
  );
}

export interface MerchantPromoConfiguratorProps {
  /** Product to preselect (`?produit=` — from the ⋮ menu's "Créer une offre promotionnelle"). */
  initialProductId?: string;
  canWrite: boolean;
}

/** Promotions › "Configurer une nouvelle offre": puts a real crossed-out price on one product (the same patch the fiche produit sends). */
export const MerchantPromoConfigurator = forwardRef<HTMLSelectElement, MerchantPromoConfiguratorProps>(function MerchantPromoConfigurator({ initialProductId, canWrite }, productSelectRef) {
  const products = useMerchantStockPage("actifs", "", { limit: 50 });
  const preselected = useMerchantStockItem(initialProductId ?? "");
  const updateItem = useUpdateMerchantStockItem();
  const toast = useToast();
  const router = useRouter();
  const [productId, setProductId] = useState(initialProductId ?? "");
  const [mechanic, setMechanic] = useState<Mechanic>("percent");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const options: MerchantStockItem[] = [...products.items];
  if (initialProductId && preselected.item && !options.some((item) => item.id === preselected.item?.id)) options.unshift(preselected.item);
  const byAisle = options.reduce<Map<string, MerchantStockItem[]>>((groups, item) => groups.set(item.category, [...(groups.get(item.category) ?? []), item]), new Map());
  const product = options.find((item) => item.id === productId) ?? null;
  const reference = product ? (product.compareAtPrice ?? product.price) : null;

  const parsed = parseDecimal(value);
  const preview =
    product && reference !== null && Number.isFinite(parsed) && parsed > 0
      ? mechanic === "percent" && parsed < 100
        ? applyDiscountPercent(reference, parsed)
        : mechanic === "price" && parsed < reference
          ? parsed
          : null
      : null;
  const previewPercent = preview !== null && reference !== null ? Math.round((1 - preview / reference) * 100) : null;
  // Deep but allowed: a second look, never a block (the API refuses past MAX_PROMO_DISCOUNT_PERCENT).
  const deepDiscount = previewPercent !== null && previewPercent > PROMO_DISCOUNT_WARNING_PERCENT && previewPercent <= MAX_PROMO_DISCOUNT_PERCENT;

  function publish(event: FormEvent) {
    event.preventDefault();
    if (!product || reference === null) return setError("Choisissez un produit.");
    if (mechanic === "anti-gaspi") return router.push(routes.commercant.stockAntiGaspi(product.id));
    if (mechanic === "percent" && (!Number.isFinite(parsed) || parsed < 1 || parsed > MAX_PROMO_DISCOUNT_PERCENT)) return setError(`Indiquez une remise entre 1 et ${MAX_PROMO_DISCOUNT_PERCENT} %.`);
    if (mechanic === "price" && (!Number.isFinite(parsed) || parsed <= 0 || parsed >= reference)) return setError(`Le prix promo doit être inférieur à ${formatPrice(reference)}.`);
    if (mechanic === "price" && exceedsMaxPromoDiscount(Math.round(parsed * 100), Math.round(reference * 100))) return setError(`La remise ne peut pas dépasser ${MAX_PROMO_DISCOUNT_PERCENT} % du prix habituel.`);
    setError(null);
    // A fresh promo starts now: drop a window left over from an expired one.
    const freshWindow = product.isPromo ? {} : { promoStartIso: undefined, promoEndIso: undefined };
    const patch: Partial<MerchantStockItem> =
      mechanic === "percent"
        ? { isPromo: true, discountPercent: Math.round(parsed), compareAtPrice: reference, ...freshWindow }
        : { isPromo: true, price: Math.round(parsed * 100) / 100, compareAtPrice: reference, ...freshWindow };
    updateItem.mutate(
      { id: product.id, patch },
      {
        onSuccess: (saved) => {
          toast.show(`Offre publiée : ${saved.name} à ${formatPrice(saved.price)} au lieu de ${formatPrice(saved.compareAtPrice ?? reference)}.`, "success");
          setValue("");
        },
      }
    );
  }

  return (
    <section aria-labelledby="promo-config-title" className="border border-(--merchant-line,var(--border)) bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="promo-config-title" className="flex items-center gap-2.5 font-heading text-xl font-semibold text-(--merchant-ink,var(--foreground-strong))">
          <MerchantStockIcon name="wand" size={20} />
          Configurer une nouvelle offre
        </h3>
        <p className="text-[13px] text-catalog-text-secondary">Remise immédiate, prix barré ou anti-gaspi • lots, codes et fidélité bientôt</p>
      </div>
      <form onSubmit={publish} className="mt-4 grid items-end gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto]" noValidate>
        <Labeled label="Produit" htmlFor="promo-product">
          <select ref={productSelectRef} id="promo-product" className={SELECT} value={productId} onChange={(event) => setProductId(event.target.value)} disabled={!canWrite}>
            <option value="">{products.isLoading ? "Chargement…" : "Choisir un produit"}</option>
            {[...byAisle.entries()].map(([aisle, items]) => (
              <optgroup key={aisle} label={aisle}>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — {formatPrice(item.price)}
                    {item.isPromo ? " (promo en cours)" : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Labeled>
        <Labeled label="Mécanique d'offre" htmlFor="promo-mechanic">
          <select id="promo-mechanic" className={SELECT} value={mechanic} onChange={(event) => setMechanic(event.target.value as Mechanic)} disabled={!canWrite}>
            {MECHANIC_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.value} value={option.value} disabled={!option.enabled}>
                    {option.label}
                    {option.enabled ? "" : " — bientôt"}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Labeled>
        <Labeled label={mechanic === "price" ? "Prix promo (€)" : mechanic === "percent" ? "Remise (%)" : "Remise"} htmlFor="promo-value">
          <div className="relative">
            <input
              id="promo-value"
              inputMode="decimal"
              className="h-10 w-full border border-catalog-line-strong bg-auth-input-tint pr-9 pl-3 text-[15px] text-foreground-strong placeholder:text-ink-muted focus:border-foreground-strong focus:outline-none disabled:opacity-60"
              placeholder={mechanic === "price" ? (reference ? formatPrice(reference * 0.8).replace(" €", "") : "3,90") : mechanic === "percent" ? "25" : "Réglée à l'étape suivante"}
              value={mechanic === "anti-gaspi" ? "" : value}
              onChange={(event) => {
                setValue(event.target.value);
                setError(null);
              }}
              disabled={!canWrite || mechanic === "anti-gaspi"}
              aria-describedby="promo-preview"
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-muted">{mechanic === "price" ? "€" : mechanic === "percent" ? "%" : ""}</span>
          </div>
        </Labeled>
        <Labeled label="Canal" htmlFor="promo-channel">
          <select id="promo-channel" className={SELECT} defaultValue="click-collect" disabled={!canWrite}>
            {CHANNELS.map((channel) => (
              <option key={channel.value} value={channel.value} disabled={!channel.enabled}>
                {channel.label}
                {channel.enabled ? "" : " — bientôt"}
              </option>
            ))}
          </select>
        </Labeled>
        <StockButton type="submit" size="lg" icon={mechanic === "anti-gaspi" ? <Icon name="arrow-right" size={16} decorative /> : <MerchantStockIcon name="check" size={16} />} disabled={!canWrite || updateItem.isPending} aria-busy={updateItem.isPending} className="!min-h-10">
          {mechanic === "anti-gaspi" ? "Continuer" : updateItem.isPending ? "Publication…" : "Publier l'offre"}
        </StockButton>
      </form>
      <p id="promo-preview" className="mt-2 min-h-5 text-[13px]" aria-live="polite">
        {error ? (
          <span role="alert" className="text-catalog-danger">
            {error}
          </span>
        ) : preview !== null && product && reference !== null ? (
          <span className="text-catalog-success">
            Aperçu client : {formatPrice(preview)} au lieu de {formatPrice(reference)} (-{previewPercent}%)
          </span>
        ) : !canWrite ? (
          <span className="text-ink-muted">Lecture seule : votre rôle ne permet pas de créer une offre.</span>
        ) : null}
      </p>
      {deepDiscount && !error && (
        <p role="status" className="text-[13px] text-[#7a5a00]">
          Remise de {previewPercent} % : c&apos;est une très grosse remise, vérifiez le prix avant de publier.
        </p>
      )}
    </section>
  );
});
