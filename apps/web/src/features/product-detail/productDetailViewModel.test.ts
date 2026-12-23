import { describe, expect, it } from "vitest";

import type { ProductDetail } from "@/src/domain/product-detail";

import {
  buildProductBreadcrumb,
  buildProductCharacteristicRows,
  buildProductDetailViewModel,
  buildProductFacts,
} from "./productDetailViewModel";

const BASE_PRODUCT: ProductDetail = {
  id: "riz-region-mediterraneenne",
  slug: "riz-region-mediterraneenne",
  name: "Riz - région méditerranéenne (4 kg)",
  storeSlug: "loirivoire",
  storeName: "LoirIvoire",
  aisleSlug: "feculents",
  aisleLabelShort: "Céréales & Féculents",
  aisleLabelLong: "CÉRÉALES & RIZ D'ÉPICERIE FINE",
  price: 12.35,
  compareAtPrice: 15.5,
  vatRatePercent: 5.5,
  packagingLabel: "Grand format sac 4 kg",
  unitBasis: { quantity: 4000, unit: "g" },
  stockCount: 12,
  stockCapPerOrder: 10,
  isBioCertified: true,
  bioCertificationCode: "FR-BIO-01",
  hasFreshnessGuarantee: true,
  rating: { average: 5, reviewCount: 18 },
  media: [{ kind: "photo", src: "/offer-riz-royal-lion.jpg", alt: "Riz" }],
  description: ["Un riz du bassin méditerranéen.", "Deuxième paragraphe."],
  characteristics: { variety: "Riz long grain" },
  allergens: {},
  storeDeliversToHome: false,
  pickupEtaLabel: "Prêt en 2h chez LoirIvoire",
  similar: [],
};

describe("buildProductFacts", () => {
  it("follows the Figma order origine → stock → Click & Collect when the shop entered an origin", () => {
    const facts = buildProductFacts({ ...BASE_PRODUCT, origin: "Italie" }, { pickupReadyLabel: "15–20 min" });
    expect(facts.map((fact) => [fact.title, fact.subtitle])).toEqual([
      ["Origine", "Italie"],
      ["En stock local", "12 unités dispo"],
      ["Click & Collect", "Prêt en 15–20 min chez LoirIvoire"],
    ]);
  });

  it("gives the origin slot to a real bio certification when there's no origin, falling back to a generic subtitle", () => {
    expect(buildProductFacts(BASE_PRODUCT)[0]).toMatchObject({ title: "Agriculture Biologique", subtitle: "FR-BIO-01" });
    expect(buildProductFacts({ ...BASE_PRODUCT, bioCertificationCode: undefined })[0].subtitle).toBe("Certifié bio");
  });

  it("shows only stock + pickup with neither origin nor bio, and the store-only pickup wording without platform rules", () => {
    const facts = buildProductFacts({ ...BASE_PRODUCT, isBioCertified: false });
    expect(facts.map((fact) => fact.title)).toEqual(["En stock local", "Click & Collect"]);
    expect(facts[1].subtitle).toBe("Prêt en 2h chez LoirIvoire");
  });

  it("keeps the low/out-of-stock wording and the singular unit", () => {
    const base = { ...BASE_PRODUCT, isBioCertified: false };
    expect(buildProductFacts({ ...base, stockCount: 2 })[0].title).toBe("Stock bas");
    expect(buildProductFacts({ ...base, stockCount: 0 })[0].title).toBe("Rupture de stock");
  });
});

describe("buildProductCharacteristicRows", () => {
  it("puts the shop's origin first, then the real characteristics", () => {
    expect(buildProductCharacteristicRows({ ...BASE_PRODUCT, origin: "Italie" })).toEqual([
      { label: "Origine", value: "Italie" },
      { label: "Variété", value: "Riz long grain" },
    ]);
    expect(buildProductCharacteristicRows(BASE_PRODUCT)).toEqual([{ label: "Variété", value: "Riz long grain" }]);
  });
});

describe("buildProductBreadcrumb", () => {
  it("builds Accueil / Épiceries / Boutique / Rayon court / Produit with no href on the current page", () => {
    const items = buildProductBreadcrumb(BASE_PRODUCT);
    expect(items.map((item) => item.label)).toEqual([
      "Accueil",
      "Épiceries",
      "LoirIvoire",
      "Céréales & Féculents",
      "Riz - région méditerranéenne (4 kg)",
    ]);
    expect(items[4].href).toBeUndefined();
  });
});

describe("buildProductDetailViewModel", () => {
  it("computes savings and a discount percent when there's a reference price", () => {
    const viewModel = buildProductDetailViewModel(BASE_PRODUCT);
    expect(viewModel.savings).toBeCloseTo(3.15, 2);
    expect(viewModel.discountPercent).toBe(20);
  });

  it("leaves savings/discount undefined with no reference price", () => {
    const viewModel = buildProductDetailViewModel({ ...BASE_PRODUCT, compareAtPrice: undefined });
    expect(viewModel.savings).toBeUndefined();
    expect(viewModel.discountPercent).toBeUndefined();
  });
});
