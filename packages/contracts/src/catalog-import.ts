import { z } from "zod";

/**
 * Admin bulk import of reference sheets into the global product base
 * (`catalog_products`) from a CSV or Excel (.xlsx) file. Each shop then lists a sheet with
 * its own price and stock — the import never touches a shop's listings.
 *
 * Images: the `image` column holds either the file name of a photo sent
 * with the file, or an https URL that apps/api downloads, checks and stores
 * (the site never hotlinks a supplier's server).
 */

export const CATALOG_IMPORT_LIMITS = {
  /** The CSV / .xlsx file itself. */
  maxBytes: 2 * 1024 * 1024,
  maxRows: 1000,
  /** Photos sent with one import (each ≤ IMAGE_UPLOAD_RULES.maxBytes). */
  maxImages: 300,
} as const;

export interface CatalogImportColumn {
  /** The header expected in the file (case, accents and spaces don't matter). */
  header: string;
  required: boolean;
  description: string;
}

/** In this order in the template. */
export const CATALOG_IMPORT_COLUMNS = [
  { header: "nom", required: true, description: "Nom du produit (2 à 120 caractères)." },
  { header: "marque", required: false, description: "Marque, si le produit en a une." },
  { header: "categorie", required: true, description: "Rayon, par son code ou son libellé : fruits, epices, feculents, viandes, epicerie-fine, boissons, legumes, assaisonnements, conserves, produits-laitiers, poissons-fruits-de-mer, surgeles, snacks-confiseries, pains-patisseries, aides-culinaires, non-alimentaire ou beaute-bien-etre." },
  { header: "sous_categorie", required: false, description: "Sous-rayon de la liste du rayon (« Semoule de manioc », « Piments »…) ; une autre valeur est gardée telle quelle et signalée." },
  { header: "conditionnement", required: true, description: "Comment il est vendu : « sachet 500 g », « le kilo », « bouteille 1 L »…" },
  { header: "unite_stock", required: false, description: "Unité dans laquelle les épiceries comptent le stock (« pièces » par défaut, ou « kg »…)." },
  { header: "code_barres", required: false, description: "EAN-8, UPC-A, EAN-13 ou GTIN-14, clé de contrôle vérifiée. Laissez vide si le produit n'en a pas." },
  { header: "origine", required: false, description: "Pays ou région d'origine." },
  { header: "description", required: false, description: "Texte affiché sur la fiche (2 000 caractères max.)." },
  { header: "image", required: false, description: "Nom du fichier photo envoyé avec le tableau (« attieke-500g.jpg ») ou adresse https d'une image. JPEG, PNG ou WebP, 5 Mo max." },
] as const satisfies readonly CatalogImportColumn[];

/** Lower-case, no accents, spaces/dashes → "_": "Sous-catégorie" → "sous_categorie". */
export function normalizeImportHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
}

/**
 * RFC 4180 CSV → rows of cells. Quotes ("a;b", doubled "" inside), CRLF / LF,
 * a leading BOM; the delimiter is `;` (French Excel) or `,`, whichever the
 * header line uses. Fully empty lines are dropped.
 */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.slice(0, source.search(/\r?\n|$/));
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!;
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

/** Is this `image` cell a URL to download (else: the name of a photo sent with the file)? */
export function isImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

/** The file name a photo is matched on: no folders, case-insensitive. */
export function importImageKey(fileName: string): string {
  return (fileName.split(/[\\/]/).pop() ?? "").trim().toLowerCase();
}

// ── API ──────────────────────────────────────────────────────────────────────

export const catalogImportRowStatusSchema = z.enum([
  /** A new sheet (dry run: would be created). */
  "created",
  /** Same barcode, or same name + brand + packaging: the existing sheet is kept. */
  "existing",
  /** Existing sheet without photo: the row's photo was added to it. */
  "image-added",
  /** Not imported — see `messages`. */
  "error",
]);
export type CatalogImportRowStatus = z.infer<typeof catalogImportRowStatusSchema>;

export const catalogImportRowSchema = z.object({
  /** Line in the file (the header is line 1). */
  line: z.number().int(),
  name: z.string(),
  status: catalogImportRowStatusSchema,
  /** The sheet's reference (created or found). */
  reference: z.string().nullable(),
  /** Errors (status "error") or warnings (a photo that couldn't be fetched…). */
  messages: z.array(z.string()),
  /** The `image` cell is a file name: the photo the client must send with the import. */
  imageFile: z.string().nullable(),
});
export type CatalogImportRow = z.infer<typeof catalogImportRowSchema>;

export const catalogImportReportSchema = z.object({
  dryRun: z.boolean(),
  /** Problems with the file itself (missing column, too many rows…): nothing is imported. */
  fileErrors: z.array(z.string()),
  totals: z.object({
    rows: z.number().int(),
    created: z.number().int(),
    existing: z.number().int(),
    imageAdded: z.number().int(),
    errors: z.number().int(),
    /** Rows with a photo that will be (or was) attached. */
    withImage: z.number().int(),
  }),
  rows: z.array(catalogImportRowSchema),
});
export type CatalogImportReport = z.infer<typeof catalogImportReportSchema>;

/**
 * Multipart fields next to the CSV / .xlsx `file`. `images` maps a photo's file name
 * (as written in the `image` column) to the URL returned by
 * `POST admin/catalog/images`; `imageNames` lists the photos the admin
 * selected (dry run: checks every referenced file is there).
 */
export const catalogImportFieldsSchema = z.object({
  dryRun: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
  images: z
    .string()
    .default("{}")
    .transform((value, context) => {
      try {
        const parsed = z.record(z.string(), z.string().startsWith("/media/public/catalog/")).parse(JSON.parse(value));
        return Object.fromEntries(Object.entries(parsed).map(([name, url]) => [importImageKey(name), url]));
      } catch {
        context.addIssue({ code: "custom", message: "Liste de photos invalide." });
        return z.NEVER;
      }
    }),
  imageNames: z
    .string()
    .default("[]")
    .transform((value, context) => {
      try {
        return z.array(z.string().max(255)).max(CATALOG_IMPORT_LIMITS.maxImages).parse(JSON.parse(value)).map(importImageKey);
      } catch {
        context.addIssue({ code: "custom", message: `Liste de photos invalide (${CATALOG_IMPORT_LIMITS.maxImages} au plus).` });
        return z.NEVER;
      }
    }),
});
export type CatalogImportFields = z.infer<typeof catalogImportFieldsSchema>;

/** Set (or replace) a sheet's photo — the URL of an image uploaded through `POST admin/catalog/images`. */
export const updateCatalogSheetImageSchema = z.object({ imageUrl: z.string().startsWith("/media/public/catalog/").max(500) });
export type UpdateCatalogSheetImageRequest = z.infer<typeof updateCatalogSheetImageSchema>;
