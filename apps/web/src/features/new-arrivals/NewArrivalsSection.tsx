import Link from "next/link";

import { getNewArrivalsAnchorId, type NewArrivalSection as NewArrivalSectionData } from "@/src/domain/new-arrival";
import { routes } from "@/src/lib/routing/routes";

import { NewArrivalsRail } from "./NewArrivalsRail";
import { StoreInitials, type StoreInitialsTone } from "./StoreInitials";
import { usePickupTime } from "@/src/hooks/usePickupTime";

export interface NewArrivalsSectionProps {
  section: NewArrivalSectionData;
  /** Position on the page: the tiles alternate dark / butter / blush, as in the mockup. */
  index: number;
}

const TONES: StoreInitialsTone[] = ["dark", "butter", "blush"];

/**
 * Figma per-shop block: initials, name, pickup chip and a link to the shop
 * (the mockup's "Voir tout (n)": the rail already holds all its new arrivals),
 * then the shop's rail.
 */
export function NewArrivalsSection({ section, index }: NewArrivalsSectionProps) {
  const pickupTime = usePickupTime();
  const anchorId = getNewArrivalsAnchorId(section.stores.map((store) => store.slug));
  const names = section.stores.map((store) => store.name);
  const title = names.join(" & ");
  const primaryStore = section.stores[0];

  return (
    <section id={anchorId} aria-labelledby={`${anchorId}-title`} className="flex scroll-mt-28 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <StoreInitials names={names} tone={TONES[index % TONES.length]} />
          <h2 id={`${anchorId}-title`} className="truncate font-heading text-lg leading-6 font-bold text-mk-brown">
            {title}
          </h2>
          <span className="shrink-0 border border-mk-line/70 bg-mk-blush px-2 py-0.5 text-[10px] leading-[15px] font-medium text-mk-ink">
            • Retrait {pickupTime}
          </span>
        </div>
        {primaryStore && (
          <Link
            href={routes.main.epicerieDetail(primaryStore.slug)}
            className="text-[11px] leading-4 font-semibold text-mk-brown hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
          >
            Voir l&apos;épicerie →
          </Link>
        )}
      </div>
      <NewArrivalsRail products={section.products} stores={section.stores} ariaLabel={`Nouveaux arrivages ${title}`} eager={index === 0} />
    </section>
  );
}
