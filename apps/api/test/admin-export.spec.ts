import { inflateRawSync } from "node:zlib";

import readXlsxFile from "read-excel-file/node";

import { AdminExportService, toParisWallClock } from "../src/admin/admin-export.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";

const at = new Date("2026-07-01T10:30:00Z");
const secrets = { passwordHash: "SECRET-HASH", tokenHash: "SECRET-TOKEN", pin: "SECRET-PIN", qrToken: "SECRET-QR", stripeAccountId: "SECRET-STRIPE" };

function service() {
  const rows = {
    shop: [{ id: "s1", name: "Soleil", rating: 4.5, createdAt: at, ...secrets }],
    product: [{ id: "p1", name: "Mangue", price: 2.5, stockQuantity: 3, isActive: true, shop: { name: "Soleil" }, category: { label: "Fruits" }, catalogProduct: null, ...secrets }],
    catalogProduct: [{ reference: "42M-1", gtin: "0123456789012", name: "Mangue", subcategory: "Exotiques", ...secrets }],
    user: [{ id: "u1", email: "awa@example.fr", firstName: "=1+1", role: "CUSTOMER", isActive: true, emailVerified: false, createdAt: at, deletedAt: null, ...secrets }],
    order: [{ reference: "R1", user: { email: "awa@example.fr" }, items: [{ quantity: 2, unitPrice: 2.5, isAvailable: true }], createdAt: at, ...secrets }],
    orderItem: [{ name: "Mangue", quantity: 2, unitPrice: 2.5, isAvailable: false, order: { reference: "R1", storeName: "Soleil", createdAt: at }, ...secrets }],
  };
  const selects: unknown[] = [];
  const client = Object.fromEntries(
    Object.entries(rows).map(([model, data]) => [model, { findMany: async (args: { select: unknown }) => (selects.push(args.select), data) }])
  );
  return { exporter: new AdminExportService({ client } as unknown as PrismaService), selects };
}

describe("database export", () => {
  it("never selects nor writes a hash, token, PIN or provider id", async () => {
    const { exporter, selects } = service();
    const file = await exporter.workbook();
    expect(JSON.stringify(selects)).not.toMatch(/password|token|hash|pin"|stripe|secret|p256dh|endpoint/i);

    // Every XML part of the zip, inflated.
    let xml = "";
    for (let offset = 0; file.readUInt32LE(offset) === 0x04034b50; ) {
      const size = file.readUInt32LE(offset + 18);
      const start = offset + 30 + file.readUInt16LE(offset + 26);
      xml += inflateRawSync(file.subarray(start, start + size)).toString("utf8");
      offset = start + size;
    }
    expect(xml).toContain("awa@example.fr");
    expect(xml).not.toContain("SECRET");
  });

  it("writes one sheet per table, with numbers and dates as such", async () => {
    const sheets = await readXlsxFile(await service().exporter.workbook());
    expect(sheets.map((sheet) => sheet.sheet)).toEqual(["Épiceries", "Produits", "Catalogue", "Utilisateurs", "Commandes", "Lignes de commande"]);
    const value = (name: string, column: string) => {
      const [header, row] = sheets.find((sheet) => sheet.sheet === name)!.data;
      return row![header!.indexOf(column)];
    };
    expect(value("Produits", "Prix (€)")).toBe(2.5);
    expect(value("Produits", "Rayon")).toBe("Fruits");
    expect(value("Catalogue", "Code-barres")).toBe("0123456789012");
    expect(value("Commandes", "Total commandé (€)")).toBe(5);
    expect(value("Utilisateurs", "Prénom")).toBe("=1+1");
    expect(value("Utilisateurs", "Inscrit le")).toEqual(new Date("2026-07-01T12:30:00Z"));
  });

  it("uses the Paris wall-clock time, summer and winter", () => {
    expect(toParisWallClock(new Date("2026-01-15T23:30:00Z")).toISOString()).toBe("2026-01-16T00:30:00.000Z");
  });
});
