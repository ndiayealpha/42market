"use client";

import type { AdminHomePromo, HomePromoProductOption, HomePromoShopOption, HomePromoTarget } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";

import { adminApi } from "@/src/lib/backend/admin-api";
import { formatPrice } from "@/src/lib/format";

import { DESTINATION_SUGGESTIONS } from "./home-promo-admin";

const INPUT = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong";

type Mode = "LINK" | "SHOP" | "PRODUCT";

/** What the picker shows for the chosen target; `imageUrl` feeds « Reprendre la photo et le nom ». */
export interface PickedTarget {
  shopName: string;
  productName: string | null;
  imageUrl: string | null;
  available: boolean;
}

function useDebounced(value: string, delayMs = 250): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * The block's destination: a free link, a shop's page or one of its products,
 * picked from what customers can see. The API turns a target into the link
 * (and keeps it right if the slug changes).
 */
export function HomePromoTargetPicker({
  target,
  href,
  initialInfo,
  hrefError,
  canUseImage,
  onChange,
  onUseDetails,
  onIncompleteChange,
}: {
  target: HomePromoTarget | null;
  href: string;
  initialInfo: AdminHomePromo["targetInfo"];
  hrefError?: string;
  canUseImage: boolean;
  onChange: (next: { target: HomePromoTarget | null; href?: string }) => void;
  onUseDetails: (details: { name: string; imageUrl: string | null }) => void;
  /** True while "Une épicerie"/"Un produit" is selected but nothing picked yet: the block can't be saved. */
  onIncompleteChange: (incomplete: boolean) => void;
}) {
  const id = useId();
  const [mode, setMode] = useState<Mode>(target ? target.type : "LINK");
  const [picked, setPicked] = useState<PickedTarget | null>(
    target && initialInfo ? { shopName: initialInfo.shopName, productName: initialInfo.productName, imageUrl: null, available: initialInfo.available } : null
  );
  const [searching, setSearching] = useState(!target);
  const [search, setSearch] = useState("");
  const [shopFilter, setShopFilter] = useState("");
  const q = useDebounced(search.trim());
  const incomplete = mode !== "LINK" && target?.type !== mode;
  useEffect(() => onIncompleteChange(incomplete), [incomplete, onIncompleteChange]);

  const shops = useQuery({
    queryKey: ["admin-home-promo-targets", "shops", mode === "SHOP" ? q : ""],
    queryFn: () => adminApi<{ shops: HomePromoShopOption[] }>(`home-promos/targets/shops?q=${encodeURIComponent(mode === "SHOP" ? q : "")}`),
    enabled: mode !== "LINK",
  });
  const products = useQuery({
    queryKey: ["admin-home-promo-targets", "products", q, shopFilter],
    queryFn: () => adminApi<{ products: HomePromoProductOption[] }>(`home-promos/targets/products?q=${encodeURIComponent(q)}${shopFilter ? `&shopId=${encodeURIComponent(shopFilter)}` : ""}`),
    enabled: mode === "PRODUCT" && searching,
  });

  function switchMode(next: Mode) {
    setMode(next);
    setSearch("");
    if (next === "LINK") {
      setPicked(null);
      onChange({ target: null });
      return;
    }
    if (target?.type === next) {
      setSearching(false);
      return;
    }
    setPicked(null);
    setSearching(true);
  }

  function pickShop(shop: HomePromoShopOption) {
    setPicked({ shopName: shop.name, productName: null, imageUrl: shop.imageUrl, available: true });
    setSearching(false);
    onChange({ target: { type: "SHOP", shopId: shop.id }, href: `/main/epiceries/${shop.slug}` });
  }

  function pickProduct(product: HomePromoProductOption) {
    setPicked({ shopName: product.shopName, productName: product.name, imageUrl: product.imageUrl, available: true });
    setSearching(false);
    onChange({ target: { type: "PRODUCT", productId: product.id } });
  }

  const modes: Array<{ value: Mode; label: string }> = [
    { value: "SHOP", label: "Une épicerie" },
    { value: "PRODUCT", label: "Un produit" },
    { value: "LINK", label: "Autre page / lien" },
  ];

  return (
    <div className="flex flex-col gap-3 md:col-span-2">
      <div role="radiogroup" aria-label="Type de destination" className="flex flex-wrap gap-2">
        {modes.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={mode === option.value}
            onClick={() => switchMode(option.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${mode === option.value ? "bg-foreground-strong text-surface" : "bg-catalog-chip text-foreground-strong hover:bg-catalog-chip-hover"}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {mode === "LINK" && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-href`} className="text-sm font-semibold text-foreground-strong">
            Destination
          </label>
          <input id={`${id}-href`} className={INPUT} list={`${id}-destinations`} value={href} onChange={(event) => onChange({ target: null, href: event.target.value })} />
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

      {mode !== "LINK" && picked && !searching && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{picked.productName ? "Fiche produit" : "Page de l'épicerie"}</p>
            <p className="truncate text-sm font-semibold text-foreground-strong">
              {picked.productName ? `${picked.productName} · ${picked.shopName}` : picked.shopName}
            </p>
            {!picked.available && (
              <p role="alert" className="text-xs text-danger">
                {picked.productName ? "Ce produit" : "Cette épicerie"} n&apos;est plus visible des clients : le bloc est masqué de la page d&apos;accueil.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {canUseImage && picked.imageUrl && (
              <button
                type="button"
                className="rounded-xl bg-catalog-chip px-3 py-1.5 text-xs font-bold text-foreground-strong hover:bg-catalog-chip-hover"
                onClick={() => onUseDetails({ name: picked.productName ?? picked.shopName, imageUrl: picked.imageUrl })}
              >
                Reprendre la photo et le nom
              </button>
            )}
            <button type="button" className="rounded-xl px-3 py-1.5 text-xs font-bold text-foreground-strong underline" onClick={() => setSearching(true)}>
              Changer
            </button>
          </div>
        </div>
      )}

      {mode !== "LINK" && (searching || !picked) && (
        <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-search`} className="text-sm font-semibold text-foreground-strong">
                {mode === "SHOP" ? "Rechercher une épicerie" : "Rechercher un produit"}
              </label>
              <input id={`${id}-search`} type="search" className={INPUT} value={search} placeholder={mode === "SHOP" ? "Nom de l'épicerie" : "Nom du produit"} onChange={(event) => setSearch(event.target.value)} />
            </div>
            {mode === "PRODUCT" && (
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-shop`} className="text-sm font-semibold text-foreground-strong">
                  Épicerie
                </label>
                <select id={`${id}-shop`} className={INPUT} value={shopFilter} onChange={(event) => setShopFilter(event.target.value)}>
                  <option value="">Toutes les épiceries</option>
                  {shops.data?.shops.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto" aria-label="Résultats" aria-busy={mode === "SHOP" ? shops.isFetching : products.isFetching}>
            {mode === "SHOP" &&
              shops.data?.shops.map((shop) => (
                <li key={shop.id}>
                  <button type="button" onClick={() => pickShop(shop)} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-catalog-chip">
                    <span className="font-semibold text-foreground-strong">{shop.name}</span>
                    {shop.city && <span className="text-xs text-muted-foreground">{shop.city}</span>}
                  </button>
                </li>
              ))}
            {mode === "PRODUCT" &&
              products.data?.products.map((product) => (
                <li key={product.id}>
                  <button type="button" onClick={() => pickProduct(product)} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-catalog-chip">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-foreground-strong">{product.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {product.shopName} · {product.packagingLabel}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-foreground-strong">{formatPrice(product.price)}</span>
                  </button>
                </li>
              ))}
          </ul>
          {((mode === "SHOP" && shops.data?.shops.length === 0) || (mode === "PRODUCT" && products.data?.products.length === 0)) && (
            <p className="text-sm text-muted-foreground">Aucun résultat parmi les {mode === "SHOP" ? "épiceries visibles des clients" : "produits actifs des épiceries visibles"}.</p>
          )}
          {(mode === "SHOP" ? shops.isError : products.isError) && <p className="text-sm text-danger">La recherche a échoué. Réessayez dans un instant.</p>}
          {picked && (
            <button type="button" className="self-start text-xs text-muted-foreground underline" onClick={() => setSearching(false)}>
              Annuler
            </button>
          )}
        </div>
      )}

      {incomplete && <p className="text-xs text-danger">Choisissez {mode === "SHOP" ? "une épicerie" : "un produit"} dans la liste.</p>}
    </div>
  );
}
