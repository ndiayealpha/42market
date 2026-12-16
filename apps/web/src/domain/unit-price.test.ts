import { describe, expect, it } from "vitest";

import { formatPackagingUnitPrice } from "./unit-price";

/** `formatPrice` uses a narrow no-break space before "€". */
const clean = (value: string | null) => value?.replace(/\s/g, " ") ?? null;

describe("formatPackagingUnitPrice", () => {
  it("derives a per-kg price from grams and kilos", () => {
    expect(clean(formatPackagingUnitPrice(2.9, "sachet 500g"))).toBe("5,80 €/kg");
    expect(clean(formatPackagingUnitPrice(1.8, "1 kg"))).toBe("1,80 €/kg");
    expect(clean(formatPackagingUnitPrice(12, "format éco 5 kg"))).toBe("2,40 €/kg");
  });

  it("derives a per-litre price from L, cl and ml", () => {
    expect(clean(formatPackagingUnitPrice(3.2, "bouteille 1L"))).toBe("3,20 €/L");
    expect(clean(formatPackagingUnitPrice(3.5, "75 cl"))).toBe("4,67 €/L");
    expect(clean(formatPackagingUnitPrice(2, "flacon 150ml"))).toBe("13,33 €/L");
  });

  it("derives a per-piece price from a lot or a single piece", () => {
    expect(clean(formatPackagingUnitPrice(4.5, "le lot de 2 pièces"))).toBe("2,25 €/pce");
    expect(clean(formatPackagingUnitPrice(3.6, "la pièce"))).toBe("3,60 €/pce");
    expect(clean(formatPackagingUnitPrice(4, "le kilo brut"))).toBe("4,00 €/kg");
  });

  it("gives nothing when the quantity isn't exact", () => {
    expect(formatPackagingUnitPrice(3, "le régime (approx. 1,2kg)")).toBeNull();
    expect(formatPackagingUnitPrice(3, "le filet")).toBeNull();
  });
});
