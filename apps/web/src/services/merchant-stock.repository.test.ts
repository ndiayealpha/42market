import { afterEach, describe, expect, it, vi } from "vitest";

import type { MerchantStockItem } from "@/src/domain/merchant-stock";
import { merchantStockRepository, toStockItem, toStockPatch } from "./merchant-stock.repository";

const ITEM: MerchantStockItem = {
  id: "p1",
  slug: "mangue",
  name: "Mangue",
  image: { alt: "Mangue" },
  category: "Fruits",
  aisleSlug: "fruits",
  createdAtIso: "2026-11-01T09:00:00Z",
  packagingLabel: "la pièce",
  price: 4,
  isActive: true,
  stockQuantity: 10,
  stockUnit: "pièces",
  status: "active",
  tags: [],
  isPromo: false,
  isShortDated: false,
  isNew: false,
};

describe("toStockPatch", () => {
  it("applies a discount to the reference price, which becomes the crossed-out price", () => {
    expect(toStockPatch(ITEM, { isPromo: true, discountPercent: 50, compareAtPrice: ITEM.price })).toEqual({
      compareAtPrice: 4,
      priceCents: 200,
      promoStartsAtIso: null,
      promoEndsAtIso: null,
    });
  });

  it("keeps the existing reference price when a promo already runs", () => {
    const onPromo = { ...ITEM, price: 3, compareAtPrice: 4, isPromo: true };
    expect(toStockPatch(onPromo, { discountPercent: 25 })).toEqual({ compareAtPrice: 4, priceCents: 300 });
  });

  it("ends a promo by clearing the crossed-out price", () => {
    expect(toStockPatch(ITEM, { isPromo: false })).toEqual({ compareAtPrice: null });
  });

  it("sends a new photo, or removes it", () => {
    expect(toStockPatch(ITEM, { image: { src: "/media/public/shops/s/p.png", alt: "Mangue" } })).toEqual({ imageUrl: "/media/public/shops/s/p.png" });
    expect(toStockPatch(ITEM, { image: { alt: "Mangue" } })).toEqual({ imageUrl: null });
  });

  it("sets or clears the badge, the expiry and the promo window", () => {
    expect(toStockPatch(ITEM, { tag: "arrivage" })).toEqual({ tag: "arrivage" });
    expect(toStockPatch(ITEM, { tag: undefined })).toEqual({ tag: null });
    expect(toStockPatch(ITEM, { expirationDateIso: undefined, promoEndIso: undefined })).toEqual({ expiresAtIso: null, promoEndsAtIso: null });
  });

  it("sends the selling price as integer cents", () => {
    expect(toStockPatch(ITEM, { price: 19.99 })).toEqual({ priceCents: 1999 });
  });

  it("never sends derived fields", () => {
    expect(toStockPatch(ITEM, { status: "out-of-stock", isShortDated: true, isNew: true, isActive: false })).toEqual({ isActive: false });
  });
});

describe("toStockItem", () => {
  it("derives the badge and discount from the API's computed states", () => {
    const item = toStockItem({
      id: "p1",
      slug: "mangue",
      catalogProductId: null,
      reference: null,
      brand: null,
      gtin: null,
      name: "Mangue",
      imageUrl: null,
      galleryImageUrls: [],
      aisleSlug: "fruits",
      aisleLabel: "Fruits",
      origin: null,
      description: "",
      sku: null,
      packagingLabel: "la pièce",
      price: 3,
      priceCents: 300,
      compareAtPrice: 4,
      tag: "frais",
      isActive: true,
      stockQuantity: 2,
      stockUnit: "pièces",
      lowStockThreshold: 5,
      allocatedQuantity: 1,
      expiresAtIso: null,
      promoStartsAtIso: null,
      promoEndsAtIso: null,
      createdAtIso: "2026-11-01T09:00:00Z",
      status: "low-stock",
      isPromo: true,
      isShortDated: false,
      isNew: false,
    });
    expect(item).toMatchObject({ discountPercent: 25, badge: { label: "Stock bas", tone: "danger" }, tags: ["FRAIS"], allocatedQuantity: 1 });
    expect(item.catalog).toBeUndefined();
  });
});

describe("merchantStockRepository.getPage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks apps/api for one page of a chip, searched, and keeps the chips' counts", async () => {
    const counts = { actifs: 30, "stock-bas": 2, rupture: 1, promo: 0, "date-courte": 0, nouveautes: 4 };
    const summary = { productCount: 31, activeProductCount: 30, activeAisleCount: 4, stockValue: 120.5, restockCount: 3 };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: { items: [], nextCursor: 24, totalCount: 30, counts, summary } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const page = await merchantStockRepository.getPage({ filter: "actifs", search: " mangue ", cursor: 0 });
    expect(fetchMock).toHaveBeenCalledWith("/api/merchant/products?filtre=actifs&cursor=0&q=mangue", expect.objectContaining({ method: "GET" }));
    expect(page).toEqual({ items: [], nextCursor: 24, totalCount: 30, counts, summary });
  });

  it("passes the inventory filters (aisle, badge, sort) — the default sort stays implicit", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: { items: [], nextCursor: null, totalCount: 0, counts: {}, summary: {} } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await merchantStockRepository.getPage({ filter: "promo", rayon: "fruits", tag: "arrivage", sort: "urgence" });
    expect(fetchMock).toHaveBeenCalledWith("/api/merchant/products?filtre=promo&cursor=0&rayon=fruits&tag=arrivage&tri=urgence", expect.anything());
    await merchantStockRepository.getPage({ filter: "actifs", sort: "rayon" });
    expect(fetchMock).toHaveBeenLastCalledWith("/api/merchant/products?filtre=actifs&cursor=0", expect.anything());
  });
});
