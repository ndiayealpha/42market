"use client";

import { notFound, useRouter } from "next/navigation";
import { useState } from "react";

import { buildAntiGaspiDeadlineOptions, fromDateInputValue, getAntiGaspiDiscountPercents } from "@/src/domain/merchant-stock";
import { useMerchantAntiGaspi, useMerchantStockItem } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantAntiGaspiTemplate } from "./MerchantAntiGaspiTemplate";
import { flashAlertBlocker } from "./MerchantStocksTemplate";

export interface MerchantAntiGaspiViewProps {
  itemId: string;
}

/**
 * "Alerte dates courtes": the chosen deadline becomes the product's DDM
 * AND the end of its flash price (so the offer stops by itself), the
 * discount is applied to the reference price; optionally the shop's
 * followers are alerted right after, and the poster opens.
 */
export function MerchantAntiGaspiView({ itemId }: MerchantAntiGaspiViewProps) {
  const { item, isLoading } = useMerchantStockItem(itemId);
  const antiGaspi = useMerchantAntiGaspi();
  const updateItem = useUpdateMerchantStockItem();
  const toast = useToast();
  const router = useRouter();
  const [now] = useState(() => new Date());

  const deadlineOptions = buildAntiGaspiDeadlineOptions(now);
  const [selectedDeadlineId, setSelectedDeadlineId] = useState<string>(deadlineOptions[1].id);
  const [customDate, setCustomDate] = useState("");
  const [selectedDiscountPercent, setSelectedDiscountPercent] = useState(getAntiGaspiDiscountPercents()[2]);
  const [alertFollowers, setAlertFollowers] = useState(true);
  const [openPoster, setOpenPoster] = useState(true);

  if (!isLoading && item === null) notFound();
  if (!item) return null;
  const stockItem = item;
  const blocker = antiGaspi.summary ? flashAlertBlocker({ ...antiGaspi.summary, onSaleCount: Math.max(1, antiGaspi.summary.onSaleCount) }, now) : "Chargement…";

  function deadlineIso(): string | undefined {
    if (selectedDeadlineId === "custom") return fromDateInputValue(customDate, "end");
    return deadlineOptions.find((option) => option.id === selectedDeadlineId)?.dateIso;
  }

  function handleConfirm() {
    const deadline = deadlineIso();
    if (!deadline) {
      toast.show("Choisissez une échéance.", "error");
      return;
    }
    updateItem.mutate(
      {
        id: stockItem.id,
        patch: {
          isPromo: true,
          discountPercent: selectedDiscountPercent,
          compareAtPrice: stockItem.compareAtPrice ?? stockItem.price,
          expirationDateIso: deadline,
          // Starts now, ends with the deadline.
          promoStartIso: undefined,
          promoEndIso: deadline,
        },
      },
      {
        onSuccess: () => {
          toast.show("Offre date courte activée.", "success");
          if (alertFollowers && blocker === null) antiGaspi.sendAlert();
          router.push(openPoster ? routes.commercant.stockPoster(stockItem.id) : routes.commercant.stockDetail(stockItem.id));
        },
      }
    );
  }

  return (
    <MerchantAntiGaspiTemplate
      item={stockItem}
      now={now}
      deadlineOptions={deadlineOptions}
      selectedDeadlineId={selectedDeadlineId}
      onSelectDeadline={setSelectedDeadlineId}
      customDate={customDate}
      onCustomDateChange={(value) => {
        setCustomDate(value);
        setSelectedDeadlineId("custom");
      }}
      selectedDiscountPercent={selectedDiscountPercent}
      onSelectDiscount={setSelectedDiscountPercent}
      followerCount={antiGaspi.summary?.followerCount ?? null}
      alertBlocker={blocker}
      alertFollowers={alertFollowers}
      onAlertFollowersChange={setAlertFollowers}
      openPoster={openPoster}
      onOpenPosterChange={setOpenPoster}
      onConfirm={handleConfirm}
      isSaving={updateItem.isPending}
    />
  );
}
