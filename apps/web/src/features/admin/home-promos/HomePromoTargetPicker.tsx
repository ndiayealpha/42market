"use client";

import type { HomePromoProductOption, HomePromoShopOption } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";

import { adminApi } from "@/src/lib/backend/admin-api";
import { formatPrice } from "@/src/lib/format";

import {
  changeKind,
  DESTINATION_SUGGESTIONS,
  formatPromotion,
  KIND_LABELS,
  type PickedTarget,
  pickedFor,
  type TargetingDraft,
  UNAVAILABLE_REASON_LABELS,
} from "./home-promo-admin";

const INPUT = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong";
const ROW = "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-catalog-chip";
const LINK_BUTTON = "rounded-xl px-3 py-1.5 text-xs font-bold text-foreground-strong underline";
const CHIP_BUTTON = "rounded-xl bg-catalog-chip px-3 py-1.5 text-xs font-bold text-foreground-strong hover:bg-catalog-chip-hover";
const KINDS = ["SHOP", "PRODUCT", "LINK"] as const;

function useDebounced(value: string, delayMs = 250): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/** The shop search: type to filter the shops customers can see, pick one. */
function ShopSearch({ onPick, onCancel }: { onPick: (shop: HomePromoShopOption) => void; onCancel?: () => void }) {
  const id = useId();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const shops = useQuery({
    queryKey: ["admin-home-promo-targets", "shops", q],
    queryFn: () => adminApi<{ shops: HomePromoShopOption[] }>(`home-promos/targets/shops?q=${encodeURIComponent(q)}`),
  });
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <label htmlFor={`${id}-search`} className="text-sm font-semibold text-foreground-strong">
        Rechercher une épicerie
      </label>
      <input id={`${id}-search`} type="search" className={INPUT} value={search} placeholder="Nom de l'épicerie" onChange={(event) => setSearch(event.target.value)} />
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto" aria-label="Épiceries" aria-busy={shops.isFetching}>
        {shops.data?.shops.map((shop) => (
          <li key={shop.id}>
            <button type="button" onClick={() => onPick(shop)} className={ROW}>
              <span className="font-semibold text-foreground-strong">{shop.name}</span>
              <span className="text-xs text-muted-foreground">{[shop.city, shop.zone?.name].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
      </ul>
      {shops.data?.shops.length === 0 && <p className="text-sm text-muted-foreground">Aucune épicerie visible des clients ne correspond.</p>}
      {shops.isError && <p className="text-sm text-danger">La recherche a échoué. Réessayez dans un instant.</p>}
      {onCancel && (
        <button type="button" className="self-start text-xs text-muted-foreground underline" onClick={onCancel}>
          Annuler
        </button>
      )}
    </div>
  );
}

/** The products of ONE shop (never another's), each flagged when the block couldn't show it. */
function ProductSearch({ shopId, onPick, onCancel }: { shopId: string; onPick: (product: HomePromoProductOption) => void; onCancel?: () => void }) {
  const id = useId();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const products = useQuery({
    queryKey: ["admin-home-promo-targets", "products", shopId, q],
    queryFn: () => adminApi<{ products: HomePromoProductOption[] }>(`home-promos/targets/products?shopId=${encodeURIComponent(shopId)}&q=${encodeURIComponent(q)}`),
  });
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
      <label htmlFor={`${id}-search`} className="text-sm font-semibold text-foreground-strong">
        Rechercher un produit de cette épicerie
      </label>
      <input id={`${id}-search`} type="search" className={INPUT} value={search} placeholder="Nom du produit" onChange={(event) => setSearch(event.target.value)} />
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto" aria-label="Produits" aria-busy={products.isFetching}>
        {products.data?.products.map((product) => (
          <li key={product.id}>
            <button type="button" onClick={() => onPick(product)} className={ROW}>
              <span className="min-w-0">
                <span className="block truncate font-semibold text-foreground-strong">{product.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {product.packagingLabel}
                  {product.unavailableReason && <span className="font-semibold text-danger"> · bloc masqué : {UNAVAILABLE_REASON_LABELS[product.unavailableReason]}</span>}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs font-semibold text-foreground-strong">
                {formatPrice(product.price)}
                {product.compareAtPrice !== null && <span className="block font-normal text-muted-foreground line-through">{formatPrice(product.compareAtPrice)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {products.data?.products.length === 0 && <p className="text-sm text-muted-foreground">Aucun produit actif ne correspond dans cette épicerie.</p>}
      {products.isError && <p className="text-sm text-danger">La recherche a échoué. Réessayez dans un instant.</p>}
      {onCancel && (
        <button type="button" className="self-start text-xs text-muted-foreground underline" onClick={onCancel}>
          Annuler
        </button>
      )}
    </div>
  );
}

/**
 * The block's destination: a shop's page, one of THAT shop's products, or a
 * campaign link. A product is picked after its shop, among its products
 * only; its prices and promotion are shown here but never edited — they
 * stay the shop's. The API turns a shop or product into the link.
 */
export function HomePromoTargetPicker({
  draft,
  picked,
  href,
  hrefError,
  canUseImage,
  onDraftChange,
  onPick,
  onHrefChange,
  onUseDetails,
}: {
  draft: TargetingDraft;
  picked: PickedTarget;
  href: string;
  hrefError?: string;
  canUseImage: boolean;
  onDraftChange: (next: TargetingDraft) => void;
  onPick: (next: PickedTarget) => void;
  onHrefChange: (href: string) => void;
  onUseDetails: (details: { name: string; imageUrl: string | null }) => void;
}) {
  const id = useId();
  const current = pickedFor(draft, picked);
  const [changingShop, setChangingShop] = useState(false);
  const [changingProduct, setChangingProduct] = useState(false);
  const showShopSearch = !current.shop || changingShop;
  const showProductSearch = Boolean(draft.shopId) && (!current.product || changingProduct);

  function pickShop(shop: HomePromoShopOption) {
    setChangingShop(false);
    setChangingProduct(false);
    onPick({ shop, product: null });
    // Another shop: its own products only, so the previous product goes.
    onDraftChange({ ...draft, shopId: shop.id, productId: null });
    if (draft.kind === "SHOP") onHrefChange(`/main/epiceries/${shop.slug}`);
  }

  function pickProduct(product: HomePromoProductOption) {
    setChangingProduct(false);
    onPick({ shop: current.shop, product });
    onDraftChange({ ...draft, productId: product.id });
  }

  const shopSummary = current.shop && !showShopSearch && (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{draft.kind === "SHOP" ? "Page de l'épicerie" : "Épicerie"}</p>
        <p className="truncate text-sm font-semibold text-foreground-strong">{[current.shop.name, current.shop.city].filter(Boolean).join(" · ")}</p>
        <p className="text-xs text-muted-foreground">{current.shop.zone ? `Zone : ${current.shop.zone.name}` : "Aucune zone pour cette épicerie."}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {draft.kind === "SHOP" && canUseImage && current.shop.imageUrl && (
          <button type="button" className={CHIP_BUTTON} onClick={() => onUseDetails({ name: current.shop!.name, imageUrl: current.shop!.imageUrl })}>
            Reprendre la photo et le nom
          </button>
        )}
        <button type="button" className={LINK_BUTTON} onClick={() => setChangingShop(true)}>
          Changer
        </button>
      </div>
    </div>
  );

  const product = current.product;
  const productSummary = product && !showProductSearch && (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-background px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Fiche produit</p>
          <p className="truncate text-sm font-semibold text-foreground-strong">
            {product.name} · {product.shopName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canUseImage && product.imageUrl && (
            <button type="button" className={CHIP_BUTTON} onClick={() => onUseDetails({ name: product.name, imageUrl: product.imageUrl })}>
              Reprendre la photo et le nom
            </button>
          )}
          <button type="button" className={LINK_BUTTON} onClick={() => setChangingProduct(true)}>
            Changer
          </button>
        </div>
      </div>
      <p className="text-xs text-foreground">
        {product.promotion ? `Promotion du produit : ${formatPromotion(product.promotion)}` : `Prix : ${formatPrice(product.price)} (aucune promotion)`}
      </p>
      <p className="text-xs text-muted-foreground">Prix et promotion sont ceux du produit : ils se modifient dans l&apos;espace de l&apos;épicerie, pas ici.</p>
      {product.unavailableReason && (
        <p role="alert" className="text-xs font-semibold text-danger">
          Pas de promo affichable ({UNAVAILABLE_REASON_LABELS[product.unavailableReason]}) : le bloc sera masqué de la page d&apos;accueil.
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-3 md:col-span-2">
      <div role="radiogroup" aria-label="Type de destination" className="flex flex-wrap gap-2">
        {KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={draft.kind === kind}
            onClick={() => {
              setChangingShop(false);
              setChangingProduct(false);
              onDraftChange(changeKind(draft, kind));
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${draft.kind === kind ? "bg-foreground-strong text-surface" : "bg-catalog-chip text-foreground-strong hover:bg-catalog-chip-hover"}`}
          >
            {KIND_LABELS[kind]}
          </button>
        ))}
      </div>

      {draft.kind === "LINK" && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-href`} className="text-sm font-semibold text-foreground-strong">
            Destination de la campagne
          </label>
          <input id={`${id}-href`} className={INPUT} list={`${id}-destinations`} value={href} onChange={(event) => onHrefChange(event.target.value)} />
          <datalist id={`${id}-destinations`}>
            {DESTINATION_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion.href} value={suggestion.href}>
                {suggestion.label}
              </option>
            ))}
          </datalist>
          <p className="text-xs text-muted-foreground">Page du site (/main/…) ou adresse https://</p>
          {hrefError && (
            <p role="alert" className="text-xs text-danger">
              {hrefError}
            </p>
          )}
        </div>
      )}

      {draft.kind !== "LINK" && (
        <>
          {shopSummary}
          {showShopSearch && <ShopSearch onPick={pickShop} onCancel={current.shop ? () => setChangingShop(false) : undefined} />}
          {draft.kind === "PRODUCT" && draft.shopId && !showShopSearch && (
            <>
              {productSummary}
              {showProductSearch && <ProductSearch shopId={draft.shopId} onPick={pickProduct} onCancel={product ? () => setChangingProduct(false) : undefined} />}
            </>
          )}
        </>
      )}
    </div>
  );
}
