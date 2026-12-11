import { describe, expect, it } from "vitest";

import type { FullOrder } from "@/src/domain/orders";

import { buildReceiptPdf, code39Bars, type ReceiptContent, receiptContentFromOrder } from "./receipt-pdf";

const CONTENT: ReceiptContent = {
  orderReference: "CMD-9021AB",
  store: { name: "Épicerie Partenaire LoirIvoire", addressLine: "14 Rue Gambetta, Saint-Étienne • 04 77 32 18 90" },
  metaLine: "14/02/2026 • 17:32 • 3 articles",
  customerName: "Aïssatou Diallo",
  pickupModeLabel: "Click & Collect Direct",
  isHandedOver: true,
  lines: [
    { quantity: 2, name: "Bananes Plantain (2 kg)", amountLabel: "9,60 €" },
    { quantity: 1, name: "Gombo frais (500 g)", amountLabel: null },
  ],
  subtotalHtLabel: "Sous-total HT (2 articles)",
  subtotalHtAmount: "9,10 €",
  vatLabel: "TVA (5,5 %)",
  vatAmount: "0,50 €",
  totalLabel: "9,60 €",
};

const ORDER: FullOrder = {
  id: "o1",
  ownerUserId: "",
  reference: "CMD-ABC123",
  status: "COMPLETED",
  createdAtIso: "2026-12-02T16:32:00Z",
  lastUpdatedIso: "2026-12-02T16:32:00Z",
  isExpress: false,
  store: { slug: "loirivoire", name: "Loirivoire", street: "14 Rue Gambetta", city: "Saint-Étienne", phone: "04 77 32 18 90", coordinates: null, openUntilLabel: "", isOpenNow: false, consigneNote: "" },
  pickupWindow: { startIso: "2026-12-02T17:00:00Z", endIso: "2026-12-02T18:00:00Z" },
  lines: [
    { id: "l1", name: "Bananes Plantain", packagingLabel: "2 kg", quantity: 2, unitPrice: 4.8, image: { alt: "" } },
    { id: "l2", name: "Gombo frais", packagingLabel: "500 g", quantity: 1, unitPrice: 3.5, image: { alt: "" }, isAvailable: false },
    { id: "l3", name: "Miel d'acacia", packagingLabel: "", quantity: 1, unitPrice: 9.8, image: { alt: "" } },
  ],
  vatRatePercent: 5.5,
  payment: { method: "onsite", isPaid: true },
  qrToken: "",
  pin: "",
};

describe("buildReceiptPdf", () => {
  const pdf = buildReceiptPdf(CONTENT);
  const text = pdf.toString("latin1");

  it("starts with the PDF header and ends with %%EOF", () => {
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.endsWith("%%EOF")).toBe(true);
  });

  it("embeds the reference, the totals and the thank-you note in the content stream", () => {
    expect(text).toContain("#CMD-9021AB");
    expect(text).toContain("TOTAL R\xc9GL\xc9");
    expect(text).toContain("9,60");
    expect(text).toContain("TVA \\(5,5 %\\)");
    expect(text).toContain("Merci pour votre confiance, A\xefssatou !");
  });

  it("encodes accents and the euro sign in WinAnsi (one byte each), with WinAnsi fonts", () => {
    expect(text).toContain("RE\xc7U DE PAIEMENT");
    expect(text).toContain("9,60 \x80");
    expect(text).toContain("/Encoding /WinAnsiEncoding");
  });

  it("stamps « PAYÉ & REMIS » only once the order was handed over", () => {
    expect(text).toContain("PAY\xc9 & REMIS");
    const notCollected = buildReceiptPdf({ ...CONTENT, isHandedOver: false }).toString("latin1");
    expect(notCollected).not.toContain("REMIS");
    expect(notCollected).toContain("(PAY\xc9)");
  });

  it("marks a missing item instead of charging it", () => {
    expect(text).toContain("Non remis");
  });

  it("escapes PDF-reserved characters so a store name can't break the stream", () => {
    const withParens = buildReceiptPdf({ ...CONTENT, store: { ...CONTENT.store, name: "Épicerie (Centre)" } }).toString("latin1");
    expect(withParens).toContain("\\(Centre\\)");
  });

  it("writes one xref entry per object plus the free-list head, at the real byte offsets", () => {
    const xrefSection = text.split("xref\n")[1].split("trailer")[0];
    const lines = xrefSection.trim().split("\n");
    expect(lines[0]).toBe("0 9"); // 8 objects + the free-list head
    const entries = lines.slice(2);
    expect(entries).toHaveLength(8);
    entries.forEach((entry, index) => {
      const offset = Number(entry.slice(0, 10));
      expect(text.slice(offset, offset + `${index + 1} 0 obj`.length)).toBe(`${index + 1} 0 obj`);
    });
  });

  it("grows the page with the number of lines", () => {
    const height = (pdf: Buffer) => Number(/MediaBox \[0 0 440 ([\d.]+)\]/.exec(pdf.toString("latin1"))?.[1]);
    const longer = buildReceiptPdf({ ...CONTENT, lines: [...CONTENT.lines, ...CONTENT.lines] });
    expect(height(longer) - height(pdf)).toBe(60);
  });
});

describe("code39Bars", () => {
  it("encodes *PAYLOAD* with 5 bars per character", () => {
    const result = code39Bars("CMD-1");
    expect(result?.bars).toHaveLength(7 * 5);
  });

  it("gives each character 3 wide elements out of 9 (Code 39's own check)", () => {
    // A character is 6 narrow (1) + 3 wide (2.5) = 13.5 modules, plus 1-module gaps.
    expect(code39Bars("A")?.totalWidth).toBe(3 * 13.5 + 2);
  });

  it("refuses characters Code 39 can't carry", () => {
    expect(code39Bars("cmd#1")).toBeNull();
    expect(code39Bars("cmd-1")).not.toBeNull();
  });
});

describe("receiptContentFromOrder", () => {
  const content = receiptContentFromOrder(ORDER, "Aïssatou Diallo");

  it("charges available lines only, and extracts the VAT at the order's rate", () => {
    // 9,60 + 9,80 = 19,40 TTC; VAT 5,5 % inside = 1,01; HT = 18,39.
    expect(content.totalLabel).toBe("19,40 €");
    expect(content.vatAmount).toBe("1,01 €");
    expect(content.subtotalHtAmount).toBe("18,39 €");
    expect(content.vatLabel).toBe("TVA (5,5 %)");
    expect(content.subtotalHtLabel).toBe("Sous-total HT (3 articles)");
  });

  it("lists every line, a missing one without an amount", () => {
    expect(content.lines).toEqual([
      { quantity: 2, name: "Bananes Plantain (2 kg)", amountLabel: "9,60 €" },
      { quantity: 1, name: "Gombo frais (500 g)", amountLabel: null },
      { quantity: 1, name: "Miel d'acacia", amountLabel: "9,80 €" },
    ]);
  });

  it("dates it in Paris time and names the shop's address and phone", () => {
    expect(content.metaLine).toBe("02/12/2026 • 17:32 • 3 articles");
    expect(content.store.addressLine).toBe("14 Rue Gambetta, Saint-Étienne • 04 77 32 18 90");
  });

  it("is handed over only when paid and completed", () => {
    expect(content.isHandedOver).toBe(true);
    expect(receiptContentFromOrder({ ...ORDER, status: "READY" }, null).isHandedOver).toBe(false);
    expect(receiptContentFromOrder(ORDER, "  ").customerName).toBeNull();
  });
});
