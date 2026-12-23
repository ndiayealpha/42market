"use client";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { TextLink } from "@/src/components/atoms/Link/Link";
import { PickupTimeChip } from "@/src/components/atoms/PickupTimeChip/PickupTimeChip";
import { EmptyState } from "@/src/components/molecules/EmptyState/EmptyState";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import type { ReferenceStore } from "@/src/domain/reference-store";
import { formatPickupWindow } from "@/src/lib/format";
import { expressLabel } from "@/src/domain/pickup-promise";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export interface ReferenceStoreCardProps {
  store: ReferenceStore | null;
  now: Date;
  changeStoreHref: string;
}

/** N5 — "Aucune boutique référente" falls back to an `EmptyState` with a CTA into the same destination the "Changer" link would have used. */
export function ReferenceStoreCard({ store, now, changeStoreHref }: ReferenceStoreCardProps) {
  const rules = usePlatformRules();
  if (!store) {
    return (
      <div className="border border-mk-line bg-white p-4">
        <EmptyState
          icon="store"
          title="Aucune épicerie référente"
          description="Choisissez votre épicerie de retrait habituelle pour un suivi plus rapide de vos commandes."
          action={
            <ButtonLink href={changeStoreHref} variant="soft">
              Choisir mon épicerie
            </ButtonLink>
          }
        />
      </div>
    );
  }

  return (
    <section aria-label="Mon épicerie référente" className="flex flex-col gap-4 border border-mk-line bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-wider text-mk-muted uppercase">Mon épicerie référente</p>
        <PickupTimeChip label={expressLabel(rules)} />
      </div>

      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center border border-mk-line bg-mk-butter text-mk-brown">
          <Icon name="store" size={20} />
        </span>
        <div className="min-w-0">
          <p className="truncate font-heading text-lg font-bold text-mk-brown">{store.name}</p>
          <p className="truncate text-xs text-mk-muted">{store.address}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border border-mk-line bg-mk-page px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-xs text-mk-cocoa">
          <Icon name="clock" size={13} decorative />
          Créneaux Click &amp; Collect
        </p>
        <p className="text-xs font-bold text-mk-brown">{formatPickupWindow(now, store.pickupStartIso, store.pickupEndIso)}</p>
      </div>

      <TextLink href={changeStoreHref} variant="default" className="text-center text-sm font-bold">
        Changer d&apos;épicerie favorite →
      </TextLink>
    </section>
  );
}
