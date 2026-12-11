"use client";

import { catalogCategorySlugSchema, looksLikeGtin, normalizeGtin, STANDARD_AISLES, type CatalogProductDto } from "@42markets/contracts";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { useCatalogSearch } from "@/src/hooks/useMerchantStock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { merchantStockRepository } from "@/src/services/merchant-stock.repository";

import { BarcodeScanButton } from "./BarcodeScanButton";
import { MerchantStockIcon } from "./MerchantStockIcons";
import { StockButton, StockPill } from "./MerchantStockUi";

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;
const AISLES = STANDARD_AISLES.filter((aisle) => catalogCategorySlugSchema.safeParse(aisle.slug).success);

/** What "Produit introuvable ?" pre-fills: the barcode if the search was one, else the typed name. */
export interface CreatePrefill {
  name?: string;
  gtin?: string;
}

export interface MerchantCatalogSearchProps {
  /** The field's text — owned by the parent so it survives a trip to the add form. */
  text: string;
  onTextChange: (text: string) => void;
  onSelect: (product: CatalogProductDto) => void;
  onCreate: (prefill: CreatePrefill) => void;
  canWrite: boolean;
}

function prefillOf(text: string): CreatePrefill {
  const trimmed = text.trim();
  if (!trimmed) return {};
  return looksLikeGtin(trimmed) ? { gtin: normalizeGtin(trimmed) } : { name: trimmed };
}

/**
 * Stocks › Ajouter des produits: one field over the whole 42 Markets
 * catalog (name, brand, barcode or reference). Typing is debounced; Enter or
 * a scan searches at once, and a barcode that matches exactly one product
 * opens its form straight away.
 */
