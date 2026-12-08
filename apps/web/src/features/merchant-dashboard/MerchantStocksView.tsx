"use client";

import type { MyShopDto, ProductTagDto } from "@42markets/contracts";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { buildProductShareText, buildWhatsAppShareUrl, type MerchantStockItem, type StockFilter, type StockFilterCounts, type StockSort } from "@/src/domain/merchant-stock";
import { useDeleteMerchantStockItem, useMerchantAisles, useMerchantAntiGaspi, useMerchantStockPage } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantPriceDialog } from "./MerchantPriceDialog";
import { MerchantProductAddSheet } from "./MerchantProductAddSheet";
import { MerchantPromoConfigurator } from "./MerchantPromoConfigurator";
import { MerchantShortDatePickerSheet } from "./MerchantShortDatePickerSheet";
import { MerchantStockFiltersSheet, type StockPanelSelection } from "./MerchantStockFiltersSheet";
import { MerchantStockOptionsSheet } from "./MerchantStockOptionsSheet";
import { MerchantStockQuantityDialog, type StockQuantityMode } from "./MerchantStockQuantityDialog";
import { MerchantStocksTemplate } from "./MerchantStocksTemplate";

export interface MerchantStocksViewProps {
  activeFilter: StockFilter;
  /** Inventory filters panel, from the URL (`?rayon=&badge=&tri=`). */
  rayon?: string;
  tag?: ProductTagDto;
  sort: StockSort;
  /** Promotions: product preselected in the offer configurator (`?produit=`). */
  productId?: string;
  /** Server-resolved: false for a MEMBER (no `stock:write`) or a suspended shop. apps/api enforces it anyway. */
  canWrite: boolean;
  shop: Pick<MyShopDto, "slug" | "name" | "status"> | null;
}

const NO_COUNTS: StockFilterCounts = { actifs: 0, "stock-bas": 0, rupture: 0, promo: 0, "date-courte": 0, nouveautes: 0 };

export function stocksHref(selection: StockPanelSelection & { productId?: string }): string {
  const params = new URLSearchParams();
  params.set("filtre", selection.filter);
  if (selection.rayon) params.set("rayon", selection.rayon);
  if (selection.tag) params.set("badge", selection.tag);
  if (selection.sort !== "rayon") params.set("tri", selection.sort);
  if (selection.productId) params.set("produit", selection.productId);
  return `${routes.commercant.stocks}?${params.toString()}`;
}

