"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { formatEditorialTag } from "@/src/domain/catalog";
import {
  describeExpiry,
  formatAddedSince,
  formatStockQuantity,
  isStockUrgent,
  needsRestock,
  stockLevelPercent,
  type MerchantStockItem,
  type StockFilter,
} from "@/src/domain/merchant-stock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantStockIcon } from "./MerchantStockIcons";
import { CategoryTag, STOCK_COLORS, StockButton, StockButtonLink, StockPill, type StockPillTone } from "./MerchantStockUi";

export interface StockRowActions {
  /** False for a MEMBER (no `stock:write`): write actions turn into "Voir la fiche". */
  canWrite: boolean;
  onAdjust: (item: MerchantStockItem) => void;
  onRestock: (item: MerchantStockItem) => void;
  onOpenOptions: (item: MerchantStockItem) => void;
  /** wa.me share of the product (Nouveautés › "Story"). */
  onShare: (item: MerchantStockItem) => void;
}

export interface MerchantStockTableProps extends StockRowActions {
  items: MerchantStockItem[];
  filter: StockFilter;
  now: Date;
}

interface Column {
  label: string;
  align?: "left" | "right" | "center";
  className?: string;
  render: (item: MerchantStockItem, ctx: CellContext) => ReactNode;
}

interface CellContext extends StockRowActions {
  now: Date;
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });

// ── Cells shared by several chips ──────────────────────────────────────────

function ProductCell({ item, detail }: { item: MerchantStockItem; detail: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="40px" className="h-10 w-10 shrink-0 rounded-[6px] border border-catalog-line" />
      <div className="min-w-0">
        <Link href={routes.commercant.stockDetail(item.id)} className={`block text-[15px] leading-5 font-semibold hover:underline ${STOCK_COLORS.ink}`}>
          {item.name}
        </Link>
        {detail && <p className="mt-0.5 text-xs leading-4 text-ink-muted">{detail}</p>}
      </div>
    </div>
  );
}

function skuDetail(item: MerchantStockItem, ...extra: Array<string | undefined>): string {
  return [item.sku ? `#${item.sku}` : undefined, item.packagingLabel, ...extra].filter(Boolean).join(" • ");
}

function PriceCell({ item, highlight = false }: { item: MerchantStockItem; highlight?: boolean }) {
  return (
    <p className="flex flex-wrap items-baseline justify-end gap-x-1.5 whitespace-nowrap">
      <span className={`text-base font-bold ${highlight && item.isPromo ? "text-catalog-danger" : STOCK_COLORS.ink}`}>{formatPrice(item.price)}</span>
      {item.isPromo && item.compareAtPrice != null && <del className="text-xs text-ink-muted">{formatPrice(item.compareAtPrice)}</del>}
    </p>
  );
}

function Quantity({ main, detail, tone = "ink" }: { main: string; detail?: string; tone?: "ink" | "danger" | "success" }) {
  const color = tone === "danger" ? "text-catalog-danger" : tone === "success" ? "text-catalog-success" : STOCK_COLORS.ink;
  return (
    <div>
      <p className={`text-[15px] leading-5 font-semibold ${color}`}>{main}</p>
      {detail && <p className="mt-0.5 text-xs leading-4 text-ink-muted">{detail}</p>}
    </div>
  );
}

function OptionsButton({ item, onOpenOptions }: { item: MerchantStockItem; onOpenOptions: (item: MerchantStockItem) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpenOptions(item)}
      aria-label={`Options pour ${item.name}`}
      aria-haspopup="dialog"
      className="flex h-8 w-6 shrink-0 items-center justify-center text-foreground-strong hover:bg-catalog-chip"
    >
      <MerchantStockIcon name="more-vertical" size={18} />
    </button>
  );
}

function Actions({ children, item, ctx }: { children: ReactNode; item: MerchantStockItem; ctx: CellContext }) {
  return (
    <div className="flex items-center justify-end gap-2">
      {children}
      <OptionsButton item={item} onOpenOptions={ctx.onOpenOptions} />
    </div>
  );
}

/** A MEMBER can't write the stock: every write button becomes a link to the (read-only) fiche. */
function ViewSheetLink({ item }: { item: MerchantStockItem }) {
  return (
    <StockButtonLink href={routes.commercant.stockDetail(item.id)} tone="soft" size="sm">
      Voir la fiche
    </StockButtonLink>
  );
}

