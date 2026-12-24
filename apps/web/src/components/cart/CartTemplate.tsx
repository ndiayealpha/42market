"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { QuantityStepper } from "@/src/components/atoms/QuantityStepper/QuantityStepper";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { OrderTotals } from "@/src/components/molecules/OrderTotals/OrderTotals";
import { buildOrderTotals, computeLineTotal, formatOrderTotalAmount, LOW_STOCK_HINT_THRESHOLD, maxLineQuantity, type CartLine } from "@/src/domain/cart";
import { VAT_RATE_PERCENT } from "@/src/lib/constants";
import { formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

/** How long "Annuler" stays offered after a line is removed. */
const UNDO_DELAY_MS = 6_000;

/** What the cart page shows about the pickup shop — all optional: only what the shop has published. */
export interface CartStoreInfo {
  slug: string;
  /** The platform's pickup delay ("15–20 min", `usePickupTime`). */
  pickupTime?: string;
  address?: { street: string; city: string };
  /** False while the shop paused new orders: checkout would refuse, so the page says so up front. */
  acceptsOrders?: boolean;
}

export interface CartTemplateProps {
  storeName: string | null;
  store?: CartStoreInfo | null;
  lines: CartLine[];
  onUpdateQuantity: (lineId: string, quantity: number) => void;
  onRemoveLine: (lineId: string) => void;
  /** Empties the cart (asked for confirmation first). */
  onClear?: () => void;
  /** The line just removed, offered back for a few seconds ("Annuler"). */
  removedLine?: CartLine | null;
  onUndoRemove?: () => void;
  onDismissRemoved?: () => void;
  /** Checkout bounced back: this shop hasn't published the phone/address a Click & Collect order needs yet. */
  checkoutUnavailable?: boolean;
  /** "LoirIvoire est à 412 km de Rennes…" — the shop lies beyond the header's radius: checkout waits for an explicit confirmation. */
  outOfReachWarning?: string | null;
}

function articleCount(lines: CartLine[]): string {
  const count = lines.reduce((total, line) => total + line.quantity, 0);
  return `${count} article${count > 1 ? "s" : ""}`;
}

/**
 * The cart page (§4.6 of the brief — not maquetted). Laid out like the
 * big grocery/delivery carts: lines on the left, the totals and the one
 * call to action in a summary that stays in view (sticky column from
 * 1024px, sticky bottom bar below), quantities editable inline, a removal
 * that can be undone, and a way back to the shop. Pure presentational —
 * see `cart-view.tsx` for the container reading the real cart store.
 */
export function CartTemplate({
  storeName,
  store,
  lines,
  onUpdateQuantity,
  onRemoveLine,
  onClear,
  removedLine,
  onUndoRemove,
  onDismissRemoved,
  checkoutUnavailable = false,
  outOfReachWarning = null,
}: CartTemplateProps) {
  const [farPickupConfirmed, setFarPickupConfirmed] = useState(false);
  const undoToast = removedLine && onUndoRemove && (
    <UndoToast key={removedLine.id} name={removedLine.name} onUndo={onUndoRemove} onDismiss={onDismissRemoved} />
  );

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="sr-only">Mon cabas</h1>
        <EmptyState
          icon="basket"
          title="Votre cabas est vide"
          description="Parcourez les épiceries partenaires pour commencer vos courses en Click & Collect."
          action={
            <ButtonLink variant="primary-md" href={routes.main.epiceries}>
              Parcourir les épiceries
            </ButtonLink>
          }
        />
        {undoToast}
      </div>
    );
  }

  const totals = buildOrderTotals(lines, { vatRatePercent: VAT_RATE_PERCENT, isPaid: false });
  const total = totals.find((line) => line.kind === "total");
  const ordersPaused = store?.acceptsOrders === false;
  const checkoutEnabled = !ordersPaused && (!outOfReachWarning || farPickupConfirmed);
  const shopLabel = storeName ?? "Cette épicerie";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground-strong">Mon cabas</h1>
          <p className="mt-1 text-sm text-muted-foreground">{articleCount(lines)}</p>
        </div>
        {onClear && <ClearCartButton onConfirm={onClear} />}
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <section aria-label="Articles du cabas" className="overflow-hidden rounded-xl border border-catalog-line">
          {storeName && <StoreHeader storeName={storeName} store={store} />}
          <ul className="divide-y divide-catalog-line">
            {lines.map((line) => (
              <CartLineRow key={line.id} line={line} onUpdateQuantity={onUpdateQuantity} onRemoveLine={onRemoveLine} />
            ))}
          </ul>
        </section>

        <aside aria-label="Récapitulatif" className="flex flex-col gap-4 lg:sticky lg:top-24">
          <OrderTotals lines={totals} />
          {ordersPaused && (
            <Notice>{shopLabel} a mis ses commandes en pause pour le moment. Votre cabas est conservé : vous pourrez commander dès la reprise.</Notice>
          )}
          {checkoutUnavailable && (
            <Notice>
              {shopLabel} n&apos;a pas encore renseigné son téléphone de contact : le retrait Click &amp; Collect n&apos;est pas encore possible chez elle.
              Réessayez plus tard ou choisissez une autre épicerie.
            </Notice>
          )}
          {outOfReachWarning && (
            <Notice>
              <span className="block">{outOfReachWarning}</span>
              <label className="mt-2 flex items-start gap-2 font-semibold">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-mk-brown"
                  checked={farPickupConfirmed}
                  onChange={(event) => setFarPickupConfirmed(event.target.checked)}
                />
                Je confirme retirer ma commande dans cette épicerie.
              </label>
            </Notice>
          )}
          <div className="hidden flex-col gap-3 lg:flex">
            <CheckoutButton enabled={checkoutEnabled} paused={ordersPaused} />
            <NextStepsHint />
          </div>
        </aside>
      </div>

      {/* Below 1024px: the total and the call to action stay in reach while scrolling the lines (above BottomNav on phones). */}
      <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 -mx-4 mt-6 border-t border-catalog-line bg-surface px-4 py-3 md:bottom-0 lg:hidden">
        <div className="flex items-center gap-4">
          <div className="shrink-0">
            <p className="text-xs text-muted-foreground">Total à payer</p>
            <p className="text-lg font-extrabold text-foreground-strong">{total ? formatOrderTotalAmount(total.amount) : ""}</p>
          </div>
          <div className="min-w-0 flex-1">
            <CheckoutButton enabled={checkoutEnabled} paused={ordersPaused} />
          </div>
        </div>
        <div className="mt-2">
          <NextStepsHint />
        </div>
      </div>

      {undoToast}
    </div>
  );
}

