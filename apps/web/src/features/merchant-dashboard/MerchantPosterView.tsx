"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useState, useSyncExternalStore } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { buildProductShareText, buildWhatsAppShareUrl, posterEyebrow, type MerchantStockItem } from "@/src/domain/merchant-stock";
import { useMerchantStockItem } from "@/src/hooks/useMerchantStock";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantPageHeader } from "./MerchantPageHeader";
import { MerchantStockIcon } from "./MerchantStockIcons";
import { StockButton } from "./MerchantStockUi";

type PaperFormat = "A4" | "A5";

export interface MerchantPosterViewProps {
  itemId: string;
  shop: { slug: string; name: string } | null;
}

const noSubscribe = () => () => {};
/** `window.location.origin` on the client, null while server-rendering — the public product URL needs the real host. */
function useOrigin(): string | null {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => null);
}

/**
 * Print only the poster: everything else on the page is hidden, the paper
 * size follows the chosen format, and the poster is scaled to fill it.
 */
function PrintStyles({ format }: { format: PaperFormat }) {
  const zoom = format === "A4" ? 1.45 : 1;
  return (
    <style>{`@media print {
  @page { size: ${format} portrait; margin: 12mm; }
  body * { visibility: hidden !important; }
  #poster-print, #poster-print * { visibility: visible !important; }
  #poster-print { position: fixed; inset: 0; margin: auto; width: 120mm; height: fit-content; zoom: ${zoom}; border-color: #d4c3c1 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`}</style>
  );
}

export function PosterSheet({ item, shopName, productUrl }: { item: MerchantStockItem; shopName: string; productUrl: string | null }) {
  const validity = item.isPromo && item.promoEndIso ? `Valable jusqu'au ${new Date(item.promoEndIso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} • Dans la limite des stocks` : "Dans la limite des stocks disponibles";
  return (
    <div id="poster-print" className="flex flex-col items-center border-2 border-dashed border-catalog-line-strong bg-(--merchant-canvas,var(--background)) px-6 py-10 text-center">
      <p className="text-xs font-semibold tracking-[0.12em] text-catalog-text-secondary uppercase">
        42 Markets • {posterEyebrow(item)}
      </p>
      <p className="mt-4 font-heading text-[32px] leading-10 font-semibold text-(--merchant-ink,var(--foreground-strong))">{item.name}</p>
      <p className="mt-1 text-base text-catalog-text-secondary">{[item.origin ? `Origine ${item.origin}` : undefined, item.packagingLabel].filter(Boolean).join(" • ")}</p>
      <div className="mt-6 flex items-center gap-4 rounded-[22px] border border-catalog-line-strong bg-surface px-8 py-4">
        <span className="text-[36px] leading-none font-bold text-(--merchant-ink,var(--foreground-strong))">{formatPrice(item.price)}</span>
        {item.isPromo && item.compareAtPrice != null && (
          <span className="flex flex-col items-start text-left">
            <del className="text-base text-ink-muted">{formatPrice(item.compareAtPrice)}</del>
            {item.discountPercent ? <span className="text-sm font-bold text-catalog-danger">-{item.discountPercent}%</span> : null}
          </span>
        )}
      </div>
      <p className="mt-6 text-[13px] text-catalog-text-secondary">{validity}</p>
      {productUrl && (
        <div className="mt-5 flex items-center gap-3 text-left">
          <QRCodeSVG value={productUrl} size={64} bgColor="transparent" fgColor="#210d0b" aria-label="QR code vers la fiche du produit" role="img" />
          <p className="max-w-[180px] text-xs text-catalog-text-secondary">Scannez pour réserver en Click & Collect chez {shopName}</p>
        </div>
      )}
    </div>
  );
}

/** Figma "Affiche vitrine": the product's real price/promo, printed A4/A5 (window.print) or shared on WhatsApp (wa.me + public product page). */
export function MerchantPosterView({ itemId, shop }: MerchantPosterViewProps) {
  const { item, isLoading } = useMerchantStockItem(itemId);
  const origin = useOrigin();
  const [format, setFormat] = useState<PaperFormat>("A4");

  if (!isLoading && item === null) notFound();
  const productUrl = item && shop && origin ? `${origin}${routes.main.epicerieProduit(shop.slug, item.slug)}` : null;
  const shareHref = item && shop && productUrl ? buildWhatsAppShareUrl(buildProductShareText(item, shop.name, productUrl)) : null;

  return (
    <div className="flex min-h-[calc(100vh-64px)] items-start justify-center px-4 py-10 md:px-6 lg:items-center xl:px-0">
      <MerchantPageHeader title="Affiche Vitrine 42 Markets" backHref={routes.commercant.stockDetail(itemId)} backLabel="Retour à la fiche produit" />
      <PrintStyles format={format} />
      <section aria-labelledby="poster-title" className="w-full max-w-[576px] bg-surface p-8 shadow-[0_1px_2px_rgb(0_0_0/0.05)]">
        <div className="flex items-center justify-between gap-4 border-b border-(--merchant-line-soft,var(--catalog-line)) pb-4">
          <h2 id="poster-title" className="font-heading text-2xl font-semibold text-(--merchant-ink,var(--foreground-strong))">
            Affiche Vitrine 42 Markets
          </h2>
          <Link href={routes.commercant.stockDetail(itemId)} aria-label="Fermer l'affiche" className="flex h-9 w-9 items-center justify-center border border-catalog-line-strong bg-auth-input-tint text-foreground-strong hover:bg-catalog-chip">
            <Icon name="close" size={16} decorative />
          </Link>
        </div>

        <div className="mt-6">{item ? <PosterSheet item={item} shopName={shop?.name ?? "42 Markets"} productUrl={productUrl} /> : <Skeleton width="100%" height={300} radius="md" />}</div>

        <fieldset className="mt-6 flex items-center justify-center gap-2 text-sm">
          <legend className="sr-only">Format d&apos;impression</legend>
          <span className="text-catalog-text-secondary">Format :</span>
          {(["A4", "A5"] as const).map((option) => (
            <label key={option} className={`cursor-pointer border px-3 py-1 font-semibold ${format === option ? "border-foreground-strong bg-foreground-strong text-white" : "border-catalog-line-strong bg-surface text-foreground-strong"}`}>
              <input type="radio" name="poster-format" value={option} checked={format === option} onChange={() => setFormat(option)} className="sr-only" />
              {option}
            </label>
          ))}
        </fieldset>

        <div className="mt-4 flex flex-col gap-3">
          {shareHref ? (
            <a href={shareHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2.5 bg-catalog-success px-5 text-[15px] font-semibold text-white shadow-[0_4px_10px_rgb(45_75_42/0.2)] hover:brightness-95">
              <MerchantStockIcon name="send" size={16} />
              Diffuser sur WhatsApp Étal
            </a>
          ) : (
            <StockButton tone="success" size="lg" className="min-h-12" disabled icon={<MerchantStockIcon name="send" size={16} />}>
              Diffuser sur WhatsApp Étal
            </StockButton>
          )}
          <StockButton size="lg" className="min-h-12" icon={<Icon name="printer" size={16} decorative />} onClick={() => window.print()} disabled={!item}>
            Imprimer format A4 / A5 ({format})
          </StockButton>
        </div>
      </section>
    </div>
  );
}
