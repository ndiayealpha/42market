import type { Order, OrderActor, OrderEventType, OrderItem, Prisma } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

type Tx = Prisma.TransactionClient;

/** Append-only: every transition (and every rejected pickup code) leaves one row. */
export async function recordOrderEvent(
  tx: Tx,
  event: { orderId: string; type: OrderEventType; actor: OrderActor; actorUserId?: string | null; data?: Prisma.InputJsonValue }
): Promise<void> {
  await tx.orderEvent.create({
    data: { id: createId(), orderId: event.orderId, type: event.type, actor: event.actor, actorUserId: event.actorUserId ?? null, data: event.data },
  });
}

/**
 * Units are reserved (decremented) at checkout; a cancelled order gives them
 * back. Items the shop marked unavailable are NOT given back: they were
 * missing from the shelf, so the reserved units never existed.
 */
export async function releaseStock(tx: Tx, shopId: string, items: Array<Pick<OrderItem, "productId" | "quantity" | "isAvailable">>): Promise<void> {
  for (const item of items) {
    if (!item.productId || !item.isAvailable) continue;
    await tx.product.updateMany({ where: { id: item.productId, shopId }, data: { stockQuantity: { increment: item.quantity } } });
  }
}

/** Until the shop accepts it (or while the card payment isn't done), the order is the customer's to cancel. */
export function canCustomerCancel(order: Pick<Order, "status" | "preparationStartedAt" | "acceptedAt">): boolean {
  return order.status === "AWAITING_PAYMENT" || (order.status === "PREPARING" && order.preparationStartedAt === null && order.acceptedAt === null);
}

