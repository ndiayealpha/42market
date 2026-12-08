"use client";

import { useState, type FormEvent } from "react";

import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import type { MerchantStockItem } from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";

import { centsToInput, parsePriceCents } from "./MerchantProductFormFields";
import { StockButton } from "./MerchantStockUi";

const FIELD =
  "h-12 w-full border border-catalog-line-strong bg-auth-input-tint px-3 text-center text-lg font-semibold text-foreground-strong focus:outline-2 focus:outline-foreground-strong";

export interface MerchantPriceDialogProps {
  item: MerchantStockItem | null;
  onClose: () => void;
  /** The new selling price, in integer cents. */
  onSubmit: (item: MerchantStockItem, priceCents: number) => void;
  isSaving: boolean;
}

/** "Modifier le prix" from the Stocks list — this shop's price only; the shared product sheet is untouched. */
export function MerchantPriceDialog({ item, onClose, onSubmit, isSaving }: MerchantPriceDialogProps) {
  return (
    <Dialog open={item !== null} onClose={onClose} title="Modifier le prix" className="!rounded-none md:!max-w-md">
      {item && <PriceForm key={item.id} item={item} onClose={onClose} onSubmit={onSubmit} isSaving={isSaving} />}
    </Dialog>
  );
}

function PriceForm({ item, onClose, onSubmit, isSaving }: Omit<MerchantPriceDialogProps, "item"> & { item: MerchantStockItem }) {
  const [value, setValue] = useState(centsToInput(Math.round(item.price * 100)));
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const cents = parsePriceCents(value);
    if (cents === null) {
      setError("Indiquez un prix valide, ex. 2,50 (2 décimales au plus).");
      return;
    }
    if (item.compareAtPrice != null && Math.round(item.compareAtPrice * 100) <= cents) {
      setError(
        `Promotion en cours : le prix doit rester inférieur au prix barré (${formatPrice(item.compareAtPrice)}). Arrêtez la promotion depuis la fiche produit pour changer le prix habituel.`
      );
      return;
    }
    onSubmit(item, cents);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <p className="text-sm text-catalog-text-secondary">
        <strong className="text-foreground-strong">{item.name}</strong> — {item.packagingLabel}. Prix actuel : {formatPrice(item.price)}
        {item.compareAtPrice != null ? ` (prix barré ${formatPrice(item.compareAtPrice)})` : ""}.
      </p>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground-strong">
        Nouveau prix de vente TTC (€)
        <input
          inputMode="decimal"
          className={FIELD}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onFocus={(event) => event.target.select()}
          autoFocus
          aria-invalid={error ? true : undefined}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-catalog-danger">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <StockButton tone="outline" className="flex-1" onClick={onClose}>
          Annuler
        </StockButton>
        <StockButton type="submit" className="flex-1" disabled={isSaving} aria-busy={isSaving}>
          {isSaving ? "Enregistrement…" : "Valider"}
        </StockButton>
      </div>
    </form>
  );
}
