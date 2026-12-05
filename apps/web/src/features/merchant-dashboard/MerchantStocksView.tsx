"use client";

import { useState } from "react";

import type { StockFilter, StockFilterCounts } from "@/src/domain/merchant-stock";
import { useMerchantAntiGaspi, useMerchantStockPage } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantStocksTemplate } from "./MerchantStocksTemplate";

export interface MerchantStocksViewProps {
  activeFilter: StockFilter;
}

const NO_COUNTS: StockFilterCounts = { actifs: 0, "stock-bas": 0, rupture: 0, promo: 0, "date-courte": 0, nouveautes: 0 };

/** Thin container: one chip at a time, paged and searched by apps/api (infinite scroll), handed to the pure `MerchantStocksTemplate`. */
export function MerchantStocksView({ activeFilter }: MerchantStocksViewProps) {
  const [search, setSearch] = useState("");
  const page = useMerchantStockPage(activeFilter, search);
  const antiGaspi = useMerchantAntiGaspi({ enabled: activeFilter === "date-courte" });
  // Wall-clock time, frozen for the render (same pattern as the other merchant screens).
  const [now] = useState(() => new Date());
  const { items } = page;
  const updateItem = useUpdateMerchantStockItem();
  const toast = useToast();


  function getFilterHref(filter: StockFilter): string {
    return `${routes.commercant.stocks}?filtre=${filter}`;
  }

  return (
    <MerchantStocksTemplate
      items={items}
      totalCount={page.totalCount}
      counts={page.counts ?? NO_COUNTS}
      activeFilter={activeFilter}
      getFilterHref={getFilterHref}
      searchValue={search}
      onSearchChange={setSearch}
      isLoading={page.isLoading}
      isError={page.isError}
      onRetry={page.refetch}
      hasMore={page.hasMore}
      isLoadingMore={page.isLoadingMore}
      isLoadMoreError={page.isLoadMoreError}
      onLoadMore={page.loadMore}
      onToggleActive={(id, isActive) => updateItem.mutate({ id, patch: { isActive, status: isActive ? "active" : "out-of-stock" } })}
      onAdjustStock={(id, stockQuantity) => updateItem.mutate({ id, patch: { stockQuantity } })}
      onRestock={(id, addedQuantity) => {
        const item = items.find((candidate) => candidate.id === id);
        if (!item) return;
        const stockQuantity = item.stockQuantity + addedQuantity;
        updateItem.mutate(
          { id, patch: { stockQuantity, isActive: true, status: "active" } },
          { onSuccess: () => toast.show(`Stock mis à jour : +${addedQuantity} ${item.stockUnit}.`, "success") }
        );
      }}
      onQuickFlashSale={(id) => {
        const item = items.find((candidate) => candidate.id === id);
        if (!item) return;
        updateItem.mutate(
          // -50% off the current reference price (the crossed-out one if a promo already runs).
          { id, patch: { isPromo: true, discountPercent: 50, compareAtPrice: item.compareAtPrice ?? item.price } },
          { onSuccess: () => toast.show("Vente flash activée immédiatement.", "success") }
        );
      }}
      antiGaspi={antiGaspi.summary}
      onSendFlashAlert={antiGaspi.sendAlert}
      isSendingFlashAlert={antiGaspi.isSending}
      now={now}
    />
  );
}
