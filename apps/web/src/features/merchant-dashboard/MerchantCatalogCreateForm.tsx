"use client";

import {
  catalogCategorySlugSchema,
  isValidGtin,
  normalizeGtin,
  STANDARD_AISLES,
  type CatalogCategorySlug,
  type CreateCatalogProductInput,
} from "@42markets/contracts";
import { useState, type FormEvent } from "react";

import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import { useToast } from "@/src/providers/toast-provider";
import { uploadsRepository } from "@/src/services/uploads.repository";

import type { CreatePrefill } from "./MerchantCatalogSearch";
import { Field, FIELD_INPUT, FIELD_SELECT, invalidProps, parseOptionalQuantity, parsePriceCents } from "./MerchantProductFormFields";
import { MerchantStockIcon } from "./MerchantStockIcons";

const AISLES = STANDARD_AISLES.filter((aisle) => catalogCategorySlugSchema.safeParse(aisle.slug).success);
/** Quick picks for the packaging; anything else can be typed. */
const PACKAGING_SUGGESTIONS = ["la pièce", "le kilo", "sachet 500 g", "sachet 1 kg", "bouteille 1 L", "boîte", "botte"];
const STOCK_UNITS = ["pièces", "kg", "sachets", "bouteilles", "boîtes", "bottes", "barquettes"];

export interface MerchantCatalogCreateFormProps {
  formId: string;
  prefill: CreatePrefill;
  onSubmit: (input: CreateCatalogProductInput) => void;
  serverErrors: Record<string, string>;
  onUploadingChange?: (isUploading: boolean) => void;
}

/**
 * "Produit introuvable ?": the shared sheet (name, brand, aisle, packaging,
 * barcode — then optional photo, description, origin) and this shop's
 * price/stock in one short form. apps/api reuses an identical sheet instead
 * of duplicating it.
 */
