import Link from "next/link";
import type { ReactNode } from "react";

import { formatNewArrivalCountLabel, getNewArrivalsAnchorId, type NewArrivalCategory, type NewArrivalSection } from "@/src/domain/new-arrival";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { aisleIconSrc, STORE_ICONS } from "@/src/features/store-page/desktop/aisle-icons";
import { routes } from "@/src/lib/routing/routes";

export interface NewArrivalsSidebarProps {
  categories: NewArrivalCategory[];
  activeCategorySlug: string;
  /** Every new arrival, whatever the category ("Tous (n)"). */
  totalCount: number;
  /** New arrivals per category slug. */
  categoryCounts: Map<string, number>;
  /** The sections on the page (anchors of "Épiceries en direct"). */
  sections: NewArrivalSection[];
}

const ROW = "flex w-full items-center justify-between gap-2 px-2 py-1.5 text-xs leading-4 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mk-brown";

function Group({ title, children, label }: { title: string; children: ReactNode; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-1.5 border-b border-mk-line/50 p-2 pt-2.5 last:border-b-0">
      <p className="px-2 text-[10px] leading-[15px] font-bold tracking-[0.5px] text-mk-muted uppercase">{title}</p>
      <ul className="flex flex-col gap-0.5">{children}</ul>
    </nav>
  );
}

/**
 * Figma left rail of "Nouveautés par épiceries": the arrivals by type (the
 * real aisles, with their counts — links, like the phone chips) and the shops
 * with new arrivals (anchors to their block below).
 */
export function NewArrivalsSidebar({ categories, activeCategorySlug, totalCount, categoryCounts, sections }: NewArrivalsSidebarProps) {
  const typeLink = (slug: string, label: string, count: number, icon: string) => {
    const active = activeCategorySlug === slug;
    return (
      <li key={slug}>
        <Link
          href={slug === "all" ? routes.main.newArrivals : `${routes.main.newArrivals}?categorie=${slug}`}
          aria-current={active ? "page" : undefined}
          scroll={false}
          className={`${ROW} ${active ? "bg-mk-sky-line font-semibold text-mk-sky-ink" : "text-mk-ink hover:bg-mk-page"}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <MaskIcon src={icon} size={16} className="shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          <span className={`text-[10px] ${active ? "font-semibold" : "text-mk-muted"}`}>{count}</span>
        </Link>
      </li>
    );
  };

  return (
    <aside aria-label="Filtres des nouveautés" className="flex flex-col border border-mk-line/70 bg-white p-px">
      <Group title="Arrivages par type" label="Arrivages par type">
        {typeLink("all", `Tous (${totalCount})`, totalCount, "/figma/home/rail-new.svg")}
        {categories.map((category) =>
          typeLink(category.slug, category.label, categoryCounts.get(category.slug) ?? 0, aisleIconSrc(category.slug) ?? `${STORE_ICONS}/grid.svg`)
        )}
      </Group>

      {sections.length > 0 && (
        <Group title="Épiceries en direct" label="Épiceries en direct">
          {sections.map((section) => {
            const name = section.stores.map((store) => store.name).join(" & ");
            return (
              <li key={name}>
                <a
                  href={`#${getNewArrivalsAnchorId(section.stores.map((store) => store.slug))}`}
                  aria-label={`${name} : ${formatNewArrivalCountLabel(section.products.length)}`}
                  className={`${ROW} text-[11px] text-mk-ink hover:bg-mk-page`}
                >
                  <span className="truncate">{name}</span>
                  <span className="shrink-0 bg-mk-sky-line px-1.5 py-px text-[10px] leading-[15px] font-bold text-mk-sky-ink">{section.products.length}</span>
                </a>
              </li>
            );
          })}
        </Group>
      )}
    </aside>
  );
}
