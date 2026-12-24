import Link from "next/link";

import { isPlaceholderText } from "@/src/domain/store";
import { formatPromoCountLabel, type StoreDealsSummary } from "@/src/domain/store-deals";
import { StoreInitials } from "@/src/features/new-arrivals/StoreInitials";
import { routes } from "@/src/lib/routing/routes";

import { DealsRail } from "./DealsRail";
import { usePickupTime } from "@/src/hooks/usePickupTime";

export interface StoreDealsSectionProps {
  store: StoreDealsSummary;
  /** This section's own anchor id (rule D2: tiles above link down to it). */
  anchorId: string;
  /** The page's first section: its cards in view are loaded at once. */
  eager?: boolean;
}

/**
 * D3 — Figma per-shop block: dark initials, name, pickup chip, the shop's
 * tagline when it has a real one, "Voir tout (n) →" to the shop's own deals
 * page, then the rail. Absent entirely when the shop has no promo (the
 * caller filters that before rendering).
 */
export function StoreDealsSection({ store, anchorId, eager }: StoreDealsSectionProps) {
  const pickupTime = usePickupTime();
  const tagline = isPlaceholderText(store.tagline) ? "" : store.tagline;

  return (
    <section id={anchorId} aria-labelledby={`${anchorId}-title`} className="flex scroll-mt-28 flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <StoreInitials names={[store.name]} tone="dark" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 id={`${anchorId}-title`} className="font-heading text-base leading-8 font-bold text-mk-brown">
                {store.name}
              </h2>
              <span className="shrink-0 border border-mk-line/70 bg-mk-blush px-2 py-0.5 text-[10px] leading-[15px] font-medium text-mk-ink">
                • Retrait {pickupTime}
              </span>
            </div>
            {tagline && <p className="line-clamp-1 text-[11px] leading-4 text-mk-muted">{tagline}</p>}
          </div>
        </div>
        <Link
          href={routes.main.epicerieBonsPlans(store.slug)}
          aria-label={`Voir toutes les promos de ${store.name} (${formatPromoCountLabel(store.promoCount)})`}
          className="pt-2 text-[11px] leading-4 font-semibold whitespace-nowrap text-mk-brown hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          Voir tout ({store.promoCount}) →
        </Link>
      </div>
      <DealsRail products={store.products} ariaLabel={`Promotions ${store.name}`} eager={eager} />
    </section>
  );
}
