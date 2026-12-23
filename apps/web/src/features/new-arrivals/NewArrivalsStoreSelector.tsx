import { formatNewArrivalCountLabel, getNewArrivalsAnchorId, type NewArrivalSection } from "@/src/domain/new-arrival";

import { StoreInitials } from "./StoreInitials";

export interface NewArrivalsStoreSelectorProps {
  sections: NewArrivalSection[];
}

/** Figma "Nouveautés par épiceries" chips: one per shop (initials, name, count), anchors to its block below — 5 per row on a wide screen, a scrolling strip on a phone. */
export function NewArrivalsStoreSelector({ sections }: NewArrivalsStoreSelectorProps) {
  return (
    <ul role="list" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-5">
      {sections.map((section) => {
        const anchorId = getNewArrivalsAnchorId(section.stores.map((store) => store.slug));
        const names = section.stores.map((store) => store.name);
        return (
          <li key={anchorId} className="w-[190px] shrink-0 md:w-auto md:min-w-0">
            <a
              href={`#${anchorId}`}
              className="flex h-full items-center gap-2.5 border border-mk-line/70 bg-white p-2 outline-none hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
            >
              <StoreInitials names={names} tone="page" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-xs leading-4 font-bold text-mk-brown">{names.join(" & ")}</span>
                <span className="text-[10px] leading-[14px] font-semibold text-mk-sky-ink">{formatNewArrivalCountLabel(section.products.length)}</span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
