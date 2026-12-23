"use client";

import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Carousel } from "@/src/components/organisms/Carousel/Carousel";
import { useCarousel } from "@/src/components/organisms/Carousel/useCarousel";
import type { RelatedProduct } from "@/src/domain/product-cards";
import { ProductCard } from "@/src/features/catalog/ProductCard";
import { routes } from "@/src/lib/routing/routes";

export interface SimilarProductsSectionProps {
  products: RelatedProduct[];
  /** "Voir tout" opens the product's own aisle in its shop — the real source of these suggestions. */
  storeSlug: string;
  aisleSlug: string;
  className?: string;
}

const ARROW_CLASS =
  "absolute top-[84px] z-10 hidden size-9 items-center justify-center border border-mk-line bg-white text-mk-ink shadow-[0_2px_6px_rgba(0,0,0,0.12)] hover:bg-mk-page md:flex";

/** P9 (Figma "Détail produit") — the existing `ProductCard` "related" preset in a carousel of ~6 cards on desktop, square side arrows like the Nouveautés rails. Hidden entirely when there's nothing to show, never an empty section. */
export function SimilarProductsSection({ products, storeSlug, aisleSlug, className = "" }: SimilarProductsSectionProps) {
  const { containerRef, prev, next, canPrev, canNext } = useCarousel();

  if (products.length === 0) return null;

  return (
    <section id="similar-products" aria-labelledby="similar-products-heading" className={`flex flex-col gap-4 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="similar-products-heading" className="font-heading text-2xl font-bold text-mk-brown">
            Produits similaires
          </h2>
          <p className="text-[13px] text-mk-muted">Sélectionnés auprès de nos commerçants locaux partenaires</p>
        </div>
        <Link
          href={routes.main.epicerieRayon(storeSlug, aisleSlug)}
          className="flex items-center gap-1.5 text-sm font-semibold text-mk-brown hover:underline"
        >
          Voir tout
          <Icon name="arrow-right" size={14} decorative />
        </Link>
      </div>

      <div role="region" aria-roledescription="carousel" aria-label="Produits similaires : produits" className="relative">
        {canPrev && (
          <button type="button" onClick={prev} aria-label="Produits similaires : précédents" className={`${ARROW_CLASS} -left-3`}>
            <Icon name="chevron-left" size={16} decorative />
          </button>
        )}
        <Carousel
          ref={containerRef}
          items={products}
          rows={1}
          rowHeights={[300, 300]}
          gapClassName="gap-3"
          getKey={(product) => product.id}
          renderItem={(product) => (
            <div className="w-[160px] sm:w-[225px]">
              <ProductCard variant="related" product={product} />
            </div>
          )}
        />
        {canNext && (
          <button type="button" onClick={next} aria-label="Produits similaires : suivants" className={`${ARROW_CLASS} -right-3`}>
            <Icon name="chevron-right" size={16} decorative />
          </button>
        )}
      </div>
    </section>
  );
}
