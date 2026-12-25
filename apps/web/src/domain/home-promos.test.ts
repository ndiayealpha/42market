import { HOME_PROMO_TEMPLATE_DEFINITIONS } from "@42markets/contracts";
import { describe, expect, it } from "vitest";

import { homePromoPosition, toHomePromoTile, toHomePromoTiles, toPromoSectionItem } from "./home-promos";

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

  it("keeps the whole tile a link when the button is off, and maps image, badge, eyebrow and colors", () => {
    const item = toHomePromoTile(
      "a",
      { ...deals, liveFigures: false, ctaEnabled: false, imageUrl: "/media/public/promos/x.png", imageAlt: "Mangues", eyebrow: "Jusqu'au 15 juin", colors: { bgFrom: "#112233" } },
      null
    );
    expect(item).toMatchObject({ href: deals.href, showCta: false });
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

  it("keeps the link when the button is off, and maps image, badge and colors", () => {
    const item = toPromoSectionItem(
      "a",
      { ...deals, liveFigures: false, ctaEnabled: false, imageUrl: "/media/public/promos/x.png", imageAlt: "Mangues", badgeIcon: "leaf", colors: { bgFrom: "#112233" } },
      null
    );
    expect(item.href).toBe(deals.href);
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

describe("toHomePromoTile — shop and product blocks", () => {
  const custom = { ...HOME_PROMO_TEMPLATE_DEFINITIONS.CUSTOM.defaults, title: "Fête des mangues", href: "/main/epiceries/dupont/produits/mangue", highlight: "-90 %", description: "Texte saisi", eyebrow: "Surtitre" };
  const product = { name: "Mangue", imageUrl: "/media/public/products/mangue.jpg", price: 2, compareAtPrice: 3, discountPercent: 33, shopName: "Chez Dupont", shopSlug: "dupont" };

  it("a product tile is always a link to the product, named after it, with the product's own prices", () => {
    const item = toHomePromoTile("a", { ...custom, ctaEnabled: false }, null, { kind: "PRODUCT", product });
    expect(item).toMatchObject({
      href: "/main/epiceries/dupont/produits/mangue",
      linkLabel: "Voir Mangue chez Chez Dupont",
      external: false,
      showCta: false,
      title: "Fête des mangues",
      target: { kind: "PRODUCT", name: "Mangue", shopName: "Chez Dupont", price: 2, compareAtPrice: 3 },
      media: { src: "/media/public/products/mangue.jpg", alt: "Mangue" },
    });
  });

  it("never carries a typed figure: no highlight, description or eyebrow, and a shape's value is the real discount", () => {
    const item = toHomePromoTile("a", { ...custom, design: "forme-sceau", shapeTop: "SAUVEZ", shapeValue: "-90%", shapeBottom: "Dès 17h" }, null, { kind: "PRODUCT", product });
    expect(item.highlight).toBeUndefined();
    expect(item.description).toBeUndefined();
    expect(item.eyebrow).toBeUndefined();
    expect(item.shape).toEqual({ top: "SAUVEZ", value: "-33%", bottom: "Dès 17h" });
  });

  it("prefers the block's own photo to the product's, and ignores live figures", () => {
    const item = toHomePromoTile("a", { ...deals, liveFigures: true, imageUrl: "/media/public/promos/x.png", imageAlt: "Mangues" }, { promoCount: 9, maxDiscountPercent: 70 }, { kind: "PRODUCT", product });
    expect(item.media).toEqual({ src: "/media/public/promos/x.png", alt: "Mangues" });
    expect(item.title).toBe(deals.title);
    expect(item.highlight).toBeUndefined();
  });

  it("a product with no crossed-out price shows its price alone", () => {
    const item = toHomePromoTile("a", custom, null, { kind: "PRODUCT", product: { ...product, compareAtPrice: null, discountPercent: null } });
    expect(item.target).toEqual({ kind: "PRODUCT", name: "Mangue", shopName: "Chez Dupont", price: 2, compareAtPrice: undefined });
    expect(item.shape?.value).toBeUndefined();
  });

  it("a shop tile is a link to the shop, with its name, city and photo", () => {
    const item = toHomePromoTile("a", { ...custom, href: "/main/epiceries/dupont" }, null, { kind: "SHOP", shop: { name: "Chez Dupont", slug: "dupont", imageUrl: "/media/public/shops/dupont.jpg", city: "Rennes" } });
    expect(item).toMatchObject({
      href: "/main/epiceries/dupont",
      linkLabel: "Voir l'épicerie Chez Dupont",
      external: false,
      target: { kind: "SHOP", name: "Chez Dupont", city: "Rennes" },
      media: { src: "/media/public/shops/dupont.jpg", alt: "Chez Dupont" },
      description: "Texte saisi",
    });
  });

  it("a campaign is a link with its button's label, and an https link is marked external", () => {
    expect(toHomePromoTile("a", { ...custom, href: "https://exemple.fr/offre", ctaLabel: "En profiter" }, null)).toMatchObject({ href: "https://exemple.fr/offre", linkLabel: "En profiter", external: true, showCta: true });
    expect(toHomePromoTile("a", { ...custom, href: "/main/recettes" }, null)).toMatchObject({ external: false });
    // The button is only a visual: without it the tile still leads to the campaign's link.
    expect(toHomePromoTile("a", { ...custom, ctaEnabled: false }, null)).toMatchObject({ href: custom.href, linkLabel: custom.ctaLabel, showCta: false });
  });

  it("maps the API's public promos, each with its own source", () => {
    const tiles = toHomePromoTiles(
      [
        { id: "campaign", template: "CUSTOM", kind: "LINK", content: { ...custom, href: "/main/recettes" } },
        { id: "shop", template: "CUSTOM", kind: "SHOP", content: { ...custom, href: "/main/epiceries/dupont" }, shop: { name: "Chez Dupont", slug: "dupont", imageUrl: null, city: null } },
        { id: "product", template: "CUSTOM", kind: "PRODUCT", content: custom, product },
      ],
      null
    );
    expect(tiles.map((tile) => [tile.id, tile.target?.kind ?? null, tile.linkLabel])).toEqual([
      ["campaign", null, custom.ctaLabel],
      ["shop", "SHOP", "Voir l'épicerie Chez Dupont"],
      ["product", "PRODUCT", "Voir Mangue chez Chez Dupont"],
    ]);
  });
});

describe("homePromoPosition", () => {
  it("rounds the place to 2 decimals", () => {
    expect(homePromoPosition({ latitude: 48.117266, longitude: -1.677793 })).toEqual({ lat: 48.12, lng: -1.68 });
    expect(homePromoPosition({ latitude: 45.4397, longitude: 4.3872 })).toEqual({ lat: 45.44, lng: 4.39 });
  });

  it("sends nothing for a place the API's bounds would refuse", () => {
    expect(homePromoPosition({ latitude: 14.6, longitude: -61.02 })).toBeNull();
    expect(homePromoPosition({ latitude: 48.1, longitude: 40 })).toBeNull();
  });
});
