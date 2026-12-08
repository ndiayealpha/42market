"use client";

import { notFound, useRouter } from "next/navigation";
import { useState } from "react";

import { draftFromStockItem, draftToStockPatch, type MerchantProductSheetDraft } from "@/src/domain/merchant-stock";
import { useDeleteMerchantStockItem, useMerchantStockItem, useMerchantStockPage } from "@/src/hooks/useMerchantStock";
import { useUpdateMerchantStockItem } from "@/src/hooks/useUpdateMerchantStockItem";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";
import { uploadsRepository } from "@/src/services/uploads.repository";

import { MerchantProductSheetTemplate } from "./MerchantProductSheetTemplate";
import { stocksHref } from "./MerchantStocksView";

export interface MerchantProductSheetViewProps {
  itemId: string;
  /** Server-resolved `stock:write` (see `canEditStock`). */
  canWrite: boolean;
}

/** Container: loads the product, owns its draft (nothing saved before "Enregistrer"), saves it in one patch. */
export function MerchantProductSheetView({ itemId, canWrite }: MerchantProductSheetViewProps) {
  const { item, isLoading } = useMerchantStockItem(itemId);
  // Only for the chips' counts on top of the sheet.
  const chips = useMerchantStockPage("actifs", "", { limit: 1 });
  const updateItem = useUpdateMerchantStockItem();
  const deleteItem = useDeleteMerchantStockItem();
  const toast = useToast();
  const router = useRouter();
  const [now] = useState(() => new Date());
  const [draft, setDraft] = useState<MerchantProductSheetDraft | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  // Render-time state adjustment (not an effect): seed the draft the instant the item loads.
  const [seededItemId, setSeededItemId] = useState<string | null>(null);
  if (item && item.id !== seededItemId) {
    setDraft(draftFromStockItem(item));
    setSeededItemId(item.id);
  }

  if (isDeleted) return null;
  if (!isLoading && item === null) notFound();
  if (!item || !draft) return null;
  const stockItem = item;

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
    const result = draftToStockPatch(draft);
    if ("error" in result) {
      setSaveError(result.error);
      return;
    }
    setSaveError(null);
    updateItem.mutate(
      { id: stockItem.id, patch: result.patch },
      {
        onSuccess: (saved) => {
          setDraft(draftFromStockItem(saved));
          toast.show("Fiche produit enregistrée.", "success");
        },
      }
    );
  }

  return (
    <MerchantProductSheetTemplate
      item={stockItem}
      draft={draft}
      onDraftChange={(patch) => {
        setSaveError(null);
        setDraft((current) => (current ? { ...current, ...patch } : current));
      }}
      onSave={handleSave}
      isSaving={updateItem.isPending}
      saveError={saveError}
      onChangePhoto={handleChangePhoto}
      isUploadingPhoto={isUploadingPhoto}
      onDelete={() =>
        deleteItem.mutate(stockItem.id, {
          onSuccess: () => {
            setIsDeleted(true);
            toast.show(`« ${stockItem.name} » a été retiré du catalogue.`, "success");
            router.push(routes.commercant.stocks);
          },
        })
      }
      isDeleting={deleteItem.isPending}
      canWrite={canWrite}
      counts={chips.counts}
      getFilterHref={(filter) => stocksHref({ filter, sort: "rayon" })}
      now={now}
    />
  );
}
