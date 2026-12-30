import { readFileSync } from "node:fs";

import {
  CATALOG_AISLES,
  CATALOG_SUBCATEGORIES,
  CATALOG_SUBCATEGORY_ALIASES,
  normalizeCatalogSubcategory,
  updateAdminCatalogSheetSchema,
} from "@42markets/contracts";

import { nextSubcategory } from "../src/admin/admin-catalog-edit.service.js";
import { AdminCatalogImportService } from "../src/admin/admin-catalog-import.service.js";
import { readImportSubcategory } from "../src/admin/catalog-import-file.js";

describe("catalogue sub-aisles", () => {
  it("only lists aisles that exist, without two labels that would normalize alike", () => {
    const aisles = new Set(CATALOG_AISLES.map((aisle) => aisle.slug));
    for (const [slug, labels] of Object.entries(CATALOG_SUBCATEGORIES)) {
      expect(aisles).toContain(slug);
      for (const label of labels) expect(normalizeCatalogSubcategory(slug, label)).toBe(label);
    }
  });

  it.each([
    ["epices", "  epices   PURES ", "Épices pures"],
    ["epices", "melange d’épice", "Mélanges d'épices"],
    ["boissons", "Infusion", "Infusions et thés"],
    ["boissons", "infusions", "Infusions et thés"],
    ["feculents", "semoule de manioc", "Semoule de manioc"],
    ["feculents", "Semoules et couscous", "Semoules et couscous"],
    ["epices", "Piment", "Piments"],
  ])("maps %s / « %s » to « %s »", (slug, typed, label) => {
    expect(normalizeCatalogSubcategory(slug, typed)).toBe(label);
  });

  it("knows nothing outside the aisle's list", () => {
    expect(normalizeCatalogSubcategory("fruits", "Piments")).toBeNull();
    expect(normalizeCatalogSubcategory("epicerie-fine", "Miel")).toBeNull();
  });

  it("is spelled out identically in the migration", () => {
    const sql = readFileSync(new URL("../../../packages/db/prisma/migrations/20261230120000_catalog_subcategories/migration.sql", import.meta.url), "utf8");
    const rows = [...sql.matchAll(/^ {4}\('((?:[^']|'')+)', '((?:[^']|'')+)', '((?:[^']|'')+)'\)/gm)].map((match) => match.slice(1).map((cell) => cell!.replaceAll("''", "'")));
    const expected = [
      ...Object.entries(CATALOG_SUBCATEGORIES).flatMap(([slug, labels]) => labels.map((label) => [slug, label, label])),
      ...CATALOG_SUBCATEGORY_ALIASES.map((entry) => [entry.categorySlug, entry.alias, entry.label]),
    ];
    expect(rows).toEqual(expected);
  });
});

describe("import sub-aisle", () => {
  it("normalizes a known value and keeps an unknown one with a warning", () => {
    expect(readImportSubcategory("boissons", "infusion")).toEqual({ subcategory: "Infusions et thés", warning: null });
    expect(readImportSubcategory("boissons", null)).toEqual({ subcategory: null, warning: null });
    const unknown = readImportSubcategory("boissons", "Sirops");
    expect(unknown.subcategory).toBe("Sirops");
    expect(unknown.warning).toContain("Sirops");
  });

  it("reports the unknown value on the line without refusing it", async () => {
    const prisma = { client: { catalogProduct: { findFirst: async () => null, findUnique: async () => null } } };
    const service = new AdminCatalogImportService(prisma as never, {} as never);
    const file = Buffer.from("nom;categorie;sous_categorie;conditionnement\r\nSirop;boissons;Sirops;1 L\r\nThé;boissons;Infusion;100 g\r\n");
    const report = await service.import(file, { dryRun: true, images: {}, imageNames: [] }, "admin");
    expect(report.rows.map((row) => row.status)).toEqual(["created", "created"]);
    expect(report.rows[0]!.messages).toEqual([expect.stringContaining("Sirops")]);
    expect(report.rows[1]!.messages).toEqual([]);
  });
});

describe("sheet edit", () => {
  const sheet = { categorySlug: "boissons", subcategory: "Sirops" };

  it("keeps an off-list value while the aisle stays, and refuses another unknown one", () => {
    expect(nextSubcategory(sheet, "boissons", undefined)).toBe("Sirops");
    expect(nextSubcategory(sheet, "boissons", "Sirops")).toBe("Sirops");
    expect(nextSubcategory(sheet, "boissons", null)).toBeNull();
    expect(nextSubcategory(sheet, "boissons", "infusion")).toBe("Infusions et thés");
    expect(() => nextSubcategory(sheet, "boissons", "Jus")).toThrow("Sous-catégorie inconnue");
  });

  it("drops a value the new aisle doesn't have", () => {
    expect(nextSubcategory(sheet, "epices", undefined)).toBeNull();
    expect(() => nextSubcategory(sheet, "epices", "Sirops")).toThrow();
  });

  it("validates the request: something to change, empty brand → null", () => {
    expect(updateAdminCatalogSheetSchema.safeParse({}).success).toBe(false);
    expect(updateAdminCatalogSheetSchema.safeParse({ name: "a" }).success).toBe(false);
    expect(updateAdminCatalogSheetSchema.parse({ brand: "  " })).toEqual({ brand: null });
  });
});
