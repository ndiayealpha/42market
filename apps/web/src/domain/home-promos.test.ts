import { HOME_PROMO_TEMPLATE_DEFINITIONS } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import { toHomePromoTile, toPromoSectionItem } from "./home-promos";

const deals = HOME_PROMO_TEMPLATE_DEFINITIONS.DEALS.defaults;

describe("toHomePromoTile", () => {
  it("shows real figures on a live 'bons plans' block only when promos run", () => {
    expect(toHomePromoTile("a", deals, { promoCount: 3, maxDiscountPercent: 40 })).toMatchObject({
      title: "Jusqu'à",
      highlight: "-40%",
      description: "3 produits en promotion dans vos épiceries",
    });
    expect(toHomePromoTile("a", deals, { promoCount: 0, maxDiscountPercent: 0 })).toMatchObject({ title: deals.title, highlight: undefined });
    expect(toHomePromoTile("a", deals, null).title).toBe(deals.title);
  });

  it("keeps the typed content when live figures are off", () => {
    const item = toHomePromoTile("a", { ...deals, liveFigures: false, highlight: "-20 %" }, { promoCount: 5, maxDiscountPercent: 50 });
    expect(item).toMatchObject({ title: deals.title, highlight: "-20 %" });
  });

  it("drops the link when the button is off, and maps image, badge, eyebrow and colors", () => {
    const item = toHomePromoTile(
      "a",
      { ...deals, liveFigures: false, ctaEnabled: false, imageUrl: "/media/public/promos/x.png", imageAlt: "Mangues", eyebrow: "Jusqu'au 15 juin", colors: { bgFrom: "#112233" } },
      null
    );
    expect(item.href).toBeUndefined();
    expect(item.media).toEqual({ src: "/media/public/promos/x.png", alt: "Mangues" });
    expect(item).toMatchObject({ badgeLabel: deals.badgeLabel, eyebrow: "Jusqu'au 15 juin" });
    expect(item.colors).toEqual({ bgFrom: "#112233" });
  });
});

describe("toPromoSectionItem", () => {
  it("shows real figures on a live 'bons plans' block only when promos run", () => {
    expect(toPromoSectionItem("a", deals, { promoCount: 3, maxDiscountPercent: 40 })).toMatchObject({
      title: "Jusqu'à",
      highlight: "-40%",
      description: "3 produits en promotion dans vos épiceries",
    });
    expect(toPromoSectionItem("a", deals, { promoCount: 0, maxDiscountPercent: 0 })).toMatchObject({ title: deals.title, highlight: undefined });
    expect(toPromoSectionItem("a", deals, null).title).toBe(deals.title);
  });

  it("keeps the typed content when live figures are off", () => {
    const item = toPromoSectionItem("a", { ...deals, liveFigures: false, highlight: "-20 %" }, { promoCount: 5, maxDiscountPercent: 50 });
    expect(item).toMatchObject({ title: deals.title, highlight: "-20 %" });
  });

  it("drops the link when the button is off, and maps image, badge and colors", () => {
    const item = toPromoSectionItem(
      "a",
      { ...deals, liveFigures: false, ctaEnabled: false, imageUrl: "/media/public/promos/x.png", imageAlt: "Mangues", badgeIcon: "leaf", colors: { bgFrom: "#112233" } },
      null
    );
    expect(item.href).toBeUndefined();
    expect(item.media).toEqual({ src: "/media/public/promos/x.png", alt: "Mangues" });
    expect(item.badge).toEqual({ label: deals.badgeLabel, icon: "leaf" });
    expect(item.colors).toEqual({ bgFrom: "#112233" });
  });
});

describe("toHomePromoTile — Figma banner models", () => {
  it("carries the model and its shape lines, and nothing for a classic tile", () => {
    const item = toHomePromoTile("a", { ...deals, design: "forme-coupon", shapeTop: "COUPON", shapeValue: "BISSAP20", shapeBottom: null }, null);
    expect(item.design).toBe("forme-coupon");
    expect(item.shape).toEqual({ top: "COUPON", value: "BISSAP20", bottom: undefined });
    expect(toHomePromoTile("a", deals, null).design).toBeUndefined();
  });
});
