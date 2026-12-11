"use client";

import { useState, type FormEvent } from "react";

import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { formatStockQuantity, type MerchantStockItem } from "@/src/domain/merchant-stock";

import { StockButton } from "./MerchantStockUi";

export type StockQuantityMode = "adjust" | "restock";

export interface MerchantStockQuantityDialogProps {
  item: MerchantStockItem | null;
  mode: StockQuantityMode;
  onClose: () => void;
  /** adjust: the new on-shelf count (and threshold); restock: units received, added to the current stock. */
  onSubmit: (item: MerchantStockItem, values: { stockQuantity: number; lowStockThreshold?: number }) => void;
  isSaving: boolean;
}

const FIELD = "h-11 w-full border border-catalog-line-strong bg-auth-input-tint px-3 text-base text-foreground-strong focus:outline-2 focus:outline-foreground-strong";

/**
 * "Ajuster" (count what's really on the shelf) and "Réappro" (add a
 * delivery) on one product. Restocking a sold-out or hidden product puts it
 * back on sale — the same rule the list's "Réapprovisionner" always had.
 */
export function MerchantStockQuantityDialog({ item, mode, onClose, onSubmit, isSaving }: MerchantStockQuantityDialogProps) {
  return (
    <Dialog open={item !== null} onClose={onClose} title={mode === "adjust" ? "Ajuster le stock" : "Valider un réapprovisionnement"} className="!rounded-none md:!max-w-md">
      {item && <QuantityForm key={`${item.id}-${mode}`} item={item} mode={mode} onClose={onClose} onSubmit={onSubmit} isSaving={isSaving} />}
    </Dialog>
  );
}

function QuantityForm({ item, mode, onClose, onSubmit, isSaving }: Omit<MerchantStockQuantityDialogProps, "item"> & { item: MerchantStockItem }) {
  const [quantity, setQuantity] = useState(mode === "adjust" ? String(item.stockQuantity) : "");
  const [threshold, setThreshold] = useState(item.lowStockThreshold != null ? String(item.lowStockThreshold) : "");
  const [error, setError] = useState<string | null>(null);

  const parsed = Number(quantity);
  const next = mode === "adjust" ? parsed : item.stockQuantity + parsed;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!Number.isInteger(parsed) || parsed < (mode === "adjust" ? 0 : 1) || parsed > 100_000) {
      setError(mode === "adjust" ? "Indiquez un nombre entier (0 ou plus)." : "Indiquez la quantité reçue (au moins 1).");
      return;
    }
    const thresholdValue = Number(threshold);
    if (mode === "adjust" && threshold !== "" && (!Number.isInteger(thresholdValue) || thresholdValue < 0)) {
      setError("Seuil invalide.");
      return;
    }
    onSubmit(item, { stockQuantity: next, lowStockThreshold: mode === "adjust" && threshold !== "" ? thresholdValue : undefined });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <p className="text-sm text-catalog-text-secondary">
        <strong className="text-foreground-strong">{item.name}</strong> — {formatStockQuantity(item.stockQuantity, item.stockUnit)} en stock actuellement
        {item.allocatedQuantity ? `, dont ${item.allocatedQuantity} réservé(s) par des commandes en cours` : ""}.
      </p>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground-strong">
        {mode === "adjust" ? `Quantité en rayon (${item.stockUnit})` : `Quantité reçue (${item.stockUnit})`}
        <input
          type="number"
          inputMode="numeric"
          min={mode === "adjust" ? 0 : 1}
          className={FIELD}
          value={quantity}
          onChange={(event) => {
            setQuantity(event.target.value);
            setError(null);
          }}
          autoFocus
        />
      </label>
      {mode === "adjust" && (
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground-strong">
          Seuil d&apos;alerte stock bas ({item.stockUnit})
          <input type="number" inputMode="numeric" min={0} className={FIELD} value={threshold} onChange={(event) => setThreshold(event.target.value)} />
        </label>
      )}
      {mode === "restock" && Number.isInteger(parsed) && parsed > 0 && (
        <p className="text-sm text-catalog-success">
          Nouveau stock : {formatStockQuantity(next, item.stockUnit)}
          {!item.isActive ? " — le produit repasse en vente." : "."}
        </p>
      )}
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
