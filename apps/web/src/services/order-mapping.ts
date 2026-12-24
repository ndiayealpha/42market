import type { OrderDto, OrderHistoryEntryDto } from "@42markets/contracts";

import { computeLineTotal } from "@/src/domain/cart";
import { type ActiveOrder, chargedLines, type FullOrder, type FullOrderLine, type FullOrderStore, type OrderHistoryEntry } from "@/src/domain/orders";
import { getOpeningStatus } from "@/src/domain/store-detail";
import { formatTime } from "@/src/lib/format";
import { storeDetailRepository } from "@/src/services/store-detail.repository";

/**
 * Pure/client-safe mapping from apps/api's `OrderDto` to the frontend's own
 * `FullOrder` — shared by `order-tracking.repository.ts` (client-side
 * polling) AND `app/main/commandes/[id]/page.tsx` (the server-side initial
 * fetch), so the two never drift apart. Deliberately has no `next/headers`
 * import (would break the client bundle, see `order-tracking.repository.ts`'s
 * own comment) — only `src/lib/backend/authenticated-fetch.ts` (server-only)
 * and `fetch("/api/orders/...")` (client-only) differ between the two callers.
 */
/**
 * The backend's `Order` only persists `storeSlug`/`storeName` — the store's
 * display content (address, opening hours, map) is joined in here from the
 * shops API by slug. A store that can't be loaded (deactivated since, or
 * the API briefly down) degrades to the name saved on the order rather
 * than failing the whole order view.
 */
async function buildFullOrderStore(slug: string, name: string): Promise<FullOrderStore> {
  const store = await storeDetailRepository.getStore(slug).catch(() => null);
  const now = new Date();
  const opening = store ? getOpeningStatus(store.openingHours, now) : { isOpen: false, label: "" };

  return {
    slug,
    name,
    street: store?.address?.street ?? "",
    city: store?.address?.city ?? "",
    phone: store?.phone ?? "",
    coordinates: store?.coordinates ?? null,
    openUntilLabel: opening.label,
    isOpenNow: opening.isOpen,
    consigneNote: "Présentez votre QR code au comptoir",
  };
}

function toLines(items: OrderDto["items"]): FullOrderLine[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    packagingLabel: item.packagingLabel,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    image: item.image ?? { alt: item.name },
    accrocheLabel: item.accrocheLabel,
    isAvailable: item.isAvailable,
  }));
}

export function toOrderHistoryEntry(entry: OrderHistoryEntryDto): OrderHistoryEntry {
  return {
    id: entry.id,
    reference: entry.reference,
    dateIso: entry.dateIso,
    storeName: entry.storeName,
    fulfillmentLabel: entry.isExpress ? "Click & Collect Express" : "Click & Collect",
    amount: entry.amount,
    status: entry.status,
    isPaid: entry.isPaid,
    hasReview: entry.hasReview,
  };
}

export async function toActiveOrder(order: OrderDto): Promise<ActiveOrder> {
  const store = await buildFullOrderStore(order.storeSlug, order.storeName);
  const itemsSummary = `${order.items.length} article${order.items.length > 1 ? "s" : ""} (${order.items.map((item) => item.name).join(", ")})`;
  const totalAmount = chargedLines(order.items).reduce((sum, item) => sum + computeLineTotal(item), 0);

  return {
    id: order.id,
    reference: order.reference,
    status: order.status,
    pickupModeLabel: order.isExpress ? "Click & Collect Express" : "Click & Collect",
    etaLabel: `À ${formatTime(order.pickupStartIso)}`,
    store,
    itemsSummary,
    totalAmount,
    pin: order.pin,
  };
}

export async function toFullOrder(order: OrderDto): Promise<FullOrder> {
  return {
    id: order.id,
    ownerUserId: "", // the backend already enforces ownership (404 for a non-owner) — nothing here re-checks it.
    reference: order.reference,
    status: order.status,
    createdAtIso: order.createdAtIso,
    lastUpdatedIso: order.updatedAtIso,
    isExpress: order.isExpress,
    store: await buildFullOrderStore(order.storeSlug, order.storeName),
    pickupWindow: { startIso: order.pickupStartIso, endIso: order.pickupEndIso },
    lines: toLines(order.items),
    vatRatePercent: order.vatRatePercent,
    payment: {
      method: order.paymentMethod === "ONLINE" ? "online" : "onsite",
      isPaid: order.isPaid,
      status: order.paymentStatus,
      authorizedAmount: order.authorizedAmount,
      capturedAmount: order.capturedAmount,
    },
    qrToken: order.qrToken,
    pin: order.pin,
    preparerFirstName: order.preparerFirstName ?? undefined,
    canCancel: order.canCancel,
    acceptanceDeadlineIso: order.acceptanceDeadlineIso ?? undefined,
    acceptedAtIso: order.acceptedAtIso ?? undefined,
    acceptanceExpired: order.acceptanceExpired,
    cancelledBy: order.cancelledBy ?? undefined,
    refusalReason: order.refusalReason ?? undefined,
  };
}
