import type { AdminOrderDetail, AdminOrderRow, AdminShopRow, OrderIncident } from "@42markets/contracts";

import type { AdminPillTone } from "./ui/admin-ui";

/** French labels + pill tones for the admin tables, in one place. */

export const ORDER_INCIDENT_LABELS: Record<OrderIncident, string> = {
  PAYMENT_FAILED: "Paiement échoué",
  REFUSED: "Refus boutique",
  EXPIRED: "Expirée",
  ITEMS_UNAVAILABLE: "Produits manquants",
};

/** One pill per order: the incident wins over the plain status. */
export function orderPill(order: Pick<AdminOrderRow, "status" | "cancelledBy" | "paymentStatus" | "paymentMethod" | "incident">): { label: string; tone: AdminPillTone } {
  if (order.incident) return { label: ORDER_INCIDENT_LABELS[order.incident], tone: "danger" };
  switch (order.status) {
    case "AWAITING_PAYMENT":
      return { label: "Paiement en attente", tone: "warning" };
    case "PREPARING":
      return { label: "En préparation", tone: "neutral" };
    case "READY":
      return { label: "Prête • QR actif", tone: "warning" };
    case "COMPLETED":
      return { label: order.paymentMethod === "ONLINE" ? "Payée & remise" : "Remise • payée sur place", tone: "success" };
    case "CANCELLED":
      return { label: order.cancelledBy === "CUSTOMER" ? "Annulée par le client" : "Annulée", tone: "neutral" };
  }
}

export const PAYMENT_STATUS_LABELS: Record<AdminOrderRow["paymentStatus"], { label: string; tone: AdminPillTone }> = {
  NONE: { label: "Sur place", tone: "neutral" },
  PENDING: { label: "Paiement en cours", tone: "warning" },
  AUTHORIZED: { label: "Autorisé (empreinte)", tone: "warning" },
  CAPTURED: { label: "Encaissé", tone: "success" },
  CANCELLED: { label: "Empreinte libérée", tone: "neutral" },
  FAILED: { label: "Échoué", tone: "danger" },
};

export const REFUSAL_REASON_LABELS: Record<NonNullable<AdminOrderDetail["refusalReason"]>, string> = {
  PRODUITS_MANQUANTS: "Produits manquants",
  RUPTURE_STOCK: "Rupture de stock",
  BOUTIQUE_FERMEE: "Boutique fermée",
};

export const ORDER_EVENT_LABELS: Record<AdminOrderDetail["events"][number]["type"], string> = {
  PLACED: "Commande passée",
  PREPARATION_STARTED: "Préparation commencée",
  READY: "Commande prête, QR envoyé",
  COMPLETED: "Retrait validé au comptoir",
  REFUSED: "Commande refusée par l'épicerie",
  CANCELLED_BY_CUSTOMER: "Annulée par le client",
  EXPIRED: "Expirée (non retirée)",
  PICKUP_PIN_REJECTED: "Code de retrait incorrect saisi",
  ITEMS_UNAVAILABLE: "Articles signalés indisponibles",
  PICKUP_REMINDER_SENT: "Rappel de retrait envoyé",
  PAYMENT_AUTHORIZED: "Paiement autorisé (empreinte bancaire)",
  PAYMENT_CAPTURED: "Paiement encaissé",
  PAYMENT_CANCELLED: "Empreinte bancaire libérée",
  PAYMENT_FAILED: "Paiement échoué",
  ACCEPTED: "Commande acceptée par l'épicerie",
  ACCEPTANCE_EXPIRED: "Non acceptée à temps (annulée)",
};

export const ACTOR_LABELS: Record<AdminOrderDetail["events"][number]["actor"], string> = {
  CUSTOMER: "Client",
  MERCHANT: "Épicerie",
  SYSTEM: "Système",
};

export function shopPill(shop: Pick<AdminShopRow, "status" | "isListed" | "ordersPaused" | "application">): { label: string; tone: AdminPillTone } {
  if (shop.status === "PENDING") return { label: "En attente KYC", tone: "warning" };
  if (shop.status === "SUSPENDED") return shop.application?.status === "REJECTED" ? { label: "Dossier refusé", tone: "neutral" } : { label: "Suspendue", tone: "danger" };
  if (!shop.isListed) return { label: "Validée • pas encore ouverte", tone: "warning" };
  if (shop.ordersPaused) return { label: "En ligne • commandes en pause", tone: "warning" };
  return { label: "Active", tone: "success" };
}

export const STRIPE_STATUS_LABELS: Record<AdminShopRow["stripeAccountStatus"], { label: string; tone: AdminPillTone }> = {
  NOT_CONNECTED: { label: "Non connecté", tone: "neutral" },
  ONBOARDING_REQUIRED: { label: "Inscription à finir", tone: "warning" },
  PENDING: { label: "Vérification Stripe", tone: "warning" },
  RESTRICTED: { label: "Restreint", tone: "danger" },
  ENABLED: { label: "Actif", tone: "success" },
  DISABLED: { label: "Désactivé", tone: "danger" },
};

export const USER_ROLE_LABELS: Record<"CUSTOMER" | "MERCHANT" | "ADMIN", string> = {
  CUSTOMER: "Client",
  MERCHANT: "Commerçant",
  ADMIN: "Administrateur",
};

export const MEMBER_ROLE_LABELS: Record<"OWNER" | "MANAGER" | "MEMBER", string> = {
  OWNER: "Gérant",
  MANAGER: "Manager",
  MEMBER: "Équipier",
};

/** "+12 %" / "−4 %" / null when there is nothing to compare with. */
export function trendPercent(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const change = Math.round(((current - previous) / previous) * 100);
  return `${change >= 0 ? "+" : "−"}${Math.abs(change)} %`;
}

/** "12 déc. 2026, 14h05" in Paris time. */
const dateTimeFormatter = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso)).replace(/(\d{2}):(\d{2})/, "$1h$2");
}

const shortDateFormatter = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
export function formatShortDate(iso: string): string {
  return shortDateFormatter.format(new Date(iso));
}
