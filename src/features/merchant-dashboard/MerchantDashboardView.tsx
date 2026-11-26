"use client";

import { MERCHANT_ORDERS_NOW } from "@/src/data/merchant-orders.mock";
import { summarizeOrders, summarizeRevenue } from "@/src/domain/merchant-dashboard";
import { filterOrders } from "@/src/domain/merchant-orders";
import { filterStockItems } from "@/src/domain/merchant-stock";
import { useMerchantOrders } from "@/src/hooks/useMerchantOrders";
import { useMerchantProfile } from "@/src/hooks/useMerchantProfile";
import { useMerchantStock } from "@/src/hooks/useMerchantStock";

import { MerchantDashboardTemplate } from "./MerchantDashboardTemplate";

const LOW_STOCK_ITEMS_LIMIT = 4;

/** Thin container: combines the orders + stock + profile queries and hands a flattened view model (real counts/sums, see `domain/merchant-dashboard`) to the pure `MerchantDashboardTemplate`. */
export function MerchantDashboardView() {
  const { orders, isLoading: ordersLoading, isError: ordersError, refetch: refetchOrders } = useMerchantOrders();
  const { items, isLoading: stockLoading, isError: stockError, refetch: refetchStock } = useMerchantStock();
  const { profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile } = useMerchantProfile();

  // Same "stock-bas" lens as the Stocks screen's own filter chip (`filterStockItems`) — every item here
  // genuinely has a `lowStockThreshold`, so "Alerte stock bas" never mixes in out-of-stock/short-dated items
  // it has no "Seuil" to show for.
  const lowStockItems = filterStockItems(items, "stock-bas");
  const nextReadyOrder = filterOrders(orders, "pret")[0] ?? null;

  function handleRetry() {
    refetchOrders();
    refetchStock();
    refetchProfile();
  }

  return (
    <MerchantDashboardTemplate
      profile={profile}
      ordersSummary={summarizeOrders(orders)}
      lowStockCount={lowStockItems.length}
      revenue={summarizeRevenue(orders, MERCHANT_ORDERS_NOW)}
      alertItems={lowStockItems.slice(0, LOW_STOCK_ITEMS_LIMIT)}
      nextReadyOrderId={nextReadyOrder?.id ?? null}
      now={MERCHANT_ORDERS_NOW}
      isLoading={ordersLoading || stockLoading || profileLoading}
      isError={ordersError || stockError || profileError}
      onRetry={handleRetry}
    />
  );
}