function StoreHeader({ storeName, store }: { storeName: string; store?: CartStoreInfo | null }) {
  const details = [
    store?.pickupTime ? `Retrait en boutique · prête en ${store.pickupTime}` : "Retrait en boutique",
    store?.address ? `${store.address.street}, ${store.address.city}` : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-catalog-chip px-4 py-3 sm:flex-nowrap">
      <div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-foreground-strong">
          <Icon name="store" size={16} decorative />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground-strong">{storeName}</p>
          <p className="text-xs text-muted-foreground sm:truncate">{details.join(" · ")}</p>
        </div>
      </div>
      {store?.slug && (
        <Link
          href={routes.main.epicerieDetail(store.slug)}
          className="ml-12 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-foreground-strong underline-offset-4 hover:underline sm:ml-0"
        >
          Ajouter des articles
          <Icon name="chevron-right" size={14} decorative />
        </Link>
      )}
    </div>
  );
}

function CartLineRow({
  line,
  onUpdateQuantity,
  onRemoveLine,
}: {
  line: CartLine;
  onUpdateQuantity: (lineId: string, quantity: number) => void;
  onRemoveLine: (lineId: string) => void;
}) {
  const lineTotal = formatPrice(computeLineTotal(line));
  return (
    <li className="flex gap-3 px-4 py-4 sm:items-center sm:gap-4">
      <ProductImage src={line.image.src} alt={line.image.alt} aspectRatio="1/1" sizes="72px" className="h-16 w-16 shrink-0 rounded-lg sm:h-[72px] sm:w-[72px]" />

      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-heading text-sm font-bold text-foreground-strong">{line.name}</p>
            <p className="text-xs text-muted-foreground">
              {line.packagingLabel ? `${line.packagingLabel} · ` : ""}
              {formatPrice(line.unitPrice)} l&apos;unité
            </p>
            {line.accrocheLabel && <p className="mt-0.5 text-xs font-semibold text-success">{line.accrocheLabel}</p>}
            {line.stockQuantity !== undefined && line.stockQuantity <= LOW_STOCK_HINT_THRESHOLD && (
              <p className="mt-0.5 text-xs font-semibold text-danger">Plus que {line.stockQuantity} en stock</p>
            )}
          </div>
          {/* Phones: the line total sits by the name; from `sm` it gets its own column after the stepper. */}
          <p className="shrink-0 text-sm font-bold text-foreground-strong sm:hidden">{lineTotal}</p>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-4">
          <QuantityStepper value={line.quantity} max={Math.max(line.quantity, maxLineQuantity(line))} onChange={(quantity) => onUpdateQuantity(line.id, quantity)} className="rounded-lg" />
          <p className="hidden w-20 text-right text-sm font-bold text-foreground-strong sm:block">{lineTotal}</p>
          <button
            type="button"
            aria-label={`Retirer ${line.name} du cabas`}
            onClick={() => onRemoveLine(line.id)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-catalog-chip hover:text-danger"
          >
            <Icon name="trash" size={16} decorative />
          </button>
        </div>
      </div>
    </li>
  );
}

function CheckoutButton({ enabled, paused }: { enabled: boolean; paused: boolean }) {
  if (!enabled) {
    return (
      <Button variant="primary-lg" disabled className="cursor-not-allowed opacity-50">
        {paused ? "Commandes en pause" : "Finaliser Click & Collect"}
      </Button>
    );
  }
  return (
    <ButtonLink variant="primary-lg" href={routes.main.checkout}>
      Finaliser Click & Collect
    </ButtonLink>
  );
}

function NextStepsHint() {
  return (
    <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
      <Icon name="clock" size={14} decorative />
      Créneau de retrait et paiement à l&apos;étape suivante.
    </p>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-catalog-line bg-catalog-chip px-4 py-3 text-sm text-foreground-strong">
      {children}
    </p>
  );
}

function ClearCartButton({ onConfirm }: { onConfirm: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-danger hover:underline">
        Vider le cabas
      </button>
    );
  }
  return (
    <div role="group" aria-label="Vider le cabas" className="flex flex-wrap items-center gap-3 text-sm">
      <span className="text-foreground-strong">Retirer tous les articles ?</span>
      <button type="button" onClick={onConfirm} className="font-semibold text-danger underline-offset-4 hover:underline">
        Oui, vider
      </button>
      <button type="button" autoFocus onClick={() => setConfirming(false)} className="font-semibold text-muted-foreground underline-offset-4 hover:underline">
        Non
      </button>
    </div>
  );
}

/** "« X » retiré du cabas — Annuler", for a few seconds (above BottomNav on phones). */
function UndoToast({ name, onUndo, onDismiss }: { name: string; onUndo: () => void; onDismiss?: () => void }) {
  useEffect(() => {
    if (!onDismiss) return;
    const timer = window.setTimeout(onDismiss, UNDO_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(88px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl bg-foreground-strong px-4 py-3 text-sm text-white shadow-card md:bottom-6"
    >
      <span className="min-w-0 truncate">« {name} » retiré du cabas</span>
      <button type="button" onClick={onUndo} className="shrink-0 font-bold underline underline-offset-4">
        Annuler
      </button>
    </div>
  );
}
