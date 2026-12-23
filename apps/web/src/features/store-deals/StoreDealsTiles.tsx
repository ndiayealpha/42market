import { formatPromoCountLabel, type StoreDealsSummary } from "@/src/domain/store-deals";
import { StoreInitials } from "@/src/features/new-arrivals/StoreInitials";

export interface StoreDealsTilesProps {
  stores: StoreDealsSummary[];
  /** Maps a store slug to its `StoreDealsSection`'s anchor id, further down the page. */
  getSectionAnchor: (slug: string) => string;
}

/** D2 — Figma shop tiles (initials, name, "n promos" in red), anchors to each shop's block below: 5 per row on a wide screen, a scrolling strip on a phone. */
export function StoreDealsTiles({ stores, getSectionAnchor }: StoreDealsTilesProps) {
  return (
    <ul role="list" aria-label="Épiceries en promotion" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-5">
      {stores.map((store) => (
        <li key={store.slug} className="w-[190px] shrink-0 md:w-auto md:min-w-0">
          <a
            href={`#${getSectionAnchor(store.slug)}`}
            className="flex h-[50px] items-center gap-2.5 border border-mk-line/70 bg-white px-2 outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
          >
            <StoreInitials names={[store.name]} tone="page" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-xs leading-4 font-bold text-mk-brown">{store.name}</span>
              <span className="text-[10px] leading-[14px] font-semibold text-mk-red">{formatPromoCountLabel(store.products.length)}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
