import Link from "next/link";

import { formatNewArrivalCountLabel, type NewArrivalSection as NewArrivalSectionData } from "@/src/domain/new-arrival";
import { routes } from "@/src/lib/routing/routes";
import { usePickupTime } from "@/src/hooks/usePickupTime";

export interface PickupStoresSectionProps {
  sections: NewArrivalSectionData[];
  /** "à Rennes" / "près de chez vous" — the header's place (see `formatPlaceArea`). */
  areaLabel: string;
}

interface PickupStoreTile {
  slug: string;
  name: string;
  address: string;
  pickupLabel: string;
  closesAt: string;
  productCount: number;
}

function toPickupTiles(sections: NewArrivalSectionData[]): PickupStoreTile[] {
  return sections.flatMap((section) =>
    section.stores.map((store) => ({
      slug: store.slug,
      name: store.name,
      address: section.address,
      pickupLabel: section.pickupLabel,
      closesAt: section.closesAt,
      productCount: section.products.length,
    }))
  );
}

/** Figma "Où retirer vos nouveaux arrivages à <ville> ?": one tile per shop of the sections above (address, pickup time, today's closing time). */
export function PickupStoresSection({ sections, areaLabel }: PickupStoresSectionProps) {
  const pickupTime = usePickupTime();
  const tiles = toPickupTiles(sections);
  const openToday = tiles.filter((tile) => tile.closesAt !== "").length;

  return (
    <section id="ou-retirer" aria-labelledby="ou-retirer-title" className="flex flex-col gap-3 border border-mk-line/70 bg-white p-[17px]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="ou-retirer-title" className="font-heading text-base leading-6 font-bold text-mk-brown">
            Où retirer vos nouveaux arrivages {areaLabel} ?
          </h2>
          <p className="text-[11px] leading-4 text-mk-muted">Commandez en ligne et récupérez votre panier prêt au comptoir de l&apos;épicerie de votre choix.</p>
        </div>
        <p className="text-[10px] leading-[15px] font-semibold text-mk-forest">
          ● {openToday} {openToday === 1 ? "épicerie ouverte" : "épiceries ouvertes"} aujourd&apos;hui
        </p>
      </div>
      <ul role="list" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {tiles.map((tile) => (
          <li key={tile.slug} className="relative flex flex-col gap-1.5 border border-mk-line/60 bg-mk-page p-[13px]">
            <div className="flex items-center justify-between gap-2">
              <Link
                href={routes.main.epicerieDetail(tile.slug)}
                className="truncate text-[11px] leading-4 font-bold text-mk-brown outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-mk-brown"
              >
                {tile.name}
              </Link>
              <span className="shrink-0 bg-mk-butter px-1.5 py-0.5 text-[9px] leading-[13px] font-bold text-mk-brown">Retrait {pickupTime}</span>
            </div>
            <p className="truncate text-[11px] leading-4 text-mk-muted">{tile.address}</p>
            <div className="flex items-center justify-between gap-2 text-[10px] leading-[15px]">
              <span className="text-mk-ink">
                {formatNewArrivalCountLabel(tile.productCount)} {tile.productCount === 1 ? "enregistrée" : "enregistrées"}
              </span>
              <span className="font-bold text-mk-brown">{tile.closesAt ? `Ouvert jusqu'à ${tile.closesAt}` : "Fermé aujourd'hui"}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