export function MerchantCatalogCreateForm({ formId, prefill, onSubmit, serverErrors, onUploadingChange }: MerchantCatalogCreateFormProps) {
  const [values, setValues] = useState({
    name: prefill.name ?? "",
    brand: "",
    categorySlug: "" as CatalogCategorySlug | "",
    packagingLabel: "",
    stockUnit: "pièces",
    gtin: prefill.gtin ?? "",
    price: "",
    stock: "",
    description: "",
    origin: "",
    sku: "",
  });
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const toast = useToast();
  const allErrors = { ...serverErrors, ...errors };
  type Key = keyof typeof values;

  function update(key: Key, value: string) {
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

  function submit(event: FormEvent) {
    event.preventDefault();
    const priceCents = parsePriceCents(values.price);
    const stock = parseOptionalQuantity(values.stock);
    const gtin = normalizeGtin(values.gtin);
    const next: Record<string, string> = {};
    if (values.name.trim().length < 2) next.name = "Indiquez le nom du produit.";
    if (!values.categorySlug) next.categorySlug = "Choisissez un rayon.";
    if (!values.packagingLabel.trim()) next.packagingLabel = "Ex. : « sachet 500 g », « la pièce ».";
    if (gtin && !isValidGtin(gtin)) next.gtin = "Code-barres invalide : vérifiez les chiffres (8, 12, 13 ou 14).";
    if (priceCents === null) next.priceCents = "Indiquez un prix, ex. 2,50.";
    if (Number.isNaN(stock)) next.stockQuantity = "Nombre entier, ex. 12.";
    setErrors(next);
    if (Object.keys(next).length > 0 || priceCents === null || !values.categorySlug) return;

    onSubmit({
      name: values.name.trim(),
      brand: values.brand.trim() || null,
      categorySlug: values.categorySlug,
      packagingLabel: values.packagingLabel.trim(),
      stockUnit: values.stockUnit.trim() || "pièces",
      gtin: gtin || null,
      priceCents,
      stockQuantity: stock ?? 0,
      description: values.description.trim(),
      origin: values.origin.trim() || null,
      sku: values.sku.trim() || null,
      imageUrl,
    });
  }

  const id = (key: string) => `${formId}-${key}`;

  return (
    <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 bg-surface p-4">
        <Field label="Nom du produit *" htmlFor={id("name")} error={allErrors.name}>
          <input
            id={id("name")}
            className={FIELD_INPUT}
            value={values.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="Ex. : Gari blanc super fin"
            autoComplete="off"
            autoFocus={!prefill.name}
            {...invalidProps(id("name"), allErrors.name)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marque" hint="Facultatif" htmlFor={id("brand")} error={allErrors.brand}>
            <input
              id={id("brand")}
              className={FIELD_INPUT}
              value={values.brand}
              onChange={(event) => update("brand", event.target.value)}
              placeholder="Ex. : Mama Africa"
              autoComplete="off"
              {...invalidProps(id("brand"), allErrors.brand)}
            />
          </Field>
          <Field label="Rayon *" htmlFor={id("categorySlug")} error={allErrors.categorySlug}>
            <select
              id={id("categorySlug")}
              className={FIELD_SELECT}
              value={values.categorySlug}
              onChange={(event) => update("categorySlug", event.target.value)}
              {...invalidProps(id("categorySlug"), allErrors.categorySlug)}
            >
              <option value="">Choisir…</option>
              {AISLES.map((aisle) => (
                <option key={aisle.slug} value={aisle.slug}>
                  {aisle.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Conditionnement *" htmlFor={id("packagingLabel")} error={allErrors.packagingLabel}>
          <input
            id={id("packagingLabel")}
            className={FIELD_INPUT}
            value={values.packagingLabel}
            onChange={(event) => update("packagingLabel", event.target.value)}
            placeholder="Sachet 1 kg, la pièce…"
            list={id("packaging-list")}
            autoComplete="off"
            {...invalidProps(id("packagingLabel"), allErrors.packagingLabel)}
          />
          <datalist id={id("packaging-list")}>
            {PACKAGING_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </Field>
        <Field label="Code-barres (EAN)" hint="Facultatif" htmlFor={id("gtin")} error={allErrors.gtin}>
          <input
            id={id("gtin")}
            className={FIELD_INPUT}
            value={values.gtin}
            onChange={(event) => update("gtin", event.target.value)}
            placeholder="3760123456789"
            inputMode="numeric"
            autoComplete="off"
            {...invalidProps(id("gtin"), allErrors.gtin)}
          />
        </Field>
      </div>

      <div className="flex flex-col gap-3 bg-surface p-4">
        <p className="text-[13px] font-bold text-(--merchant-ink,var(--foreground-strong))">Dans votre épicerie</p>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Prix TTC (€) *" htmlFor={id("priceCents")} error={allErrors.priceCents}>
            <input
              id={id("priceCents")}
              className={`${FIELD_INPUT} text-center font-semibold`}
              inputMode="decimal"
              value={values.price}
              onChange={(event) => update("price", event.target.value)}
              placeholder="4,10"
              autoComplete="off"
              autoFocus={Boolean(prefill.name)}
              {...invalidProps(id("priceCents"), allErrors.priceCents)}
            />
          </Field>
          <Field label="Stock" hint="Facultatif" htmlFor={id("stockQuantity")} error={allErrors.stockQuantity}>
            <input
              id={id("stockQuantity")}
              className={`${FIELD_INPUT} text-center`}
              inputMode="numeric"
              value={values.stock}
              onChange={(event) => update("stock", event.target.value)}
              placeholder="0"
              autoComplete="off"
              {...invalidProps(id("stockQuantity"), allErrors.stockQuantity)}
            />
          </Field>
          <Field label="Unité" htmlFor={id("stockUnit")} error={allErrors.stockUnit}>
            <select
              id={id("stockUnit")}
              className={FIELD_SELECT}
              value={values.stockUnit}
              onChange={(event) => update("stockUnit", event.target.value)}
            >
              {STOCK_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {values.stock.trim() === "" && (
          <p className="text-xs text-catalog-text-secondary">
            Sans stock, le produit est affiché « en rupture » jusqu&apos;à votre premier réapprovisionnement.
          </p>
        )}
      </div>

      <details className="group bg-surface p-4">
        <summary className="cursor-pointer text-[13px] font-bold text-(--merchant-ink,var(--foreground-strong)) marker:text-ink-muted">
          Photo, description et autres détails (facultatif)
        </summary>
        <div className="mt-4 flex flex-col gap-4">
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
              <p className="text-xs text-ink-muted">JPEG, PNG ou WebP, 5 Mo maximum.</p>
              <PhotoPickButton
                onPick={pickPhoto}
                disabled={isUploading}
                className="w-fit border border-catalog-line-strong bg-surface px-3 py-1.5 text-[13px] font-semibold text-foreground-strong hover:bg-catalog-chip"
              >
                {isUploading ? "Envoi…" : imageUrl ? "Changer la photo" : "Ajouter une photo"}
              </PhotoPickButton>
            </div>
          </div>
          <Field label="Description" htmlFor={id("description")} error={allErrors.description}>
            <textarea
              id={id("description")}
              className={`${FIELD_INPUT} h-24 py-2.5`}
              value={values.description}
              onChange={(event) => update("description", event.target.value)}
              rows={3}
              {...invalidProps(id("description"), allErrors.description)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Origine" htmlFor={id("origin")} error={allErrors.origin}>
              <input
                id={id("origin")}
                className={FIELD_INPUT}
                value={values.origin}
                onChange={(event) => update("origin", event.target.value)}
                placeholder="Côte d'Ivoire"
                {...invalidProps(id("origin"), allErrors.origin)}
              />
            </Field>
            <Field label="Votre référence" hint="Interne" htmlFor={id("sku")} error={allErrors.sku}>
              <input
                id={id("sku")}
                className={FIELD_INPUT}
                value={values.sku}
                onChange={(event) => update("sku", event.target.value)}
                placeholder="RAYON-3"
                autoComplete="off"
                {...invalidProps(id("sku"), allErrors.sku)}
              />
            </Field>
          </div>
        </div>
      </details>
      <p className="text-xs text-ink-muted">
        La fiche (nom, marque, photo…) rejoint le catalogue 42 Markets partagé par toutes les épiceries. Si elle existe déjà, nous
        l&apos;utilisons au lieu d&apos;en créer une seconde.
      </p>
    </form>
  );
}
