/**
 * Hand-built single-page PDF of the "Reçu de paiement" (Figma 243-10414) —
 * no new dependency (a real PDF library would need an explicit "propose
 * before installing", rule 11). Uses the PDF standard-14 fonts (Helvetica /
 * Courier stand in for DM Sans and the Figma's monospace: embedding the
 * brand fonts needs a font subsetter) with WinAnsi encoding, so accents and
 * "€" print correctly. Byte offsets for the xref table are computed from
 * the actual encoded objects, never hardcoded. Server-side only (route
 * handler) — a receipt must never be generated client-side (rule 12).
 */

import { computeLineTotal, computeVatAmount } from "@/src/domain/cart";
import { chargedLines, type FullOrder } from "@/src/domain/orders";
import { formatPrice } from "@/src/lib/format";
import { APP_TIME_ZONE } from "@/src/lib/paris-time";

export interface ReceiptLine {
  quantity: number;
  name: string;
  /** "4,80 €" — null for an item the shop marked missing (handed over and charged: neither). */
  amountLabel: string | null;
}

export interface ReceiptContent {
  /** "CMD-8492AB" — also the barcode's payload. */
  orderReference: string;
  store: { name: string; addressLine: string };
  /** "02/12/2026 • 17:32 • 20 articles" */
  metaLine: string;
  /** Shown in the client band and the thank-you note; omitted when unknown. */
  customerName: string | null;
  pickupModeLabel: string;
  /** "PAYÉ & REMIS" only once the order was really collected — otherwise "PAYÉ". */
  isHandedOver: boolean;
  lines: ReceiptLine[];
  subtotalHtLabel: string;
  subtotalHtAmount: string;
  vatLabel: string;
  vatAmount: string;
  totalLabel: string;
}

const dateFormatter = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: APP_TIME_ZONE });
const timeFormatter = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: APP_TIME_ZONE });

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** The receipt's figures, all derived from the order itself: charged lines only, VAT extracted from the TTC total at the order's own rate. */
export function receiptContentFromOrder(order: FullOrder, customerName: string | null): ReceiptContent {
  const charged = chargedLines(order.lines);
  const total = charged.reduce((sum, line) => sum + computeLineTotal(line), 0);
  const vat = computeVatAmount(total, order.vatRatePercent);
  const units = charged.reduce((sum, line) => sum + line.quantity, 0);
  const createdAt = new Date(order.createdAtIso);
  const rate = String(order.vatRatePercent).replace(".", ",");
  const addressLine = [[order.store.street, order.store.city].filter(Boolean).join(", "), order.store.phone].filter(Boolean).join(" • ");

  return {
    orderReference: order.reference,
    store: { name: order.store.name, addressLine },
    metaLine: `${dateFormatter.format(createdAt)} • ${timeFormatter.format(createdAt)} • ${plural(units, "article")}`,
    customerName: customerName?.trim() || null,
    pickupModeLabel: order.isExpress ? "Click & Collect Express" : "Click & Collect Direct",
    isHandedOver: order.payment.isPaid && order.status === "COMPLETED",
    lines: order.lines.map((line) => ({
      quantity: line.quantity,
      name: `${line.name}${line.packagingLabel ? ` (${line.packagingLabel})` : ""}`,
      amountLabel: line.isAvailable === false ? null : formatPrice(computeLineTotal(line)),
    })),
    subtotalHtLabel: `Sous-total HT (${plural(units, "article")})`,
    subtotalHtAmount: formatPrice(Math.round((total - vat) * 100) / 100),
    vatLabel: `TVA (${rate} %)`,
    vatAmount: formatPrice(vat),
    totalLabel: formatPrice(total),
  };
}

// ── Text encoding & metrics ─────────────────────────────────────────────────

/** WinAnsi code points above Latin-1 that French copy uses; everything else outside Latin-1 becomes "?". */
const WIN_ANSI_EXTRA: Record<string, number> = {
  "€": 0x80,
  "‚": 0x82,
  "…": 0x85,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
  Œ: 0x8c,
  œ: 0x9c,
  " ": 0xa0, // fr-FR narrow no-break space (Intl currency / number output)
};

function toWinAnsi(text: string): string {
  let out = "";
  for (const char of text) {
    const code = char.codePointAt(0) ?? 63;
    const mapped = WIN_ANSI_EXTRA[char] ?? (code <= 0xff ? code : 63);
    out += String.fromCharCode(mapped);
  }
  return out;
}

