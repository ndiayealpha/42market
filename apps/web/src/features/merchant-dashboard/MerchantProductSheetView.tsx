"use client";

import { notFound } from "next/navigation";
import { useState } from "react";

import { applyDiscountPercent, type MerchantStockItem } from "@/src/domain/merchant-stock";
import { useMerchantStockItem } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { useToast } from "@/src/providers/toast-provider";
import { uploadsRepository } from "@/src/services/uploads.repository";

import { MerchantProductSheetTemplate, type MerchantProductSheetDraft } from "./MerchantProductSheetTemplate";

export interface MerchantProductSheetViewProps {
  itemId: string;
}

function draftFromItem(item: MerchantStockItem): MerchantProductSheetDraft {
  return {
    isActive: item.isActive,
    price: item.price,
    compareAtPrice: item.compareAtPrice,
    discountPercent: item.discountPercent,
    isPromo: item.isPromo,
    allocatedQuantity: item.allocatedQuantity,
  };
}

/** Thin container: loads the one stock item, owns its own draft (not saved until "Enregistrer"), and saves via a single patch mutation. */
export function MerchantProductSheetView({ itemId }: MerchantProductSheetViewProps) {
  const { item, isLoading } = useMerchantStockItem(itemId);
  const updateItem = useUpdateMerchantStockItem();
  const toast = useToast();
  const [draft, setDraft] = useState<MerchantProductSheetDraft | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  // Render-time state adjustment (not an effect, see PickupSlotPicker's
  // own doc comment for the same pattern): seed the draft the instant the
  // item first loads, without a render/flash of the un-seeded form.
  const [seededItemId, setSeededItemId] = useState<string | null>(null);
  if (item && item.id !== seededItemId) {
    setDraft(draftFromItem(item));
    setSeededItemId(item.id);
  }

  if (!isLoading && item === null) notFound();
  if (!item || !draft) return null;

  const stockItem = item;

  function patchDraft(patch: Partial<MerchantProductSheetDraft>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  function applyQuickDiscount(percent: number) {
    const basePrice = draft?.compareAtPrice ?? stockItem.price;
    patchDraft({ price: applyDiscountPercent(basePrice, percent), compareAtPrice: basePrice, discountPercent: percent, isPromo: true });
  }

  /** A photo is saved on its own, straight away — the rest of the sheet still waits for "Enregistrer". */
  async function handleChangePhoto(file: File) {
    setIsUploadingPhoto(true);
    try {
      const src = await uploadsRepository.uploadShopImage(file);
      updateItem.mutate({ id: stockItem.id, patch: { image: { src, alt: stockItem.name } } }, { onSuccess: () => toast.show("Photo mise à jour.", "success") });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "L'envoi a échoué.", "error");
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  function handleSave() {
    if (!draft) return;
    updateItem.mutate({ id: stockItem.id, patch: draft }, { onSuccess: () => toast.show("Fiche produit enregistrée.", "success") });
  }

  return (
    <MerchantProductSheetTemplate item={stockItem} draft={draft} onDraftChange={patchDraft} onQuickDiscount={applyQuickDiscount} onSave={handleSave} isSaving={updateItem.isPending} onChangePhoto={handleChangePhoto} isUploadingPhoto={isUploadingPhoto} />
  );
}
