import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import type { Category } from "@/src/domain/store-merchandising";
import type { CatalogScope, CatalogSortOption, Product } from "@/src/domain/catalog";
import type { StoreDetail } from "@/src/domain/store-detail";
import { getOpeningStatus, hasOpeningHours } from "@/src/domain/store-detail";
import { getStoreCatalogTitle } from "@/src/domain/store-catalog-filters";
import { CategoriesSection } from "@/src/features/store-page/CategoriesSection";
import { StoreHeaderCard } from "@/src/features/store-page/StoreHeaderCard";
import { routes } from "@/src/lib/routing/routes";

import { CatalogToolbar } from "./CatalogToolbar";
import { LoadMore } from "./LoadMore";
import { ProductGrid } from "./ProductGrid";
import { StoreContextBar } from "./StoreContextBar";

export interface StoreCatalogTemplateProps {
  /** The page already renders the shared `h1` (desktop and phone layouts live in the same DOM): don't add a second one. */
  hidePageHeading?: boolean;
  store: StoreDetail;
  now: Date;
  /** "15–20 min" — platform rules (`usePickupTime`). */
  pickupTime: string;
  scope: CatalogScope;
  aisles: Category[];
  isAislesLoading: boolean;
  isAislesError: boolean;
  onRetryAisles: () => void;
  products: Product[];
  totalCount: number;
  isProductsLoading: boolean;
  isProductsError: boolean;
  onRetryProducts: () => void;
  hasMoreProducts: boolean;
  isLoadingMoreProducts: boolean;
  onLoadMoreProducts: () => void;
  sort: CatalogSortOption;
  onSortChange: (sort: CatalogSortOption) => void;
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {Array.from({ length: 12 }).map((_, index) => (
        <Skeleton key={index} height={260} radius="xl" />
      ))}
    </div>
  );
}

/**
 * Pure template — no data fetching of its own; `StoreCatalogView` wires
 * every hook and passes the resolved view model here (same split as
 * `ProfileTemplate`/`ProfileView`). `scope` is a `CatalogScope` (rule O:
 * `all | rayon`, ready to extend with e.g. "nouvel-arrivage" later
 * without touching this component's contract).
 */
export function StoreCatalogTemplate({
  store,
  now,
  pickupTime,
  scope,
  aisles,
  isAislesLoading,
  isAislesError,
  onRetryAisles,
  products,
  totalCount,
  isProductsLoading,
  isProductsError,
  onRetryProducts,
  hasMoreProducts,
  isLoadingMoreProducts,
  onLoadMoreProducts,
  sort,
  onSortChange,
  hidePageHeading = false,
}: StoreCatalogTemplateProps) {
  const openingStatus = getOpeningStatus(store.openingHours, now);
  const activeAisleId = scope.type === "rayon" ? scope.slug : undefined;

  return (
    <Container className="flex flex-col gap-8 py-6">
      {!hidePageHeading && (
        <h1 className="sr-only">
          {getStoreCatalogTitle({
            storeName: store.name,
            view: "tout",
            aisleLabel: activeAisleId ? aisles.find((aisle) => aisle.id === activeAisleId)?.label : undefined,
            isAisle: Boolean(activeAisleId),
          })}
        </h1>
      )}

      <StoreContextBar storeName={store.name} />

      <StoreHeaderCard store={store} now={now} titleAs="h2" />

      <CategoriesSection
        categories={aisles}
        isLoading={isAislesLoading}
        isError={isAislesError}
        onRetry={onRetryAisles}
        // On the "tous les rayons" view itself, the link would just point back here (rule 12: masque-le).
        viewAllHref={scope.type === "rayon" ? routes.main.epicerieRayons(store.id) : undefined}
        activeAisleId={activeAisleId}
      />

      <section aria-labelledby="catalog-toolbar-heading">
        <h2 id="catalog-toolbar-heading" className="sr-only">
          Filtrer et trier les produits
        </h2>
        <CatalogToolbar
          displayedCount={products.length}
          totalCount={totalCount}
          isOpen={openingStatus.isOpen}
          hasOpeningHours={hasOpeningHours(store.openingHours)}
          pickupTime={pickupTime}
          sort={sort}
          onSortChange={onSortChange}
        />
      </section>

      <AsyncSection isLoading={isProductsLoading} isError={isProductsError} onRetry={onRetryProducts} skeleton={<ProductGridSkeleton />}>
        {products.length === 0 ? (
          <EmptyState
            icon="basket"
            title="Aucun produit dans ce rayon pour le moment."
            description="Revenez bientôt ou explorez les autres rayons de la boutique."
            action={
              <ButtonLink href={routes.main.epicerieRayons(store.id)} variant="soft">
                Voir tous les rayons
              </ButtonLink>
            }
          />
        ) : (
          <ProductGrid products={products} />
        )}
      </AsyncSection>

      {hasMoreProducts && (
        <LoadMore
          displayedCount={products.length}
          totalCount={totalCount}
          cityName={store.address?.city}
          hasMore={hasMoreProducts}
          isLoading={isLoadingMoreProducts}
          isError={false}
          onLoadMore={onLoadMoreProducts}
        />
      )}


      {/* No `ReassuranceBand` here: the global `Footer` already renders the same trust bar right below (a second one was a visible duplicate). */}
    </Container>
  );
}
