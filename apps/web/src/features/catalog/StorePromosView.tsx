"use client";

import { useRouter } from "next/navigation";

import type { PromoFilterType } from "@/src/domain/promotions";
import type { StoreDetail } from "@/src/domain/store-detail";
import { useAisles } from "@/src/hooks/useAisles";
import { useFeaturedPromoProducts } from "@/src/hooks/useFeaturedPromoProducts";
import { useFlashSale } from "@/src/hooks/useFlashSale";
import { useNearbyStores } from "@/src/hooks/useNearbyStores";
import { usePromoCategorySections } from "@/src/hooks/usePromoCategorySections";
import { usePromoScopeOptions } from "@/src/hooks/usePromoScopeOptions";
import { useStorePromos } from "@/src/hooks/useStorePromos";
import { routes } from "@/src/lib/routing/routes";
import { getStoreCatalogTitle, toStorePromoKind } from "@/src/domain/store-catalog-filters";
import { StoreCatalogDesktop } from "@/src/features/store-page/desktop/StoreCatalogDesktop";

import { StorePromoList } from "./StorePromoList";
import { StorePromosTemplate } from "./StorePromosTemplate";

export interface StorePromosViewProps {
  store: StoreDetail;
  now: Date;
  activeType: PromoFilterType;
  activeAisleId?: string;
  selectedScopeSlugs: string[];
}

/** Thin container: wires every hook, resolves the view model, and hands it to the pure `StorePromosTemplate`. */
export function StorePromosView({ store, now, activeType, activeAisleId, selectedScopeSlugs }: StorePromosViewProps) {
  const router = useRouter();

  const aislesQuery = useAisles(store.id);
  const flashSaleQuery = useFlashSale(store.id);
  const featuredQuery = useFeaturedPromoProducts(store.id, activeType);
  const sectionsQuery = usePromoCategorySections(store.id, selectedScopeSlugs, activeType);
  const storePromosQuery = useStorePromos();
  const scopeOptionsQuery = usePromoScopeOptions();
  // Other épiceries offered here are only those within the visitor's radius (this one always stays).
  const { bySlug: nearbyBySlug } = useNearbyStores();
  const isOfferable = (slug: string) => slug === store.id || nearbyBySlug.has(slug);
  const scopeOptions = scopeOptionsQuery.options.filter((option) => isOfferable(option.slug));

  // The rayon chip (row 2) narrows down to that one aisle's promos — URL-driven like the type filter, applied here rather than in the repository since it's a pure, local reshaping of what the hooks already fetched.
  const featuredProducts = activeAisleId
    ? featuredQuery.products.filter((product) => product.aisleSlug === activeAisleId)
    : featuredQuery.products;
  const sections = activeAisleId ? sectionsQuery.sections.filter((section) => section.aisleSlug === activeAisleId) : sectionsQuery.sections;

  // Desktop: only the other épiceries that do have a promotion running (no "Pas de promotion en cours" cards).
  const otherStoresWithPromos = storePromosQuery.stores.filter((candidate) => candidate.slug !== store.id && candidate.itemsOnPromoCount > 0 && nearbyBySlug.has(candidate.slug));

  function handleScopeChange(slugs: string[]) {
    const search = new URLSearchParams();
    if (activeType !== "all") search.set("type", activeType);
    if (activeAisleId) search.set("rayon", activeAisleId);
    // The page's own default scope is "this store only" (`[store.id]`), not
    // every partner store — only omit the param when the selection matches
    // that default, otherwise a deliberate "toutes les épiceries" choice
    // would silently reset back to one store on the next navigation.
    const isDefaultScope = slugs.length === 1 && slugs[0] === store.id;
    if (!isDefaultScope) search.set("epiceries", slugs.join(","));
    const query = search.toString();
    router.push(query ? `${routes.main.epicerieBonsPlans(store.id)}?${query}` : routes.main.epicerieBonsPlans(store.id));
  }

  const activeAisleLabel = activeAisleId ? aislesQuery.aisles.find((aisle) => aisle.id === activeAisleId)?.label : undefined;
  // One `h1` for the page: both layouts below stay in the DOM (one is display:none), so neither renders its own.
  const pageTitle = getStoreCatalogTitle({ storeName: store.name, view: "bons-plans", aisleLabel: activeAisleLabel, isAisle: Boolean(activeAisleId) });

  return (
    <>
      <h1 className="sr-only">{pageTitle}</h1>
      {/* ≥1024px: the store page's three-column layout with "Bons plans" active; below, the mobile page as it was. */}
      <div className="hidden bg-white lg:block">
        <StoreCatalogDesktop
          store={store}
          now={now}
          scope={activeAisleId ? { type: "rayon", slug: activeAisleId } : { type: "all" }}
          view="bons-plans"
          filtersPosition="left"
          initialPromoKind={toStorePromoKind(activeType)}
          titleAs="h2"
        >
          {otherStoresWithPromos.length > 0 && (
            <div className="mt-4 border border-mk-line/70 bg-surface p-5">
              <StorePromoList
                stores={otherStoresWithPromos}
                openForExpressPickupCount={storePromosQuery.openForExpressPickupCount}
                isLoading={storePromosQuery.isLoading}
                isError={storePromosQuery.isError}
                onRetry={storePromosQuery.refetch}
                sectionId="store-promos-ordinateur"
              />
            </div>
          )}
        </StoreCatalogDesktop>
      </div>
      <div className="lg:hidden">
        <StorePromosTemplate
          hidePageHeading
          store={store}
          now={now}
          aisles={aislesQuery.aisles}
          isAislesLoading={aislesQuery.isLoading}
          isAislesError={aislesQuery.isError}
          onRetryAisles={aislesQuery.refetch}
          activeType={activeType}
          activeAisleId={activeAisleId}
          scopeOptions={scopeOptions}
          selectedScopeSlugs={selectedScopeSlugs}
          onScopeChange={handleScopeChange}
          flashSale={flashSaleQuery.flashSale}
          featuredProducts={featuredProducts}
          featuredTotalCount={featuredQuery.totalCount}
          isFeaturedLoading={featuredQuery.isLoading}
          isFeaturedError={featuredQuery.isError}
          onRetryFeatured={featuredQuery.refetch}
          sections={sections}
          storePromos={storePromosQuery.stores}
          openForExpressPickupCount={storePromosQuery.openForExpressPickupCount}
          isStorePromosLoading={storePromosQuery.isLoading}
          isStorePromosError={storePromosQuery.isError}
          onRetryStorePromos={storePromosQuery.refetch}
        />
      </div>
    </>
  );
}