function statusPill(item: MerchantStockItem): { tone: StockPillTone; label: string } {
  if (!item.isActive) return { tone: "neutral", label: "Masqué" };
  if (item.status === "out-of-stock") return { tone: "danger", label: "Rupture" };
  if (item.status === "low-stock") return isStockUrgent(item) ? { tone: "cream", label: "Stock critique" } : { tone: "warning", label: "Stock bas" };
  return { tone: "success", label: "En stock" };
}

function expiryDetail(item: MerchantStockItem, now: Date): string | undefined {
  if (!item.expirationDateIso) return undefined;
  const expiry = describeExpiry(item.expirationDateIso, now);
  if (expiry.label === "Dépassée") return "DDM dépassée";
  return expiry.daysLeft <= 0 ? "DDM aujourd'hui" : expiry.daysLeft === 1 ? "DDM demain" : `DDM ${expiry.daysLeft} jours`;
}

function LevelBar({ item }: { item: MerchantStockItem }) {
  const percent = stockLevelPercent(item);
  if (percent === null) return null;
  return (
    <span
      role="meter"
      aria-label={`Stock restant pour ${item.name}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${item.stockQuantity} sur un seuil de ${item.lowStockThreshold}`}
      className="mt-2 block h-1.5 w-28 overflow-hidden rounded-full bg-catalog-chip"
    >
      <span className={`block h-full rounded-full ${isStockUrgent(item) ? "bg-catalog-danger" : "bg-foreground-strong"}`} style={{ width: `${Math.max(percent, 4)}%` }} />
    </span>
  );
}

// ── Columns, one set per chip ──────────────────────────────────────────────

const CATEGORY: Column = { label: "Catégorie", render: (item) => <CategoryTag>{item.category}</CategoryTag> };

