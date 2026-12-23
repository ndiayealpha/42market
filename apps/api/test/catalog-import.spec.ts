import { CATALOG_AISLES, catalogCategorySlugSchema, importImageKey, isImageUrl, normalizeImportHeader, parseCsv, STANDARD_AISLES } from "@42markets/contracts";

import { readImportTable, zipUncompressedSize } from "../src/admin/catalog-import-file.js";
import { buildXlsx } from "../src/common/xlsx.js";
import { isPublicAddress } from "../src/storage/remote-image.js";

describe("parseCsv", () => {
  it("reads French Excel CSV: BOM, semicolons, CRLF, quotes", () => {
    const text = '﻿nom;description\r\n"Riz; parfumé";"Il dit ""bon"""\r\nAttiéké;"sur\ndeux lignes"\r\n\r\n';
    expect(parseCsv(text)).toEqual([
      ["nom", "description"],
      ["Riz; parfumé", 'Il dit "bon"'],
      ["Attiéké", "sur\ndeux lignes"],
    ]);
  });

  it("falls back to commas when the header uses them", () => {
    expect(parseCsv("nom,marque\nGombo,\n")).toEqual([
      ["nom", "marque"],
      ["Gombo", ""],
    ]);
  });

  it("keeps a last line without a newline", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("import helpers", () => {
  it("normalizes headers and image names", () => {
    expect(normalizeImportHeader(" Sous-Catégorie ")).toBe("sous_categorie");
    expect(normalizeImportHeader("﻿Nom")).toBe("nom");
    expect(importImageKey("photos/Attieke-500G.JPG")).toBe("attieke-500g.jpg");
    expect(isImageUrl("https://x.fr/a.jpg")).toBe(true);
    expect(isImageUrl("a.jpg")).toBe(false);
  });
});

describe("isPublicAddress (SSRF guard)", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "not-an-ip"])("refuses %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each(["1.1.1.1", "151.101.1.69", "2606:4700:4700::1111"])("accepts %s", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });
});

describe("readImportTable", () => {
  it("reads an .xlsx: text kept as typed, empty rows skipped, real row numbers", async () => {
    const workbook = buildXlsx([
      {
        name: "Produits",
        columns: [{ width: 10 }, { width: 10 }],
        rows: [["nom", "code_barres"], ["Attiéké", "0012345678905"], [], ["Riz; parfumé", ""]],
      },
    ]);
    expect(await readImportTable(workbook)).toEqual({
      kind: "xlsx",
      header: ["nom", "code_barres"],
      lines: [
        { line: 2, cells: ["Attiéké", "0012345678905"] },
        { line: 4, cells: ["Riz; parfumé", ""] },
      ],
    });
  });

  it("still reads CSV", async () => {
    expect(await readImportTable(Buffer.from("nom;origine\r\nFonio;Mali\r\n"))).toEqual({ kind: "csv", header: ["nom", "origine"], lines: [{ line: 2, cells: ["Fonio", "Mali"] }] });
  });

  it("refuses a zip that would inflate far beyond a template", async () => {
    const workbook = buildXlsx([{ name: "Produits", columns: [{ width: 10 }], rows: [["nom"]] }]);
    expect(zipUncompressedSize(workbook)).toBeGreaterThan(0);
    // Claim 100 MB for the first central-directory entry.
    const bomb = Buffer.from(workbook);
    const central = bomb.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    bomb.writeUInt32LE(100 * 1024 * 1024, central + 24);
    expect(await readImportTable(bomb)).toEqual({ error: expect.stringContaining("trop volumineux") });
  });
});

describe("catalog aisles", () => {
  it("files a sheet under exactly the catalog aisles, standard ones included", () => {
    expect(CATALOG_AISLES.map((aisle) => aisle.slug)).toEqual(catalogCategorySlugSchema.options);
    const standard = STANDARD_AISLES.filter((aisle) => aisle.variant !== "DEALS").map((aisle) => aisle.slug);
    expect(catalogCategorySlugSchema.options.slice(0, standard.length)).toEqual(standard);
  });
});
