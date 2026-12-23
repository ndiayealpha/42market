import type { BreadcrumbItem } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { computeDiscountPercent } from "@/src/domain/catalog";
import {
  buildCharacteristicRows,
  computeSavings,
  getStockFact,
  type ProductDetail,
  type ProductFact,
} from "@/src/domain/product-detail";
import { routes } from "@/src/lib/routing/routes";

/**
 * Pure mapper from the domain `ProductDetail` to the props
 * `ProductDetailTemplate` needs — kept out of `src/domain/product-detail.ts`
 * (frozen for this page, see AGENTS instructions) but following the exact
 * same "table/pure function" style as that file. `ProductDetailView` is the
 * only caller; the Template never imports the domain module's data-shaping
 * helpers directly, only this one view model.
 */
export interface ProductDetailViewModel {
  product: ProductDetail;
  facts: ProductFact[];
  characteristicRows: { label: string; value: string }[];
  savings: number | undefined;
  discountPercent: number | undefined;
  breadcrumbItems: BreadcrumbItem[];
}

export interface ProductDetailViewModelOptions {
  /** "15–20 min" — from the platform rules (`readyLabel`), resolved by the client View; omitted → the store-only pickup wording. */
  pickupReadyLabel?: string;
}

/** "En stock local · 12 unités dispo" for a healthy stock (Figma "Détail produit"); low/none keep `getStockFact`'s own wording. */
function stockFact(stockCount: number): ProductFact {
  return (
    getStockFact(stockCount) ?? {
      icon: "package",
      title: "En stock local",
      subtitle: `${stockCount} unité${stockCount > 1 ? "s" : ""} dispo`,
      tone: "success",
    }
  );
}

/**
 * The 3 tiles under the gallery, Figma order: origine → stock → Click &
 * Collect. Origin only when the shop entered one (bio takes its slot when
 * the product has a real certification and no origin); nothing invented.
 */
export function buildProductFacts(product: ProductDetail, options: ProductDetailViewModelOptions = {}): ProductFact[] {
  const facts: ProductFact[] = [];

  if (product.origin) {
    facts.push({ icon: "location", title: "Origine", subtitle: product.origin });
  } else if (product.isBioCertified) {
    facts.push({
      icon: "leaf",
      title: "Agriculture Biologique",
      subtitle: product.bioCertificationCode ?? "Certifié bio",
      tone: "success",
    });
  }

  facts.push(stockFact(product.stockCount));

  facts.push({
    icon: "zap",
    title: "Click & Collect",
    subtitle: options.pickupReadyLabel ? `Prêt en ${options.pickupReadyLabel} chez ${product.storeName}` : product.pickupEtaLabel,
  });

  return facts;
}

/** Accueil / Épiceries / Boutique / Rayon (short label) / Produit — the current page never carries an `href` (rule: handled by `Breadcrumb`'s own `aria-current`). */
export function buildProductBreadcrumb(product: ProductDetail): BreadcrumbItem[] {
  return [
    { label: "Accueil", href: routes.main.home },
    { label: "Épiceries", href: routes.main.epiceries },
    { label: product.storeName, href: routes.main.epicerieDetail(product.storeSlug) },
    { label: product.aisleLabelShort, href: routes.main.epicerieRayon(product.storeSlug, product.aisleSlug) },
    { label: product.name },
  ];
}

/** The real characteristics, plus the shop's origin when it has one (first row, "Caractéristiques & Origine"). */
export function buildProductCharacteristicRows(product: ProductDetail): { label: string; value: string }[] {
  const rows = buildCharacteristicRows(product.characteristics);
  return product.origin ? [{ label: "Origine", value: product.origin }, ...rows] : rows;
}

export function buildProductDetailViewModel(
  product: ProductDetail,
  options: ProductDetailViewModelOptions = {}
): ProductDetailViewModel {
  return {
    product,
    facts: buildProductFacts(product, options),
    characteristicRows: buildProductCharacteristicRows(product),
    savings: computeSavings(product.price, product.compareAtPrice),
    discountPercent:
      product.compareAtPrice != null ? computeDiscountPercent(product.price, product.compareAtPrice) || undefined : undefined,
    breadcrumbItems: buildProductBreadcrumb(product),
  };
}
