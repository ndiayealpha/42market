import { ORDER_EXPIRY_GRACE_HOURS, PICKUP_REMINDER_LEAD_MINUTES } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import { buildFaqJsonLd } from "@/src/domain/faq";

import { buildFaqItems } from "./faq.mock";

const RULES = { pickupLeadMinutes: 37, expressReadyMinutes: 23, acceptanceMinutes: 41 };
const bySlug = (slug: string) => {
  const item = buildFaqItems(RULES).find((candidate) => candidate.slug === slug);
  if (!item) throw new Error(`no FAQ item ${slug}`);
  return item;
};

describe("buildFaqItems", () => {
  it("quotes the platform rules in force, never a typed delay", () => {
    const answer = bySlug("delai-de-retrait").answer;
    expect(answer).toContain("37 min");
    expect(answer).toContain("23 min");
    expect(answer).toContain("41 min");
    expect(buildFaqItems({ ...RULES, pickupLeadMinutes: 50 }).find((item) => item.slug === "delai-de-retrait")?.answer).toContain("50 min");
  });

  it("quotes the shared contract constants for the expiry and the reminder", () => {
    expect(bySlug("commande-non-retiree").answer).toContain(`${ORDER_EXPIRY_GRACE_HOURS} h`);
    expect(bySlug("retirer-ma-commande").answer).toContain(`${PICKUP_REMINDER_LEAD_MINUTES} min`);
  });

  it("states pickup-only: no home delivery, and no delivery fleet or pilot is claimed", () => {
    const text = buildFaqItems(RULES).map((item) => item.answer).join(" ");
    expect(bySlug("livraison-a-domicile").answer).toMatch(/^Non\./);
    expect(text).not.toMatch(/flotte|tests pilotes|Rungis|coopérative|Western Union|Ria\b|certifi/i);
  });

  it("has unique slugs and ids, and a stable order starting at 1", () => {
    const items = buildFaqItems(RULES);
    expect(new Set(items.map((item) => item.slug)).size).toBe(items.length);
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    expect(items.map((item) => item.order)).toEqual(items.map((_, index) => index + 1));
  });

  it("builds a FAQPage JSON-LD with one question per item", () => {
    const items = buildFaqItems(RULES);
    const json = JSON.parse(buildFaqJsonLd({ items, canonicalUrl: "/main/faq" }));
    expect(json.mainEntity).toHaveLength(items.length);
  });
});
