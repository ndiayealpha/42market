import type { OrderDto } from "@42markets/contracts";
import { NextResponse } from "next/server";

import { computeLineTotal } from "@/src/domain/cart";
import { chargedLines } from "@/src/domain/orders";
import { callBackend } from "@/src/lib/backend/authenticated-fetch";
import { formatLongDate, formatPrice } from "@/src/lib/format";
import { buildReceiptPdf } from "@/src/lib/receipt-pdf";
import { toFullOrder } from "@/src/services/order-mapping";

/**
 * "Reçu fiscal (PDF)" must never be generated client-side (rule 12) — a
 * route handler is the right boundary for that. Ownership is enforced by
 * the backend itself (404 for anyone but the order's owner, see apps/api's
 * OrdersService) — `callBackend` always calls it as the current session's
 * own user, so there's nothing left to re-check here.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;

  const response = await callBackend(`/api/v1/orders/${encodeURIComponent(orderId)}`);
  if (!response || !response.ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const json: { data: OrderDto } = await response.json();
  if (!json.data.isPaid) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const fullOrder = await toFullOrder(json.data);
  const total = chargedLines(fullOrder.lines).reduce((sum, line) => sum + computeLineTotal(line), 0);
  const pdf = buildReceiptPdf({
    orderReference: fullOrder.reference,
    storeName: fullOrder.store.name,
    dateLabel: formatLongDate(fullOrder.createdAtIso.slice(0, 10)),
    amountLabel: formatPrice(total),
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="recu-${fullOrder.reference.replace(/[^a-z0-9-]/gi, "")}.pdf"`,
    },
  });
}
