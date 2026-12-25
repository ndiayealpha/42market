"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { StoreReachNotice } from "@/src/features/location/StoreReachNotice";
import { BottomSheet } from "@/src/components/molecules/BottomSheet/BottomSheet";
import type { CatalogScope } from "@/src/domain/catalog";
import {
  countStoreCatalogFilters,
  DEFAULT_STORE_CATALOG_FILTERS,
  getStoreCatalogTitle,
  hasActiveStoreCatalogFilters,
  type StoreCatalogFilters,
  type StoreCatalogView,
  type StorePromoKind,
} from "@/src/domain/store-catalog-filters";
import { formatFlashDeadline } from "@/src/domain/promotions";
import { getOrdersUnavailableMessage, type StoreDetail } from "@/src/domain/store-detail";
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
import { type StoreCatalogSelection, StoreMobileNav } from "./StoreMobileNav";
import { StoreIdentityCard, StoreSidebar } from "./StoreSidebar";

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
  /** "h2" when the page renders its own shared `h1` (the phone layout sits in the same DOM). */
  titleAs?: "h1" | "h2";
}

const SEARCH_DEBOUNCE_MS = 300;

const WHOLE_CATALOG: StoreCatalogSelection = { scope: { type: "all" }, view: "tout" };

/** Two columns on phones (a 160px minimum would leave one on a 360px screen), as many as fit from 640px. */
/** Tiles visible without scrolling (2 rows on a phone, the first row on desktop) — loaded at once, the rest lazily. */
const EAGER_TILES = 4;

const PRODUCT_GRID = "grid grid-cols-2 gap-x-2.5 gap-y-3 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]";

