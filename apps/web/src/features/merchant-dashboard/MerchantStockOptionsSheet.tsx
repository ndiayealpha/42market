"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatEditorialTag } from "@/src/domain/catalog";
import { formatStockQuantity, type MerchantStockItem } from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantStockIcon } from "./MerchantStockIcons";
import { StockButton, StockIconTile, StockPill, StockSheet, type StockPillTone } from "./MerchantStockUi";

export interface MerchantStockOptionsSheetProps {
  item: MerchantStockItem | null;
  onClose: () => void;
  canWrite: boolean;
  onAdjust: (item: MerchantStockItem) => void;
  /** "Modifier le prix" — the shop's selling price only. */
  onEditPrice: (item: MerchantStockItem) => void;
  onToggleActive: (item: MerchantStockItem) => void;
  onDelete: (item: MerchantStockItem) => void;
  isDeleting: boolean;
  /** Promotions chip with this product preselected in the offer configurator. */
  promoHref: (item: MerchantStockItem) => string;
}

function stockState(item: MerchantStockItem): { tone: StockPillTone; label: string } {
  const quantity = formatStockQuantity(item.stockQuantity, item.stockUnit);
  if (!item.isActive) return { tone: "neutral", label: `Masqué (${quantity})` };
  if (item.status === "out-of-stock") return { tone: "danger", label: `Rupture (0 en rayon)` };
  if (item.status === "low-stock") return { tone: "warning", label: `Stock bas (${quantity})` };
  return { tone: "success", label: `En stock (${quantity})` };
}

interface OptionRowProps {
  icon: ReactNode;
  title: string;
  description: string;
  badge?: string;
  tone?: "plain" | "highlight" | "danger";
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
}

function OptionRow({ icon, title, description, badge, tone = "plain", href, onClick, disabled }: OptionRowProps) {
  const tones = {
    plain: "border-transparent bg-surface hover:bg-auth-input-tint",
    highlight: "border-[#e9dca7] bg-catalog-badge-cream hover:brightness-[0.98]",
    danger: "border-[#f1c9c4] bg-[#fbe9e5] hover:brightness-[0.98]",
  } as const;
  const className = `flex w-full items-center gap-4 border px-4 py-3.5 text-left transition ${tones[tone]} ${disabled ? "pointer-events-none opacity-50" : ""}`;
  const content = (
    <>
      <StockIconTile tone={tone === "danger" ? "danger" : tone === "highlight" ? "cream" : "chip"}>{icon}</StockIconTile>
      <span className="min-w-0 flex-1">
        <span className={`flex flex-wrap items-center gap-2 text-[15px] font-semibold ${tone === "danger" ? "text-catalog-danger" : "text-(--merchant-ink,var(--foreground-strong))"}`}>
          {title}
          {badge && <span className="rounded-full bg-[#e7e0c0] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#1f1c08] uppercase">{badge}</span>}
        </span>
        <span className={`block text-[13px] ${tone === "danger" ? "text-catalog-danger/80" : "text-catalog-text-secondary"}`}>{description}</span>
      </span>
      <Icon name="chevron-right" size={18} decorative className={tone === "danger" ? "text-catalog-danger" : "text-foreground-strong"} />
    </>
  );
  if (href && !disabled) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {content}
    </button>
  );
}

