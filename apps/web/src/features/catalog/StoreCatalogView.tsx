"use client";

import { useRouter } from "next/navigation";

import type { CatalogScope, CatalogSortOption } from "@/src/domain/catalog";
import type { StoreCatalogView as StoreCatalogViewKind } from "@/src/domain/store-catalog-filters";
import type { StoreDetail } from "@/src/domain/store-detail";
import { useAisles } from "@/src/hooks/useAisles";
import { useCatalogProducts } from "@/src/hooks/useCatalogProducts";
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

  const aislesQuery = useAisles(store.id);
  const productsQuery = useCatalogProducts(store.id, scope, initialSort);

  function handleSortChange(sort: CatalogSortOption) {
    const target = scope.type === "all" ? routes.main.epicerieRayons(store.id) : routes.main.epicerieRayon(store.id, scope.slug);
    router.push(sort === "populaires" ? target : `${target}?sort=${sort}`);
  }

  return (
    <>
      {/* ≥1024px: the Figma "Home page épicerie" layout; below, the mobile catalogue as it was. */}
      <div className="hidden bg-mk-page lg:block">
        <StoreCatalogDesktop store={store} now={now} scope={scope} view={scope.type === "all" ? view : "tout"} subcategory={subcategory} />
      </div>
      <div className="lg:hidden">
        <StoreCatalogTemplate
          store={store}
          now={now}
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
