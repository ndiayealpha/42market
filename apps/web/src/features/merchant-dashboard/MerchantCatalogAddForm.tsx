"use client";

import type { AddCatalogProductInput, CatalogProductDto } from "@42markets/contracts";
import { useState, type FormEvent } from "react";

import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Switch } from "@/src/components/atoms/Switch/Switch";

import { Field, FIELD_INPUT, invalidProps, parseOptionalQuantity, parsePriceCents } from "./MerchantProductFormFields";

export interface MerchantCatalogAddFormProps {
  formId: string;
  product: CatalogProductDto;
  onSubmit: (input: AddCatalogProductInput) => void;
  /** Field errors returned by apps/api, keyed by field name. */
  serverErrors: Record<string, string>;
}

/**
 * After picking a product: only the shop's own terms. Price is the one
 * required field; without stock the product is listed but shown sold out
 * (orders reserve real units), which the hint says.
 */
export function MerchantCatalogAddForm({ formId, product, onSubmit, serverErrors }: MerchantCatalogAddFormProps) {
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const allErrors = { ...serverErrors, ...errors };
  const stockValue = parseOptionalQuantity(stock);

  function submit(event: FormEvent) {
    event.preventDefault();
    const priceCents = parsePriceCents(price);
    const next: Record<string, string> = {};
    if (priceCents === null) next.priceCents = "Indiquez un prix, ex. 2,50.";
    if (Number.isNaN(stockValue)) next.stockQuantity = "Nombre entier, ex. 12.";
    setErrors(next);
    if (Object.keys(next).length > 0 || priceCents === null) return;
    onSubmit({
      catalogProductId: product.id,
      priceCents,
      stockQuantity: stockValue ?? 0,
      isActive,
    });
  }

  const ids = {
    price: `${formId}-priceCents`,
    stock: `${formId}-stockQuantity`,
  };

  return (
    <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex items-center gap-3 border border-catalog-line bg-surface p-3">
        <span className="h-16 w-16 shrink-0 overflow-hidden border border-catalog-line bg-auth-input-tint">
          <ProductImage src={product.imageUrl ?? undefined} alt="" aspectRatio="1/1" sizes="64px" className="h-full w-full" />
        </span>
        <div className="min-w-0">
          <p className="text-[16px] font-semibold text-(--merchant-ink,var(--foreground-strong))">{product.name}</p>
          <p className="text-[13px] text-catalog-text-secondary">
            {[product.brand, product.categoryLabel, product.packagingLabel].filter(Boolean).join(" · ")}
          </p>
          <p className="text-xs text-ink-muted">
            {product.gtin ? `EAN ${product.gtin} · ` : ""}Réf. {product.reference}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 bg-surface p-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prix de vente TTC (€) *" htmlFor={ids.price} error={allErrors.priceCents}>
            <input
              id={ids.price}
              className={`${FIELD_INPUT} text-center text-lg font-semibold`}
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="2,50"
              autoFocus
              autoComplete="off"
              {...invalidProps(ids.price, allErrors.priceCents)}
            />
          </Field>
          <Field label={`Stock (${product.stockUnit})`} hint="Facultatif" htmlFor={ids.stock} error={allErrors.stockQuantity}>
            <input
              id={ids.stock}
              className={`${FIELD_INPUT} text-center text-lg`}
              inputMode="numeric"
              value={stock}
              onChange={(event) => setStock(event.target.value)}
              placeholder="0"
              autoComplete="off"
              {...invalidProps(ids.stock, allErrors.stockQuantity)}
            />
          </Field>
        </div>
        {stockValue === null && (
          <p className="text-xs text-catalog-text-secondary">
            Sans stock, le produit est visible en rayon mais affiché « en rupture » jusqu&apos;à votre premier réapprovisionnement.
          </p>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-catalog-line pt-3">
          <div>
            <p className="text-[14px] font-semibold text-(--merchant-ink,var(--foreground-strong))">Visible par les clients</p>
            <p className="text-xs text-catalog-text-secondary">
              {isActive ? "Le produit apparaît dans votre épicerie." : "Ajouté à vos stocks, masqué aux clients."}
            </p>
          </div>
          <Switch tone="success" checked={isActive} onChange={setIsActive} aria-label="Visible par les clients" />
        </div>
      </div>
      <p className="text-xs text-ink-muted">
        Le nom, la photo et la description viennent du catalogue 42 Markets, partagé par toutes les épiceries : vous fixez votre prix et
        votre stock.
      </p>
    </form>
  );
}