function GridSkeleton() {
  return (
    <div className={PRODUCT_GRID}>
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
export function StoreCatalogDesktop({
  store,
  now,
  scope: urlScope,
  subcategory: urlSubcategory,
  view: urlView,
  filtersPosition = "right",
  initialPromoKind = "all",
  children,
  titleAs: TitleTag = "h1",
}: StoreCatalogDesktopProps) {
  // What the catalogue shows. Starts from the URL (desktop sidebar links change it); the phone chips change it in place, on the same page.
  const [selection, setSelection] = useState<StoreCatalogSelection>({ scope: urlScope, subcategory: urlSubcategory, view: urlView });
  const urlKey = `${urlScope.type === "rayon" ? urlScope.slug : "all"}|${urlSubcategory ?? ""}|${urlView}`;
  const [syncedKey, setSyncedKey] = useState(urlKey);
  if (syncedKey !== urlKey) {
    setSyncedKey(urlKey);
    setSelection({ scope: urlScope, subcategory: urlSubcategory, view: urlView });
  }
  const { scope, subcategory, view } = selection;
  const ordersUnavailable = getOrdersUnavailableMessage(store);
  const showWholeCatalog = () => setSelection(WHOLE_CATALOG);
  const [filters, setFilters] = useState<StoreCatalogFilters>({ ...DEFAULT_STORE_CATALOG_FILTERS, promoKind: initialPromoKind });
  const [search, setSearch] = useState("");
  const [isInfoOpen, setInfoOpen] = useState(false);
  const [isFiltersOpen, setFiltersOpen] = useState(false);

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
  const title = getStoreCatalogTitle({ storeName: store.name, view, aisleLabel: aisle?.label, isAisle: scope.type === "rayon" });
  const context = subcategory ?? aisle?.label ?? store.name;
  // An origin ticked in another aisle stays listed, so it can still be unticked.
  const origins = [...new Set([...productsQuery.origins, ...filters.origins])].sort((a, b) => a.localeCompare(b, "fr"));
  const resetFilters = () => {
    setSearch("");
    setFilters(DEFAULT_STORE_CATALOG_FILTERS);
  };

  const filtersLeft = filtersPosition === "left";
  // On the bons-plans and nouveautés pages the left sidebar carries the promo kinds and the origins (Figma "LEFT PERSISTENT RAIL"); the rail keeps availability and price.
  const isNew = view === "nouveautes";
  const filterRail = <StoreFilterRail filters={filters} origins={origins} showPromoKinds={false} showOrigins={!isDeals && !isNew} onChange={setFilters} onReset={resetFilters} />;
  const activeFilterCount = countStoreCatalogFilters(filters);

  const crumbs = [
    { label: "Accueil", href: routes.main.home },
    { label: "Épiceries", href: routes.main.epiceries },
    { label: store.address ? `${store.name} (${store.address.city})` : store.name, href: scope.type === "rayon" || view !== "tout" ? routes.main.epicerieDetail(store.id) : undefined },
    ...(isDeals ? [{ label: "Bons plans", href: aisle ? routes.main.epicerieBonsPlans(store.id) : undefined }] : []),
    ...(isNew ? [{ label: "Nouveautés", href: aisle ? `${routes.main.epicerieRayons(store.id)}?vue=nouveautes` : undefined }] : []),
    ...(aisle ? [{ label: aisle.label, href: subcategory ? routes.main.epicerieRayon(store.id, aisle.id) : undefined }] : []),
    ...(subcategory ? [{ label: subcategory }] : []),
  ];

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 pt-2.5 pb-6">
      <nav aria-label="Fil d'Ariane" className="mk-type-native">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs leading-[17px] text-mk-muted">
          {crumbs.map((crumb, index) => (
            <li key={`${crumb.label}-${index}`} className={`flex items-center gap-1.5 ${index > 2 ? "max-lg:hidden" : ""}`}>
              {index > 0 && <span aria-hidden>/</span>}
              {crumb.href ? (
                <Link href={crumb.href} onClick={crumb.href === routes.main.epicerieDetail(store.id) ? showWholeCatalog : undefined} className="hover:text-mk-brown hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current="page">{crumb.label}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      {/* Below 1024px: the sidebar's identity card and its shortcuts/aisles as chips (the filters open in a bottom sheet). */}
      <div className="flex flex-col gap-3 lg:hidden">
        <StoreIdentityCard store={store} now={now} isFavorite={favoriteStores.has(store.id)} onOpenInfo={() => setInfoOpen(true)} className="rounded-2xl" />
        <StoreMobileNav
          aisles={aislesQuery.aisles}
          isAislesLoading={aislesQuery.isLoading}
          scope={scope}
          subcategory={subcategory}
          view={view}
          dealsCount={dealsCount}
          newCount={newCount}
          onSelect={setSelection}
        />
      </div>

      <div className={`grid items-start gap-4 ${filtersLeft ? "lg:grid-cols-[210px_minmax(0,1fr)]" : "lg:grid-cols-[210px_minmax(0,1fr)_204px]"}`}>
        <div className="hidden flex-col gap-3 lg:flex">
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
            filters={filters}
            onFiltersChange={setFilters}
            origins={origins}
            onOpenInfo={() => setInfoOpen(true)}
          />
          {filtersLeft && filterRail}
        </div>

        <div className="flex min-w-0 flex-col">
          {/* Figma's own sizes; `children` (reviews, preorders, other stores' promos) follow the journey's scale. */}
          <div className="mk-type-native flex flex-col gap-2.5">
            <StoreReachNotice storeSlug={store.id} storeName={store.name} />
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-mk-line/70 bg-white px-4 py-[17px] max-lg:py-3">
              <div className="flex flex-col gap-1">
                <TitleTag className="flex items-center gap-2.5 text-xl leading-7 font-bold text-mk-brown lg:text-2xl lg:leading-8">
                  {title}
                  <span aria-hidden className="flex size-7 items-center justify-center rounded-full bg-mk-brown text-white">
                    <MaskIcon src={`${STORE_ICONS}/grid.svg`} size={14} />
                  </span>
                </TitleTag>
                {isDeals && flashSale && (
                  <p className="text-xs font-semibold text-mk-red">Vente flash · se termine {formatFlashDeadline(flashSale.endsAtIso, now)}</p>
                )}
              </div>
              <div className="flex w-full items-center gap-2 lg:max-w-[344px]">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Filtrer les produits de {store.name}</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Filtrer mes produits…"
                  className="h-8 w-full rounded-lg border border-mk-line bg-white px-3 text-center text-[11px] text-mk-ink outline-none placeholder:text-mk-muted focus-visible:border-mk-brown focus-visible:text-left max-lg:h-10 max-lg:text-left max-lg:text-sm"
                />
              </label>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setFiltersOpen(true)}
                className={`flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold lg:hidden ${activeFilterCount > 0 ? "border-mk-brown bg-mk-brown text-white" : "border-mk-line bg-white text-mk-brown"}`}
              >
                <Icon name="sliders" size={16} decorative />
                Filtres
                {activeFilterCount > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-white text-[11px] text-mk-brown">{activeFilterCount}</span>}
              </button>
              </div>
            </section>

            {ordersUnavailable && (
              <p role="status" className="border border-mk-red-soft bg-mk-red-soft px-4 py-2.5 text-xs font-semibold text-mk-red-ink">
                {ordersUnavailable} Vous pouvez parcourir ses rayons et revenir plus tard.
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
              <p className="hidden items-center gap-1 text-[11px] text-mk-muted lg:flex">
                Cliquez sur <MaskIcon src="/figma/home/store-heart.svg" size={12} className="text-mk-brown" />
                <span className="sr-only">le cœur</span> pour enregistrer un article
              </p>
            </div>

            {productsQuery.isLoading ? (
              <GridSkeleton />
            ) : productsQuery.isError ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-mk-line/70 bg-white px-6 py-10 text-center">
                <p className="text-sm font-semibold text-mk-brown">Impossible de charger les articles.</p>
                <button type="button" onClick={() => productsQuery.refetch()} className="bg-mk-cocoa px-4 py-2 text-xs font-semibold text-white">
                  Réessayer
                </button>
              </div>
            ) : productsQuery.products.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-mk-line/70 bg-white px-6 py-10 text-center">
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
                    <Link href={routes.main.epicerieDetail(store.id)} onClick={showWholeCatalog} className="bg-mk-cocoa px-4 py-2 text-xs font-semibold text-white">
                      Voir tous les rayons
                    </Link>
                  )
                )}
              </div>
            ) : (
              <div className={PRODUCT_GRID}>
                {productsQuery.products.map((product, index) => (
                  <StoreProductTile key={product.id} product={product} isFavorite={favoriteProducts.has(product.id)} onAdd={addToCart} eager={index < EAGER_TILES} />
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
                  className="rounded-lg border border-mk-brown bg-white px-5 py-2 text-xs font-semibold text-mk-brown outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown disabled:opacity-60"
                >
                  {productsQuery.isLoadingMore ? "Chargement…" : `Voir plus d'articles (+${formatNumber(productsQuery.totalCount - productsQuery.products.length)})`}
                </button>
              </div>
            )}
          </div>

          {children}
        </div>

        {!filtersLeft && <div className="hidden lg:block">{filterRail}</div>}
      </div>

      <BottomSheet
        open={isFiltersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filtres"
        footer={
          <>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveStoreCatalogFilters(filters)}
              className="h-12 rounded-xl px-4 text-sm font-semibold text-mk-brown underline-offset-2 hover:underline disabled:text-mk-muted disabled:no-underline"
            >
              Réinitialiser
            </button>
            <button type="button" onClick={() => setFiltersOpen(false)} className="h-12 flex-1 rounded-xl bg-mk-brown text-sm font-semibold text-white">
              {productsQuery.isLoading
                ? "Voir les articles"
                : productsQuery.totalCount === 0
                  ? "Aucun article"
                  : `Voir ${formatNumber(productsQuery.totalCount)} article${productsQuery.totalCount > 1 ? "s" : ""}`}
            </button>
          </>
        }
      >
        <StoreFilterRail filters={filters} origins={origins} showPromoKinds={isDeals} onChange={setFilters} onReset={resetFilters} variant="sheet" />
      </BottomSheet>

      <StoreInfoDialog store={store} now={now} open={isInfoOpen} onClose={() => setInfoOpen(false)} />
      {cartDialog}
    </div>
  );
}
