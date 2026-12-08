"use client";

import Link from "next/link";
import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { SearchInput } from "@/src/components/molecules/SearchInput/SearchInput";
import { describeExpiry, formatStockQuantity } from "@/src/domain/merchant-stock";
import { useMerchantStockPage } from "@/src/hooks/useMerchantStock";
import { routes } from "@/src/lib/routing/routes";

import { StockIconTile, StockPill, StockSheet } from "./MerchantStockUi";

/** Dates courtes › "Nouvelle alerte": pick the product whose best-before date is near, then set its deadline and flash discount. */
export function MerchantShortDatePickerSheet({ open, onClose, now }: { open: boolean; onClose: () => void; now: Date }) {
  if (!open) return null;
  return <PickerBody onClose={onClose} now={now} />;
}

function PickerBody({ onClose, now }: { onClose: () => void; now: Date }) {
  const [search, setSearch] = useState("");
  const page = useMerchantStockPage("actifs", search, { limit: 20 });

  return (
    <StockSheet
      open
      onClose={onClose}
      title="Signaler une date courte"
      header={
        <div className="flex items-start gap-3">
          <StockIconTile tone="cream">
            <Icon name="zap" size={18} decorative />
          </StockIconTile>
          <div>
            <p className="font-heading text-[26px] leading-8 font-semibold text-(--merchant-ink,var(--foreground-strong))">Nouvelle alerte</p>
            <p className="text-[13px] text-catalog-text-secondary">Choisissez le produit dont la date approche</p>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <SearchInput id="short-date-search" variant="merchant-header" defaultValue={search} onDebouncedChange={setSearch} label="Rechercher un produit" placeholder="Rechercher un produit, SKU, origine…" className="w-full" />
        {page.isLoading ? (
          ["a", "b", "c", "d"].map((key) => <Skeleton key={key} width="100%" height={64} radius="md" />)
        ) : page.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-muted">Aucun produit actif ne correspond.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {page.items.map((item) => (
              <li key={item.id}>
                <Link href={routes.commercant.stockAntiGaspi(item.id)} className="flex items-center gap-3 bg-surface p-3 hover:bg-auth-input-tint">
                  <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="40px" className="h-10 w-10 shrink-0 rounded-[6px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-(--merchant-ink,var(--foreground-strong))">{item.name}</span>
                    <span className="block text-xs text-ink-muted">
                      {formatStockQuantity(item.stockQuantity, item.stockUnit)} • {item.category}
                    </span>
                  </span>
                  {item.expirationDateIso && <StockPill tone={item.isShortDated ? "danger" : "neutral"}>{describeExpiry(item.expirationDateIso, now).label}</StockPill>}
                  <Icon name="chevron-right" size={18} decorative />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {page.totalCount > page.items.length && <p className="text-center text-xs text-ink-muted">Affinez la recherche pour trouver les autres produits ({page.totalCount} au total).</p>}
      </div>
    </StockSheet>
  );
}
