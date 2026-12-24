import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { StoreReachNotice } from "@/src/features/location/StoreReachNotice";

import type { ProductDetailViewModel } from "./productDetailViewModel";
import { ProductFactsStrip } from "./ProductFactsStrip";
import { ProductGallery } from "./ProductGallery";
import { ProductHeader } from "./ProductHeader";
import { ProductInfoAccordions } from "./ProductInfoAccordions";
import { ProductPurchaseBox } from "./ProductPurchaseBox";
import { PriceCard } from "./PriceCard";
import { SimilarProductsSection } from "./SimilarProductsSection";

export interface ProductDetailTemplateProps {
  viewModel: ProductDetailViewModel;
}

/**
 * Pure — no data fetching of its own (`ProductDetailView` wires the
 * `useProductDetail` hook and resolves the view model, same Template/View
 * split as `StoreCatalogTemplate`/`StoreCatalogView`). Figma "Détail
 * produit" (desktop 1440): square corners (`mk-square`), left column is the
 * gallery + 3 fact tiles, right column is header → price → description →
 * purchase box → accordions; similar products run full-width below. No
 * page-level `ReassuranceBand` here (H4, 2026-11-17 UAT) — the global
 * layout's `FooterTrustBar` already covers it.
 */
export function ProductDetailTemplate({ viewModel }: ProductDetailTemplateProps) {
  const { product, facts, characteristicRows, savings, discountPercent, breadcrumbItems } = viewModel;
  const firstPhoto = product.media.find((media) => media.kind === "photo");

  return (
    <div className="mk-square mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-3 pb-10">
      <Breadcrumb items={breadcrumbItems} />
      {/* Only when this shop lies beyond the header's radius (reached through a shared link, a favorite…). */}
      <StoreReachNotice storeSlug={product.storeSlug} storeName={product.storeName} />

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <ProductGallery
            productId={product.id}
            productName={product.name}
            media={product.media}
            isBioCertified={product.isBioCertified}
            bioCertificationCode={product.bioCertificationCode}
            discountPercent={discountPercent}
            isOutOfStock={product.stockCount <= 0}
          />
          {/* Desktop: under the gallery (Figma). Mobile: after the purchase box below, so the price stays near the photo. */}
          <ProductFactsStrip facts={facts} className="hidden lg:grid" />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <ProductHeader
            eyebrow={product.aisleLabelLong}
            name={product.name}
            rating={product.rating}
          />

          <PriceCard
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            savings={savings}
            vatRatePercent={product.vatRatePercent}
            unitBasis={product.unitBasis}
            packagingLabel={product.packagingLabel}
          />

          {product.description.length > 0 && (
            <div className="flex flex-col gap-3 text-[15px] leading-7 text-mk-cocoa">
              {product.description.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          )}

          <ProductPurchaseBox
            productId={product.id}
            productName={product.name}
            packagingLabel={product.packagingLabel}
            price={product.price}
            image={firstPhoto?.kind === "photo" ? { src: firstPhoto.src, alt: firstPhoto.alt } : { alt: product.name }}
            stockCount={product.stockCount}
            stockCapPerOrder={product.stockCapPerOrder}
            storeSlug={product.storeSlug}
            storeName={product.storeName}
          />

          <ProductFactsStrip facts={facts} className="grid lg:hidden" />

          <ProductInfoAccordions characteristicRows={characteristicRows} allergens={product.allergens} />
        </div>
      </div>

      <SimilarProductsSection className="mt-4" products={product.similar} storeSlug={product.storeSlug} aisleSlug={product.aisleSlug} />
    </div>
  );
}
