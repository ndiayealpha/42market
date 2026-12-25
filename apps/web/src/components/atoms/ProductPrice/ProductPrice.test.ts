import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { discountOf, ProductPrice, type ProductPriceProps } from "./ProductPrice";

const html = (props: ProductPriceProps) => renderToStaticMarkup(createElement(ProductPrice, props));
/** Text as a reader gets it: tags dropped, non-breaking spaces made plain. */
const text = (markup: string) => markup.replace(/<[^>]+>/g, "").replace(/[  ]/g, " ");

describe("discountOf", () => {
  it("is the rounded percentage off, only for a crossed-out price above the price", () => {
    expect(discountOf(2, 3)).toBe(33);
    expect(discountOf(7.5, 10)).toBe(25);
    expect(discountOf(3, 3)).toBeNull();
    expect(discountOf(3, 2)).toBeNull();
    expect(discountOf(3, null)).toBeNull();
    expect(discountOf(3)).toBeNull();
    // A discount that rounds to nothing isn't announced.
    expect(discountOf(9.99, 10)).toBeNull();
  });
});

describe("ProductPrice", () => {
  it("shows the price alone when nothing is crossed out", () => {
    const markup = html({ price: 2.5 });
    expect(text(markup)).toBe("2,50 €");
    expect(markup).not.toContain("<s ");
    expect(markup).toContain("text-mk-brown");
  });

  it("shows the price, the crossed-out one (read as 'au lieu de') and the percentage off", () => {
    const markup = html({ price: 2, compareAtPrice: 3 });
    expect(text(markup)).toBe("2,00 €au lieu de 3,00 €-33%");
    expect(markup).toContain("<s ");
    expect(markup).toContain("text-mk-red");
  });

  it("drops the pill where the photo already carries the discount, but keeps the crossed-out price", () => {
    const markup = html({ price: 2, compareAtPrice: 3, badge: false });
    expect(text(markup)).toBe("2,00 €au lieu de 3,00 €");
  });

  it("ignores a compare-at price that is not above the price", () => {
    expect(text(html({ price: 3, compareAtPrice: 3 }))).toBe("3,00 €");
    expect(text(html({ price: 3, compareAtPrice: 2 }))).toBe("3,00 €");
  });

  it("prints the unit after the prices", () => {
    expect(text(html({ price: 4, suffix: "/ 500g" }))).toBe("4,00 €/ 500g");
  });

  it("takes a tile's own colors", () => {
    const markup = html({ price: 2, compareAtPrice: 3, colors: { price: "#111111", compareAt: "#222222", badgeBg: "#333333", badgeFg: "#ffffff" } });
    for (const color of ["#111111", "#222222", "#333333", "#ffffff"]) expect(markup).toContain(color);
    expect(markup).not.toContain("text-mk-red");
  });

  it("has a smaller size for the narrow cards", () => {
    expect(html({ price: 2, size: "sm" })).toContain("text-sm");
    expect(html({ price: 2 })).toContain("text-[15px]");
  });
});
