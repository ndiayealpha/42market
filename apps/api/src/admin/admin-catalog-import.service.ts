import {
  CATALOG_IMPORT_COLUMNS,
  CATALOG_IMPORT_LIMITS,
  type CatalogCategorySlug,
  catalogCategorySlugSchema,
  type CatalogImportFields,
  type CatalogImportReport,
  type CatalogImportRow,
  catalogSearchTextOf,
  importImageKey,
  isImageUrl,
  isValidGtin,
  normalizeCatalogSearchText,
  normalizeGtin,
  normalizeImportHeader,
  CATALOG_AISLES,
} from "@42markets/contracts";
import { Prisma } from "@42markets/db";
import { Injectable, Logger } from "@nestjs/common";
import { createId } from "@paralleldrive/cuid2";

import { AppError } from "../common/app-error.js";
import { buildXlsx, XLSX_STYLE, type XlsxCell } from "../common/xlsx.js";
import { newReference } from "../merchant/merchant-catalog.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { fetchRemoteImage, RemoteImageError } from "../storage/remote-image.js";
import { UploadsService } from "../storage/uploads.service.js";
import { readImportSubcategory, readImportTable } from "./catalog-import-file.js";

type Header = (typeof CATALOG_IMPORT_COLUMNS)[number]["header"];

/** A row once read and checked. */
interface SheetInput {
  line: number;
  name: string;
  brand: string | null;
  categorySlug: CatalogCategorySlug;
  subcategory: string | null;
  packagingLabel: string;
  stockUnit: string;
  gtin: string | null;
  origin: string | null;
  description: string;
  image: { kind: "file"; key: string; name: string } | { kind: "url"; url: string } | null;
}

/** Aisle slug or label ("Épicerie fine", "epicerie fine", "epicerie-fine") → slug. */
const CATEGORY_BY_TEXT = new Map<string, CatalogCategorySlug>(
  CATALOG_AISLES.filter((aisle) => catalogCategorySlugSchema.safeParse(aisle.slug).success).flatMap((aisle) => [
    [normalizeCatalogSearchText(aisle.slug).replace(/[\s-]+/g, "-"), aisle.slug as CatalogCategorySlug],
    [normalizeCatalogSearchText(aisle.label).replace(/[\s-]+/g, "-"), aisle.slug as CatalogCategorySlug],
  ])
);

/** Two downloads at once: polite to the supplier's server, bounded for ours. */
const DOWNLOAD_CONCURRENCY = 4;

const TEMPLATE_ROWS: Array<Record<Header, string>> = [
  {
    nom: "Gombo frais",
    marque: "",
    categorie: "legumes",
    sous_categorie: "",
    conditionnement: "barquette 250 g",
    unite_stock: "pièces",
    code_barres: "",
    origine: "Côte d'Ivoire",
    description: "Gombos verts et tendres, pour les sauces et les ragoûts.",
    image: "gombo-frais.jpg",
  },
  {
    nom: "Attiéké",
    marque: "",
    categorie: "feculents",
    sous_categorie: "Semoule de manioc",
    conditionnement: "sachet 500 g",
    unite_stock: "pièces",
    code_barres: "",
    origine: "Côte d'Ivoire",
    description: "Semoule de manioc fermentée, à réchauffer à la vapeur.",
    image: "attieke-500g.jpg",
  },
  {
    nom: "Fleurs d'hibiscus séchées (bissap)",
    marque: "",
    categorie: "boissons",
    sous_categorie: "Infusion",
    conditionnement: "sachet 200 g",
    unite_stock: "pièces",
    code_barres: "",
    origine: "Sénégal",
    description: "Pour préparer le jus de bissap, chaud ou glacé.",
    image: "https://www.exemple-fournisseur.fr/photos/bissap-200g.jpg",
  },
];

/** Column widths (characters) of the Excel template: wide enough to read each example at a glance. */
const TEMPLATE_WIDTHS: Record<Header, number> = {
  nom: 36,
  marque: 16,
  categorie: 16,
  sous_categorie: 22,
  conditionnement: 20,
  unite_stock: 13,
  code_barres: 17,
  origine: 16,
  description: 52,
  image: 50,
};

/** Rows of the Excel template's list (the first one is the header). */
const TEMPLATE_LIST_ROWS = CATALOG_IMPORT_LIMITS.maxRows + 1;

