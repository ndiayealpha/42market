import { PICKUP_REMINDER_LEAD_MINUTES, type OrderStatusDto, type PaymentStatusDto } from "@42markets/contracts";

import type { IconName } from "@/src/components/atoms/Icon/Icon";
import type { Coordinates } from "@/src/domain/geolocation";
import type { Media } from "@/src/domain/store-merchandising";
import { formatTime } from "@/src/lib/format";

/** The API's own vocabulary (`orderStatusSchema` in @42markets/contracts) — no translation layer that could drift. */
export type OrderStatus = OrderStatusDto;

export interface OrderStatusConfig {
  label: string;
  tone: "success" | "info" | "warning" | "danger";
}

/** Table, not a switch — adding a status means adding one line here (rule O). */
export const ORDER_STATUS_CONFIG: Record<OrderStatus, OrderStatusConfig> = {
  AWAITING_PAYMENT: { label: "Paiement en attente", tone: "warning" },
  PREPARING: { label: "En préparation chez l'artisan", tone: "warning" },
  READY: { label: "Prêt à retirer", tone: "info" },
  COMPLETED: { label: "Retiré avec succès", tone: "success" },
  CANCELLED: { label: "Annulée", tone: "danger" },
};

export function getOrderStatusConfig(status: OrderStatus): OrderStatusConfig {
  return ORDER_STATUS_CONFIG[status];
}

export interface PickupStore {
  /** Feeds `StoreAvatar`'s deterministic tone/initials — the same store must get the same tile color everywhere it's shown. */
  slug: string;
  name: string;
  street: string;
  city: string;
  phone: string;
  /** For a real distance from the visitor (`UserDistance`); null when the shop couldn't be loaded. */
  coordinates: Coordinates | null;
}

export interface ActiveOrder {
  id: string;
  reference: string;
  status: OrderStatus;
  pickupModeLabel: string;
  etaLabel: string;
  store: PickupStore;
  itemsSummary: string;
  totalAmount: number;
  /** Optional: older/synthetic active orders may not carry one yet — `QrCodeDialog` falls back to a placeholder PIN rather than crashing. */
  pin?: string;
}

export interface OrderHistoryEntry {
  id: string;
  reference: string;
  dateIso: string;
  storeName: string;
  fulfillmentLabel: string;
  amount: number;
  status: OrderStatus;
  /** Paid orders only have a receipt. Omitted = not paid. */
  isPaid?: boolean;
  /** Already reviewed by the customer. Omitted = not yet. */
  hasReview?: boolean;
}

/**
 * The richer record behind Page S (confirmation + live tracking) — additive
 * to `ActiveOrder` (Profile's own summary card), not a replacement: the two
 * views need different shapes (a one-line summary vs. full line items,
 * payment, QR token, PIN), and nothing here changes `ActiveOrder`'s
 * existing consumers.
 */
export interface FullOrderLine {
  id: string;
  name: string;
  packagingLabel: string;
  quantity: number;
  unitPrice: number;
  image: Media;
  accrocheLabel?: string;
  /** False when the shop marked it missing: shown, but not handed over nor charged. Omitted = available. */
  isAvailable?: boolean;
}

/** The lines the customer actually pays for — a missing item is never charged. */
export function chargedLines<T extends Pick<FullOrderLine, "isAvailable">>(lines: T[]): T[] {
  return lines.filter((line) => line.isAvailable !== false);
}

export type OrderCancelledBy = "CUSTOMER" | "MERCHANT" | "SYSTEM";
export type OrderRefusalReason = "PRODUITS_MANQUANTS" | "RUPTURE_STOCK" | "BOUTIQUE_FERMEE";

const REFUSAL_LABELS: Record<OrderRefusalReason, string> = {
  PRODUITS_MANQUANTS: "des produits manquaient",
  RUPTURE_STOCK: "un produit est en rupture de stock",
  BOUTIQUE_FERMEE: "la boutique est fermée",
};

/** Why a CANCELLED order was cancelled, in the customer's words — the tracking page's only explanation. */
export function describeCancellation(order: Pick<FullOrder, "cancelledBy" | "refusalReason" | "acceptanceExpired"> & { payment?: FullOrder["payment"] }): string {
  // Card payment never completed (page expired, abandoned or declined).
  if (order.cancelledBy === "SYSTEM" && order.payment?.status === "FAILED") {
    return "Le paiement par carte n'a pas été finalisé à temps : la commande a été annulée et les articles remis en rayon. Rien ne vous a été débité.";
  }
  if (order.cancelledBy === "SYSTEM" && order.acceptanceExpired) {
    return "L'épicerie n'a pas confirmé votre commande à temps : elle a été annulée et les articles remis en rayon. Rien ne vous a été facturé. Vous pouvez repasser commande chez cette épicerie ou une autre.";
  }
  switch (order.cancelledBy) {
    case "CUSTOMER":
      return "Vous avez annulé cette commande. Rien ne vous a été facturé.";
    case "SYSTEM":
      return "Cette commande n'a pas été retirée à temps : elle a été annulée automatiquement 24 h après la fin du créneau. Rien ne vous a été facturé.";
    default:
      return order.refusalReason
        ? `L'épicerie n'a pas pu préparer cette commande : ${REFUSAL_LABELS[order.refusalReason]}. Rien ne vous a été facturé.`
        : "L'épicerie n'a pas pu préparer cette commande. Rien ne vous a été facturé.";
  }
}