/** The Figma "Options produit" (⋮) overlay — every action below goes to a real screen or a real API call. */
export function MerchantStockOptionsSheet({ item, onClose, canWrite, onAdjust, onEditPrice, onToggleActive, onDelete, isDeleting, promoHref }: MerchantStockOptionsSheetProps) {
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  if (!item) return null;
  const state = stockState(item);
  const isConfirming = confirmingDelete === item.id;

  return (
    <StockSheet
      open
      onClose={onClose}
      title={`Options : ${item.name}`}
      header={
        <div className="flex items-start gap-4">
          {item.tag && <span className="mt-1 shrink-0 rounded-full bg-foreground-strong px-2.5 py-0.5 text-[11px] font-semibold text-white">{formatEditorialTag(item.tag)}</span>}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <p className="font-heading text-xl leading-7 font-semibold text-(--merchant-ink,var(--foreground-strong))">{item.name}</p>
              <p className="shrink-0 pt-0.5 text-lg font-bold text-(--merchant-ink,var(--foreground-strong))">{formatPrice(item.price)}</p>
            </div>
            <p className="text-[13px] text-catalog-text-secondary">
              {item.category} • {item.packagingLabel}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StockPill tone={state.tone} className="!normal-case">
                {state.label}
              </StockPill>
              {item.sku && <span className="text-xs text-ink-muted">Réf : #{item.sku}</span>}
              {item.catalog && <span className="text-xs text-ink-muted">{item.catalog.gtin ? `EAN ${item.catalog.gtin}` : item.catalog.reference}</span>}
            </div>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {!canWrite && (
          <p role="note" className="border border-catalog-line-strong bg-surface px-4 py-3 text-[13px] text-catalog-text-secondary">
            Lecture seule : votre rôle dans cette épicerie ne permet pas de modifier le stock.
          </p>
        )}
        <OptionRow icon={<MerchantStockIcon name="pencil" size={18} />} title="Modifier le prix" description={`Prix de vente actuel : ${formatPrice(item.price)}`} onClick={() => onEditPrice(item)} disabled={!canWrite} />
        <OptionRow icon={<MerchantStockIcon name="plus-minus" size={18} />} title="Ajuster le stock manuellement" description="Modifier la quantité en rayon sans délai" onClick={() => onAdjust(item)} disabled={!canWrite} />
        <OptionRow
          icon={<Icon name="zap" size={18} decorative />}
          title="Déclarer en Vente Flash"
          badge="Anti-gaspi"
          description="Appliquer -30% à -70% pour écoulement rapide"
          tone="highlight"
          href={routes.commercant.stockAntiGaspi(item.id)}
          disabled={!canWrite}
        />
        <OptionRow icon={<MerchantStockIcon name="edit-square" size={18} />} title={canWrite ? "Modifier la fiche produit" : "Voir la fiche produit"} description="Prix, photo, promotion, stock et badge" href={routes.commercant.stockDetail(item.id)} />
        <OptionRow
          icon={<Icon name={item.isActive ? "eye-off" : "eye"} size={18} decorative />}
          title={item.isActive ? "Basculer en rupture temporaire" : "Remettre en rayon"}
          description={item.isActive ? "Masque l'article aux clients instantanément" : "L'article redevient visible et commandable"}
          onClick={() => onToggleActive(item)}
          disabled={!canWrite}
        />
        <OptionRow icon={<Icon name="tag" size={18} decorative />} title="Créer une offre promotionnelle" description="Remise immédiate en %, prix barré affiché aux clients" href={promoHref(item)} disabled={!canWrite} />
        <OptionRow icon={<Icon name="qr-code" size={18} decorative />} title="Imprimer l'affiche prix & QR Code" description="Format A4 / A5 pour la vitrine ou le rayon" href={routes.commercant.stockPoster(item.id)} />
        {isConfirming ? (
          <div role="alertdialog" aria-label="Confirmer la suppression" className="flex flex-col gap-3 border border-[#f1c9c4] bg-[#fbe9e5] p-4">
            <p className="text-sm font-semibold text-catalog-danger">
              Retirer « {item.name} » de votre épicerie ? Les commandes passées gardent leur historique
              {item.catalog ? " ; la fiche reste dans le catalogue 42 Markets, vous pourrez la rajouter." : "."}
            </p>
            <div className="flex gap-2">
              <StockButton tone="outline" size="sm" onClick={() => setConfirmingDelete(null)}>
                Annuler
              </StockButton>
              <StockButton tone="danger" size="sm" onClick={() => onDelete(item)} disabled={isDeleting} aria-busy={isDeleting}>
                {isDeleting ? "Retrait…" : "Retirer"}
              </StockButton>
            </div>
          </div>
        ) : (
          <OptionRow icon={<Icon name="trash" size={18} decorative />} title="Retirer de mon épicerie" description={item.catalog ? "La fiche 42 Markets reste disponible pour la rajouter" : "Retire le produit de votre catalogue"} tone="danger" onClick={() => setConfirmingDelete(item.id)} disabled={!canWrite} />
        )}
      </div>
    </StockSheet>
  );
}