function csvCell(value: string): string {
  return /[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Bulk import of reference sheets into the global product base, from an
 * admin's CSV or Excel file. A dry run reads and checks every line and says what would
 * happen; the real run creates the new sheets one by one (a bad line never
 * blocks the others), reusing the merchant flow's duplicate rule: same
 * barcode, or same name + brand + packaging → the existing sheet is kept
 * (its missing photo filled in if the line brings one).
 */
@Injectable()
export class AdminCatalogImportService {
  private readonly logger = new Logger(AdminCatalogImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService
  ) {}

  private get db() {
    return this.prisma.client;
  }

  /** The template to fill in: `;`-separated with a BOM (Excel opens it as is), three example lines. */
  template(): string {
    const headers = CATALOG_IMPORT_COLUMNS.map((column) => column.header);
    const lines = [headers.join(";"), ...TEMPLATE_ROWS.map((row) => headers.map((header) => csvCell(row[header])).join(";"))];
    return `\uFEFF${lines.join("\r\n")}\r\n`;
  }

  /**
   * The same template as an Excel workbook, which a CSV can't be: readable
   * column widths, a frozen header (required columns in dark), a drop-down
   * on `categorie`, `code_barres` typed as text, and a help sheet. Filled
   * in, it is imported as is (sheet "Produits").
   */
  templateXlsx(): Buffer {
    const headers = CATALOG_IMPORT_COLUMNS.map((column) => column.header);
    const categoryColumn = String.fromCharCode(65 + headers.indexOf("categorie"));
    const help = (value: string, style: XlsxCell["style"] = XLSX_STYLE.wrap): XlsxCell => ({ value, style });
    return buildXlsx([
      {
        name: "Produits",
        freezeHeader: true,
        columns: headers.map((header) => ({ width: TEMPLATE_WIDTHS[header], style: header === "code_barres" ? XLSX_STYLE.text : undefined })),
        rows: [
          CATALOG_IMPORT_COLUMNS.map((column) => ({ value: column.header, style: column.required ? XLSX_STYLE.headerRequired : XLSX_STYLE.headerOptional })),
          ...TEMPLATE_ROWS.map((row) => headers.map((header) => row[header])),
        ],
        lists: [
          {
            range: `${categoryColumn}2:${categoryColumn}${TEMPLATE_LIST_ROWS}`,
            values: [...catalogCategorySlugSchema.options],
            error: `Rayon attendu : ${catalogCategorySlugSchema.options.join(", ")}.`,
          },
        ],
      },
      {
        name: "Aide",
        columns: [{ width: 18 }, { width: 13 }, { width: 90 }],
        rows: [
          [help("Colonne", XLSX_STYLE.headerOptional), help("Obligatoire", XLSX_STYLE.headerOptional), help("Contenu", XLSX_STYLE.headerOptional)],
          ...CATALOG_IMPORT_COLUMNS.map((column) => [help(column.header, XLSX_STYLE.bold), help(column.required ? "oui" : "non"), help(column.description)]),
          [],
          [help("Avant d'importer", XLSX_STYLE.bold)],
          [help(""), help(""), help("Remplacez les trois exemples de la feuille « Produits » (une ligne par produit, 1 000 lignes au maximum).")],
          [
            help(""),
            help(""),
            help("Enregistrez le classeur (.xlsx) puis importez-le tel quel dans 42markets : Admin > Catalogue > Importer des produits. Seule la feuille « Produits » est lue."),
          ],
          [
            help(""),
            help(""),
            help("Photos : écrivez dans « image » le nom du fichier photo (sélectionné avec ce fichier au moment de l'import) ou une adresse https. JPEG, PNG ou WebP, 5 Mo maximum."),
          ],
        ],
      },
    ]);
  }

  async import(file: Buffer | undefined, fields: CatalogImportFields, adminId: string): Promise<CatalogImportReport> {
    const report: CatalogImportReport = {
      dryRun: fields.dryRun,
      fileErrors: [],
      totals: { rows: 0, created: 0, existing: 0, imageAdded: 0, errors: 0, withImage: 0 },
      rows: [],
    };
    if (!file || file.length === 0) throw AppError.badRequest("FILE_REQUIRED", "Aucun fichier reçu.", [{ field: "file", message: "Fichier CSV ou Excel requis." }]);
    if (file.length > CATALOG_IMPORT_LIMITS.maxBytes) {
      throw AppError.badRequest("FILE_TOO_LARGE", `Fichier trop lourd : ${CATALOG_IMPORT_LIMITS.maxBytes / 1024 / 1024} Mo maximum.`, [{ field: "file", message: "Fichier trop lourd." }]);
    }
    const table = await readImportTable(file);
    if ("error" in table) {
      report.fileErrors.push(table.error);
      return report;
    }
    const { header: headerCells, lines } = table;
    const headers = headerCells.map(normalizeImportHeader);
    const known = new Set<string>(CATALOG_IMPORT_COLUMNS.map((column) => column.header));
    const missing = CATALOG_IMPORT_COLUMNS.filter((column) => column.required && !headers.includes(column.header)).map((column) => column.header);
    if (missing.length > 0) report.fileErrors.push(`Colonne(s) obligatoire(s) absente(s) : ${missing.join(", ")}. Partez du modèle à télécharger.`);
    const unknown = headerCells.filter((_, index) => headers[index] && !known.has(headers[index]!));
    if (unknown.length > 0) report.fileErrors.push(`Colonne(s) inconnue(s) : ${unknown.join(", ")}.`);
    if (lines.length === 0) report.fileErrors.push("Aucune ligne de produit sous l'en-tête.");
    if (lines.length > CATALOG_IMPORT_LIMITS.maxRows) report.fileErrors.push(`${lines.length} lignes : ${CATALOG_IMPORT_LIMITS.maxRows} au maximum par fichier, découpez-le.`);
    if (report.fileErrors.length > 0) return report;

    const column = (cells: string[], header: Header) => (cells[headers.indexOf(header)] ?? "").trim();
    const available = new Set([...fields.imageNames, ...Object.keys(fields.images)]);
    const seenGtins = new Map<string, number>();
    const seenKeys = new Map<string, number>();
    /** Non-blocking remarks, added to their row at the end (a row with `messages` at this stage is refused). */
    const warnings = new Map<CatalogImportRow, string>();

    const inputs: Array<{ row: CatalogImportRow; input: SheetInput | null }> = lines.map(({ line, cells }) => {
      const messages: string[] = [];
      const name = column(cells, "nom");
      const optional = (header: Header, max: number) => {
        const value = column(cells, header);
        if (value.length > max) messages.push(`${header} : ${max} caractères au plus.`);
        return value || null;
      };

      if (name.length < 2 || name.length > 120) messages.push("nom : 2 à 120 caractères.");
      const categoryText = column(cells, "categorie");
      const categorySlug = CATEGORY_BY_TEXT.get(normalizeCatalogSearchText(categoryText).replace(/[\s-]+/g, "-"));
      if (!categorySlug) messages.push(`categorie : « ${categoryText || "vide"} » inconnue (${catalogCategorySlugSchema.options.join(", ")}).`);
      const packagingLabel = column(cells, "conditionnement");
      if (!packagingLabel) messages.push("conditionnement : obligatoire.");
      else if (packagingLabel.length > 80) messages.push("conditionnement : 80 caractères au plus.");
      const brand = optional("marque", 80);
      const subcategory = optional("sous_categorie", 80);
      const origin = optional("origine", 80);
      const stockUnit = column(cells, "unite_stock") || "pièces";
      if (stockUnit.length > 30) messages.push("unite_stock : 30 caractères au plus.");
      const description = column(cells, "description");
      if (description.length > 2000) messages.push("description : 2 000 caractères au plus.");

      const rawGtin = column(cells, "code_barres");
      const gtin = rawGtin ? normalizeGtin(rawGtin) : null;
      if (gtin && !isValidGtin(gtin)) messages.push(`code_barres : « ${rawGtin} » invalide (8, 12, 13 ou 14 chiffres, clé de contrôle vérifiée).`);
      else if (gtin) {
        if (seenGtins.has(gtin)) messages.push(`code_barres : déjà présent ligne ${seenGtins.get(gtin)} du fichier.`);
        else seenGtins.set(gtin, line);
      }
      const sameKey = `${name}|${brand ?? ""}|${packagingLabel}`.toLowerCase();
      if (!gtin && name && packagingLabel) {
        if (seenKeys.has(sameKey)) messages.push(`même nom, marque et conditionnement que la ligne ${seenKeys.get(sameKey)} du fichier.`);
        else seenKeys.set(sameKey, line);
      }

      const imageCell = column(cells, "image");
      let image: SheetInput["image"] = null;
      if (imageCell) {
        if (isImageUrl(imageCell)) {
          if (!/^https:\/\//i.test(imageCell)) messages.push("image : seules les adresses https sont acceptées.");
          else if (imageCell.length > 1000) messages.push("image : adresse trop longue.");
          else image = { kind: "url", url: imageCell };
        } else {
          const key = importImageKey(imageCell);
          if (!/\.(jpe?g|png|webp)$/i.test(key)) messages.push(`image : « ${imageCell} » n'est ni une photo JPEG/PNG/WebP ni une adresse https.`);
          else image = { kind: "file", key, name: imageCell };
        }
      }

      const row: CatalogImportRow = {
        line,
        name: name || "(sans nom)",
        status: messages.length > 0 ? "error" : "created",
        reference: null,
        messages,
        imageFile: image?.kind === "file" ? image.name : null,
      };
      const input: SheetInput | null =
        messages.length > 0
          ? null
          : { line, name, brand, categorySlug: categorySlug!, subcategory, packagingLabel, stockUnit, gtin, origin, description, image };
      if (input) {
        const read = readImportSubcategory(input.categorySlug, input.subcategory);
        input.subcategory = read.subcategory;
        if (read.warning) warnings.set(row, read.warning);
      }
      return { row, input };
    });

    // Lines that match a sheet already in the base.
    for (const entry of inputs) {
      if (!entry.input) continue;
      const existing = await this.findDuplicate(entry.input);
      if (existing) {
        entry.row.reference = existing.reference;
        entry.row.status = existing.imageUrl || !entry.input.image ? "existing" : "image-added";
        if (entry.row.status === "existing") entry.row.imageFile = null;
      }
      // A photo file is only needed when it will actually be used.
      const image = entry.input.image;
      if (entry.row.status !== "existing" && image?.kind === "file" && !available.has(image.key)) {
        entry.row.status = "error";
        entry.row.reference = null;
        entry.row.messages.push(`image : photo « ${image.name} » non jointe au fichier.`);
        entry.input = null;
      }
    }

    if (!fields.dryRun) await this.apply(inputs, fields.images, adminId);

    report.rows = inputs.map((entry) => entry.row);
    report.totals = {
      rows: report.rows.length,
      created: report.rows.filter((row) => row.status === "created").length,
      existing: report.rows.filter((row) => row.status === "existing").length,
      imageAdded: report.rows.filter((row) => row.status === "image-added").length,
      errors: report.rows.filter((row) => row.status === "error").length,
      withImage: inputs.filter((entry) => entry.input?.image && (entry.row.status === "created" || entry.row.status === "image-added") && !entry.row.messages.length).length,
    };
    for (const [row, warning] of warnings) if (row.status !== "error") row.messages.push(warning);
    if (!fields.dryRun) {
      this.logger.log(
        `Admin ${adminId} imported a catalogue ${table.kind} file: ${report.totals.created} created, ${report.totals.imageAdded} photo(s) added, ${report.totals.existing} existing, ${report.totals.errors} error(s)`
      );
    }
    return report;
  }

  /** The real run: photos first (downloads in parallel), then each sheet on its own. */
  private async apply(inputs: Array<{ row: CatalogImportRow; input: SheetInput | null }>, uploaded: Record<string, string>, adminId: string): Promise<void> {
    const todo = inputs.filter((entry): entry is { row: CatalogImportRow; input: SheetInput } => entry.input !== null && entry.row.status !== "existing");
    const imageUrls = new Map<number, string>();
    const downloads = todo.filter((entry) => entry.input.image?.kind === "url");
    for (let start = 0; start < downloads.length; start += DOWNLOAD_CONCURRENCY) {
      await Promise.all(downloads.slice(start, start + DOWNLOAD_CONCURRENCY).map(async (entry) => {
        const url = (entry.input.image as { url: string }).url;
        try {
          const saved = await this.uploads.saveCatalogImageBytes(await fetchRemoteImage(url));
          if (saved) imageUrls.set(entry.row.line, saved.url);
          else entry.row.messages.push("Photo non récupérée : le fichier n'est pas une image JPEG, PNG ou WebP de 5 Mo au plus.");
        } catch (error) {
          entry.row.messages.push(`Photo non récupérée : ${error instanceof RemoteImageError ? error.message : "erreur inattendue"}.`);
        }
      }));
    }
    for (const entry of todo) {
      if (entry.input.image?.kind === "file") {
        const url = uploaded[entry.input.image.key];
        if (url) imageUrls.set(entry.row.line, url);
        else entry.row.messages.push(`Photo « ${entry.input.image.name} » non reçue.`);
      }
    }

    for (const entry of todo) {
      const imageUrl = imageUrls.get(entry.row.line) ?? null;
      try {
        if (entry.row.status === "image-added") {
          if (!imageUrl) {
            entry.row.status = "existing";
            continue;
          }
          await this.setSheetImage(entry.row.reference!, imageUrl);
          continue;
        }
        const sheet = await this.create(entry.input, imageUrl);
        entry.row.reference = sheet.reference;
        if (sheet.reused) entry.row.status = "existing";
      } catch (error) {
        this.logger.error(`Catalogue import by ${adminId}, line ${entry.row.line}: ${(error as Error).message}`);
        entry.row.status = "error";
        entry.row.messages.push("Enregistrement impossible : réessayez cette ligne.");
      }
    }
  }

  private async findDuplicate(input: Pick<SheetInput, "name" | "brand" | "packagingLabel" | "gtin">, tx: Prisma.TransactionClient = this.db) {
    if (input.gtin) {
      const byBarcode = await tx.catalogProduct.findUnique({ where: { gtin: input.gtin } });
      if (byBarcode) return byBarcode;
    }
    return tx.catalogProduct.findFirst({
      where: {
        name: { equals: input.name, mode: "insensitive" },
        packagingLabel: { equals: input.packagingLabel, mode: "insensitive" },
        brand: input.brand ? { equals: input.brand, mode: "insensitive" } : null,
        ...(input.gtin ? { gtin: null } : {}),
      },
      orderBy: { createdAt: "asc" },
    });
  }

  private async create(input: SheetInput, imageUrl: string | null): Promise<{ reference: string; reused: boolean }> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await this.db.$transaction(async (tx) => {
          const existing = await this.findDuplicate(input, tx);
          if (existing) return { reference: existing.reference, reused: true };
          const reference = newReference();
          await tx.catalogProduct.create({
            data: {
              id: createId(),
              reference,
              gtin: input.gtin,
              name: input.name,
              brand: input.brand,
              categorySlug: input.categorySlug,
              subcategory: input.subcategory,
              description: input.description,
              imageUrl,
              packagingLabel: input.packagingLabel,
              stockUnit: input.stockUnit,
              origin: input.origin,
              searchText: catalogSearchTextOf({ name: input.name, brand: input.brand, gtin: input.gtin, reference }),
              createdByShopId: null,
            },
          });
          return { reference, reused: false };
        });
      } catch (error) {
        // A shop created the same barcode meanwhile: the retry finds and reuses it.
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") || attempt === 1) throw error;
      }
    }
    throw new Error("unreachable");
  }

  /**
   * A sheet's photo, and the same photo on the shops' listings of it that
   * have none (a listing copies its sheet's photo when it's created; a
   * photo a shop chose itself is never replaced).
   */
  async setSheetImage(referenceOrId: string, imageUrl: string): Promise<{ id: string; imageUrl: string; listingsUpdated: number }> {
    const sheet = await this.db.catalogProduct.findFirst({ where: { OR: [{ id: referenceOrId }, { reference: referenceOrId }] }, select: { id: true } });
    if (!sheet) throw AppError.notFound("CATALOG_PRODUCT_NOT_FOUND", "Fiche introuvable.");
    const [, listings] = await this.db.$transaction([
      this.db.catalogProduct.update({ where: { id: sheet.id }, data: { imageUrl } }),
      this.db.product.updateMany({ where: { catalogProductId: sheet.id, imageUrl: null }, data: { imageUrl } }),
    ]);
    return { id: sheet.id, imageUrl, listingsUpdated: listings.count };
  }
}
