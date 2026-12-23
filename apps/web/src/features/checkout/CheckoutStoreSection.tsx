import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { UserDistance } from "@/src/components/atoms/UserDistance/UserDistance";
import { buildDirectionsUrl, getOpeningStatus, type StoreDetailWithContact } from "@/src/domain/store-detail";

import { CheckoutPanel } from "./CheckoutPanel";

export interface CheckoutStoreSectionProps {
  /** Checkout only ever renders the one store with a full fixture (phone/address guaranteed) — see `StoreDetailWithContact`'s own doc comment. */
  store: StoreDetailWithContact;
  now: Date;
}

/**
 * K3 (`id="point-de-retrait"`), Figma "Épicerie de retrait sélectionnée".
 * No "Changer d'épicerie" action (M1, 2026-11-17 UAT): switching stores
 * from checkout isn't offered here anymore. The mockup's "Consigne
 * réfrigérée active" / "Partenaire agréé" lines have no data behind them
 * and are left out.
 */
export function CheckoutStoreSection({ store, now }: CheckoutStoreSectionProps) {
  const openingStatus = getOpeningStatus(store.openingHours, now);

  return (
    <CheckoutPanel id="point-de-retrait" number={1} title="Épicerie de retrait sélectionnée">
      <div className="flex flex-col gap-4 border border-mk-line/70 bg-mk-page p-4 sm:flex-row">
        <ProductImage
          src={store.image.src}
          alt={store.image.alt}
          aspectRatio="144/100"
          sizes="144px"
          className="h-[120px] w-full shrink-0 border border-mk-line/70 sm:h-[100px] sm:w-[144px]"
          bottomLeft={
            <UserDistance to={store.coordinates}>
              {(distance) => (
                <span className="flex items-center gap-1 bg-mk-cocoa px-2 py-0.5 text-[11px] font-bold text-white">
                  <span aria-hidden>🚶</span>
                  {distance}
                </span>
              )}
            </UserDistance>
          }
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-heading text-lg leading-tight font-bold text-mk-brown">{store.name}</p>
            <span className="flex items-center gap-1 bg-mk-butter px-2.5 py-1 text-[11px] font-semibold text-mk-brown">
              <Icon name="zap" size={12} decorative />
              Retrait gratuit · Paiement sur place
            </span>
          </div>
          <p className="text-[13px] text-mk-muted">
            {store.address.street}, {store.address.city}
          </p>
          <p className={`flex items-center gap-1.5 text-xs font-semibold ${openingStatus.isOpen ? "text-mk-forest" : "text-mk-red"}`}>
            <span aria-hidden className={`size-1.5 rounded-full ${openingStatus.isOpen ? "bg-mk-forest" : "bg-mk-red"}`} />
            {openingStatus.label}
          </p>
          <div className="mt-1 flex justify-end border-t border-mk-line/70 pt-2">
            <a
              href={buildDirectionsUrl(store.address)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-mk-brown hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
            >
              Voir sur la carte
            </a>
          </div>
        </div>
      </div>
    </CheckoutPanel>
  );
}
