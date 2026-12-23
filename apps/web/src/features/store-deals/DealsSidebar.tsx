import Link from "next/link";
import type { ReactNode } from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import type { StoreDealsSummary } from "@/src/domain/store-deals";

import { DEAL_TYPE_LABELS, DEAL_TYPES, type DealType } from "./deal-types";

export interface DealsSidebarProps {
  activeType: DealType;
  counts: Record<DealType, number>;
  /** The page's URL for a type (keeps the other params). */
  typeHref: (type: DealType) => string;
  /** The shops on the page (anchors of "Épiceries participantes"). */
  stores: StoreDealsSummary[];
  getSectionAnchor: (slug: string) => string;
}

const ROW = "flex w-full items-center justify-between gap-2 px-2 py-1.5 leading-4 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-mk-brown";

const TYPE_ICONS: Record<DealType, { name: IconName; className: string }> = {
  all: { name: "tag", className: "text-mk-red" },
  flash: { name: "zap", className: "text-mk-red" },
  "anti-gaspi": { name: "leaf", className: "text-mk-forest" },
};

const COUNT_CLASSES: Record<DealType, string> = {
  all: "font-semibold text-mk-brown",
  flash: "bg-mk-red px-1.5 py-px font-bold text-white",
  "anti-gaspi": "font-semibold text-mk-forest",
};

function Group({ title, label, children }: { title?: string; label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-1.5 border-b border-mk-line/50 p-2 last:border-b-0">
      {title && <p className="px-2 pt-1 text-[10px] leading-[15px] font-bold tracking-[0.5px] text-mk-muted uppercase">{title}</p>}
      <ul className="flex flex-col gap-0.5">{children}</ul>
    </nav>
  );
}

/**
 * Figma left rail of "Bons plans par épiceries": the deal types the data
 * really tells apart (with their counts — links that filter the page) and
 * the participating shops (anchors to their block below, promo count in red).
 */
export function DealsSidebar({ activeType, counts, typeHref, stores, getSectionAnchor }: DealsSidebarProps) {
  return (
    <aside aria-label="Filtres des bons plans" className="flex flex-col border border-mk-line/70 bg-white">
      <Group label="Types de bons plans">
        {DEAL_TYPES.map((type) => {
          const active = activeType === type;
          return (
            <li key={type}>
              <Link
                href={typeHref(type)}
                aria-current={active ? "page" : undefined}
                scroll={false}
                className={`${ROW} text-xs ${active ? "bg-mk-butter font-semibold text-mk-brown" : "text-mk-ink hover:bg-mk-page"}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Icon name={TYPE_ICONS[type].name} size={15} className={`shrink-0 ${TYPE_ICONS[type].className}`} />
                  <span className="truncate">{DEAL_TYPE_LABELS[type]}</span>
                </span>
                <span className={`text-[10px] leading-[15px] ${counts[type] > 0 ? COUNT_CLASSES[type] : "text-mk-muted"}`}>{counts[type]}</span>
              </Link>
            </li>
          );
        })}
      </Group>

      {stores.length > 0 && (
        <Group title="Épiceries participantes" label="Épiceries participantes">
          {stores.map((store) => (
            <li key={store.slug}>
              <a href={`#${getSectionAnchor(store.slug)}`} className={`${ROW} text-[11px] text-mk-ink hover:bg-mk-page`}>
                <span className="truncate">{store.name}</span>
                <span className="shrink-0 text-[10px] font-bold text-mk-red">{store.products.length}</span>
              </a>
            </li>
          ))}
        </Group>
      )}
    </aside>
  );
}
