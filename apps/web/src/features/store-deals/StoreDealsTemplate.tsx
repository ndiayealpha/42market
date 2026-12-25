import Link from "next/link";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import type { DealsBlock } from "@/src/domain/store-deals";
import type { OriginOption } from "@/src/domain/store-origins";
import { getStoreDealsAnchorId, hasPurchasablePromo } from "@/src/domain/store-deals";
import type { UserPlace } from "@/src/domain/user-location";
import { WaitlistCard } from "@/src/features/waitlist/WaitlistCard";
import { routes } from "@/src/lib/routing/routes";

import { DEAL_TYPE_LABELS, DEAL_TYPES, type DealType } from "./deal-types";
import { DealsSidebar } from "./DealsSidebar";
import { ExclusiveOrderBanner } from "./ExclusiveOrderBanner";
import { LoyaltyBanner } from "./LoyaltyBanner";
import { StoreDealsSection } from "./StoreDealsSection";
import { StoreDealsTiles } from "./StoreDealsTiles";

export interface StoreDealsTemplateProps {
  blocks: DealsBlock[];
  loyaltyCtaHref: string;
  activeType: DealType;
  /** Deals per type, whatever the active one (the left rail's counts). */
  typeCounts: Record<DealType, number>;
  typeHref: (type: DealType) => string;
  /** The origins of the shops with a deal (the rail's "Origine des boutiques") and the checked ones. */
  origins: OriginOption[];
  selectedOrigins: string[];
  onOriginsChange: (origins: string[]) => void;
  /** The header's place and radius: the page only lists shops within reach. */
  place: UserPlace;
  radiusKm: number;
  /** No shop at all within the radius: the waitlist replaces the page body. */
  noShopNearby: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

function StoreDealsSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton height={50} />
      <Skeleton height={280} />
      <Skeleton height={280} />
    </div>
  );
}

function shopsLabel(count: number) {
  return count === 1 ? "1 boutique en promotion" : `${count} boutiques en promotion`;
}

/** Below 1024px the left rail gives way to these chips (same links). */
function DealTypeChips({ activeType, counts, typeHref }: Pick<StoreDealsTemplateProps, "activeType" | "typeHref"> & { counts: Record<DealType, number> }) {
  return (
    <ul role="list" aria-label="Types de bons plans" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
      {DEAL_TYPES.map((type) => {
        const active = activeType === type;
        return (
          <li key={type} className="shrink-0">
            <Link
              href={typeHref(type)}
              aria-current={active ? "page" : undefined}
              scroll={false}
              className={`flex h-8 items-center gap-1.5 border px-3 text-xs whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown ${
                active ? "border-mk-brown bg-mk-butter font-semibold text-mk-brown" : "border-mk-line/70 bg-white text-mk-ink"
              }`}
            >
              {DEAL_TYPE_LABELS[type]}
              <span className="text-[10px] text-mk-muted">{counts[type]}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Pure template of the Figma "Bons plans par épiceries" page (square, like
 * the desktop home and the new arrivals): the left rail (deal types, shops)
 * beside the pickup rule, the shop tiles, one rail per shop with the loyalty
 * band after the 2nd. `StoreDealsView` wires the data; blocks rendered by an
 * exhaustive switch (rule 6).
 */
export function StoreDealsTemplate({
  blocks,
  loyaltyCtaHref,
  activeType,
  typeCounts,
  typeHref,
  origins,
  selectedOrigins,
  onOriginsChange,
  place,
  radiusKm,
  noShopNearby,
  isLoading,
  isError,
  onRetry,
}: StoreDealsTemplateProps) {
  const stores = blocks.flatMap((block) => (block.kind === "store" ? [block.store] : []));
  // Only shops with at least one promo in stock: the header count, the tiles, the rail and the sections list the same shops.
  const storesWithPromos = stores.filter(hasPurchasablePromo);

  return (
    <div className="mk-square mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10">
      <Breadcrumb items={[{ label: "Accueil", href: routes.main.home }, { label: "Tous les bons plans des épiceries" }]} />

      <div className="mt-3 flex items-start gap-4">
        <div className={`mk-type-native hidden w-[210px] shrink-0 ${noShopNearby ? "" : "lg:block"}`}>
          <DealsSidebar
            activeType={activeType}
            counts={typeCounts}
            typeHref={typeHref}
            origins={isLoading ? [] : origins}
            selectedOrigins={selectedOrigins}
            onOriginsChange={onOriginsChange}
            stores={isLoading ? [] : storesWithPromos}
            getSectionAnchor={getStoreDealsAnchorId}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {!isLoading && !noShopNearby && <ExclusiveOrderBanner />}

          <div className="mk-type-native flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="font-heading text-xl leading-7 font-bold text-mk-brown">Bons plans par épiceries</h1>
              {!isLoading && storesWithPromos.length > 0 && <p className="text-[11px] leading-4 text-mk-muted">{shopsLabel(storesWithPromos.length)}</p>}
            </div>
            <DealTypeChips activeType={activeType} counts={typeCounts} typeHref={typeHref} />
          </div>

          <AsyncSection isLoading={isLoading} isError={isError} onRetry={onRetry} skeleton={<StoreDealsSkeleton />}>
            {noShopNearby ? (
              <WaitlistCard place={place} radiusKm={radiusKm} />
            ) : storesWithPromos.length === 0 ? (
              <EmptyState
                icon="zap"
                title={activeType === "all" ? "Aucune promotion active pour le moment." : "Aucun bon plan de ce type pour le moment."}
                description={activeType === "all" ? "Revenez bientôt pour de nouveaux bons plans." : "Essayez un autre type ou revenez plus tard."}
              />
            ) : (
              <div className="mk-type-native flex flex-col gap-6">
                <StoreDealsTiles stores={storesWithPromos} getSectionAnchor={getStoreDealsAnchorId} />

                {blocks.map((block, index) => {
                  switch (block.kind) {
                    case "store":
                      return hasPurchasablePromo(block.store) ? (
                        <StoreDealsSection
                          key={block.store.slug}
                          store={block.store}
                          anchorId={getStoreDealsAnchorId(block.store.slug)}
                          eager={storesWithPromos[0] === block.store}
                        />
                      ) : null;
                    case "loyalty-banner":
                      return <LoyaltyBanner key={`loyalty-${index}`} ctaHref={loyaltyCtaHref} />;
                    default: {
                      const exhaustive: never = block;
                      throw new Error(`Unhandled deals block: ${JSON.stringify(exhaustive)}`);
                    }
                  }
                })}
              </div>
            )}
          </AsyncSection>
        </div>
      </div>
    </div>
  );
}
