import Link from "next/link";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { RAIL_LIST_LINK, RAIL_ROW, RAIL_ROW_ACTIVE, RAIL_ROW_IDLE, RailCheck, RailGroup, RailListGroup, RailShell } from "@/src/components/molecules/RailFilters/RailFilters";
import type { StoreDealsSummary } from "@/src/domain/store-deals";
import type { OriginOption } from "@/src/domain/store-origins";
import { MaskIcon } from "@/src/features/home/MaskIcon";

import { DEAL_TYPE_LABELS, DEAL_TYPES, type DealType } from "./deal-types";

export interface DealsSidebarProps {
  activeType: DealType;
  counts: Record<DealType, number>;
  /** The page's URL for a type (keeps the other params). */
  typeHref: (type: DealType) => string;
  /** The origins of the shops on the page ("Origine des boutiques"), with their number of shops. */
  origins: OriginOption[];
  selectedOrigins: string[];
  onOriginsChange: (origins: string[]) => void;
  /** The shops on the page (anchors of "Épiceries participantes"). */
  stores: StoreDealsSummary[];
  getSectionAnchor: (slug: string) => string;
}

type TypeIcon = { kind: "icon"; name: IconName } | { kind: "mask"; src: string };

const TYPE_ICONS: Record<DealType, { icon: TypeIcon; className: string }> = {
  all: { icon: { kind: "mask", src: "/figma/home/nav-fire.svg" }, className: "text-mk-red" },
  flash: { icon: { kind: "icon", name: "zap" }, className: "text-mk-red" },
  "anti-gaspi": { icon: { kind: "icon", name: "leaf" }, className: "text-mk-forest" },
};

const COUNT_CLASSES: Record<DealType, string> = {
  all: "font-semibold text-mk-brown",
  flash: "bg-mk-red px-1.5 py-0.5 leading-4 font-bold text-white",
  "anti-gaspi": "font-semibold text-mk-forest",
};

/**
 * Figma left rail of "Bons plans par épiceries": the deal types the data
 * really tells apart (with their counts — links that filter the page), the
 * origins of the shops (a filter, `?origine=`) and the participating shops
 * (anchors to their block below, promo count in red). The mockup's "Lots &
 * Duos" has no data behind it and is left out.
 */
export function DealsSidebar({ activeType, counts, typeHref, origins, selectedOrigins, onOriginsChange, stores, getSectionAnchor }: DealsSidebarProps) {
  const toggleOrigin = (origin: string) =>
    onOriginsChange(selectedOrigins.includes(origin) ? selectedOrigins.filter((value) => value !== origin) : [...selectedOrigins, origin]);

  return (
    <RailShell label="Filtres des bons plans">
      <RailGroup label="Types de bons plans">
        <ul className="flex flex-col gap-0.5">
          {DEAL_TYPES.map((type) => {
            const active = activeType === type;
            const { icon, className } = TYPE_ICONS[type];
            return (
              <li key={type}>
                <Link href={typeHref(type)} aria-current={active ? "page" : undefined} scroll={false} className={`${RAIL_ROW} ${active ? RAIL_ROW_ACTIVE : RAIL_ROW_IDLE}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    {icon.kind === "mask" ? (
                      <MaskIcon src={icon.src} size={16} className={className} />
                    ) : (
                      <Icon name={icon.name} size={16} className={`shrink-0 ${className}`} />
                    )}
                    <span className="truncate">{DEAL_TYPE_LABELS[type]}</span>
                  </span>
                  <span className={`text-[10px] ${counts[type] > 0 ? COUNT_CLASSES[type] : "text-mk-muted"}`}>{counts[type]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </RailGroup>

      {origins.length > 0 && (
        <RailGroup as="fieldset" title="Origine des boutiques">
          {origins.map(({ origin }) => (
            <RailCheck key={origin} checked={selectedOrigins.includes(origin)} onChange={() => toggleOrigin(origin)}>
              {origin}
            </RailCheck>
          ))}
        </RailGroup>
      )}

      {stores.length > 0 && (
        <RailListGroup title="Épiceries participantes">
          {stores.map((store) => (
            <li key={store.slug}>
              <a href={`#${getSectionAnchor(store.slug)}`} className={`${RAIL_LIST_LINK} py-[5.25px]`}>
                <span className="truncate">{store.name}</span>
                <span className="shrink-0 text-[10px] leading-[15px] font-bold text-mk-red">{store.promoCount}</span>
              </a>
            </li>
          ))}
        </RailListGroup>
      )}
    </RailShell>
  );
}
