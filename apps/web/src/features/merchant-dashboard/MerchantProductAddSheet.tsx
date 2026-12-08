"use client";

import type { AddCatalogProductInput, CatalogProductDto, CreateCatalogProductInput } from "@42markets/contracts";
import { useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useAddFromCatalog, useCreateCatalogProduct } from "@/src/hooks/useMerchantStock";
import { MerchantApiError } from "@/src/lib/backend/merchant-api";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantCatalogAddForm } from "./MerchantCatalogAddForm";
import { MerchantCatalogCreateForm } from "./MerchantCatalogCreateForm";
import { MerchantCatalogSearch, type CreatePrefill } from "./MerchantCatalogSearch";
import { StockButton, StockIconTile, StockSheet } from "./MerchantStockUi";

type Phase = { kind: "search" } | { kind: "add"; product: CatalogProductDto } | { kind: "create"; prefill: CreatePrefill };

const ADD_FORM_ID = "catalog-add-form";
const CREATE_FORM_ID = "catalog-create-form";

/**
 * "Ajouter des produits", shared by the Stocks overlay and the
 * /stocks/nouveau page: search the global catalog → pick → price (+ stock)
 * → added; or create the missing product. After each add the search comes
 * back with the same query, so several products go in one after another.
 */
export function useCatalogAdder() {
  const [phase, setPhase] = useState<Phase>({ kind: "search" });
  const [text, setText] = useState("");
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [isUploading, setIsUploading] = useState(false);
  const add = useAddFromCatalog();
  const create = useCreateCatalogProduct();
  const toast = useToast();

  function go(next: Phase) {
    setServerErrors({});
    setPhase(next);
  }

  function onError(error: Error) {
    if (error instanceof MerchantApiError) {
      setServerErrors(Object.fromEntries(error.fieldErrors.map((fieldError) => [fieldError.field, fieldError.message])));
      if (error.code === "PRODUCT_ALREADY_IN_SHOP") go({ kind: "search" });
    }
    toast.show(error.message, "error");
  }

  function submitAdd(input: AddCatalogProductInput) {
    setServerErrors({});
    add.mutate(input, {
      onSuccess: ({ product }) => {
        toast.show(`« ${product.name} » ajouté à votre catalogue.`, "success");
        go({ kind: "search" });
      },
      onError,
    });
  }

  function submitCreate(input: CreateCatalogProductInput) {
    setServerErrors({});
    create.mutate(input, {
      onSuccess: ({ product, reusedExisting }) => {
        toast.show(
          reusedExisting
            ? `« ${product.name} » existait déjà dans le catalogue 42 Markets : il a été ajouté à votre épicerie avec votre prix.`
            : `« ${product.name} » créé et ajouté à votre catalogue.`,
          "success"
        );
        setText(product.name);
        go({ kind: "search" });
      },
      onError,
    });
  }

  return {
    phase,
    go,
    text,
    setText,
    serverErrors,
    isUploading,
    setIsUploading,
    submitAdd,
    submitCreate,
    isPending: add.isPending || create.isPending,
  };
}

type CatalogAdder = ReturnType<typeof useCatalogAdder>;

/** The current step's content. */
export function CatalogAdderBody({ adder, canWrite }: { adder: CatalogAdder; canWrite: boolean }) {
  const { phase } = adder;
  if (phase.kind === "add") {
    return (
      <MerchantCatalogAddForm
        key={phase.product.id}
        formId={ADD_FORM_ID}
        product={phase.product}
        onSubmit={adder.submitAdd}
        serverErrors={adder.serverErrors}
      />
    );
  }
  if (phase.kind === "create") {
    return (
      <MerchantCatalogCreateForm
        formId={CREATE_FORM_ID}
        prefill={phase.prefill}
        onSubmit={adder.submitCreate}
        serverErrors={adder.serverErrors}
        onUploadingChange={adder.setIsUploading}
      />
    );
  }
  return (
    <MerchantCatalogSearch
      text={adder.text}
      onTextChange={adder.setText}
      onSelect={(product) => adder.go({ kind: "add", product })}
      onCreate={(prefill) => adder.go({ kind: "create", prefill })}
      canWrite={canWrite}
    />
  );
}

/** The current step's buttons: Fermer in the search; Retour + submit in a form. */
export function CatalogAdderActions({
  adder,
  onClose,
  closeLabel = "Fermer",
}: {
  adder: CatalogAdder;
  onClose: () => void;
  closeLabel?: string;
}) {
  const { phase } = adder;
  if (phase.kind === "search") {
    return (
      <StockButton tone="outline" size="lg" className="flex-1" onClick={onClose}>
        {closeLabel}
      </StockButton>
    );
  }
  return (
    <>
      <StockButton tone="outline" size="lg" className="flex-1" onClick={() => adder.go({ kind: "search" })} disabled={adder.isPending}>
        Retour
      </StockButton>
      <StockButton
        type="submit"
        form={phase.kind === "add" ? ADD_FORM_ID : CREATE_FORM_ID}
        size="lg"
        className="flex-[1.6]"
        disabled={adder.isPending || adder.isUploading}
        aria-busy={adder.isPending}
      >
        {adder.isPending ? "Ajout…" : phase.kind === "add" ? "Ajouter au catalogue" : "Créer et ajouter"}
        <Icon name="arrow-right" size={16} decorative />
      </StockButton>
    </>
  );
}

const SUBTITLES: Record<Phase["kind"], string> = {
  search: "Cherchez dans le catalogue 42 Markets, puis fixez votre prix",
  add: "Votre prix et votre stock — c'est tout",
  create: "Nouvelle fiche produit + votre prix",
};

export function CatalogAdderTitle({ adder, as: Heading = "p" }: { adder: CatalogAdder; as?: "p" | "h1" }): ReactNode {
  return (
    <div className="flex items-start gap-3">
      <StockIconTile tone="cream">
        <Icon name={adder.phase.kind === "create" ? "plus" : "search"} size={18} decorative />
      </StockIconTile>
      <div>
        <Heading className="font-heading text-[26px] leading-8 font-semibold text-(--merchant-ink,var(--foreground-strong))">
          {adder.phase.kind === "create" ? "Nouveau produit" : "Ajouter des produits"}
        </Heading>
        <p className="text-[13px] text-catalog-text-secondary">{SUBTITLES[adder.phase.kind]}</p>
      </div>
    </div>
  );
}

/** Figma "Ajouter des produits" overlay on the Stocks list. */
export function MerchantProductAddSheet({ open, onClose, canWrite = true }: { open: boolean; onClose: () => void; canWrite?: boolean }) {
  if (!open) return null;
  return <AddSheetBody onClose={onClose} canWrite={canWrite} />;
}

function AddSheetBody({ onClose, canWrite }: { onClose: () => void; canWrite: boolean }) {
  const adder = useCatalogAdder();
  return (
    <StockSheet
      open
      onClose={onClose}
      title="Ajouter des produits"
      header={<CatalogAdderTitle adder={adder} />}
      footer={<CatalogAdderActions adder={adder} onClose={onClose} />}
    >
      <CatalogAdderBody adder={adder} canWrite={canWrite} />
    </StockSheet>
  );
}
