import { Injectable } from "@nestjs/common";

import { buildXlsx, XLSX_STYLE, type XlsxSheet, type XlsxValue } from "../common/xlsx.js";
import { PrismaService } from "../prisma/prisma.service.js";

/** Rows per sheet (most recent first): keeps the workbook, built in memory, to a reasonable size. */
export const EXPORT_MAX_ROWS = 20_000;
export const EXPORT_MAX_ORDER_LINES = 50_000;
/** Excel refuses longer cells. */
const MAX_CELL_LENGTH = 32_767;

interface Column<Row> {
  header: string;
  width: number;
  value: (row: Row) => string | number | boolean | Date | null | undefined;
}

const PARIS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** The Paris wall-clock time, carried in the UTC fields (what `buildXlsx` writes). */
export function toParisWallClock(date: Date): Date {
  const parts = Object.fromEntries(PARIS.formatToParts(date).map((part) => [part.type, Number(part.value)]));
  return new Date(Date.UTC(parts.year!, parts.month! - 1, parts.day, parts.hour, parts.minute, parts.second));
}

function cell(value: ReturnType<Column<unknown>["value"]>): XlsxValue {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return toParisWallClock(value);
  if (typeof value === "boolean") return value ? "oui" : "non";
  return typeof value === "string" ? value.slice(0, MAX_CELL_LENGTH) : value;
}

/** Only the listed columns reach the file, whatever else a row carries. */
export function toSheet<Row>(name: string, columns: Column<Row>[], rows: Row[]): XlsxSheet {
  return {
    name,
    freezeHeader: true,
    columns: columns.map((column) => ({ width: column.width })),
    rows: [columns.map((column) => ({ value: column.header, style: XLSX_STYLE.headerOptional })), ...rows.map((row) => columns.map((column) => cell(column.value(row))))],
  };
}

// The `select`s below are the first barrier: no hash, token, PIN or payment-provider id is ever read.
const SHOP_SELECT = {
  id: true, name: true, slug: true, status: true, street: true, postalCode: true, city: true, neighborhood: true, phone: true,
  rating: true, reviewCount: true, openedAt: true, ordersPausedAt: true, createdAt: true,
} as const;
const PRODUCT_SELECT = {
  id: true, name: true, packagingLabel: true, price: true, compareAtPrice: true, stockQuantity: true, stockUnit: true, isActive: true, sku: true, createdAt: true,
  shop: { select: { name: true } },
  category: { select: { label: true } },
  catalogProduct: { select: { reference: true } },
} as const;
const CATALOG_SELECT = {
  reference: true, gtin: true, name: true, brand: true, categorySlug: true, subcategory: true, packagingLabel: true, stockUnit: true,
  origin: true, description: true, imageUrl: true, createdAt: true,
} as const;
const USER_SELECT = { id: true, email: true, firstName: true, lastName: true, role: true, isActive: true, emailVerified: true, createdAt: true, deletedAt: true } as const;
const ORDER_SELECT = {
  reference: true, storeName: true, status: true, paymentMethod: true, paymentStatus: true, createdAt: true, pickupStartAt: true, pickupEndAt: true, cancelledAt: true,
  user: { select: { email: true } },
  items: { select: { quantity: true, unitPrice: true, isAvailable: true } },
} as const;
const LINE_SELECT = {
  name: true, packagingLabel: true, quantity: true, unitPrice: true, isAvailable: true,
  order: { select: { reference: true, storeName: true, createdAt: true } },
} as const;

const round2 = (value: number) => Math.round(value * 100) / 100;

/** "Exporter en Excel": the business tables, one sheet each, for the platform team. */
@Injectable()
export class AdminExportService {
  constructor(private readonly prisma: PrismaService) {}

