"use client";

import type { CreateMerchantStockItemInput, MerchantAisleDto } from "@42markets/contracts";
import { useState, type FormEvent, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import { useToast } from "@/src/providers/toast-provider";
import { uploadsRepository } from "@/src/services/uploads.repository";

import { MerchantStockIcon } from "./MerchantStockIcons";

export type ProductCreateStep = 1 | 2;

export interface MerchantProductCreateFormProps {
  /** Lets the footer's submit buttons live outside the form (sheet footer). */
  formId: string;
  step: ProductCreateStep;
  onStepChange: (step: ProductCreateStep) => void;
  aisles: MerchantAisleDto[];
  isLoadingAisles: boolean;
  onSubmit: (input: CreateMerchantStockItemInput) => void;
  /** Field errors returned by apps/api, keyed by field name. */
  serverErrors: Record<string, string>;
  onUploadingChange?: (isUploading: boolean) => void;
}

const EMPTY = { name: "", sku: "", aisleSlug: "", price: "", stockQuantity: "", stockUnit: "pièces", packagingLabel: "", origin: "", description: "" };
type Values = typeof EMPTY;

/** Parses "3,50" as well as "3.50" — French keyboards type a comma. */
export function parseDecimal(value: string): number {
  return Number(value.replace(",", ".").trim());
}

const INPUT = "h-11 w-full border border-auth-input-border bg-auth-input-tint px-3.5 text-[15px] text-foreground-strong placeholder:text-auth-placeholder-muted focus:border-foreground-strong focus:outline-none aria-invalid:border-catalog-danger";

function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-semibold text-(--merchant-ink,var(--foreground-strong))">
          {label}
        </label>
        {hint && <span className="text-xs text-ink-muted">{hint}</span>}
      </div>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="text-xs text-catalog-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Figma "Ajouter des produits" › "Saisie individuelle": step 1 = what the
 * product is and costs (name, barcode/reference, aisle, price, stock,
 * unit), step 2 = how it's shown (photo, packaging, origin, description).
 * Shared by the overlay on the Stocks list and the /stocks/nouveau page.
 */
export function MerchantProductCreateForm({ formId, step, onStepChange, aisles, isLoadingAisles, onSubmit, serverErrors, onUploadingChange }: MerchantProductCreateFormProps) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toast = useToast();
  const allErrors = { ...serverErrors, ...errors };

  function update(key: keyof Values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  async function pickPhoto(file: File) {
    setIsUploading(true);
    onUploadingChange?.(true);
    try {
      setImageUrl(await uploadsRepository.uploadShopImage(file));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "L'envoi a échoué.", "error");
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  }

  function validateStep1(): Record<string, string> {
    const next: Record<string, string> = {};
    const price = parseDecimal(values.price);
    const stock = Number(values.stockQuantity || "0");
    if (values.name.trim().length < 2) next.name = "Indiquez le nom du produit.";
    if (!values.aisleSlug) next.aisleSlug = "Choisissez un rayon.";
    if (!Number.isFinite(price) || price <= 0) next.price = "Prix invalide.";
    if (!Number.isInteger(stock) || stock < 0) next.stockQuantity = "Quantité invalide.";
    if (!values.stockUnit.trim()) next.stockUnit = "Ex. : sachets, kg, pièces.";
    return next;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const step1 = validateStep1();
    if (step === 1 || Object.keys(step1).length > 0) {
      setErrors(step1);
      if (Object.keys(step1).length === 0) onStepChange(2);
      else onStepChange(1);
      return;
    }
    if (!values.packagingLabel.trim()) {
      setErrors({ packagingLabel: "Ex. : « Sachet 500 g », « la pièce »." });
      return;
    }
    onSubmit({
      name: values.name.trim(),
      sku: values.sku.trim() || null,
      aisleSlug: values.aisleSlug,
      price: parseDecimal(values.price),
      stockQuantity: Number(values.stockQuantity || "0"),
      stockUnit: values.stockUnit.trim(),
      packagingLabel: values.packagingLabel.trim(),
      origin: values.origin.trim() || null,
      description: values.description.trim(),
      imageUrl,
    });
  }

  const invalid = (key: string) => (allErrors[key] ? { "aria-invalid": true as const, "aria-describedby": `${formId}-${key}-error` } : {});

  return (
    <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[15px] font-bold text-(--merchant-ink,var(--foreground-strong))">
          <Icon name="sliders" size={16} decorative />
          {step === 1 ? "Détails du produit" : "Présentation en rayon"}
        </h3>
        <span className="text-[13px] text-catalog-text-secondary">Étape {step} sur 2</span>
      </div>

      <div className="flex flex-col gap-4 bg-surface p-4">
        {step === 1 ? (
          <>
            <Field label="Nom du produit *" htmlFor={`${formId}-name`} error={allErrors.name}>
              <div className="relative">
                <input id={`${formId}-name`} className={`${INPUT} pr-10`} value={values.name} onChange={(event) => update("name", event.target.value)} placeholder="Ex. : Gari blanc super fin" autoComplete="off" {...invalid("name")} />
                {values.name.trim().length >= 2 && <Icon name="check-circle" size={18} decorative className="absolute top-1/2 right-3 -translate-y-1/2 text-catalog-success" />}
              </div>
            </Field>
            <Field label="Code-barres / EAN ou référence" hint="Optionnel" htmlFor={`${formId}-sku`} error={allErrors.sku}>
              <input id={`${formId}-sku`} className={INPUT} value={values.sku} onChange={(event) => update("sku", event.target.value)} placeholder="3760123456789" inputMode="text" autoComplete="off" {...invalid("sku")} />
            </Field>
            <Field label="Catégorie de rayon *" htmlFor={`${formId}-aisleSlug`} error={allErrors.aisleSlug}>
              <select id={`${formId}-aisleSlug`} className={`${INPUT} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23210d0b%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-10`} value={values.aisleSlug} onChange={(event) => update("aisleSlug", event.target.value)} {...invalid("aisleSlug")}>
                <option value="">{isLoadingAisles ? "Chargement…" : "Choisir un rayon"}</option>
                {aisles.map((aisle) => (
                  <option key={aisle.slug} value={aisle.slug}>
                    {aisle.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Prix TTC (€) *" htmlFor={`${formId}-price`} error={allErrors.price}>
                <input id={`${formId}-price`} className={`${INPUT} text-center`} inputMode="decimal" value={values.price} onChange={(event) => update("price", event.target.value)} placeholder="4,10" {...invalid("price")} />
              </Field>
              <Field label="Stock initial" htmlFor={`${formId}-stockQuantity`} error={allErrors.stockQuantity}>
                <input id={`${formId}-stockQuantity`} className={`${INPUT} text-center`} inputMode="numeric" value={values.stockQuantity} onChange={(event) => update("stockQuantity", event.target.value)} placeholder="25" {...invalid("stockQuantity")} />
              </Field>
              <Field label="Unité" htmlFor={`${formId}-stockUnit`} error={allErrors.stockUnit}>
                <input id={`${formId}-stockUnit`} className={`${INPUT} text-center`} value={values.stockUnit} onChange={(event) => update("stockUnit", event.target.value)} placeholder="sachets" {...invalid("stockUnit")} />
              </Field>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden border border-auth-input-border bg-auth-input-tint">
                {imageUrl ? (
                  <ProductImage src={imageUrl} alt="Photo du produit" aspectRatio="1/1" sizes="80px" />
                ) : (
                  <div className="flex h-full items-center justify-center text-ink-muted">
                    <MerchantStockIcon name="camera" size={26} />
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="text-[13px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Photo du produit</p>
                <p className="text-xs text-ink-muted">JPEG, PNG ou WebP, 5 Mo maximum.</p>
                <PhotoPickButton onPick={pickPhoto} disabled={isUploading} className="w-fit border border-catalog-line-strong bg-surface px-3 py-1.5 text-[13px] font-semibold text-foreground-strong hover:bg-catalog-chip">
                  {isUploading ? "Envoi…" : imageUrl ? "Changer la photo" : "Ajouter une photo"}
                </PhotoPickButton>
              </div>
            </div>
            <Field label="Conditionnement *" htmlFor={`${formId}-packagingLabel`} error={allErrors.packagingLabel}>
              <input id={`${formId}-packagingLabel`} className={INPUT} value={values.packagingLabel} onChange={(event) => update("packagingLabel", event.target.value)} placeholder="Sachet 1 kg, la pièce…" {...invalid("packagingLabel")} />
            </Field>
            <Field label="Origine" hint="Optionnel" htmlFor={`${formId}-origin`} error={allErrors.origin}>
              <input id={`${formId}-origin`} className={INPUT} value={values.origin} onChange={(event) => update("origin", event.target.value)} placeholder="Côte d'Ivoire" {...invalid("origin")} />
            </Field>
            <Field label="Description" hint="Optionnel" htmlFor={`${formId}-description`} error={allErrors.description}>
              <textarea id={`${formId}-description`} className={`${INPUT} h-24 py-2.5`} value={values.description} onChange={(event) => update("description", event.target.value)} rows={3} {...invalid("description")} />
            </Field>
          </>
        )}
      </div>
    </form>
  );
}
