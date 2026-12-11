import { Injectable } from "@nestjs/common";
import { MERCHANT_TOP_PRODUCTS_DAYS, type MerchantTopProductsResponse } from "@42markets/contracts";

import { PrismaService } from "../prisma/prisma.service.js";
import type { ShopAccess } from "./shop-access.js";

/** Orders whose items count as sold: being prepared, ready, or handed over (same set as the storefront's best-sellers). */
const SOLD_ORDER_STATUSES = ["PREPARING", "READY", "COMPLETED"] as const;
const TOP_PRODUCTS_LIMIT = 3;

/** Read-only figures for the back-office dashboard that the orders/stock services don't already compute. */
@Injectable()
export class MerchantDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return this.prisma.client;
  }

  /**
   * "Top produits — meilleures ventes de la semaine": units of each product
   * on orders placed in the last 7 days (rolling), cancelled orders and
   * items the shop marked missing excluded. Deleted products drop out (the
   * line keeps no product id), so a rank always links to a real product.
   */
  async topProducts(access: ShopAccess, now = new Date()): Promise<MerchantTopProductsResponse> {
    const since = new Date(now.getTime() - MERCHANT_TOP_PRODUCTS_DAYS * 24 * 60 * 60 * 1000);
    const sales = await this.db.orderItem.groupBy({
      by: ["productId"],
      where: {
        productId: { not: null },
        isAvailable: true,
        order: { shopId: access.shopId, status: { in: [...SOLD_ORDER_STATUSES] }, createdAt: { gte: since } },
      },
      _sum: { quantity: true },
      orderBy: [{ _sum: { quantity: "desc" } }, { productId: "asc" }],
      take: TOP_PRODUCTS_LIMIT,
    });
    const ids = sales.flatMap((sale) => (sale.productId ? [sale.productId] : []));
    const rows = await this.db.product.findMany({
      where: { id: { in: ids }, shopId: access.shopId },
      select: { id: true, name: true, packagingLabel: true, imageUrl: true },
    });
    const products = sales.flatMap((sale) => {
      const row = rows.find((candidate) => candidate.id === sale.productId);
      return row ? [{ productId: row.id, name: row.name, packagingLabel: row.packagingLabel, imageUrl: row.imageUrl, unitsSold: sale._sum.quantity ?? 0 }] : [];
    });
    return {
      days: MERCHANT_TOP_PRODUCTS_DAYS,
      sinceIso: since.toISOString(),
      products: products.map((product, index) => ({ rank: index + 1, ...product })),
    };
  }
}
