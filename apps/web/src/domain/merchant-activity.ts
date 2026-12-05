import type { MerchantActivityEventDto } from "@42markets/contracts";

/** Beyond this many events in one poll, new orders are summed up in a single alert. */
const MAX_DETAILED_ALERTS = 3;

/**
 * The alerts the open back-office shows for one poll's events: one per event,
 * or — after a burst (a tab coming back from sleep) — one line per kind.
 */
export function describeActivity(events: MerchantActivityEventDto[]): string[] {
  if (events.length <= MAX_DETAILED_ALERTS) {
    return events.map((event) =>
      event.type === "NEW_ORDER"
        ? `Nouvelle commande ${event.orderNumber}${event.isExpress ? " (express)" : ""} de ${event.customerName}`
        : `${event.customerName} a annulé la commande ${event.orderNumber}. Le stock a été remis en rayon.`
    );
  }
  const created = events.filter((event) => event.type === "NEW_ORDER").length;
  const cancelled = events.length - created;
  return [
    ...(created > 0 ? [`${created} nouvelle${created > 1 ? "s" : ""} commande${created > 1 ? "s" : ""}.`] : []),
    ...(cancelled > 0 ? [`${cancelled} commande${cancelled > 1 ? "s" : ""} annulée${cancelled > 1 ? "s" : ""} par le client.`] : []),
  ];
}
