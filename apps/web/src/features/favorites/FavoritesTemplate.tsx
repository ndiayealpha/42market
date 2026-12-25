import { Button } from "@/src/components/atoms/Button/Button";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Container } from "@/src/components/layout/Container/Container";
import { CardGrid } from "@/src/components/layout/CardGrid/CardGrid";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { paginateFavoriteRecipes } from "@/src/domain/favorites";
import type { BulkSelectionSummary, FavoriteProduct, FavoritesCounts, FavoritesSortOption, FavoritesTab } from "@/src/domain/favorites";
import type { FavoriteRecipe } from "@/src/domain/favorites";
import type { StorePromoSummary } from "@/src/domain/promotions";
import type { OriginOption } from "@/src/domain/store-origins";
import type { TerroirRegionSlug } from "@/src/domain/terroir";
import { routes } from "@/src/lib/routing/routes";

import { BulkAddBar } from "./BulkAddBar";
import { FavoriteProductGrid } from "./FavoriteProductGrid";
import { FavoriteRecipeCard } from "./FavoriteRecipeCard";
import { FavoriteRecipeFilters } from "./FavoriteRecipeFilters";
import { FavoriteStoreCard } from "./FavoriteStoreCard";
import { FavoritesRail, type FavoritesRailStoreOption } from "./FavoritesRail";
import { FavoritesHeader } from "./FavoritesHeader";
import { FavoritesTabs } from "./FavoritesTabs";
import { FavoritesToolbar } from "./FavoritesToolbar";

export interface FavoritesTemplateProps {
  cityName: string;
  activeTab: FavoritesTab;
  getTabHref: (tab: FavoritesTab) => string;
  counts: FavoritesCounts;
  lastSyncedAtIso: string;
  now: Date;

  // Produits tab
  sort: FavoritesSortOption;
  onSortChange: (sort: FavoritesSortOption) => void;
  terroirRegion: TerroirRegionSlug | "all";
  getTerroirHref: (region: TerroirRegionSlug | "all") => string;
  inStockOnly: boolean;
  onInStockOnlyChange: (value: boolean) => void;
  /** The shops of the favorite products, with their number of favorites (the left rail's "Épiceries"). */
  storeOptions: FavoritesRailStoreOption[];
  selectedStoreSlugs: string[];
  onStoreSlugsChange: (slugs: string[]) => void;
  /** The origins of the shops on the tab (the left rail's "Origine des boutiques") and the checked ones. */
  originOptions: OriginOption[];
  selectedOrigins: string[];
  onOriginsChange: (origins: string[]) => void;
  onResetFilters: () => void;
  resetFiltersHref: string;
  products: FavoriteProduct[];
  isProductsLoading: boolean;
  isProductsError: boolean;
  onRetryProducts: () => void;
  isSelectionMode: boolean;
  onToggleSelectionMode: () => void;
  selectedIds: Set<string>;
  onToggleSelect: (productId: string) => void;
  bulkSelection: BulkSelectionSummary;

  // Épiceries tab
  favoriteStores: StorePromoSummary[];
  isStoresLoading: boolean;
  isStoresError: boolean;
  onRetryStores: () => void;

  // Recettes tab
  favoriteRecipes: FavoriteRecipe[];
  recipeCount: number;
  isRecipesLoading: boolean;
  isRecipesError: boolean;
  onRetryRecipes: () => void;
  recipeTerroirRegion: TerroirRegionSlug | "all";
  getRecipeTerroirHref: (region: TerroirRegionSlug | "all") => string;
  recipePage: number;
  onLoadMoreRecipes: () => void;
}

function StoreGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Skeleton height={320} radius="2xl" />
      <Skeleton height={320} radius="2xl" />
      <Skeleton height={320} radius="2xl" />
    </div>
  );
}

/**
 * Pure template — `FavoritesView` wires every hook and the URL-driven filter
 * state. From 1024px the Figma left rail (tabs, shops, origins) sits beside the
 * content and takes over the tab row; below, the tabs and the toolbar are all
 * there is.
 */