function escapePdfText(text: string): string {
  return toWinAnsi(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

// Helvetica / Helvetica-Bold advance widths (AFM, 1/1000 em) for ASCII 32–126.
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667,
  667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500,
  556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722,
  722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556,
  611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
const EXTRA_WIDTHS: Record<string, number> = { "€": 556, "•": 350, "—": 1000, "–": 556, "’": 222, "…": 1000, "×": 584, "«": 556, "»": 556, " ": 278, " ": 278 };

type FontKey = "regular" | "bold" | "mono" | "monoBold";
const FONT_RESOURCE: Record<FontKey, string> = { regular: "F1", bold: "F2", mono: "F3", monoBold: "F4" };

function charWidth(char: string, font: FontKey): number {
  if (font === "mono" || font === "monoBold") return 600;
  const table = font === "bold" ? HELVETICA_BOLD : HELVETICA;
  const code = char.charCodeAt(0);
  if (code >= 32 && code <= 126) return table[code - 32];
  if (EXTRA_WIDTHS[char] !== undefined) return EXTRA_WIDTHS[char];
  // Accented Latin letters: the width of their base letter ("é" → "e").
  const base = char.normalize("NFD").charAt(0);
  const baseCode = base.charCodeAt(0);
  return baseCode >= 32 && baseCode <= 126 ? table[baseCode - 32] : 556;
}

function textWidth(text: string, font: FontKey, size: number, tracking = 0): number {
  const chars = [...text];
  return (chars.reduce((sum, char) => sum + charWidth(char, font), 0) * size) / 1000 + tracking * Math.max(0, chars.length - 1);
}

/** Cuts `text` with "…" so it fits `maxWidth`. */
function fitText(text: string, font: FontKey, size: number, maxWidth: number): string {
  if (textWidth(text, font, size) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && textWidth(`${cut}…`, font, size) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

// ── Code 39 barcode (the order reference, scannable) ────────────────────────

/** Code 39 patterns: 9 elements (bar, space, bar…), "1" = wide. Covers what an order reference uses (A–Z, 0–9, "-"). */
const CODE39: Record<string, string> = {
  "0": "000110100", "1": "100100001", "2": "001100001", "3": "101100000", "4": "000110001", "5": "100110000", "6": "001110000", "7": "000100101", "8": "100100100", "9": "001100100",
  A: "100001001", B: "001001001", C: "101001000", D: "000011001", E: "100011000", F: "001011000", G: "000001101", H: "100001100", I: "001001100", J: "000011100",
  K: "100000011", L: "001000011", M: "101000010", N: "000010011", O: "100010010", P: "001010010", Q: "000000111", R: "100000110", S: "001000110", T: "000010110",
  U: "110000001", V: "011000001", W: "111000000", X: "010010001", Y: "110010000", Z: "011010000", "-": "010000101", ".": "110000100", " ": "011000100", "*": "010010100",
};

/** Bars of `*PAYLOAD*` as [x, width] runs in module units (narrow = 1, wide = 2.5, 1-module gap between characters). */
export function code39Bars(payload: string): { bars: Array<[number, number]>; totalWidth: number } | null {
  const data = payload.toUpperCase();
  if (![...data].every((char) => CODE39[char] && char !== "*")) return null;
  const bars: Array<[number, number]> = [];
  let x = 0;
  [..."*" + data + "*"].forEach((char, index) => {
    if (index > 0) x += 1;
    [...CODE39[char]].forEach((element, elementIndex) => {
      const width = element === "1" ? 2.5 : 1;
      if (elementIndex % 2 === 0) bars.push([x, width]);
      x += width;
    });
  });
  return { bars, totalWidth: x };
}

// ── Drawing ─────────────────────────────────────────────────────────────────

const COLORS = {
  page: "#f2f0ef",
  paper: "#fffdf9",
  ink: "#39211f",
  text: "#2c2928",
  secondary: "#504443",
  muted: "#746866",
  faint: "#9a8f8c",
  band: "#fcf9f5",
  line: "#e9e0dc",
  lineSoft: "#f2ece8",
  dash: "#e1d4d2",
  cream: "#fff7d6",
  creamBorder: "#efe1a6",
  chip: "#faf2f1",
  chipBorder: "#efe3e0",
  success: "#2d4b2a",
  thanks: "#fff8de",
  thanksBorder: "#eee0b0",
} as const;

function rgb(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => (channel / 255).toFixed(3)).join(" ");
}

const n = (value: number) => Number(value.toFixed(2)).toString();

class Canvas {
  readonly ops: string[] = [];
  constructor(private readonly height: number) {}

  private y(top: number) {
    return this.height - top;
  }

  rect(x: number, top: number, w: number, h: number, fill: string, stroke?: string, radius = 0) {
    this.ops.push(`${rgb(fill)} rg`);
    if (stroke) this.ops.push(`${rgb(stroke)} RG 0.75 w`);
    this.ops.push(radius > 0 ? this.roundedPath(x, top, w, h, radius) : `${n(x)} ${n(this.y(top + h))} ${n(w)} ${n(h)} re`);
    this.ops.push(stroke ? "B" : "f");
  }

  private roundedPath(x: number, top: number, w: number, h: number, r: number): string {
    const k = 0.5523 * r;
    const left = x;
    const right = x + w;
    const bottom = this.y(top + h);
    const upper = this.y(top);
    return [
      `${n(left + r)} ${n(bottom)} m`,
      `${n(right - r)} ${n(bottom)} l`,
      `${n(right - r + k)} ${n(bottom)} ${n(right)} ${n(bottom + r - k)} ${n(right)} ${n(bottom + r)} c`,
      `${n(right)} ${n(upper - r)} l`,
      `${n(right)} ${n(upper - r + k)} ${n(right - r + k)} ${n(upper)} ${n(right - r)} ${n(upper)} c`,
      `${n(left + r)} ${n(upper)} l`,
      `${n(left + r - k)} ${n(upper)} ${n(left)} ${n(upper - r + k)} ${n(left)} ${n(upper - r)} c`,
      `${n(left)} ${n(bottom + r)} l`,
      `${n(left)} ${n(bottom + r - k)} ${n(left + r - k)} ${n(bottom)} ${n(left + r)} ${n(bottom)} c`,
      "h",
    ].join(" ");
  }

  circle(cx: number, cTop: number, r: number, fill: string) {
    this.rect(cx - r, cTop - r, 2 * r, 2 * r, fill, undefined, r);
  }

  line(x1: number, top: number, x2: number, color: string, width = 0.75, dash?: [number, number]) {
    this.ops.push(`${rgb(color)} RG ${n(width)} w ${dash ? `[${dash[0]} ${dash[1]}] 0 d` : "[] 0 d"} ${n(x1)} ${n(this.y(top))} m ${n(x2)} ${n(this.y(top))} l S [] 0 d`);
  }

  /** Zigzag edge of the paper ("serrated" top/bottom), teeth pointing outwards. */
  serrated(x: number, top: number, w: number, fill: string, pointingUp: boolean) {
    const tooth = 8;
    const depth = 5;
    const count = Math.round(w / tooth);
    const step = w / count;
    const base = pointingUp ? top + depth : top;
    const tip = pointingUp ? top : top + depth;
    const points = [`${n(x)} ${n(this.y(base))} m`];
    for (let index = 0; index < count; index += 1) {
      points.push(`${n(x + index * step + step / 2)} ${n(this.y(tip))} l`, `${n(x + (index + 1) * step)} ${n(this.y(base))} l`);
    }
    const far = pointingUp ? base + 1 : base - 1;
    points.push(`${n(x + w)} ${n(this.y(far))} l ${n(x)} ${n(this.y(far))} l h`);
    this.ops.push(`${rgb(fill)} rg ${points.join(" ")} f`);
  }

  text(content: string, x: number, baseline: number, font: FontKey, size: number, color: string, align: "left" | "center" | "right" = "left", tracking = 0) {
    const width = textWidth(content, font, size, tracking);
    const left = align === "left" ? x : align === "center" ? x - width / 2 : x - width;
    this.ops.push(`BT /${FONT_RESOURCE[font]} ${n(size)} Tf ${n(tracking)} Tc ${rgb(color)} rg ${n(left)} ${n(this.y(baseline))} Td (${escapePdfText(content)}) Tj ET`);
  }
}

const PAGE_WIDTH = 440;
const PAPER_X = 12;
const PAPER_W = 416;
const LEFT = 37;
const RIGHT = 403;
const CENTER = PAGE_WIDTH / 2;
const ROW_HEIGHT = 30;

/** Ticket perforation: dashed rule with a half-circle notch cut into each side. */
function perforation(canvas: Canvas, top: number) {
  canvas.line(30, top, 410, COLORS.dash, 1.5, [5, 4]);
  canvas.circle(PAPER_X, top, 10, COLORS.page);
  canvas.circle(PAPER_X + PAPER_W, top, 10, COLORS.page);
}

export function buildReceiptPdf(content: ReceiptContent): Buffer {
  const listTop = 384;
  const listBottom = listTop + content.lines.length * ROW_HEIGHT + 10;
  const totalsTop = listBottom + 32;
  const footerTop = totalsTop + 156;
  const paperBottom = footerTop + 155;
  const height = paperBottom + 24;
  const canvas = new Canvas(height);

  // Page + paper
  canvas.rect(0, 0, PAGE_WIDTH, height, COLORS.page);
  canvas.serrated(PAPER_X, 12, PAPER_W, COLORS.paper, true);
  canvas.rect(PAPER_X, 17, PAPER_W, paperBottom - 17 + 1, COLORS.paper);
  canvas.serrated(PAPER_X, paperBottom, PAPER_W, COLORS.paper, false);

  // Brand
  const wordmarkWidth = textWidth("markets", "bold", 24);
  const brandLeft = CENTER - (36 + 10 + wordmarkWidth) / 2;
  canvas.rect(brandLeft, 40, 36, 36, COLORS.ink, undefined, 6);
  canvas.text("42", brandLeft + 18, 63, "bold", 15, "#ffffff", "center");
  canvas.text("markets", brandLeft + 46, 66, "bold", 24, COLORS.ink);

  // Store
  canvas.text(fitText(content.store.name, "bold", 14, 366), CENTER, 101, "bold", 14, COLORS.ink, "center");
  if (content.store.addressLine) canvas.text(fitText(content.store.addressLine, "regular", 9.5, 366), CENTER, 120, "regular", 9.5, COLORS.secondary, "center");
  canvas.text("REÇU DE PAIEMENT", CENTER, 157, "bold", 15, COLORS.ink, "center", 2.4);

  // Paid stamp + order reference chip
  const stamp = content.isHandedOver ? "PAYÉ & REMIS" : "PAYÉ";
  const stampWidth = textWidth(stamp, "bold", 9.5, 0.6) + 40;
  const reference = `#${content.orderReference.replace(/^#/, "")}`;
  const chipWidth = textWidth(reference, "mono", 9.5) + 20;
  const badgesLeft = CENTER - (stampWidth + 10 + chipWidth) / 2;
  canvas.rect(badgesLeft, 177, stampWidth, 27, COLORS.cream, COLORS.creamBorder, 13.5);
  canvas.circle(badgesLeft + 15, 190.5, 3, COLORS.success);
  canvas.text(stamp, badgesLeft + 24, 194, "bold", 9.5, COLORS.ink, "left", 0.6);
  canvas.rect(badgesLeft + stampWidth + 10, 177, chipWidth, 27, COLORS.chip, COLORS.chipBorder, 4);
  canvas.text(reference, badgesLeft + stampWidth + 10 + chipWidth / 2, 194, "mono", 9.5, COLORS.secondary, "center");
  canvas.text(content.metaLine, CENTER, 226, "mono", 9, COLORS.muted, "center");

  perforation(canvas, 264);

  // Client & pickup band
  canvas.rect(PAPER_X, 279, PAPER_W, 67, COLORS.band);
  if (content.customerName) {
    canvas.text("CLIENT", LEFT, 306, "bold", 7.5, COLORS.faint, "left", 0.8);
    canvas.text(fitText(content.customerName, "bold", 14, 200), LEFT, 328, "bold", 14, COLORS.ink);
  }
  canvas.text("RETRAIT", RIGHT, 309, "bold", 7.5, COLORS.faint, "right", 0.8);
  const pickupWidth = textWidth(content.pickupModeLabel, "bold", 10.5);
  canvas.text(content.pickupModeLabel, RIGHT, 326, "bold", 10.5, COLORS.success, "right");
  canvas.rect(RIGHT - pickupWidth - 13, 318, 9, 8, COLORS.success, undefined, 1.5); // shopping bag
  canvas.line(PAPER_X + 25, 346, PAPER_X + PAPER_W - 25, COLORS.line);

  // Items
  canvas.text("QTÉ & ARTICLE", LEFT, 372, "bold", 7.5, COLORS.faint, "left", 0.8);
  canvas.text("MONTANT TTC", RIGHT, 372, "bold", 7.5, COLORS.faint, "right", 0.8);
  canvas.line(LEFT, listTop, RIGHT, COLORS.line);
  content.lines.forEach((line, index) => {
    const top = listTop + index * ROW_HEIGHT;
    const baseline = top + 19;
    const missing = line.amountLabel === null;
    const quantity = `${line.quantity}×`;
    const nameLeft = LEFT + Math.max(19, textWidth(quantity, "monoBold", 9.5) + 6);
    const amount = line.amountLabel ?? "Non remis";
    const amountWidth = textWidth(amount, missing ? "regular" : "monoBold", missing ? 9 : 10);
    canvas.text(quantity, LEFT, baseline, "monoBold", 9.5, missing ? COLORS.faint : COLORS.text);
    canvas.text(fitText(line.name, "regular", 10, RIGHT - amountWidth - 16 - nameLeft), nameLeft, baseline, "regular", 10, missing ? COLORS.faint : COLORS.text);
    if (missing) canvas.text(amount, RIGHT, baseline, "regular", 9, COLORS.faint, "right");
    else canvas.text(amount, RIGHT, baseline, "monoBold", 10, COLORS.text, "right");
    if (index < content.lines.length - 1) canvas.line(LEFT, top + ROW_HEIGHT, RIGHT, COLORS.lineSoft, 0.6);
  });

  perforation(canvas, listBottom + 17);

  // Totals
  canvas.text(content.subtotalHtLabel, LEFT, totalsTop + 29, "regular", 10, COLORS.secondary);
  canvas.text(content.subtotalHtAmount, RIGHT, totalsTop + 29, "mono", 10, COLORS.secondary, "right");
  canvas.text(content.vatLabel, LEFT, totalsTop + 51, "regular", 10, COLORS.secondary);
  canvas.text(content.vatAmount, RIGHT, totalsTop + 51, "mono", 10, COLORS.secondary, "right");
  canvas.rect(LEFT, totalsTop + 76, RIGHT - LEFT, 56, COLORS.ink, undefined, 6);
  canvas.text("TOTAL RÉGLÉ", LEFT + 16, totalsTop + 108, "bold", 11.5, "#ffffff", "left", 0.6);
  canvas.text(content.totalLabel, RIGHT - 16, totalsTop + 112, "bold", 22, COLORS.cream, "right");

  // Barcode of the order reference + caption
  const barcode = code39Bars(content.orderReference.replace(/^#/, ""));
  if (barcode) {
    const moduleWidth = Math.min(0.9, 200 / barcode.totalWidth);
    const left = CENTER - (barcode.totalWidth * moduleWidth) / 2;
    for (const [x, width] of barcode.bars) canvas.rect(left + x * moduleWidth, footerTop + 12, width * moduleWidth, 36, COLORS.text);
  }
  canvas.text(content.orderReference.replace(/^#/, ""), CENTER, footerTop + 61, "mono", 8.5, COLORS.muted, "center", 1.2);

  // Thank-you note
  canvas.rect(LEFT, footerTop + 79, RIGHT - LEFT, 56, COLORS.thanks, COLORS.thanksBorder, 6);
  const firstName = content.customerName?.split(/\s+/)[0];
  canvas.text(firstName ? `Merci pour votre confiance, ${firstName} !` : "Merci pour votre confiance !", CENTER, footerTop + 102, "bold", 10, COLORS.ink, "center");
  canvas.text("À très vite dans votre épicerie sur 42markets.fr", CENTER, footerTop + 120, "regular", 9.5, COLORS.secondary, "center");

  const stream = canvas.ops.join("\n");
  const font = (base: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${n(height)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents 8 0 R >>`,
    font("Helvetica"),
    font("Helvetica-Bold"),
    font("Courier"),
    font("Courier-Bold"),
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];

  // Every string here is one byte per char (WinAnsi), so lengths are byte offsets.
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = body.length;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    xref += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(body + xref + trailer, "latin1");
}