const COLUMNS: Record<StockFilter, Column[]> = {
  actifs: [
    { label: "Produit / SKU", render: (item) => <ProductCell item={item} detail={skuDetail(item, item.origin)} /> },
    CATEGORY,
    { label: "Statut", render: (item) => <StockPill {...statusPill(item)}>{statusPill(item).label}</StockPill> },
    {
      label: "Quantité / Détails",
      render: (item, { now }) => {
        const restock = needsRestock(item);
        const detail = [
          expiryDetail(item, now),
          item.isPromo && item.discountPercent ? `-${item.discountPercent}% actif` : undefined,
          item.status === "low-stock" && item.lowStockThreshold != null ? `Seuil min : ${item.lowStockThreshold}` : undefined,
          item.status === "out-of-stock" ? (item.isActive ? "Indisponible en ligne" : "Masqué côté client") : undefined,
        ]
          .filter(Boolean)
          .join(" • ");
        return <Quantity main={item.status === "low-stock" ? `${formatStockQuantity(item.stockQuantity, item.stockUnit)} restants` : formatStockQuantity(item.stockQuantity, item.stockUnit)} detail={detail} tone={restock ? "danger" : "ink"} />;
      },
    },
    { label: "Prix TTC", align: "right", render: (item) => <PriceCell item={item} /> },
    {
      label: "Actions",
      align: "right",
      render: (item, ctx) => (
        <Actions item={item} ctx={ctx}>
          {!ctx.canWrite ? (
            <ViewSheetLink item={item} />
          ) : needsRestock(item) ? (
            <StockButton size="sm" icon={<Icon name="refresh" size={12} decorative />} onClick={() => ctx.onRestock(item)}>
              Réappro
            </StockButton>
          ) : (
            <StockButton tone="soft" size="sm" icon={<MerchantStockIcon name="pencil" size={12} />} onClick={() => ctx.onAdjust(item)}>
              Ajuster
            </StockButton>
          )}
        </Actions>
      ),
    },
  ],
  "stock-bas": [
    { label: "Produit / SKU", render: (item) => <ProductCell item={item} detail={skuDetail(item, item.origin)} /> },
    CATEGORY,
    {
      label: "Statut & seuil",
      render: (item) => {
        const percent = stockLevelPercent(item);
        const urgent = isStockUrgent(item);
        return (
          <div>
            <StockPill tone={urgent ? "danger" : "warning"}>
              {urgent ? "Urgent" : "Stock bas"}
              {percent !== null ? ` (${percent}%)` : ""}
            </StockPill>
            <LevelBar item={item} />
          </div>
        );
      },
    },
    {
      label: "Stock restant",
      render: (item) => (
        <Quantity
          main={`${formatStockQuantity(item.stockQuantity, item.stockUnit)} restants`}
          detail={[item.lowStockThreshold != null ? `Seuil min : ${formatStockQuantity(item.lowStockThreshold, item.stockUnit)}` : undefined, item.allocatedQuantity ? `${item.allocatedQuantity} réservé(s)` : undefined].filter(Boolean).join(" • ")}
          tone={isStockUrgent(item) ? "danger" : "ink"}
        />
      ),
    },
    { label: "Prix TTC", align: "right", render: (item) => <PriceCell item={item} /> },
    {
      label: "Actions",
      align: "right",
      render: (item, ctx) => (
        <Actions item={item} ctx={ctx}>
          {ctx.canWrite ? (
            <StockButton size="sm" icon={<MerchantStockIcon name="check" size={12} />} onClick={() => ctx.onRestock(item)} className="min-h-11 w-[106px] whitespace-normal">
              Valider réappro
            </StockButton>
          ) : (
            <ViewSheetLink item={item} />
          )}
        </Actions>
      ),
    },
  ],
  rupture: [
    { label: "Produit / SKU", render: (item) => <ProductCell item={item} detail={skuDetail(item, item.origin)} /> },
    CATEGORY,
    { label: "Statut", render: (item) => (item.isActive ? <StockPill tone="danger">Indisponible</StockPill> : <StockPill tone="neutral">Masqué</StockPill>) },
    {
      label: "Quantité / Détails",
      render: (item) => (
        <Quantity
          main={`${formatStockQuantity(item.stockQuantity, item.stockUnit)} en stock`}
          detail={[item.isActive ? "Indisponible côté client" : "Masqué côté client", item.allocatedQuantity ? `${item.allocatedQuantity} réservé(s)` : undefined].filter(Boolean).join(" • ")}
          tone={item.stockQuantity <= 0 ? "danger" : "ink"}
        />
      ),
    },
    { label: "Prix TTC", align: "right", render: (item) => <PriceCell item={item} /> },
    {
      label: "Actions",
      align: "right",
      render: (item, ctx) => (
        <Actions item={item} ctx={ctx}>
          {ctx.canWrite ? (
            <StockButton size="sm" icon={<Icon name="refresh" size={12} decorative />} onClick={() => ctx.onRestock(item)}>
              {item.stockQuantity > 0 ? "Remettre en rayon" : "Réapprovisionner"}
            </StockButton>
          ) : (
            <ViewSheetLink item={item} />
          )}
        </Actions>
      ),
    },
  ],
  promo: [
    { label: "Produit / Offre", render: (item) => <ProductCell item={item} detail={skuDetail(item)} /> },
    CATEGORY,
    {
      label: "Mécanique",
      render: (item) => (
        <StockPill tone="danger">
          {item.discountPercent ? `-${item.discountPercent}% • ` : ""}
          {item.isShortDated ? "Anti-gaspi" : "Prix barré"}
        </StockPill>
      ),
    },
    {
      label: "Canal & validité",
      render: (item, { now }) => {
        const upcoming = item.promoStartIso && new Date(item.promoStartIso) > now;
        return (
          <Quantity
            main="Click & Collect"
            detail={[item.promoEndIso ? `Jusqu'au ${shortDate(item.promoEndIso)}` : "Sans date de fin", upcoming && item.promoStartIso ? `débute le ${shortDate(item.promoStartIso)}` : "remise active"].join(" • ")}
            tone={item.isShortDated ? "danger" : "success"}
          />
        );
      },
    },
    { label: "Prix promo", align: "right", render: (item) => <PriceCell item={item} /> },
    {
      label: "Actions",
      align: "right",
      render: (item, ctx) => (
        <Actions item={item} ctx={ctx}>
          <StockButtonLink href={routes.commercant.stockDetail(item.id)} tone="soft" size="sm">
            {ctx.canWrite ? "Modifier" : "Voir"}
          </StockButtonLink>
          <StockButtonLink href={routes.commercant.stockPoster(item.id)} tone="cream" size="sm">
            Affiche
          </StockButtonLink>
        </Actions>
      ),
    },
  ],
  "date-courte": [
    { label: "Produit / Origine", render: (item) => <ProductCell item={item} detail={[item.origin, item.packagingLabel].filter(Boolean).join(" • ")} /> },
    CATEGORY,
    {
      label: "Échéance DDM",
      render: (item, { now }) => {
        if (!item.expirationDateIso) return <StockPill tone="neutral">Non renseignée</StockPill>;
        const expiry = describeExpiry(item.expirationDateIso, now);
        const tone: StockPillTone = expiry.tone === "danger" ? "danger" : expiry.tone === "warning" ? "cream" : "neutral";
        const icon = expiry.tone === "danger" ? <MerchantStockIcon name="flame" size={12} /> : <Icon name={expiry.tone === "warning" ? "clock" : "calendar"} size={12} decorative />;
        return (
          <StockPill tone={tone} icon={icon}>
            {expiry.label}
            {item.isPromo && item.discountPercent ? ` • -${item.discountPercent}%` : ""}
          </StockPill>
        );
      },
    },
    { label: "Lot disponible", render: (item) => <Quantity main={`${formatStockQuantity(item.stockQuantity, item.stockUnit)} disponibles`} tone="success" /> },
    { label: "Prix flash", align: "right", render: (item) => <PriceCell item={item} highlight /> },
    {
      label: "Actions",
      align: "right",
      render: (item, ctx) => (
        <Actions item={item} ctx={ctx}>
          {item.isPromo ? (
            <StockButtonLink href={routes.commercant.stockPoster(item.id)} tone="cream" size="sm" icon={<Icon name="printer" size={12} decorative />}>
              Affiche
            </StockButtonLink>
          ) : ctx.canWrite ? (
            <StockButtonLink href={routes.commercant.stockAntiGaspi(item.id)} size="sm" icon={<Icon name="zap" size={12} decorative />}>
              Vente flash
            </StockButtonLink>
          ) : (
            <ViewSheetLink item={item} />
          )}
        </Actions>
      ),
    },
  ],
  nouveautes: [
    { label: "Produit / Arrivage", render: (item, { now }) => <ProductCell item={item} detail={[item.packagingLabel, formatAddedSince(item.createdAtIso, now), item.origin].filter(Boolean).join(" • ")} /> },
    CATEGORY,
    {
      label: "Badge",
      render: (item) =>
        item.tag ? (
          <StockPill tone={item.tag === "arrivage" || item.tag === "frais" ? "success" : "cream"}>{formatEditorialTag(item.tag)}</StockPill>
        ) : (
          <StockPill tone="neutral">Nouveauté</StockPill>
        ),
    },
    { label: "Stock disponible", render: (item) => <Quantity main={formatStockQuantity(item.stockQuantity, item.stockUnit)} tone={item.stockQuantity > 0 ? "success" : "danger"} /> },
    { label: "Prix TTC", align: "right", render: (item) => <PriceCell item={item} /> },
    {
      label: "Actions",
      align: "right",
      render: (item, ctx) => (
        <Actions item={item} ctx={ctx}>
          <StockButton tone="soft" size="sm" icon={<MerchantStockIcon name="camera" size={12} />} onClick={() => ctx.onShare(item)} aria-label={`Partager ${item.name} sur WhatsApp`}>
            Story
          </StockButton>
          <StockButtonLink href={routes.commercant.stockPoster(item.id)} tone="soft" size="sm" icon={<Icon name="printer" size={12} decorative />}>
            Étiquette
          </StockButtonLink>
        </Actions>
      ),
    },
  ],
};

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

