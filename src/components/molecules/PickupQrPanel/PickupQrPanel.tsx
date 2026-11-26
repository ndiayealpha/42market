import { QRCodeSVG } from "qrcode.react";

export interface PickupQrPanelProps {
  orderReference: string;
  /**
   * Encodes this, not `orderReference`, when present — an opaque per-order
   * token (N3, 2026-11-17 UAT). Optional: Profile's `QrCodeDialog`
   * (`ActiveOrder`) has no such token yet, so the panel falls back to
   * encoding `orderReference` itself — still real order data, never a
   * fabricated value.
   */
  qrToken?: string;
  pin: string;
  className?: string;
}

/**
 * Extracted from the Profile's `QrCodeDialog` (Phase 0 audit) and shared by
 * it and S2's `PickupPassCard` — one QR+PIN panel instead of two.
 *
 * Renders a real, locally-generated QR code (`qrcode.react`) — no external
 * image service. What's still missing (flagged in the compte-rendu, same
 * gap as N1/N5): a real counter-side endpoint that can actually
 * verify/redeem a scanned `qrToken` — nothing reads this token anywhere yet,
 * there's no backend to build it against in this mock. PIN digits are
 * duplicated as screen-reader text (rule: "PIN lisible en texte").
 */
export function PickupQrPanel({ orderReference, qrToken, pin, className = "" }: PickupQrPanelProps) {
  const pinDigits = pin.split("");
  return (
    <div className={`flex flex-col items-center gap-4 rounded-xl bg-catalog-chip p-5 ${className}`}>
      <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Scan comptoir express</p>
      <div className="flex h-40 w-40 items-center justify-center rounded-xl border border-border bg-surface p-3">
        <QRCodeSVG
          value={qrToken ?? orderReference}
          size={136}
          title={`QR code de retrait de la commande ${orderReference}`}
          className="h-full w-full"
        />
      </div>
      <div>
        <p className="text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">Code PIN de secours</p>
        <div aria-hidden className="mt-1.5 flex items-center gap-1.5">
          {pinDigits.map((digit, index) => (
            <span key={index} className="flex h-9 w-8 items-center justify-center rounded-lg bg-surface text-lg font-bold text-foreground-strong shadow-card">
              {digit}
            </span>
          ))}
        </div>
        <p className="sr-only">Code PIN : {pinDigits.join(" ")}</p>
      </div>
    </div>
  );
}