export interface FullOrderStore extends PickupStore {
  openUntilLabel: string;
  /** Precomputed rather than derived from raw opening hours (this store record doesn't carry them) — the fixture author decides, same spirit as `openUntilLabel`. */
  isOpenNow: boolean;
  consigneNote: string;
  mapCaption?: string;
}

export interface FullOrder {
  id: string;
  /** Owning demo user id ("1" | "2") — Page S treats a mismatch as `notFound()`, same spirit as every other per-user fixture in this app (`ACTIVE_ORDER`/`ADMIN_ACTIVE_ORDER`, `FAVORITE_PRODUCTS`, ...). */
  ownerUserId: string;
  reference: string;
  status: OrderStatus;
  createdAtIso: string;
  lastUpdatedIso: string;
  isExpress: boolean;
  store: FullOrderStore;
  pickupWindow: { startIso: string; endIso: string };
  lines: FullOrderLine[];
  vatRatePercent: number;
  /**
   * `status`/amounts: card payments (authorized at checkout, captured at
   * pickup for the items handed over). Optional — absent means "NONE".
   */
  payment: { method: "online" | "onsite"; cardLast4?: string; isPaid: boolean; status?: PaymentStatusDto; authorizedAmount?: number | null; capturedAmount?: number | null };
  qrToken: string;
  pin: string;
  preparerFirstName?: string;
  /** The shop hasn't accepted it yet: the customer can still cancel. */
  canCancel?: boolean;
  /** Set while the shop hasn't accepted the order: past it, the order is cancelled. Absent once accepted. */
  acceptanceDeadlineIso?: string;
  /** When the shop accepted it. */
  acceptedAtIso?: string;
  /** Cancelled because the shop didn't accept it in time. */
  acceptanceExpired?: boolean;
  cancelledBy?: OrderCancelledBy;
  refusalReason?: OrderRefusalReason;
}

export interface OrderStatusHeroConfig {
  icon: IconName;
  tone: OrderStatusConfig["tone"];
  title: string;
  description: (storeName: string) => string;
}

/** Only PREPARING is maquetted (S1) — the other 3 derive from this same table/vocabulary rather than being invented ad hoc (flagged in the compte-rendu). */
export const ORDER_STATUS_HERO_CONFIG: Record<OrderStatus, OrderStatusHeroConfig> = {
  AWAITING_PAYMENT: {
    icon: "credit-card",
    tone: "warning",
    title: "Paiement en attente",
    description: (storeName) =>
      `Votre commande chez ${storeName} sera transmise à l'épicerie dès que le paiement par carte sera confirmé. Vos articles sont réservés en attendant.`,
  },
  PREPARING: {
    icon: "check-circle",
    tone: "warning",
    title: "Commande validée ! Votre panier est en cours de préparation",
    description: (storeName) =>
      `Merci pour votre commande chez ${storeName}. Vous recevrez une notification e-mail dès que votre sac sera scellé au comptoir.`,
  },
  READY: {
    icon: "bell",
    tone: "info",
    title: "Votre commande est prête à être retirée !",
    description: (storeName) => `Votre panier vous attend au comptoir de ${storeName}. Présentez votre QR code pour le récupérer.`,
  },
  COMPLETED: {
    icon: "check-circle",
    tone: "success",
    title: "Commande retirée, merci !",
    description: (storeName) => `Votre commande a bien été retirée chez ${storeName}. À très bientôt !`,
  },
  CANCELLED: {
    icon: "close",
    tone: "danger",
    title: "Commande annulée",
    description: (storeName) => `Cette commande chez ${storeName} a été annulée.`,
  },
};

/** Placed (and paid, by card), but the shop hasn't accepted it yet. */
export function isAwaitingAcceptance(order: Pick<FullOrder, "status" | "acceptanceDeadlineIso">): boolean {
  return order.status === "PREPARING" && Boolean(order.acceptanceDeadlineIso);
}

const AWAITING_ACCEPTANCE_HERO: OrderStatusHeroConfig = {
  icon: "clock",
  tone: "warning",
  title: "Commande envoyée ! En attente de confirmation",
  description: (storeName) => `${storeName} doit confirmer votre commande. Vous serez prévenu dès qu'elle est acceptée.`,
};