/**
 * The Figma Stocks table: one column set per chip, same card. Below `md`
 * each row folds into a stacked card (same cells), since six columns
 * can't fit a phone.
 */
export function MerchantStockTable({ items, filter, now, ...actions }: MerchantStockTableProps) {
  const columns = COLUMNS[filter];
  const ctx: CellContext = { ...actions, now };
  const [productColumn, ...rest] = columns;
  const actionColumn = rest[rest.length - 1];
  const middle = rest.slice(0, -1);

  return (
    <div className="overflow-hidden rounded-[4px] border border-(--merchant-line,var(--border)) bg-surface">
      <table className="hidden w-full border-collapse md:table">
        <thead className={STOCK_COLORS.tableHead}>
          <tr className="border-b border-[#eee4e3]">
            {columns.map((column) => (
              <th key={column.label} scope="col" className={`h-16 px-5 first:pl-6 last:pr-6 text-xs leading-4 font-semibold tracking-[0.06em] text-catalog-text-secondary uppercase ${ALIGN[column.align ?? "left"]}`}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className={`border-t ${STOCK_COLORS.rowLine} first:border-t-0`}>
              {columns.map((column) => (
                <td key={column.label} className={`px-5 py-4 align-middle first:min-w-[200px] first:pl-6 last:pr-6 last:whitespace-nowrap ${ALIGN[column.align ?? "left"]}`}>
                  {column.render(item, ctx)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-[#f2ebea] md:hidden">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              {productColumn.render(item, ctx)}
              <div className="shrink-0">{columns[4].render(item, ctx)}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {middle.slice(0, 2).map((column) => (
                <span key={column.label}>{column.render(item, ctx)}</span>
              ))}
            </div>
            <div className="flex items-end justify-between gap-3">
              {middle[2]?.render(item, ctx)}
              {actionColumn.render(item, ctx)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
