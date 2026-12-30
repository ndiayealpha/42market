import { normalizeCatalogSubcategory, parseCsv } from "@42markets/contracts";
import readXlsxFile, { type CellValue } from "read-excel-file/node";

/** A line of the imported table: `line` is what the admin sees (CSV record / Excel row number). */
export interface ImportLine {
  line: number;
  cells: string[];
}

export type ImportTable = { kind: "csv" | "xlsx"; header: string[]; lines: ImportLine[] } | { error: string };

/** What an .xlsx may inflate to (1 000 rows of text are a few MB): above, it's not a filled-in template. */
const MAX_XLSX_UNCOMPRESSED_BYTES = 40 * 1024 * 1024;
const ZIP_LOCAL_HEADER = 0x04034b50;
const ZIP_END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const ZIP_CENTRAL_HEADER = 0x02014b50;

/** A `sous_categorie` cell → the aisle's canonical label; an unknown one is kept as typed, with a warning. */
export function readImportSubcategory(categorySlug: string, value: string | null): { subcategory: string | null; warning: string | null } {
  if (!value) return { subcategory: null, warning: null };
  const canonical = normalizeCatalogSubcategory(categorySlug, value);
  if (canonical) return { subcategory: canonical, warning: null };
  return { subcategory: value, warning: `sous_categorie : « ${value} » absente de la liste du rayon, gardée telle quelle.` };
}

/**
 * The uploaded file → header + lines, whatever its format: an Excel
 * workbook (.xlsx, sheet "Produits" or else the first one) or a UTF-8 CSV.
 * Fully empty lines are skipped. Errors are French, for the report.
 */
export async function readImportTable(file: Buffer): Promise<ImportTable> {
  if (file.length >= 4 && file.readUInt32LE(0) === ZIP_LOCAL_HEADER) return readXlsx(file);
  // Old binary Excel (.xls) is an OLE2 container.
  if (file.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) {
    return { error: "Format .xls (ancien Excel) non pris en charge : enregistrez le fichier au format .xlsx ou CSV UTF-8." };
  }
  return readCsv(file);
}

function readCsv(file: Buffer): ImportTable {
  const text = file.toString("utf8");
  if (text.includes("�")) {
    return { error: "Le fichier n'est pas en UTF-8. Dans Excel : « Enregistrer sous » → « CSV UTF-8 », ou importez directement le fichier .xlsx." };
  }
  const [header, ...records] = parseCsv(text);
  if (!header) return { error: "Le fichier est vide." };
  return { kind: "csv", header, lines: records.map((cells, index) => ({ line: index + 2, cells })) };
}

async function readXlsx(file: Buffer): Promise<ImportTable> {
  const inflated = zipUncompressedSize(file);
  if (inflated === null) return { error: "Fichier Excel illisible : enregistrez-le à nouveau au format .xlsx (ou CSV UTF-8)." };
  if (inflated > MAX_XLSX_UNCOMPRESSED_BYTES) return { error: "Fichier Excel trop volumineux une fois décompressé : 1 000 lignes de produits au maximum." };

  let sheets: Awaited<ReturnType<typeof readXlsxFile<string>>>;
  try {
    // Numbers kept as written: a barcode stays "3017620422003", never 3.01762E+12.
    sheets = await readXlsxFile<string>(file, { parseNumber: (value) => value, trim: false });
  } catch {
    return { error: "Fichier Excel illisible : enregistrez-le à nouveau au format .xlsx (ou CSV UTF-8)." };
  }
  const sheet = sheets.find((candidate) => candidate.sheet.trim().toLowerCase() === "produits") ?? sheets[0];
  if (!sheet) return { error: "Le classeur ne contient aucune feuille." };

  const rows = sheet.data.map((row, index) => ({ line: index + 1, cells: row.map(cellText) })).filter((row) => row.cells.some((cell) => cell.trim() !== ""));
  const [header, ...lines] = rows;
  if (!header) return { error: `La feuille « ${sheet.sheet} » est vide.` };
  return { kind: "xlsx", header: header.cells, lines };
}

function cellText(value: CellValue<string> | null): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? "VRAI" : "FAUX";
  return String(value);
}

/**
 * Sum of the entries' declared uncompressed sizes (central directory), or
 * null when the zip can't be walked (truncated, zip64…). Guards against a
 * small upload that would inflate to gigabytes.
 */
export function zipUncompressedSize(zip: Buffer): number | null {
  const searchFrom = Math.max(0, zip.length - 22 - 0xffff);
  let end = -1;
  for (let offset = zip.length - 22; offset >= searchFrom; offset--) {
    if (zip.readUInt32LE(offset) === ZIP_END_OF_CENTRAL_DIRECTORY) {
      end = offset;
      break;
    }
  }
  if (end < 0) return null;
  const count = zip.readUInt16LE(end + 10);
  let offset = zip.readUInt32LE(end + 16);
  let total = 0;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > zip.length || zip.readUInt32LE(offset) !== ZIP_CENTRAL_HEADER) return null;
    const uncompressed = zip.readUInt32LE(offset + 24);
    if (uncompressed === 0xffffffff) return null;
    total += uncompressed;
    offset += 46 + zip.readUInt16LE(offset + 28) + zip.readUInt16LE(offset + 30) + zip.readUInt16LE(offset + 32);
  }
  return total;
}