/** Container: one chip at a time, paged/searched/filtered by apps/api, plus the overlays (options ⋮, filters, add products, quantity, new short-date alert). */
export function MerchantStocksView({ activeFilter, rayon, tag, sort, productId, canWrite, shop }: MerchantStocksViewProps) {
  const router = useRouter();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const page = useMerchantStockPage(activeFilter, search, { rayon, tag, sort });
  const antiGaspi = useMerchantAntiGaspi({ enabled: activeFilter === "date-courte" || activeFilter === "nouveautes" });
  const aisles = useMerchantAisles();
  const updateItem = useUpdateMerchantStockItem();
  const deleteItem = useDeleteMerchantStockItem();
  // Wall-clock time, frozen for the render (same pattern as the other merchant screens).
  const [now] = useState(() => new Date());

  const [optionsItem, setOptionsItem] = useState<MerchantStockItem | null>(null);
  const [quantity, setQuantity] = useState<{ item: MerchantStockItem; mode: StockQuantityMode } | null>(null);
  const [pricing, setPricing] = useState<MerchantStockItem | null>(null);
  const [isFiltersOpen, setFiltersOpen] = useState(false);
  const [isAddOpen, setAddOpen] = useState(false);
  const [isPickerOpen, setPickerOpen] = useState(false);
  const promoProductRef = useRef<HTMLSelectElement>(null);

  const selection: StockPanelSelection = { filter: activeFilter, rayon, tag, sort };
  const activePanelFilterCount = [rayon, tag, sort !== "rayon" ? sort : undefined].filter(Boolean).length;
  const activeAisle = aisles.aisles.find((aisle) => aisle.slug === rayon);

  function share(item: MerchantStockItem) {
    if (!shop) return;
    const url = `${window.location.origin}${routes.main.epicerieProduit(shop.slug, item.slug)}`;
    window.open(buildWhatsAppShareUrl(buildProductShareText(item, shop.name, url)), "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <MerchantStocksTemplate
        items={page.items}
        totalCount={page.totalCount}
        counts={page.counts ?? NO_COUNTS}
        summary={page.summary}
        activeFilter={activeFilter}
        getFilterHref={(filter) => stocksHref({ ...selection, filter })}
        searchValue={search}
        onSearchChange={setSearch}
        onOpenFilters={() => setFiltersOpen(true)}
        activePanelFilterCount={activePanelFilterCount}
        activeAisleLabel={activeAisle?.label ?? rayon}
        onClearAisle={() => router.push(stocksHref({ ...selection, rayon: undefined }))}
        isLoading={page.isLoading}
        isError={page.isError}
        onRetry={page.refetch}
        hasMore={page.hasMore}
        isLoadingMore={page.isLoadingMore}
        isLoadMoreError={page.isLoadMoreError}
        onLoadMore={page.loadMore}
        canWrite={canWrite}
        onAddProduct={() => setAddOpen(true)}
        onAdjust={(item) => setQuantity({ item, mode: "adjust" })}
        onRestock={(item) => setQuantity({ item, mode: "restock" })}
        onOpenOptions={setOptionsItem}
        onShare={share}
        antiGaspi={antiGaspi.summary}
        onSendFlashAlert={antiGaspi.sendAlert}
        isSendingFlashAlert={antiGaspi.isSending}
        onSignalShortDate={() => setPickerOpen(true)}
        posterHref={activeFilter === "promo" && page.items[0] ? routes.commercant.stockPoster(page.items[0].id) : null}
        onCreatePromo={() => {
          promoProductRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          promoProductRef.current?.focus();
        }}
        promoConfigurator={<MerchantPromoConfigurator key={productId ?? "none"} ref={promoProductRef} initialProductId={productId} canWrite={canWrite} />}
        shopStatus={shop?.status ?? null}
        now={now}
      />

      <MerchantStockOptionsSheet
        item={optionsItem}
        onClose={() => setOptionsItem(null)}
        canWrite={canWrite}
        onAdjust={(item) => {
          setOptionsItem(null);
          setQuantity({ item, mode: "adjust" });
        }}
        onEditPrice={(item) => {
          setOptionsItem(null);
          setPricing(item);
        }}
        onToggleActive={(item) =>
          updateItem.mutate(
            { id: item.id, patch: { isActive: !item.isActive } },
            {
              onSuccess: () => {
                setOptionsItem(null);
                toast.show(item.isActive ? `« ${item.name} » est masqué aux clients.` : `« ${item.name} » est de nouveau en rayon.`, "success");
              },
            }
          )
        }
        onDelete={(item) =>
          deleteItem.mutate(item.id, {
            onSuccess: () => {
              setOptionsItem(null);
              toast.show(`« ${item.name} » a été retiré du catalogue.`, "success");
            },
          })
        }
        isDeleting={deleteItem.isPending}
        promoHref={(item) => stocksHref({ filter: "promo", sort: "rayon", productId: item.id })}
      />

      <MerchantStockQuantityDialog
        item={quantity?.item ?? null}
        mode={quantity?.mode ?? "adjust"}
        onClose={() => setQuantity(null)}
        isSaving={updateItem.isPending}
        onSubmit={(item, values) => {
          const restock = quantity?.mode === "restock";
          updateItem.mutate(
            { id: item.id, patch: restock ? { stockQuantity: values.stockQuantity, isActive: true } : { stockQuantity: values.stockQuantity, lowStockThreshold: values.lowStockThreshold } },
            {
              onSuccess: () => {
                setQuantity(null);
                toast.show(restock ? `Stock mis à jour : ${values.stockQuantity} ${item.stockUnit}.` : "Stock ajusté.", "success");
              },
            }
          );
        }}
      />

      <MerchantPriceDialog
        item={pricing}
        onClose={() => setPricing(null)}
        isSaving={updateItem.isPending}
        onSubmit={(item, priceCents) =>
          updateItem.mutate(
            { id: item.id, patch: { price: priceCents / 100 } },
            {
              onSuccess: () => {
                setPricing(null);
                toast.show(`Nouveau prix de « ${item.name} » : ${formatPrice(priceCents / 100)}.`, "success");
              },
            }
          )
        }
      />

      <MerchantStockFiltersSheet
        open={isFiltersOpen}
        onClose={() => setFiltersOpen(false)}
        initial={selection}
        search={search}
        aisles={aisles.aisles}
        counts={page.counts ?? NO_COUNTS}
        onApply={(next) => {
          setFiltersOpen(false);
          router.push(stocksHref(next));
        }}
      />
      <MerchantProductAddSheet open={isAddOpen} onClose={() => setAddOpen(false)} canWrite={canWrite} />
      <MerchantShortDatePickerSheet open={isPickerOpen} onClose={() => setPickerOpen(false)} now={now} />
    </>
  );
}