/** The hero's content: the status table, with the "waiting for the shop" stage in front of PREPARING. */
export function getOrderStatusHero(order: Pick<FullOrder, "status" | "acceptanceDeadlineIso">): OrderStatusHeroConfig {
  return isAwaitingAcceptance(order) ? AWAITING_ACCEPTANCE_HERO : ORDER_STATUS_HERO_CONFIG[order.status];
}

export type TrackingStepStatus = "done" | "current" | "upcoming";

export interface TrackingStep {
  id: string;
  title: string;
  description: string;
  timeLabel?: string;
  status: TrackingStepStatus;
}

const TRACKING_STAGE_INDEX: Record<Exclude<OrderStatus, "CANCELLED">, number> = { AWAITING_PAYMENT: 0, PREPARING: 1, READY: 2, COMPLETED: 3 };

/** Card payment state, in the customer's words (null for an on-site payment). */
export function describeCardPayment(payment: FullOrder["payment"]): { title: string; detail: string; tone: OrderStatusConfig["tone"] } | null {
  if (payment.method !== "online") return null;
  switch (payment.status) {
    case "PENDING":
      return { title: "Paiement en attente", detail: "Finalisez le paiement par carte pour transmettre la commande.", tone: "warning" };
    case "AUTHORIZED":
      return { title: "Carte autorisée", detail: "Débitée au retrait du montant réel (articles remis uniquement).", tone: "info" };
    case "CAPTURED":
      return { title: "Payé par carte", detail: "Montant débité au retrait pour les articles remis.", tone: "success" };
    case "FAILED":
      return { title: "Paiement non abouti", detail: "Rien n'a été débité.", tone: "danger" };
    case "CANCELLED":
      return { title: "Autorisation levée", detail: "Rien n'a été débité sur votre carte.", tone: "info" };
    default:
      return null;
  }
}

/** Pure, tested — the 4 steps and their statuses derive entirely from `order.status`/`order.preparerFirstName`, never from component state. */
export function getTrackingSteps(order: FullOrder): TrackingStep[] {
  const awaiting = isAwaitingAcceptance(order);
  const current = order.status === "CANCELLED" || awaiting ? 0 : TRACKING_STAGE_INDEX[order.status];
  const preparerLabel = order.preparerFirstName ? `${order.preparerFirstName} de l'épicerie` : "l'épicier";

  const statusFor = (stepIndex: number): TrackingStepStatus => {
    if (stepIndex < current) return "done";
    if (stepIndex === current) return "current";
    return "upcoming";
  };

  return [
    order.status === "AWAITING_PAYMENT"
      ? {
          id: "transmitted",
          title: "En attente du paiement par carte",
          description: "La commande sera transmise à l'épicerie dès la confirmation du paiement.",
          timeLabel: formatTime(order.createdAtIso),
          status: statusFor(0),
        }
      : awaiting
        ? {
            id: "transmitted",
            title: "En attente de confirmation de l'épicerie",
            description: `L'épicerie a jusqu'à ${formatTime(order.acceptanceDeadlineIso as string)} pour accepter votre commande. Sans réponse, elle est annulée et rien ne vous est facturé.`,
            timeLabel: formatTime(order.createdAtIso),
            status: statusFor(0),
          }
        : {
            id: "transmitted",
            title: order.acceptedAtIso ? "Commande acceptée par l'épicerie" : "Commande transmise & validée",
            description: "Le bon de préparation a été transmis à l'épicerie.",
            timeLabel: formatTime(order.acceptedAtIso ?? order.createdAtIso),
            status: statusFor(0),
          },
    {
      id: "preparing",
      title: `En cours de préparation par ${preparerLabel}`,
      description: "Votre commande est assemblée avec soin, rayon par rayon.",
      status: statusFor(1),
    },
    {
      id: "ready",
      title: "Prêt pour retrait au comptoir",
      description: "Votre commande vous attend au comptoir de l'épicerie.",
      timeLabel: `Attendu ${formatTime(order.pickupWindow.startIso)}`,
      status: statusFor(2),
    },
    {
      id: "handed-over",
      title: "Remis en main propre",
      description: "Validation finale par scan ou code PIN au comptoir.",
      status: statusFor(3),
    },
  ];
}

export const TRACKING_POLL_INTERVAL_MS = 20_000;

/** How long before the pickup window closes the automatic reminder goes out — the server's own rule. */
export const REMINDER_LEAD_MINUTES = PICKUP_REMINDER_LEAD_MINUTES;

/**
 * When apps/worker reminds the customer (in-app, and by e-mail unless they
 * turned "commande prête" e-mails off): this long before the pickup window
 * closes, for an order that is ready by then. Returns `null` once the
 * order is no longer open or the moment has passed.
 */
export function getAutomaticReminderTime(order: FullOrder, now: Date): Date | null {
  if (order.status !== "PREPARING" && order.status !== "READY") return null;
  const reminderAt = new Date(new Date(order.pickupWindow.endIso).getTime() - REMINDER_LEAD_MINUTES * 60_000);
  return reminderAt > now ? reminderAt : null;
}
