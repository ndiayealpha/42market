import { describe, expect, it } from "vitest";

import { formatDateTime, orderPill, shopPill, trendPercent } from "./admin-labels";

describe("orderPill", () => {
  const base = { status: "COMPLETED" as const, cancelledBy: null, paymentStatus: "CAPTURED" as const, paymentMethod: "ONLINE" as const, incident: null };
  it("shows the incident before the status", () => {
    expect(orderPill({ ...base, incident: "ITEMS_UNAVAILABLE" })).toEqual({ label: "Produits manquants", tone: "danger" });
  });
  it("tells card and counter payments apart once handed over", () => {
    expect(orderPill(base).label).toBe("Payée & remise");
    expect(orderPill({ ...base, paymentMethod: "ONSITE", paymentStatus: "NONE" }).label).toBe("Remise • payée sur place");
  });
  it("names a customer cancellation (not an incident)", () => {
    expect(orderPill({ ...base, status: "CANCELLED", cancelledBy: "CUSTOMER" })).toEqual({ label: "Annulée par le client", tone: "neutral" });
  });
});

describe("shopPill", () => {
  const base = { status: "ACTIVE" as const, isListed: true, ordersPaused: false, application: { id: "a", status: "APPROVED" as const } };
  it.each([
    [{ ...base, status: "PENDING" as const }, "En attente KYC"],
    [{ ...base, status: "SUSPENDED" as const }, "Suspendue"],
    [{ ...base, status: "SUSPENDED" as const, application: { id: "a", status: "REJECTED" as const } }, "Dossier refusé"],
    [{ ...base, isListed: false }, "Validée • pas encore ouverte"],
    [{ ...base, ordersPaused: true }, "En ligne • commandes en pause"],
    [base, "Active"],
  ])("%o → %s", (shop, label) => {
    expect(shopPill(shop).label).toBe(label);
  });
});

describe("trendPercent", () => {
  it("compares with the previous period", () => {
    expect(trendPercent(122, 100)).toBe("+22 %");
    expect(trendPercent(96, 100)).toBe("−4 %");
  });
  it("has nothing to say without a previous figure", () => {
    expect(trendPercent(50, 0)).toBeNull();
  });
});

describe("formatDateTime", () => {
  it("formats in Paris time", () => {
    expect(formatDateTime("2026-12-12T13:05:00Z")).toBe("12 déc. 2026, 14h05");
  });
});
