import type { MerchantActivityEventDto } from "@42markets/contracts";

/** Beyond this many events in one poll, new orders are summed up in a single alert. */
const MAX_DETAILED_ALERTS = 3;

/**
 * The alerts the open back-office shows for one poll's events: one per event,
 * or — after a burst (a tab coming back from sleep) — one line per kind.
 */
export function describeActivity(events: MerchantActivityEventDto[]): string[] {
  if (events.length <= MAX_DETAILED_ALERTS) {
    return events.map((event) => {
      switch (event.type) {
        case "NEW_ORDER":
          return `Nouvelle commande ${event.orderNumber}${event.isExpress ? " (express)" : ""} de ${event.customerName} : à accepter.`;
        case "CANCELLED_BY_CUSTOMER":
          return `${event.customerName} a annulé la commande ${event.orderNumber}. Le stock a été remis en rayon.`;
        case "ACCEPTANCE_EXPIRED":
          return `La commande ${event.orderNumber} n'a pas été acceptée à temps : elle est annulée et le client prévenu.`;
      }
    });
  }
  const count = (type: MerchantActivityEventDto["type"]) => events.filter((event) => event.type === type).length;
  const created = count("NEW_ORDER");
  const cancelled = count("CANCELLED_BY_CUSTOMER");
  const expired = count("ACCEPTANCE_EXPIRED");
  return [
    ...(created > 0 ? [`${created} nouvelle${created > 1 ? "s" : ""} commande${created > 1 ? "s" : ""} à accepter.`] : []),
    ...(cancelled > 0 ? [`${cancelled} commande${cancelled > 1 ? "s" : ""} annulée${cancelled > 1 ? "s" : ""} par le client.`] : []),
    ...(expired > 0 ? [`${expired} commande${expired > 1 ? "s" : ""} annulée${expired > 1 ? "s" : ""} faute d'acceptation à temps.`] : []),
  ];
}
