"use client";

import { Section } from "@/src/components/layout/Section/Section";
import { Carousel } from "@/src/components/organisms/Carousel/Carousel";
import { RailArrows } from "@/src/components/organisms/Carousel/RailArrows";
import { useCarousel } from "@/src/components/organisms/Carousel/useCarousel";
import type { RelatedProduct } from "@/src/domain/product-cards";
import { ProductCard } from "@/src/features/catalog/ProductCard";

export interface SimilarProductsSectionProps {
  products: RelatedProduct[];
}

/** P9 — the existing `ProductCard` "related" preset, reused as-is. Same compact `w-[160px] sm:w-[190px]` rail card width as the bons-plans page's `ProductRail`, so ~6-7 cards are visible at once on desktop, in a carousel rather than a static grid. Hidden entirely when there's nothing to show, never an empty section. */
export function SimilarProductsSection({ products }: SimilarProductsSectionProps) {
  const { containerRef, prev, next, canPrev, canNext, hasOverflow } = useCarousel();

  if (products.length === 0) return null;

  return (
    <Section id="similar-products" title="Produits similaires" subtitle="Sélectionnés auprès de nos commerçants locaux partenaires">
      <div role="region" aria-roledescription="carousel" aria-label="Produits similaires : produits" className="relative">
        {hasOverflow && (
          <RailArrows ariaLabel="Produits similaires" onPrev={prev} onNext={next} canPrev={canPrev} canNext={canNext} className="mb-2 justify-end" />
        )}
        <Carousel
          ref={containerRef}
          items={products}
          rows={1}
          rowHeights={[300, 300]}
          gapClassName="gap-3 md:gap-4"
          getKey={(product) => product.id}
          renderItem={(product) => (
            <div className="w-[160px] sm:w-[190px]">
              <ProductCard variant="related" product={product} />
            </div>
          )}
        />
      </div>
    </Section>
  );
}
