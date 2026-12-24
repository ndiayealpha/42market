"use client";

import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { WEEKDAYS, WEEKDAY_LABELS } from "@/src/domain/merchant-profile";
import { buildDirectionsUrl, buildTelUrl, getOpeningStatus, getOrdersUnavailableMessage, type StoreDetail } from "@/src/domain/store-detail";

export interface StoreInfoDialogProps {
  store: StoreDetail;
  now: Date;
  open: boolean;
  onClose: () => void;
}

const LINK = "font-semibold text-mk-brown underline outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown";

/** The "Infos" button's overlay: the store's real address, phone and weekly hours — each line only when the shop filled it in. */
export function StoreInfoDialog({ store, now, open, onClose }: StoreInfoDialogProps) {
  const status = getOpeningStatus(store.openingHours, now);
  const ordersUnavailable = getOrdersUnavailableMessage(store);

  return (
    <Dialog open={open} onClose={onClose} title={store.name} className="max-w-md">
      <div className="flex flex-col gap-4 text-sm text-mk-ink">
        <p className={`font-semibold ${status.isOpen ? "text-mk-forest" : "text-mk-red"}`}>{status.label}</p>

        {ordersUnavailable && (
          <p role="status" className="bg-mk-red-soft px-3 py-2 text-xs font-semibold text-mk-red-ink">
            {ordersUnavailable}
          </p>
        )}

        {(store.address || store.phone) && (
          <dl className="flex flex-col gap-2">
            {store.address && (
              <div>
                <dt className="text-xs font-semibold text-mk-muted">Adresse</dt>
                <dd>
                  {store.address.street}, {store.address.city} ·{" "}
                  <a href={buildDirectionsUrl(store.address)} target="_blank" rel="noreferrer" className={LINK}>
                    Itinéraire<span className="sr-only"> (nouvel onglet)</span>
                  </a>
                </dd>
              </div>
            )}
            {store.phone && (
              <div>
                <dt className="text-xs font-semibold text-mk-muted">Téléphone</dt>
                <dd>
                  <a href={buildTelUrl(store.phone)} className={LINK}>
                    {store.phone}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        )}

        <div>
          <h3 className="text-xs font-semibold text-mk-muted">Horaires</h3>
          <ul className="mt-1 flex flex-col gap-0.5">
            {WEEKDAYS.map((day) => {
              const hours = store.openingHours[day];
              return (
                <li key={day} className="flex justify-between gap-4">
                  <span>{WEEKDAY_LABELS[day]}</span>
                  <span className={hours ? "" : "text-mk-muted"}>{hours ? `${hours.open.replace(":", "h")} – ${hours.close.replace(":", "h")}` : "Fermé"}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {store.isIndependent && <p className="text-xs text-mk-muted">Commerce indépendant</p>}
      </div>
    </Dialog>
  );
}
