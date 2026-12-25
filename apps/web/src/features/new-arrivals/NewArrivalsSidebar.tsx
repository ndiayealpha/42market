import Link from "next/link";

import { RAIL_LIST_LINK, RAIL_ROW_FRAME, RailGroup, RailListGroup, RailShell } from "@/src/components/molecules/RailFilters/RailFilters";
import { formatNewArrivalCountLabel, getNewArrivalsAnchorId, type NewArrivalCategory, type NewArrivalSection } from "@/src/domain/new-arrival";
import { MaskIcon } from "@/src/features/home/MaskIcon";
import { aisleIconSrc, aisleIconTone, STORE_ICONS } from "@/src/features/store-page/desktop/aisle-icons";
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

/** The page's sky tone for "Tous" (the arrival glyph), on its light pastille. */
const ALL_TONE = { fg: "#1F6FA8", bg: "#DCEEFB" };

/**
 * Figma left rail of "Nouveautés par épiceries": the arrivals by type (the
 * real aisles, with their counts — links, like the phone chips) and the shops
 * with new arrivals (anchors to their block below). The aisle glyphs keep
 * their colors (a tinted pastille per aisle family), sized to the mockup's
 * 28px rows.
 */
export function NewArrivalsSidebar({ categories, activeCategorySlug, totalCount, categoryCounts, sections }: NewArrivalsSidebarProps) {
  const typeLink = (slug: string, label: string, count: number | null, icon: string) => {
    const active = activeCategorySlug === slug;
    const tone = slug === "all" ? ALL_TONE : aisleIconTone(slug);
    return (
      <li key={slug}>
        <Link
          href={slug === "all" ? routes.main.newArrivals : `${routes.main.newArrivals}?categorie=${slug}`}
          aria-current={active ? "page" : undefined}
          scroll={false}
          className={`${RAIL_ROW_FRAME} py-0.5 ${active ? "bg-mk-sky-line font-semibold text-mk-sky-ink" : "text-mk-ink hover:bg-mk-page"}`}
        >
          <span className="flex min-w-0 items-center gap-1">
            {/* A colored glyph on a light pastille of the same hue, pulled to the mockup's icon column ("Tous" in the page's sky tone). */}
            <span className="-ml-1 flex size-6 shrink-0 items-center justify-center rounded-md" style={{ backgroundColor: tone.bg, color: tone.fg }}>
              <MaskIcon src={icon} size={14} />
            </span>
            <span className="truncate">{label}</span>
          </span>
          {count !== null && <span className={`text-[10px] ${active ? "font-semibold" : "text-mk-muted"}`}>{count}</span>}
        </Link>
      </li>
    );
  };

  return (
    <RailShell label="Filtres des nouveautés">
      <RailGroup title="Arrivages par type" pt="pt-[12.5px]">
        <ul className="flex flex-col gap-0.5">
          {/* "Tous (n)" carries its count in the label, as in the mockup. */}
          {typeLink("all", `Tous (${totalCount})`, null, "/figma/home/rail-arrivals.svg")}
          {categories.map((category) =>
            typeLink(category.slug, category.label, categoryCounts.get(category.slug) ?? 0, aisleIconSrc(category.slug) ?? `${STORE_ICONS}/grid.svg`)
          )}
        </ul>
      </RailGroup>

      {sections.length > 0 && (
        <RailListGroup title="Épiceries en direct">
          {sections.map((section) => {
            const name = section.stores.map((store) => store.name).join(" & ");
            return (
              <li key={name}>
                <a
                  href={`#${getNewArrivalsAnchorId(section.stores.map((store) => store.slug))}`}
                  aria-label={`${name} : ${formatNewArrivalCountLabel(section.products.length)}`}
                  className={`${RAIL_LIST_LINK} py-[5px]`}
                >
                  <span className="truncate">{name}</span>
                  <span className="shrink-0 bg-mk-sky-line px-1.5 py-0.5 text-[10px] leading-[15px] font-bold text-mk-sky-ink">{section.products.length}</span>
                </a>
              </li>
            );
          })}
        </RailListGroup>
      )}
    </RailShell>
  );
}
