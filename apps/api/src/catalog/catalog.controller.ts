import { Controller, Get, Param, Query, UseFilters } from "@nestjs/common";
import { type ProductSearchQuery, productSearchQuerySchema, type ProductsQuery, productsQuerySchema, type PromotionFiguresQuery, promotionFiguresQuerySchema, type PromotionsByShopQuery, promotionsByShopQuerySchema } from "@42markets/contracts";
import { z } from "zod";

import { AppExceptionFilter } from "../common/app-exception.filter.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { CatalogService } from "./catalog.service.js";

const bestSellersQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(20).default(4) });

/** PUBLIC — browsing a shop's catalog needs no account. */
@Controller("api/v1")
@UseFilters(AppExceptionFilter)
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get("shops/:slug/products")
  async list(@Param("slug") slug: string, @Query(new ZodValidationPipe(productsQuerySchema)) query: ProductsQuery) {
    const data = await this.catalog.listShopProducts(slug, query);
    return { success: true, message: "OK", data };
  }

  @Get("shops/:slug/products/:productSlug")
  async detail(@Param("slug") slug: string, @Param("productSlug") productSlug: string) {
    const data = await this.catalog.getProduct(slug, productSlug);
    return { success: true, message: "OK", data };
  }

  @Get("shops/:slug/best-sellers")
  async bestSellers(@Param("slug") slug: string, @Query(new ZodValidationPipe(bestSellersQuerySchema)) query: { limit: number }) {
    const bestSellers = await this.catalog.getBestSellers(slug, query.limit);
    return { success: true, message: "OK", data: { bestSellers } };
  }

  /** Every listed shop's running promotions in one call (home + "Bons plans par épiceries"). */
  @Get("promotions/by-shop")
  async promotionsByShop(@Query(new ZodValidationPipe(promotionsByShopQuerySchema)) query: PromotionsByShopQuery) {
    const data = await this.catalog.listPromotionsByShop(query.perShop);
    return { success: true, message: "OK", data };
  }

  /** The home's promo tiles figures (count + best discount), optionally within the visitor's shops — no product payload. */
  @Get("promotions/figures")
  async promotionFigures(@Query(new ZodValidationPipe(promotionFiguresQuerySchema)) query: PromotionFiguresQuery) {
    const figures = await this.catalog.promotionFigures(query.shops);
    return { success: true, message: "OK", data: figures };
  }

  @Get("products")
  async search(@Query(new ZodValidationPipe(productSearchQuerySchema)) query: ProductSearchQuery) {
    const products = await this.catalog.search(query);
    return { success: true, message: "OK", data: { products } };
  }
}
