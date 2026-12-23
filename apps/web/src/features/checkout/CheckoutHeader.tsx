"use client";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { routes } from "@/src/lib/routing/routes";
import { pickupSlotsLabel } from "@/src/domain/pickup-promise";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export interface CheckoutHeaderProps {
  /** Omitted when literally no slot (window or express) is available today — see `hasExpressPromiseToday` in `CheckoutView` for the heuristic. */
  hasExpressPromise: boolean;
}

/** K1 — breadcrumb, H1, and the pickup-rules pastille (`pickupSlotsLabel`, from the platform rules). New composition, built from the existing `Breadcrumb` atom. */
export function CheckoutHeader({ hasExpressPromise }: CheckoutHeaderProps) {
  const rules = usePlatformRules();
  return (
    <header className="flex flex-col gap-2">
      <Breadcrumb items={[{ label: "Panier", href: routes.main.cart }, { label: "Finalisation Click & Collect" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-[26px] leading-tight font-bold tracking-[-0.01em] text-mk-brown sm:text-[34px]">Retrait Express en Épicerie</h1>
        {hasExpressPromise && (
          <p className="flex items-center gap-2 bg-mk-butter px-3 py-1.5 text-xs font-semibold text-mk-forest sm:text-[13px]">
            <span aria-hidden className="size-1.5 rounded-full bg-mk-forest" />
            {pickupSlotsLabel(rules)}
          </p>
        )}
      </div>
    </header>
  );
}
