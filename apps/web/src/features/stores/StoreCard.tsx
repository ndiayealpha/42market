import Link from "next/link";

import { Card } from "@/src/components/atoms/Card/Card";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { RatingBadge } from "@/src/components/atoms/RatingBadge/RatingBadge";
import { Thumbnail } from "@/src/components/atoms/Thumbnail/Thumbnail";
import type { Store } from "@/src/domain/store";

import { PickupBar } from "./PickupBar";
import { StoreMeta } from "./StoreMeta";
import { Shopfront } from "@/src/features/home/illustrations";

export interface StoreCardProps {
  store: Store;
  /** Below 640px: a narrow stacked card (logo, name, meta, pickup bar) so two fit side by side. Unchanged from 640px. */
  compactOnPhone?: boolean;
  /** One of the first cards of the list, visible on arrival: its photo loads at once rather than lazily. */
  eager?: boolean;
}

/** What a shop without its own photo is given (shops mapping). */
const BRAND_MARK = "/logo-mark.svg";

/** One card for both "Épiceries près de vous" and "Épiceries de la ville" — only the data differs. The whole card is a stretched link via the name's `after:absolute after:inset-0`. */
export function StoreCard({ store, compactOnPhone = false, eager }: StoreCardProps) {
  const compact = compactOnPhone;
  return (
    <Card variant="elevated" className={`group relative flex h-full flex-col ${compact ? "max-sm:!p-3" : ""}`}>
      <div className={`flex min-w-0 items-center gap-4 ${compact ? "max-sm:flex-col max-sm:items-stretch max-sm:gap-3" : ""}`}>
        {store.image.src === BRAND_MARK ? (
          // No photo from the shop: the illustrated shopfront on butter rather than a giant logo.
          <div
            aria-hidden
            className={`flex shrink-0 items-end justify-center overflow-hidden rounded-xl bg-mk-butter pt-2 ${
              compact ? "max-sm:aspect-[4/3] max-sm:w-full sm:size-20" : "size-16 sm:size-20"
            }`}
          >
            <Shopfront className="h-[85%] w-auto" />
          </div>
        ) : (
        <Thumbnail
          src={store.image.src}
          alt={store.image.alt}
          size={80}
          fit={store.image.fit}
          sizes={compact ? "(max-width: 639px) 50vw, 80px" : undefined}
          eager={eager}
          className={
            compact
              ? "max-sm:!h-auto max-sm:!w-full max-sm:aspect-[4/3] max-sm:rounded-xl sm:!h-20 sm:!w-20"
              : "!h-16 !w-16 sm:!h-20 sm:!w-20"
          }
          overlay={compact && store.rating > 0 ? <RatingBadge value={store.rating} className="shadow-sm sm:hidden" /> : undefined}
        />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <Link
              href={store.href}
              className={`font-heading text-[20px] leading-6 font-bold text-foreground-strong outline-none after:absolute after:inset-0 after:rounded-2xl sm:truncate sm:text-2xl sm:leading-7 focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-foreground-strong ${
                compact ? "max-sm:line-clamp-2 max-sm:text-base max-sm:leading-5" : "truncate"
              }`}
            >
              {store.name}
            </Link>
            <RatingBadge value={store.rating} className={`ml-auto shrink-0 ${compact ? "max-sm:hidden" : ""}`} />
          </div>
          <StoreMeta distanceMeters={store.distanceMeters} status={store.status} description={store.description} />
          {compact && store.promo && (
            <div className="mt-2 flex min-w-0 sm:hidden">
              <Chip tone={store.promo.tone} size="sm" icon={store.promo.icon} className="max-w-full truncate">
                {store.promo.label}
              </Chip>
            </div>
          )}
        </div>
      </div>
      <div className={`mt-auto pt-4 ${compact ? "max-sm:pt-3" : ""}`}>
        <PickupBar minutes={store.pickupMinutes} promo={store.promo} compactOnPhone={compact} />
      </div>
    </Card>
  );
}
