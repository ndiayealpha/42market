"use client";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { routes } from "@/src/lib/routing/routes";
import { pickupSlotsLabel } from "@/src/domain/pickup-promise";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export interface CheckoutHeaderProps {
  /** Omitted when literally no slot (window or express) is available today — see `hasExpressPromiseToday` in `CheckoutView` for the heuristic. */
  hasExpressPromise: boolean;
}

/** K1 — breadcrumb, H1, and the pickup-rules pastille (`pickupSlotsLabel`, from the platform rules). New composition, built from existing `Breadcrumb`/`Chip` atoms. */
export function CheckoutHeader({ hasExpressPromise }: CheckoutHeaderProps) {
  const rules = usePlatformRules();
  return (
    <header className="flex flex-col gap-3">
      <Breadcrumb items={[{ label: "Panier", href: routes.main.cart }, { label: "Finalisation Click & Collect" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] leading-[35px] font-extrabold tracking-[-0.02em] text-foreground-strong sm:text-[32px]">
          Retrait Express en Épicerie
        </h1>
        {hasExpressPromise && (
          <Chip tone="success" size="sm" shape="pill" icon={<span aria-hidden>●</span>}>
            {pickupSlotsLabel(rules)}
          </Chip>
        )}
      </div>
    </header>
  );
}