export function MerchantCatalogSearch({ text, onTextChange, onSelect, onCreate, canWrite }: MerchantCatalogSearchProps) {
  const [debounced, setDebounced] = useState(text);
  const [rayon, setRayon] = useState<string | undefined>(undefined);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const search = useCatalogSearch(debounced, { rayon, limit: PAGE_SIZE });
  const isTyping = text.trim() !== debounced.trim();
  const isSearching = isTyping || search.isLoading || search.isFetching;

  useEffect(() => () => clearTimeout(timeoutRef.current), []);
  useEffect(() => inputRef.current?.focus(), []);

  function change(value: string) {
    onTextChange(value);
    setScanMessage(null);
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setDebounced(value), DEBOUNCE_MS);
  }

  /** A barcode (scanned or typed + Enter) goes straight to its product when there's exactly one. */
  async function searchNow(value: string) {
    clearTimeout(timeoutRef.current);
    setDebounced(value);
    if (!looksLikeGtin(value)) return;
    const code = normalizeGtin(value);
    try {
      const { items } = await merchantStockRepository.searchCatalog({
        q: code,
        limit: 2,
      });
      const exact = items.filter((item) => item.gtin === code);
      if (exact.length === 1 && !exact[0].inShop && canWrite) onSelect(exact[0]);
      else if (exact.length === 0) setScanMessage(`Aucun produit avec le code-barres ${code} dans le catalogue.`);
    } catch {
      // The list below shows the search error and its retry.
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void searchNow(text);
    }
  }

  const query = debounced.trim();
  const showEmpty = !isSearching && !search.isError && search.items.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Icon
              name="search"
              size={18}
              decorative
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
            />
            <label htmlFor="catalog-search" className="sr-only">
              Rechercher dans le catalogue 42 Markets
            </label>
            <input
              ref={inputRef}
              id="catalog-search"
              type="search"
              value={text}
              onChange={(event) => change(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Rechercher un produit, une marque ou scanner un code-barres…"
              autoComplete="off"
              enterKeyHint="search"
              className="h-12 w-full border border-catalog-line-strong bg-surface pr-10 pl-11 text-base text-foreground-strong placeholder:text-ink-muted focus:border-foreground-strong focus:outline-none"
            />
            {isSearching && (
              <span
                role="status"
                aria-label="Recherche en cours"
                className="absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-catalog-line-strong border-t-foreground-strong"
              />
            )}
          </div>
          <BarcodeScanButton
            onDetected={(code) => {
              onTextChange(code);
              void searchNow(code);
            }}
          />
        </div>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filtrer par rayon">
          {[{ slug: undefined, label: "Tous" }, ...AISLES].map((aisle) => {
            const selected = rayon === aisle.slug;
            return (
              <button
                key={aisle.slug ?? "tous"}
                type="button"
                aria-pressed={selected}
                onClick={() => setRayon(aisle.slug)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold ${selected ? "bg-foreground-strong text-white" : "border border-catalog-line-strong bg-surface text-foreground-strong hover:bg-catalog-chip"}`}
              >
                {aisle.label}
              </button>
            );
          })}
        </div>
      </div>

      {scanMessage && (
        <p role="status" className="border border-catalog-line-strong bg-surface px-4 py-3 text-[13px] text-catalog-text-secondary">
          {scanMessage}
        </p>
      )}

      <div aria-live="polite" className="sr-only">
        {!isSearching && !search.isError
          ? `${search.totalCount} produit${search.totalCount > 1 ? "s" : ""} trouvé${search.totalCount > 1 ? "s" : ""}`
          : ""}
      </div>

      {search.isError ? (
        <div role="alert" className="flex flex-col items-start gap-3 border border-[#f1c9c4] bg-[#fbe9e5] p-4">
          <p className="text-sm font-semibold text-catalog-danger">La recherche n&apos;a pas abouti. Vérifiez votre connexion.</p>
          <StockButton tone="outline" size="sm" onClick={() => void search.refetch()}>
            Réessayer
          </StockButton>
        </div>
      ) : showEmpty ? (
        <div className="flex flex-col items-center gap-3 border border-dashed border-catalog-line-strong bg-surface px-6 py-8 text-center">
          <MerchantStockIcon name="barcode" size={28} />
          <p className="text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">
            {query ? `Aucun produit ne correspond à « ${query} ».` : "Aucun produit dans ce rayon pour l'instant."}
          </p>
          <p className="text-[13px] text-catalog-text-secondary">
            Vérifiez l&apos;orthographe, essayez la marque ou le code-barres — ou créez la fiche.
          </p>
          {canWrite && (
            <StockButton size="md" icon={<Icon name="plus" size={14} decorative />} onClick={() => onCreate(prefillOf(text))}>
              Ajouter un nouveau produit
            </StockButton>
          )}
        </div>
      ) : (
        <>
          <p className="text-[13px] text-catalog-text-secondary">
            {search.isLoading
              ? "Recherche…"
              : query
                ? `${search.totalCount} résultat${search.totalCount > 1 ? "s" : ""}`
                : `Catalogue 42 Markets · ${search.totalCount} produit${search.totalCount > 1 ? "s" : ""}`}
          </p>
          <ul
            className={`flex flex-col gap-2 transition-opacity ${isSearching && !search.isLoading ? "opacity-60" : ""}`}
            aria-busy={isSearching}
          >
            {search.items.map((product) => (
              <li key={product.id}>
                <CatalogResult product={product} onSelect={onSelect} canWrite={canWrite} />
              </li>
            ))}
          </ul>
          {search.hasMore && (
            <StockButton
              tone="outline"
              size="md"
              onClick={() => void search.loadMore()}
              disabled={search.isLoadingMore}
              aria-busy={search.isLoadingMore}
            >
              {search.isLoadingMore ? "Chargement…" : "Afficher plus de produits"}
            </StockButton>
          )}
        </>
      )}

      {canWrite && !showEmpty && (
        <button
          type="button"
          onClick={() => onCreate(prefillOf(text))}
          className="flex items-center justify-center gap-2 border border-dashed border-catalog-line-strong bg-surface px-4 py-3 text-[14px] font-semibold text-foreground-strong hover:bg-catalog-chip"
        >
          <Icon name="plus" size={14} decorative />
          Produit introuvable ? Ajouter un nouveau produit
        </button>
      )}
    </div>
  );
}

function CatalogResult({
  product,
  onSelect,
  canWrite,
}: {
  product: CatalogProductDto;
  onSelect: (product: CatalogProductDto) => void;
  canWrite: boolean;
}) {
  const details = [product.brand, product.categoryLabel, product.packagingLabel].filter(Boolean).join(" · ");
  const body = (
    <>
      <span className="h-14 w-14 shrink-0 overflow-hidden border border-catalog-line bg-auth-input-tint">
        <ProductImage src={product.imageUrl ?? undefined} alt="" aspectRatio="1/1" sizes="56px" className="h-full w-full" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">{product.name}</span>
        <span className="truncate text-[13px] text-catalog-text-secondary">{details}</span>
        <span className="truncate text-xs text-ink-muted">{product.gtin ? `EAN ${product.gtin}` : `Réf. ${product.reference}`}</span>
      </span>
    </>
  );

  if (product.inShop) {
    return (
      <div className="flex items-center gap-3 border border-catalog-line bg-surface p-3">
        {body}
        <span className="flex shrink-0 flex-col items-end gap-1.5">
          <StockPill tone="success" className="!normal-case">
            Déjà ajouté
          </StockPill>
          <Link
            href={routes.commercant.stockDetail(product.inShop.productId)}
            className="text-xs font-semibold text-foreground-strong underline underline-offset-2"
          >
            {formatPrice(product.inShop.priceCents / 100)} · Modifier
          </Link>
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      disabled={!canWrite}
      aria-label={`Ajouter ${product.name}${product.brand ? `, ${product.brand}` : ""}, ${product.packagingLabel}`}
      className="flex w-full items-center gap-3 border border-catalog-line bg-surface p-3 text-left hover:border-foreground-strong focus-visible:border-foreground-strong disabled:cursor-not-allowed disabled:opacity-60"
    >
      {body}
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center bg-foreground-strong text-white">
        <Icon name="plus" size={16} decorative />
      </span>
    </button>
  );
}
