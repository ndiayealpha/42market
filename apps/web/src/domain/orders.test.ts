import { describe, expect, it } from "vitest";

import { describeCancellation, describeCardPayment, getAutomaticReminderTime, getTrackingSteps, REMINDER_LEAD_MINUTES, type FullOrder } from "@/src/domain/orders";

const BASE_ORDER: FullOrder = {
  id: "cmd-4289",
  ownerUserId: "1",
  reference: "#CMD-4289",
  status: "PREPARING",
  createdAtIso: "2026-11-10T14:32:00Z",
  lastUpdatedIso: "2026-11-10T14:40:00Z",
  isExpress: true,
  store: {
    slug: "loirivoire",
    name: "Épicerie LoirIvoire",
    street: "32 rue des docteurs Charcot",
    city: "42000 Saint-Étienne",
    phone: "04 77 32 19 80",
    coordinates: { latitude: 45.4397, longitude: 4.3872 },
    openUntilLabel: "Ouvert aujourd'hui jusqu'à 19h30",
    isOpenNow: true,
    consigneNote: "Consigne réfrigérée active",
  },
  pickupWindow: { startIso: "2026-11-10T15:00:00Z", endIso: "2026-11-10T16:00:00Z" },
  lines: [],
  vatRatePercent: 5.5,
  payment: { method: "online", cardLast4: "4242", isPaid: true },
  qrToken: "token",
  pin: "8492",
};

describe("getTrackingSteps", () => {
  it("marks exactly the step matching the order's status as current, earlier ones done, later ones upcoming", () => {
    const steps = getTrackingSteps(BASE_ORDER);
    expect(steps.map((s) => s.status)).toEqual(["done", "current", "upcoming", "upcoming"]);
  });

  it("advances as the order moves to ready, then completed", () => {
    expect(getTrackingSteps({ ...BASE_ORDER, status: "READY" }).map((s) => s.status)).toEqual(["done", "done", "current", "upcoming"]);
    expect(getTrackingSteps({ ...BASE_ORDER, status: "COMPLETED" }).map((s) => s.status)).toEqual(["done", "done", "done", "current"]);
  });

  it("names the preparer when provided, falls back to a generic label otherwise", () => {
    expect(getTrackingSteps({ ...BASE_ORDER, preparerFirstName: "Mamadou" })[1].title).toContain("Mamadou");
    expect(getTrackingSteps(BASE_ORDER)[1].title).toContain("l'épicier");
  });
});

describe("getAutomaticReminderTime", () => {
  it("schedules the reminder REMINDER_LEAD_MINUTES before the pickup window closes, for an active order", () => {
    const now = new Date("2026-11-10T14:40:00Z");
    const reminderAt = getAutomaticReminderTime(BASE_ORDER, now);
    expect(reminderAt?.toISOString()).toBe(new Date(new Date(BASE_ORDER.pickupWindow.endIso).getTime() - REMINDER_LEAD_MINUTES * 60_000).toISOString());
  });

  it("returns null once the reminder moment has already passed", () => {
    const now = new Date("2026-11-10T16:00:00Z");
    expect(getAutomaticReminderTime(BASE_ORDER, now)).toBeNull();
  });

  it("returns null for completed or cancelled orders — nothing left to remind about", () => {
    const now = new Date("2026-11-10T14:40:00Z");
    expect(getAutomaticReminderTime({ ...BASE_ORDER, status: "COMPLETED" }, now)).toBeNull();
    expect(getAutomaticReminderTime({ ...BASE_ORDER, status: "CANCELLED" }, now)).toBeNull();
  });

  it("still applies once the order is ready, right up until the reminder moment", () => {
    const now = new Date("2026-11-10T14:40:00Z");
    expect(getAutomaticReminderTime({ ...BASE_ORDER, status: "READY" }, now)).not.toBeNull();
  });
});

describe("card payment", () => {
  it("keeps the order at the first step while the card payment is pending", () => {
    const steps = getTrackingSteps({ ...BASE_ORDER, status: "AWAITING_PAYMENT" });
    expect(steps.map((step) => step.status)).toEqual(["current", "upcoming", "upcoming", "upcoming"]);
    expect(steps[0].title).toBe("En attente du paiement par carte");
  });

  it("describes each card payment state, nothing for on-site payment", () => {
    expect(describeCardPayment({ method: "onsite", isPaid: false })).toBeNull();
    expect(describeCardPayment({ method: "online", isPaid: false, status: "AUTHORIZED" })?.title).toBe("Carte autorisée");
    expect(describeCardPayment({ method: "online", isPaid: true, status: "CAPTURED" })?.title).toBe("Payé par carte");
    expect(describeCardPayment({ method: "online", isPaid: false, status: "FAILED" })?.tone).toBe("danger");
  });

  it("explains a cancellation caused by an unfinished card payment", () => {
    expect(describeCancellation({ cancelledBy: "SYSTEM", payment: { method: "online", isPaid: false, status: "FAILED" } })).toContain("paiement par carte n'a pas été finalisé");
    expect(describeCancellation({ cancelledBy: "SYSTEM", payment: { method: "online", isPaid: false, status: "CANCELLED" } })).toContain("24 h après la fin du créneau");
  });
});
