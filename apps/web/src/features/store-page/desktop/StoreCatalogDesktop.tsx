"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import type { CatalogScope } from "@/src/domain/catalog";
import {
  DEFAULT_STORE_CATALOG_FILTERS,
  hasActiveStoreCatalogFilters,
  type StoreCatalogFilters,
  type StoreCatalogView,
  type StorePromoKind,
} from "@/src/domain/store-catalog-filters";
import { formatFlashDeadline } from "@/src/domain/promotions";
import type { StoreDetail } from "@/src/domain/store-detail";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { useAisles } from "@/src/hooks/useAisles";
import { useFavorites } from "@/src/hooks/useFavorites";
import { useFlashSale } from "@/src/hooks/useFlashSale";
import { useStoreProductCount, useStoreProducts } from "@/src/hooks/useStoreProducts";
import { formatNumber } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { STORE_ICONS } from "./aisle-icons";
import { StoreFilterRail } from "./StoreFilterRail";
import { StoreInfoDialog } from "./StoreInfoDialog";
import { StoreProductTile } from "./StoreProductTile";
import { StoreSidebar } from "./StoreSidebar";

export interface StoreCatalogDesktopProps {
  store: StoreDetail;
  now: Date;
  scope: CatalogScope;
  subcategory?: string;
  view: StoreCatalogView;
  /** "left": the filters sit under the store column, the grid takes the freed width (bons-plans page). Default: their own column on the right (Figma store page). */
  filtersPosition?: "left" | "right";
  /** Bons-plans page: the promo kind its `?type=` asked for. */
  initialPromoKind?: StorePromoKind;
  /** Below the grid, in the centre column (the store home keeps its reviews and preorders there). */
  children?: ReactNode;
}

const SEARCH_DEBOUNCE_MS = 300;

function GridSkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-2.5 gap-y-3">
      {Array.from({ length: 10 }).map((_, index) => (
        <Skeleton key={index} height={294} />
      ))}
    </div>
  );
}

/**
 * Figma "Home page épicerie" (≥1024px): the store's identity and aisle tree
 * on the left, its catalogue in the middle, filters on the right. Used by the
 * store home (`/epiceries/[slug]`) and its `/rayons` routes alike — the
 * aisle, sub-aisle and left-rail view come from the URL, the filters are
 * local to the page.
 */