export function FavoritesTemplate(props: FavoritesTemplateProps) {
  const { activeTab } = props;

  return (
    <Container className="flex flex-col gap-6 py-6">
      <FavoritesHeader cityName={props.cityName} activeTab={activeTab} counts={props.counts} />

      <div className="flex items-start gap-4">
        <div className="mk-type-native mk-square hidden w-[210px] shrink-0 lg:block">
          <FavoritesRail
            activeTab={activeTab}
            counts={props.counts}
            getTabHref={props.getTabHref}
            storeOptions={props.storeOptions}
            selectedStoreSlugs={props.selectedStoreSlugs}
            onStoreSlugsChange={props.onStoreSlugsChange}
            origins={props.originOptions}
            selectedOrigins={props.selectedOrigins}
            onOriginsChange={props.onOriginsChange}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <FavoritesTabs active={activeTab} counts={props.counts} getTabHref={props.getTabHref} lastSyncedAtIso={props.lastSyncedAtIso} now={props.now} />

          {activeTab === "produits" && (
            <>
              <FavoritesToolbar
                sort={props.sort}
                onSortChange={props.onSortChange}
                terroirRegion={props.terroirRegion}
                getTerroirHref={props.getTerroirHref}
                inStockOnly={props.inStockOnly}
                onInStockOnlyChange={props.onInStockOnlyChange}
                storeOptions={props.storeOptions}
                selectedStoreSlugs={props.selectedStoreSlugs}
                onStoreSlugsChange={props.onStoreSlugsChange}
                onResetFilters={props.onResetFilters}
              />

              {props.products.length > 0 && (
                <BulkAddBar
                  count={props.bulkSelection.count}
                  totalPrice={props.bulkSelection.totalPrice}
                  byStore={props.bulkSelection.byStore}
                  isSelectionMode={props.isSelectionMode}
                  onToggleSelectionMode={props.onToggleSelectionMode}
                  isLoading={props.isProductsLoading}
                  isError={props.isProductsError}
                  onRetry={props.onRetryProducts}
                />
              )}

              <FavoriteProductGrid
                products={props.products}
                totalFavoritesCount={props.counts.products}
                isSelectionMode={props.isSelectionMode}
                selectedIds={props.selectedIds}
                onToggleSelect={props.onToggleSelect}
                isLoading={props.isProductsLoading}
                isError={props.isProductsError}
                onRetry={props.onRetryProducts}
                resetFiltersHref={props.resetFiltersHref}
              />
            </>
          )}

          {activeTab === "epiceries" && (
            <AsyncSection isLoading={props.isStoresLoading} isError={props.isStoresError} onRetry={props.onRetryStores} skeleton={<StoreGridSkeleton />}>
              {props.favoriteStores.length === 0 ? (
                <EmptyState
                  icon="store"
                  title="Aucune épicerie favorite pour le moment."
                  description="Parcourez les épiceries indépendantes de votre quartier et ajoutez vos préférées en un cœur."
                  action={
                    <ButtonLink href={routes.main.epiceries} variant="soft">
                      Découvrir les épiceries
                    </ButtonLink>
                  }
                />
              ) : (
                <div className="flex flex-col gap-4">
                  {props.favoriteStores.map((store) => (
                    <FavoriteStoreCard key={store.slug} store={store} now={props.now} />
                  ))}
                </div>
              )}
            </AsyncSection>
          )}

          {activeTab === "recettes" && (
            <>
              <FavoriteRecipeFilters terroirRegion={props.recipeTerroirRegion} getTerroirHref={props.getRecipeTerroirHref} />

              <AsyncSection isLoading={props.isRecipesLoading} isError={props.isRecipesError} onRetry={props.onRetryRecipes} skeleton={<StoreGridSkeleton />}>
                {props.favoriteRecipes.length === 0 ? (
                  props.recipeCount === 0 ? (
                    <EmptyState
                      icon="cooking"
                      title="Aucune recette favorite pour le moment."
                      description="Parcourez le carnet du terroir et sauvegardez vos recettes préférées en un cœur."
                      action={
                        <ButtonLink href={routes.main.recipes} variant="soft">
                          Découvrir les recettes
                        </ButtonLink>
                      }
                    />
                  ) : (
                    <EmptyState icon="search" title="Aucune recette favorite dans ce terroir." />
                  )
                ) : (
                  <>
                    {(() => {
                      const { items, hasMore } = paginateFavoriteRecipes(props.favoriteRecipes, props.recipePage);
                      return (
                        <>
                          <CardGrid columns={4}>
                            {items.map((recipe) => (
                              <li key={recipe.id}>
                                <FavoriteRecipeCard recipe={recipe} />
                              </li>
                            ))}
                          </CardGrid>
                          {hasMore && (
                            <div className="flex justify-center">
                              <Button onClick={props.onLoadMoreRecipes} variant="soft">
                                Charger plus
                              </Button>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </>
                )}
              </AsyncSection>
            </>
          )}
        </div>
      </div>
    </Container>
  );
}
