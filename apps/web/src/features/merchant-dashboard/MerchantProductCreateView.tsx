"use client";

import { useRouter } from "next/navigation";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

import { useProductCreation } from "./MerchantProductAddSheet";
import { MerchantPageHeader } from "./MerchantPageHeader";
import { MerchantProductCreateForm } from "./MerchantProductCreateForm";
import { StockButton } from "./MerchantStockUi";

const FORM_ID = "new-product-form";

/** "Ajouter un produit" as a page (deep link, phones) — the same 2-step form as the Stocks overlay. Promotions and expiry dates are set afterwards on the fiche produit. */
export function MerchantProductCreateView() {
  const creation = useProductCreation();
  const router = useRouter();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6 pb-24 md:px-6 md:pb-12 xl:px-0">
      <MerchantPageHeader title="Ajouter un produit" backHref={routes.commercant.stocks} />
      <div className="bg-(--merchant-canvas,var(--background))">
        <MerchantProductCreateForm
          formId={FORM_ID}
          step={creation.step}
          onStepChange={creation.setStep}
          aisles={creation.aisles.aisles}
          isLoadingAisles={creation.aisles.isLoading}
          onSubmit={(input) => creation.submit(input)}
          serverErrors={creation.serverErrors}
          onUploadingChange={creation.setIsUploading}
        />
      </div>
      <div className="flex gap-3">
        <StockButton tone="outline" size="lg" className="flex-1" onClick={creation.step === 2 ? () => creation.setStep(1) : () => router.push(routes.commercant.stocks)}>
          {creation.step === 2 ? "Retour" : "Annuler"}
        </StockButton>
        <StockButton type="submit" form={FORM_ID} size="lg" className="flex-[1.6]" disabled={creation.isPending || creation.isUploading} aria-busy={creation.isPending}>
          {creation.step === 1 ? "Continuer" : creation.isPending ? "Ajout…" : "Ajouter au catalogue"}
          <Icon name="arrow-right" size={16} decorative />
        </StockButton>
      </div>
    </div>
  );
}