export function StoreCatalogDesktop({ store, now, scope, subcategory, view, filtersPosition = "right", initialPromoKind = "all", children }: StoreCatalogDesktopProps) {
  const [filters, setFilters] = useState<StoreCatalogFilters>({ ...DEFAULT_STORE_CATALOG_FILTERS, promoKind: initialPromoKind });
  const [search, setSearch] = useState("");
  const [isInfoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFilters((current) => (current.q === search ? current : { ...current, q: search })), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const aislesQuery = useAisles(store.id);
  const productsQuery = useStoreProducts(store.id, { scope, subcategory, view, filters });
  const dealsCount = useStoreProductCount(store.id, "promo");
  const newCount = useStoreProductCount(store.id, "new");
  const { favoriteIds: favoriteStores } = useFavorites("store");
  const { favoriteIds: favoriteProducts } = useFavorites("product");
  const { addToCart, dialog: cartDialog } = useAddProductToCart();
  const isDeals = view === "bons-plans";
  const flashSale = useFlashSale(store.id, isDeals).flashSale;

  const aisle = scope.type === "rayon" ? aislesQuery.aisles.find((candidate) => candidate.id === scope.slug) : undefined;
  const title = isDeals
    ? aisle
      ? `Bons plans · ${aisle.label}`
      : `Bons plans de ${store.name}`
    : scope.type === "rayon"
      ? (aisle?.label ?? "Rayon")
      : view === "nouveautes"
        ? `Nouveautés de ${store.name}`
        : view === "meilleures-ventes"
          ? `Meilleures ventes de ${store.name}`
          : `Les rayons de ${store.name}`;
  const context = subcategory ?? aisle?.label ?? store.name;
  // An origin ticked in another aisle stays listed, so it can still be unticked.
  const origins = [...new Set([...productsQuery.origins, ...filters.origins])].sort((a, b) => a.localeCompare(b, "fr"));
  const resetFilters = () => {
    setSearch("");
    setFilters(DEFAULT_STORE_CATALOG_FILTERS);
  };

  const filtersLeft = filtersPosition === "left";
  const filterRail = <StoreFilterRail filters={filters} origins={origins} showPromoKinds={isDeals} onChange={setFilters} onReset={resetFilters} />;

  const crumbs = [
    { label: "Accueil", href: routes.main.home },
    { label: "Épiceries", href: routes.main.epiceries },
    { label: store.address ? `${store.name} (${store.address.city})` : store.name, href: scope.type === "rayon" || view !== "tout" ? routes.main.epicerieDetail(store.id) : undefined },
    ...(isDeals ? [{ label: "Bons plans", href: aisle ? routes.main.epicerieBonsPlans(store.id) : undefined }] : []),
    ...(aisle ? [{ label: aisle.label, href: subcategory ? routes.main.epicerieRayon(store.id, aisle.id) : undefined }] : []),
    ...(subcategory ? [{ label: subcategory }] : []),
  ];

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 pt-2.5 pb-6">
      <nav aria-label="Fil d'Ariane" className="mk-type-native">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs leading-[17px] text-mk-muted">
          {crumbs.map((crumb, index) => (
            <li key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
              {index > 0 && <span aria-hidden>/</span>}
              {crumb.href ? (
                <Link href={crumb.href} className="hover:text-mk-brown hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current="page">{crumb.label}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className={`grid items-start gap-4 ${filtersLeft ? "grid-cols-[210px_minmax(0,1fr)]" : "grid-cols-[210px_minmax(0,1fr)_204px]"}`}>
        <div className="flex flex-col gap-3">
          <StoreSidebar
            store={store}
            now={now}
            isFavorite={favoriteStores.has(store.id)}
            aisles={aislesQuery.aisles}
            isAislesLoading={aislesQuery.isLoading}
            scope={scope}
            subcategory={subcategory}
            view={view}
            dealsCount={dealsCount}
            newCount={newCount}
            onOpenInfo={() => setInfoOpen(true)}
          />
          {filtersLeft && filterRail}
        </div>

        <div className="flex min-w-0 flex-col">
          {/* Figma's own sizes; `children` (reviews, preorders, other stores' promos) follow the journey's scale. */}
          <div className="mk-type-native flex flex-col gap-2.5">
            <section className="flex flex-wrap items-center justify-between gap-3 border border-mk-line/70 bg-white px-4 py-[17px]">
              <div className="flex flex-col gap-1">
                <h1 className="flex items-center gap-2.5 text-2xl leading-8 font-bold text-mk-brown">
                  {title}
                  <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-mk-brown text-white">
                    <MaskIcon src={`${STORE_ICONS}/grid.svg`} size={14} />
                  </span>
                </h1>
                {isDeals && flashSale && (
                  <p className="text-xs font-semibold text-mk-red">Vente flash · se termine {formatFlashDeadline(flashSale.endsAtIso, now)}</p>
                )}
              </div>
              <label className="w-full max-w-[344px]">
                <span className="sr-only">Filtrer les produits de {store.name}</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Filtrer mes produits…"
                  className="h-8 w-full border border-mk-line bg-white px-3 text-center text-[11px] text-mk-ink outline-none placeholder:text-mk-muted focus-visible:border-mk-brown focus-visible:text-left"
                />
              </label>
            </section>

            {store.acceptsOrders === false && (
              <p role="status" className="border border-mk-red-soft bg-mk-red-soft px-4 py-2.5 text-xs font-semibold text-mk-red-ink">
                {store.name} ne prend pas de nouvelles commandes pour le moment. Vous pouvez parcourir ses rayons et revenir plus tard.
              </p>
            )}

            <div className="flex items-center justify-between gap-3 text-xs leading-[18px]">
              <p role="status" className="text-mk-slate">
                {productsQuery.isLoading ? (
                  "Chargement des articles…"
                ) : (
                  <>
                    {formatNumber(productsQuery.totalCount)} article{productsQuery.totalCount > 1 ? "s" : ""} dans <strong className="font-semibold text-mk-brown">{context}</strong>
                  </>
                )}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-mk-muted">
                Cliquez sur <MaskIcon src="/figma/home/store-heart.svg" size={12} className="text-mk-brown" />
                <span className="sr-only">le cœur</span> pour enregistrer un article
              </p>
            </div>

            {productsQuery.isLoading ? (
              <GridSkeleton />
            ) : productsQuery.isError ? (
              <div className="flex flex-col items-center gap-3 border border-mk-line/70 bg-white px-6 py-10 text-center">
                <p className="text-sm font-semibold text-mk-brown">Impossible de charger les articles.</p>
                <button type="button" onClick={() => productsQuery.refetch()} className="bg-mk-cocoa px-4 py-2 text-xs font-semibold text-white">
                  Réessayer
                </button>
              </div>
            ) : productsQuery.products.length === 0 ? (
              <div className="flex flex-col items-center gap-3 border border-mk-line/70 bg-white px-6 py-10 text-center">
                <p className="text-sm font-semibold text-mk-brown">Aucun article ne correspond.</p>
                <p className="text-xs text-mk-muted">
                  {hasActiveStoreCatalogFilters(filters)
                    ? "Essayez d'élargir vos filtres."
                    : isDeals
                      ? "Aucune promotion active pour le moment : explorez le catalogue complet de l'épicerie en attendant."
                      : "Revenez bientôt ou explorez les autres rayons de l'épicerie."}
                </p>
                {hasActiveStoreCatalogFilters(filters) ? (
                  <button type="button" onClick={resetFilters} className="bg-mk-cocoa px-4 py-2 text-xs font-semibold text-white">
                    Effacer les filtres
                  </button>
                ) : (
                  (scope.type === "rayon" || isDeals) && (
                    <Link href={routes.main.epicerieDetail(store.id)} className="bg-mk-cocoa px-4 py-2 text-xs font-semibold text-white">
                      Voir tous les rayons
                    </Link>
                  )
                )}
              </div>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-2.5 gap-y-3">
                {productsQuery.products.map((product) => (
                  <StoreProductTile key={product.id} product={product} isFavorite={favoriteProducts.has(product.id)} onAdd={addToCart} />
                ))}
              </div>
            )}

            {productsQuery.hasMore && (
              <div className="flex flex-col items-center gap-2 pt-2">
                <p className="text-xs text-mk-slate">
                  Affichage de {formatNumber(productsQuery.products.length)} sur {formatNumber(productsQuery.totalCount)} articles
                </p>
                <button
                  type="button"
                  onClick={() => productsQuery.loadMore()}
                  disabled={productsQuery.isLoadingMore}
                  className="border border-mk-brown bg-white px-5 py-2 text-xs font-semibold text-mk-brown outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown disabled:opacity-60"
                >
                  {productsQuery.isLoadingMore ? "Chargement…" : `Voir plus d'articles (+${formatNumber(productsQuery.totalCount - productsQuery.products.length)})`}
                </button>
              </div>
            )}
          </div>

          {children}
        </div>

        {!filtersLeft && filterRail}
      </div>

      <StoreInfoDialog store={store} now={now} open={isInfoOpen} onClose={() => setInfoOpen(false)} />
      {cartDialog}
    </div>
  );
}
