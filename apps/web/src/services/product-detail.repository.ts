import { buildPhotoMedia, type ProductDetail } from "@/src/domain/product-detail";
import type { RelatedProduct } from "@/src/domain/product-cards";
import { VAT_RATE_PERCENT } from "@/src/lib/constants";
import { type ProductDto, productsApi } from "@/src/services/shops.api";

export interface ProductDetailRepository {
  getProduct(storeSlug: string, productSlug: string): Promise<ProductDetail | null>;
}

/** Most units one customer can add to a single order — a checkout rule, not product data. */
const STOCK_CAP_PER_ORDER = 10;

function toRelated(dto: ProductDto): RelatedProduct {
  return {
    id: dto.id,
    slug: dto.slug,
    name: dto.name,
    packagingLabel: dto.packagingLabel,
    price: dto.price,
    image: { src: dto.imageUrl ?? undefined, alt: dto.name },
    storeSlug: dto.storeSlug,
    storeName: dto.storeName,
    isOutOfStock: dto.isOutOfStock,
    stockQuantity: dto.stockQuantity,
    annotation: dto.compareAtPrice != null ? { kind: "compareAt", amount: dto.compareAtPrice } : undefined,
  };
}

/**
 * Built only from what the product row really holds — real stock, real
 * aisle, the merchant's own description. Sections with no data behind them
 * (rating, characteristics, allergens) stay empty instead of invented.
 */
export function toProductDetail(product: ProductDto, similar: ProductDto[]): ProductDetail {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    storeSlug: product.storeSlug,
    storeName: product.storeName,
    aisleSlug: product.aisleSlug,
    aisleLabelShort: product.aisleLabel,
    aisleLabelLong: product.aisleLabel,
    price: product.price,
    compareAtPrice: product.compareAtPrice ?? undefined,
    vatRatePercent: VAT_RATE_PERCENT,
    packagingLabel: product.packagingLabel,
    origin: product.origin ?? undefined,
    stockCount: product.stockQuantity,
    stockCapPerOrder: STOCK_CAP_PER_ORDER,
    isBioCertified: false,
    hasFreshnessGuarantee: false,
    // Main photo first, then the shop's extra photos — the gallery slides through them in this order.
    media: [product.imageUrl, ...product.galleryImageUrls].flatMap((src, index) =>
      buildPhotoMedia({ src: src ?? undefined, alt: index === 0 ? product.name : `${product.name} — photo ${index + 1}` })
    ),
    description: product.description ? [product.description] : [],
    characteristics: {},
    allergens: {},
    storeDeliversToHome: false,
    pickupEtaLabel: `Retrait en Click & Collect chez ${product.storeName}`,
    similar: similar.map(toRelated),
  };
}

/** `GET /shops/:slug/products/:productSlug` — an unknown, inactive or other-shop product is a 404 page. */
export const productDetailRepository: ProductDetailRepository = {
  async getProduct(storeSlug, productSlug) {
    const data = await productsApi.getProduct(storeSlug, productSlug);
    return data ? toProductDetail(data.product, data.similar) : null;
  },
};
