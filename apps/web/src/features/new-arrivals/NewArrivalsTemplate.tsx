import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import type { NewArrivalCategory, NewArrivalsBlock } from "@/src/domain/new-arrival";
import { formatPlaceArea, type UserPlace } from "@/src/domain/user-location";
import { ExclusiveOrderBanner } from "@/src/features/store-deals/ExclusiveOrderBanner";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { routes } from "@/src/lib/routing/routes";

import { FleetAlertBanner } from "./FleetAlertBanner";
import { NewArrivalCategoryFilters } from "./NewArrivalCategoryFilters";
import { NewArrivalsSection } from "./NewArrivalsSection";
import { NewArrivalsSidebar } from "./NewArrivalsSidebar";
import { NewArrivalsStoreSelector } from "./NewArrivalsStoreSelector";
import { PickupStoresSection } from "./PickupStoresSection";

export interface NewArrivalsTemplateProps {
  blocks: NewArrivalsBlock[];
  categories: NewArrivalCategory[];
  activeCategorySlug: string;
  totalCount: number;
  /** New arrivals per category slug, whatever the active filter (the left rail's counts). */
  categoryCounts: Map<string, number>;
  /** The header's place and radius: the page only lists shops within reach. */
  place: UserPlace;
  radiusKm: number;
  /** No shop at all within the radius: the waitlist replaces the page body. */
  noShopNearby: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

function NewArrivalsSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton height={50} />
      <Skeleton height={300} />
      <Skeleton height={300} />
    </div>
  );
}

function shopsLabel(count: number) {
  return count === 1 ? "1 épicerie avec des nouveautés" : `${count} épiceries avec des nouveautés`;
}

/**
 * Pure template of the Figma "Nouveautés par épiceries" page (square, like
 * the desktop home): the left rail (types, shops) beside the pickup rule, the
 * shop chips, one rail per shop with the alert band after the 2nd, then where
 * to pick up. Below 1024px the rail gives way to the category chips.
 * `NewArrivalsView` wires the data; blocks rendered by an exhaustive switch.
 */
export function NewArrivalsTemplate({
  blocks,
  categories,
  activeCategorySlug,
  totalCount,
  categoryCounts,
  place,
  radiusKm,
  noShopNearby,
  isLoading,
  isError,
  onRetry,
}: NewArrivalsTemplateProps) {
  const sections = blocks.flatMap((block) => (block.kind === "section" ? [block.section] : []));
  const nonEmpty = sections.filter((section) => section.products.length > 0);

  return (
    <div className="mk-square mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10">
      <Breadcrumb
        items={[
          { label: "Accueil", href: routes.main.home },
          { label: (!isLoading && place.city) || "Près de chez vous" },
          { label: "Nouveaux Arrivages & Débarquements de la Semaine" },
        ]}
      />

      <div className="mt-3 flex items-start gap-4">
        {/* Out of zone the rail would only list categories at 0. */}
        {!noShopNearby && (
          <div className="mk-type-native hidden w-[210px] shrink-0 lg:block">
            <NewArrivalsSidebar
              categories={categories}
              activeCategorySlug={activeCategorySlug}
              totalCount={totalCount}
              categoryCounts={categoryCounts}
              sections={isLoading ? [] : nonEmpty}
            />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {!isLoading && !noShopNearby && <ExclusiveOrderBanner />}

          <div className="mk-type-native flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="font-heading text-xl leading-7 font-bold text-mk-brown">Nouveautés par épiceries</h1>
              {!isLoading && nonEmpty.length > 0 && <p className="text-[11px] leading-4 text-mk-muted">{shopsLabel(nonEmpty.length)}</p>}
            </div>
            <div className="lg:hidden">
              <NewArrivalCategoryFilters categories={categories} activeCategorySlug={activeCategorySlug} totalCount={totalCount} />
            </div>
          </div>

          <AsyncSection isLoading={isLoading} isError={isError} onRetry={onRetry} skeleton={<NewArrivalsSkeleton />}>
            {noShopNearby ? (
              <WaitlistCard place={place} radiusKm={radiusKm} />
            ) : nonEmpty.length === 0 ? (
              <EmptyState icon="truck" title="Aucun nouvel arrivage pour cette catégorie." description="Essayez une autre catégorie ou revenez plus tard." />
            ) : (
              <div className="mk-type-native flex flex-col gap-6">
                <NewArrivalsStoreSelector sections={nonEmpty} />

                {blocks.map((block, index) => {
                  switch (block.kind) {
                    case "section":
                      return block.section.products.length > 0 ? (
                        <NewArrivalsSection
                          key={block.section.stores.map((store) => store.slug).join("-")}
                          section={block.section}
                          index={nonEmpty.indexOf(block.section)}
                        />
                      ) : null;
                    case "fleet-alert-banner":
                      return <FleetAlertBanner key={`fleet-alert-${index}`} />;
                    default: {
                      const exhaustive: never = block;
                      throw new Error(`Unhandled new-arrivals block: ${JSON.stringify(exhaustive)}`);
                    }
                  }
                })}

                <PickupStoresSection sections={nonEmpty} areaLabel={formatPlaceArea(place)} />
              </div>
            )}
          </AsyncSection>
        </div>
      </div>
    </div>
  );
}
