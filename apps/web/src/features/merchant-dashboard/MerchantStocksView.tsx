"use client";

import { countStockItemsByFilter, filterStockItems, type StockFilter } from "@/src/domain/merchant-stock";
import { useMerchantStock } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantStocksTemplate } from "./MerchantStocksTemplate";

export interface MerchantStocksViewProps {
  activeFilter: StockFilter;
}

/** Thin container: wires the stock query/mutation and hands a flattened, filtered view model to the pure `MerchantStocksTemplate`. */
export function MerchantStocksView({ activeFilter }: MerchantStocksViewProps) {
  const { items, isLoading, isError, refetch } = useMerchantStock();
  const updateItem = useUpdateMerchantStockItem();
  const toast = useToast();

  const counts = countStockItemsByFilter(items);
  const filteredItems = filterStockItems(items, activeFilter);

  function getFilterHref(filter: StockFilter): string {
    return `${routes.commercant.stocks}?filtre=${filter}`;
  }

  return (
    <MerchantStocksTemplate
      items={filteredItems}
      counts={counts}
      activeFilter={activeFilter}
      getFilterHref={getFilterHref}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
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
          { id, patch: { isPromo: true, discountPercent: 50, compareAtPrice: item.compareAtPrice ?? item.price * 2 } },
          { onSuccess: () => toast.show("Vente flash activée immédiatement.", "success") }
        );
      }}
      onStub={(message) => toast.show(message, "success")}
      onDiffuseFlashSale={() => toast.show("Alerte diffusée aux clients du quartier.", "success")}
      onCheckDeliveries={() => toast.show("Vérification des réceptions — à venir.", "success")}
    />
  );
}
