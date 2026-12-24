"use client";

import { useRouter } from "next/navigation";

import type { CatalogScope, CatalogSortOption } from "@/src/domain/catalog";
import { getStoreCatalogTitle, type StoreCatalogView as StoreCatalogViewKind } from "@/src/domain/store-catalog-filters";
import type { StoreDetail } from "@/src/domain/store-detail";
import { useAisles } from "@/src/hooks/useAisles";
import { useCatalogProducts } from "@/src/hooks/useCatalogProducts";
import { usePickupTime } from "@/src/hooks/usePickupTime";
import { routes } from "@/src/lib/routing/routes";
import { StoreCatalogDesktop } from "@/src/features/store-page/desktop/StoreCatalogDesktop";

import { StoreCatalogTemplate } from "./StoreCatalogTemplate";

export interface StoreCatalogViewProps {
  store: StoreDetail;
  now: Date;
  scope: CatalogScope;
  initialSort: CatalogSortOption;
  /** Desktop only: the left rail's "Nouveautés" / "Meilleures ventes" (`?vue=`). */
  view?: StoreCatalogViewKind;
  /** Desktop only: the sub-aisle picked in the tree (`?sous=`). */
  subcategory?: string;
}

/** Thin container: wires every hook, resolves the view model, and hands it to the pure `StoreCatalogTemplate` (same split as `ProfileView`/`StorePageView`). */
export function StoreCatalogView({ store, now, scope, initialSort, view = "tout", subcategory }: StoreCatalogViewProps) {
  const router = useRouter();
  const pickupTime = usePickupTime();

  const aislesQuery = useAisles(store.id);
  const productsQuery = useCatalogProducts(store.id, scope, initialSort);

  function handleSortChange(sort: CatalogSortOption) {
    const target = scope.type === "all" ? routes.main.epicerieRayons(store.id) : routes.main.epicerieRayon(store.id, scope.slug);
    router.push(sort === "populaires" ? target : `${target}?sort=${sort}`);
  }

  const desktopView = scope.type === "all" ? view : "tout";
  const aisleLabel = scope.type === "rayon" ? aislesQuery.aisles.find((aisle) => aisle.id === scope.slug)?.label : undefined;
  // One `h1` for the page: both layouts below stay in the DOM (one is display:none), so neither renders its own.
  const pageTitle = getStoreCatalogTitle({ storeName: store.name, view: desktopView, aisleLabel, isAisle: scope.type === "rayon" });

  return (
    <>
      <h1 className="sr-only">{pageTitle}</h1>
      {/* ≥1024px: the Figma "Home page épicerie" layout; below, the mobile catalogue as it was. */}
      <div className="hidden bg-white lg:block">
        <StoreCatalogDesktop store={store} now={now} scope={scope} view={desktopView} subcategory={subcategory} titleAs="h2" />
      </div>
      <div className="lg:hidden">
        <StoreCatalogTemplate
          hidePageHeading
          store={store}
          now={now}
          pickupTime={pickupTime}
          scope={scope}
          aisles={aislesQuery.aisles}
          isAislesLoading={aislesQuery.isLoading}
          isAislesError={aislesQuery.isError}
          onRetryAisles={aislesQuery.refetch}
          products={productsQuery.products}
          totalCount={productsQuery.totalCount}
          isProductsLoading={productsQuery.isLoading}
          isProductsError={productsQuery.isError}
          onRetryProducts={productsQuery.refetch}
          hasMoreProducts={productsQuery.hasMore}
          isLoadingMoreProducts={productsQuery.isLoadingMore}
          onLoadMoreProducts={productsQuery.loadMore}
          sort={initialSort}
          onSortChange={handleSortChange}
        />
      </div>
    </>
  );
}