  async workbook(): Promise<Buffer> {
    const db = this.prisma.client;
    const newest = { createdAt: "desc" } as const;
    // One row more than the cap tells a truncated sheet from a full one.
    const take = EXPORT_MAX_ROWS + 1;
    // One after the other: six large reads at once would starve the connection pool.
    const shops = await db.shop.findMany({ select: SHOP_SELECT, orderBy: newest, take });
    const products = await db.product.findMany({ select: PRODUCT_SELECT, orderBy: newest, take });
    const catalog = await db.catalogProduct.findMany({ select: CATALOG_SELECT, orderBy: newest, take });
    const users = await db.user.findMany({ select: USER_SELECT, orderBy: newest, take });
    const orders = await db.order.findMany({ select: ORDER_SELECT, orderBy: newest, take });
    const lines = await db.orderItem.findMany({ select: LINE_SELECT, orderBy: { order: newest }, take: EXPORT_MAX_ORDER_LINES + 1 });

    const truncated: string[] = [];
    const cap = <Row>(name: string, rows: Row[], max = EXPORT_MAX_ROWS) => {
      if (rows.length > max) truncated.push(`${name} : seules les ${max} lignes les plus récentes sont exportées.`);
      return rows.slice(0, max);
    };

    const sheets: XlsxSheet[] = [
      toSheet<(typeof shops)[number]>(
        "Épiceries",
        [
          { header: "id", width: 28, value: (s) => s.id },
          { header: "Nom", width: 32, value: (s) => s.name },
          { header: "Identifiant URL", width: 28, value: (s) => s.slug },
          { header: "Statut", width: 12, value: (s) => s.status },
          { header: "Adresse", width: 32, value: (s) => s.street },
          { header: "Code postal", width: 12, value: (s) => s.postalCode },
          { header: "Ville", width: 20, value: (s) => s.city },
          { header: "Quartier", width: 18, value: (s) => s.neighborhood },
          { header: "Téléphone", width: 16, value: (s) => s.phone },
          { header: "Note", width: 8, value: (s) => s.rating },
          { header: "Avis", width: 8, value: (s) => s.reviewCount },
          { header: "Ouverte le", width: 18, value: (s) => s.openedAt },
          { header: "En pause depuis", width: 18, value: (s) => s.ordersPausedAt },
          { header: "Créée le", width: 18, value: (s) => s.createdAt },
        ],
        cap("Épiceries", shops)
      ),
      toSheet<(typeof products)[number]>(
        "Produits",
        [
          { header: "id", width: 28, value: (p) => p.id },
          { header: "Épicerie", width: 30, value: (p) => p.shop.name },
          { header: "Rayon", width: 20, value: (p) => p.category.label },
          { header: "Nom", width: 36, value: (p) => p.name },
          { header: "Conditionnement", width: 18, value: (p) => p.packagingLabel },
          { header: "Prix (€)", width: 10, value: (p) => p.price },
          { header: "Prix barré (€)", width: 14, value: (p) => p.compareAtPrice },
          { header: "Stock", width: 8, value: (p) => p.stockQuantity },
          { header: "Unité", width: 10, value: (p) => p.stockUnit },
          { header: "Actif", width: 8, value: (p) => p.isActive },
          { header: "SKU", width: 16, value: (p) => p.sku },
          { header: "Référence catalogue", width: 20, value: (p) => p.catalogProduct?.reference },
          { header: "Créé le", width: 18, value: (p) => p.createdAt },
        ],
        cap("Produits", products)
      ),
      toSheet<(typeof catalog)[number]>(
        "Catalogue",
        [
          { header: "Référence", width: 16, value: (c) => c.reference },
          { header: "Code-barres", width: 16, value: (c) => c.gtin },
          { header: "Nom", width: 36, value: (c) => c.name },
          { header: "Marque", width: 20, value: (c) => c.brand },
          { header: "Catégorie", width: 18, value: (c) => c.categorySlug },
          { header: "Sous-catégorie", width: 22, value: (c) => c.subcategory },
          { header: "Conditionnement", width: 18, value: (c) => c.packagingLabel },
          { header: "Unité", width: 10, value: (c) => c.stockUnit },
          { header: "Origine", width: 16, value: (c) => c.origin },
          { header: "Description", width: 50, value: (c) => c.description },
          { header: "Photo", width: 40, value: (c) => c.imageUrl },
          { header: "Créée le", width: 18, value: (c) => c.createdAt },
        ],
        cap("Catalogue", catalog)
      ),
      toSheet<(typeof users)[number]>(
        "Utilisateurs",
        [
          { header: "id", width: 28, value: (u) => u.id },
          { header: "E-mail", width: 34, value: (u) => u.email },
          { header: "Prénom", width: 18, value: (u) => u.firstName },
          { header: "Nom", width: 18, value: (u) => u.lastName },
          { header: "Rôle", width: 12, value: (u) => u.role },
          { header: "Actif", width: 8, value: (u) => u.isActive },
          { header: "E-mail vérifié", width: 14, value: (u) => u.emailVerified },
          { header: "Inscrit le", width: 18, value: (u) => u.createdAt },
          { header: "Supprimé le", width: 18, value: (u) => u.deletedAt },
        ],
        cap("Utilisateurs", users)
      ),
      toSheet<(typeof orders)[number]>(
        "Commandes",
        [
          { header: "Référence", width: 18, value: (o) => o.reference },
          { header: "Épicerie", width: 30, value: (o) => o.storeName },
          { header: "E-mail client", width: 34, value: (o) => o.user.email },
          { header: "Statut", width: 18, value: (o) => o.status },
          { header: "Paiement", width: 10, value: (o) => o.paymentMethod },
          { header: "Statut paiement", width: 16, value: (o) => o.paymentStatus },
          { header: "Total commandé (€)", width: 18, value: (o) => round2(o.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)) },
          { header: "Total disponible (€)", width: 19, value: (o) => round2(o.items.reduce((sum, i) => sum + (i.isAvailable ? i.unitPrice * i.quantity : 0), 0)) },
          { header: "Passée le", width: 18, value: (o) => o.createdAt },
          { header: "Retrait à partir de", width: 19, value: (o) => o.pickupStartAt },
          { header: "Retrait jusqu'à", width: 18, value: (o) => o.pickupEndAt },
          { header: "Annulée le", width: 18, value: (o) => o.cancelledAt },
        ],
        cap("Commandes", orders)
      ),
      toSheet<(typeof lines)[number]>(
        "Lignes de commande",
        [
          { header: "Commande", width: 18, value: (l) => l.order.reference },
          { header: "Passée le", width: 18, value: (l) => l.order.createdAt },
          { header: "Épicerie", width: 30, value: (l) => l.order.storeName },
          { header: "Produit", width: 36, value: (l) => l.name },
          { header: "Conditionnement", width: 18, value: (l) => l.packagingLabel },
          { header: "Quantité", width: 10, value: (l) => l.quantity },
          { header: "Prix unitaire (€)", width: 16, value: (l) => l.unitPrice },
          { header: "Total (€)", width: 10, value: (l) => round2(l.unitPrice * l.quantity) },
          { header: "Disponible", width: 11, value: (l) => l.isAvailable },
        ],
        cap("Lignes de commande", lines, EXPORT_MAX_ORDER_LINES)
      ),
    ];
    if (truncated.length) sheets.push({ name: "À lire", columns: [{ width: 90 }], rows: truncated.map((note) => [note]) });
    return buildXlsx(sheets);
  }
}
