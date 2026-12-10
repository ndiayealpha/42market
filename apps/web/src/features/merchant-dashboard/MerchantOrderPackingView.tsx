"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notFound, useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useMerchantOrder } from "@/src/hooks/useMerchantOrders";
import { useUpdateMerchantOrder, useUpdateMerchantOrderItem } from "@/src/hooks/useUpdateMerchantOrder";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";

import { MerchantOrderPackingTemplate, type MerchantOrderPackingStep } from "./MerchantOrderPackingTemplate";
import { OrderScreenFallback } from "./MerchantOrderUi";

export interface MerchantOrderPackingViewProps {
  orderId: string;
}

/** "Préparation & Preuve photo": the packing checklist, the optional photo of the packed order (its own step), then "Prêt pour le retrait". */
export function MerchantOrderPackingView({ orderId }: MerchantOrderPackingViewProps) {
  const { order, isLoading, isError, refetch } = useMerchantOrder(orderId);
  const updateOrder = useUpdateMerchantOrder();
  const updateItem = useUpdateMerchantOrderItem();
  const queryClient = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState<MerchantOrderPackingStep>("pack");
  const startRequested = useRef(false);

  const onPhotoSaved = (next: Awaited<ReturnType<typeof merchantOrderRepository.getOrder>>) => {
    queryClient.setQueryData(["merchant-orders", "item", orderId], next);
    queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
  };
  const uploadPhoto = useMutation({
    mutationFn: (file: File) => merchantOrderRepository.uploadPackingPhoto(orderId, file),
    onSuccess: (next) => {
      onPhotoSaved(next);
      toast.show("Photo du colis enregistrée.", "success");
      setStep("pack");
    },
  });
  const removePhoto = useMutation({
    mutationFn: () => merchantOrderRepository.removePackingPhoto(orderId),
    onSuccess: onPhotoSaved,
    onError: (error) => toast.show(error.message, "error"),
  });

  if (!isLoading && !isError && order === null) notFound();
  if (!order) return <OrderScreenFallback isError={isError} onRetry={refetch} />;

  const currentOrder = order;
  // Same rule as apps/api: every available article packed, and at least one to hand over.
  const available = currentOrder.items.filter((item) => item.isAvailable);
  const allPacked = available.length > 0 && available.every((item) => item.isPacked);

  function handleToggleItem(itemId: string, isPacked: boolean) {
    // The first article packed starts the preparation (the board then shows it "en cours"), accepting a new order on the way.
    if ((currentOrder.status === "a-accepter" || currentOrder.status === "a-preparer") && !startRequested.current) {
      startRequested.current = true;
      updateOrder.mutate({ id: currentOrder.id, patch: { status: "en-preparation" } });
    }
    updateItem.mutate({ orderId: currentOrder.id, itemId, patch: { isPacked } });
  }

  function handlePackAll() {
    available.filter((item) => !item.isPacked).forEach((item) => handleToggleItem(item.id, true));
  }

  function handleReady() {
    updateOrder.mutate(
      { id: currentOrder.id, patch: { status: "pret" } },
      {
        onSuccess: () => {
          toast.show(`Commande #${currentOrder.number} prête : le client est prévenu.`, "success");
          router.push(`${routes.commercant.orders}?filtre=pret`);
        },
      }
    );
  }

  return (
    <MerchantOrderPackingTemplate
      order={currentOrder}
      step={step}
      onStepChange={(next) => {
        uploadPhoto.reset();
        setStep(next);
      }}
      onToggleItem={handleToggleItem}
      onPackAll={handlePackAll}
      allPacked={allPacked}
      onReady={handleReady}
      isSavingReady={updateOrder.isPending}
      onUploadPhoto={(file) => uploadPhoto.mutate(file)}
      isUploadingPhoto={uploadPhoto.isPending || removePhoto.isPending}
      photoError={uploadPhoto.error?.message}
      onRemovePhoto={() => removePhoto.mutate()}
    />
  );
}
