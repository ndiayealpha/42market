"use client";

import type { CreateMerchantStockItemInput } from "@42markets/contracts";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useCreateMerchantStockItem, useMerchantAisles } from "@/src/hooks/useMerchantStock";
import { MerchantApiError } from "@/src/lib/backend/merchant-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantProductCreateForm, type ProductCreateStep } from "./MerchantProductCreateForm";
import { MerchantStockIcon } from "./MerchantStockIcons";
import { StockButton, StockIconTile, StockSheet } from "./MerchantStockUi";

/** Creation shared by the overlay and the /stocks/nouveau page: field errors from apps/api, toast, then the new product's fiche. */
export function useProductCreation() {
  const create = useCreateMerchantStockItem();
  const aisles = useMerchantAisles();
  const router = useRouter();
  const toast = useToast();
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState<ProductCreateStep>(1);
  const [isUploading, setIsUploading] = useState(false);

  function submit(input: CreateMerchantStockItemInput, onDone?: () => void) {
    setServerErrors({});
    create.mutate(input, {
      onSuccess: (product) => {
        toast.show(`« ${product.name} » ajouté au catalogue.`, "success");
        onDone?.();
        router.push(routes.commercant.stockDetail(product.id));
      },
      onError: (error) => {
        if (error instanceof MerchantApiError) {
          const fields = Object.fromEntries(error.fieldErrors.map((fieldError) => [fieldError.field, fieldError.message]));
          setServerErrors(fields);
          if (fields.name || fields.aisleSlug || fields.price || fields.stockQuantity || fields.stockUnit || fields.sku) setStep(1);
        }
        toast.show(error.message, "error");
      },
    });
  }

  return { aisles, serverErrors, step, setStep, isUploading, setIsUploading, submit, isPending: create.isPending };
}

function ModeCard({ selected, icon, title, badge, description, disabled }: { selected?: boolean; icon: React.ReactNode; title: string; badge: string; description: string; disabled?: boolean }) {
  return (
    <div
      aria-current={selected ? "true" : undefined}
      aria-disabled={disabled || undefined}
      className={`flex gap-4 p-4 ${selected ? "border-2 border-foreground-strong bg-surface" : "border border-transparent bg-surface"} ${disabled ? "opacity-70" : ""}`}
    >
      <StockIconTile tone={selected ? "dark" : "chip"} size={40}>
        {icon}
      </StockIconTile>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[17px] font-semibold text-(--merchant-ink,var(--foreground-strong))">{title}</p>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${disabled ? "bg-[#e7e0c0] text-[#1f1c08]" : "bg-catalog-badge-cream text-foreground-strong"}`}>{badge}</span>
        </div>
        <p className="mt-1 text-[13px] leading-[18px] text-catalog-text-secondary">{description}</p>
      </div>
    </div>
  );
}

const FORM_ID = "add-product-form";

/** Figma "Ajouter des produits" overlay — individual entry in 2 steps; bulk CSV import isn't built yet and says so. */
export function MerchantProductAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <AddSheetBody onClose={onClose} />;
}

function AddSheetBody({ onClose }: { onClose: () => void }) {
  const creation = useProductCreation();

  return (
    <StockSheet
      open
      onClose={onClose}
      title="Ajouter des produits"
      header={
        <div className="flex items-start gap-3">
          <StockIconTile tone="cream">
            <Icon name="store" size={18} decorative />
          </StockIconTile>
          <div>
            <p className="font-heading text-[26px] leading-8 font-semibold text-(--merchant-ink,var(--foreground-strong))">Ajouter des produits</p>
            <p className="text-[13px] text-catalog-text-secondary">Enrichissez votre étal en quelques instants</p>
          </div>
        </div>
      }
      footer={
        <>
          <StockButton tone="outline" size="lg" className="flex-1" onClick={creation.step === 2 ? () => creation.setStep(1) : onClose}>
            {creation.step === 2 ? "Retour" : "Annuler"}
          </StockButton>
          <StockButton type="submit" form={FORM_ID} size="lg" className="flex-[1.6]" disabled={creation.isPending || creation.isUploading} aria-busy={creation.isPending}>
            {creation.step === 1 ? "Continuer" : creation.isPending ? "Ajout…" : "Ajouter au catalogue"}
            <Icon name="arrow-right" size={16} decorative />
          </StockButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ModeCard selected icon={<MerchantStockIcon name="edit-square" size={18} />} title="Saisie individuelle" badge="Formulaire en 2 étapes" description="Nom, prix et stock, puis photo et conditionnement." />
        <ModeCard disabled icon={<MerchantStockIcon name="file-csv" size={20} />} title="Import groupé CSV / Excel" badge="Bientôt disponible" description="L'import d'un catalogue complet depuis un fichier .csv ou .xlsx arrive prochainement." />
        <MerchantProductCreateForm
          formId={FORM_ID}
          step={creation.step}
          onStepChange={creation.setStep}
          aisles={creation.aisles.aisles}
          isLoadingAisles={creation.aisles.isLoading}
          onSubmit={(input) => creation.submit(input, onClose)}
          serverErrors={creation.serverErrors}
          onUploadingChange={creation.setIsUploading}
        />
      </div>
    </StockSheet>
  );
}
