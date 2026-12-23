import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { ProductFact } from "@/src/domain/product-detail";

const ICON_TONE: Record<NonNullable<ProductFact["tone"]> | "none", string> = {
  success: "text-mk-forest",
  warning: "text-mk-red",
  danger: "text-mk-red",
  none: "text-mk-red",
};

const SUBTITLE_TONE: Record<NonNullable<ProductFact["tone"]> | "none", string> = {
  success: "font-semibold text-mk-forest",
  warning: "font-semibold text-mk-red",
  danger: "font-semibold text-mk-red",
  none: "text-mk-muted",
};

export interface ProductFactsStripProps {
  facts: ProductFact[];
  /** Display utilities (`grid` by default) — the Template shows the strip under the gallery on desktop and after the purchase box on mobile. */
  className?: string;
}

/** P3 (Figma "Détail produit") — the 3 bordered fact tiles under the gallery, built from `buildProductFacts`'s already-filtered list; renders nothing if there's none. */
export function ProductFactsStrip({ facts, className = "grid" }: ProductFactsStripProps) {
  if (facts.length === 0) return null;

  return (
    <ul className={`grid-cols-1 gap-3 sm:grid-cols-3 ${className}`}>
      {facts.map((fact) => {
        const tone = fact.tone ?? "none";
        return (
          <li key={fact.title} className="flex min-w-0 items-center gap-3 border border-mk-line px-4 py-3">
            <Icon name={fact.icon} size={18} className={`shrink-0 ${ICON_TONE[tone]}`} decorative />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-mk-ink">{fact.title}</p>
              <p className={`text-xs ${SUBTITLE_TONE[tone]}`}>{fact.subtitle}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
