"use client";

import {
  CATALOG_IMPORT_COLUMNS,
  CATALOG_IMPORT_LIMITS,
  type CatalogImportReport,
  type CatalogImportRow,
  IMAGE_UPLOAD_RULES,
  importImageKey,
} from "@42markets/contracts";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useId, useRef, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatNumber } from "@/src/lib/format";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";

import { AdminPage } from "./AdminShell";
import { AdminCard, AdminCardHeader, AdminPill, type AdminPillTone, AdminTable, adminButtonClass, Td, Th } from "./ui/admin-ui";

type Phase = { kind: "idle" } | { kind: "analyzing" } | { kind: "uploading"; done: number; total: number } | { kind: "importing" };

const STATUS: Record<CatalogImportRow["status"], { tone: AdminPillTone; preview: string; done: string }> = {
  created: { tone: "success", preview: "À créer", done: "Créée" },
  "image-added": {
    tone: "info",
    preview: "Photo à ajouter",
    done: "Photo ajoutée",
  },
  existing: {
    tone: "neutral",
    preview: "Déjà dans la base",
    done: "Déjà dans la base",
  },
  error: { tone: "danger", preview: "Erreur", done: "Non importée" },
};

/**
 * Bulk creation of global product sheets: download the template, fill it,
 * pick it (and the photos it names), check the dry-run report, then import.
 * Photos are uploaded one by one first (5 Mo each fits every proxy), then
 * the import receives the file name → URL map.
 */
export function AdminCatalogImportView() {
  const queryClient = useQueryClient();
  const tableInputId = useId();
  const photosInputId = useId();
  const tableInput = useRef<HTMLInputElement>(null);
  const photosInput = useRef<HTMLInputElement>(null);
  const [tableFile, setTableFile] = useState<File | null>(null);
  const [photos, setPhotos] = useState<Map<string, File>>(new Map());
  const [rejectedPhotos, setRejectedPhotos] = useState<string[]>([]);
  const [preview, setPreview] = useState<CatalogImportReport | null>(null);
  const [result, setResult] = useState<CatalogImportReport | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const busy = phase.kind !== "idle";

  function resetReports() {
    setPreview(null);
    setResult(null);
    setError(null);
  }

  function pickFile(file: File | undefined) {
    resetReports();
    if (!file) return setTableFile(null);
    if (file.size > CATALOG_IMPORT_LIMITS.maxBytes) {
      setTableFile(null);
      setError("Fichier trop lourd : 2 Mo maximum. Découpez-le en plusieurs fichiers.");
      return;
    }
    setTableFile(file);
  }

  function pickPhotos(files: FileList | null) {
    resetReports();
    const next = new Map<string, File>();
    const rejected: string[] = [];
    for (const file of Array.from(files ?? [])) {
      const okType = (IMAGE_UPLOAD_RULES.mimeTypes as readonly string[]).includes(file.type);
      if (!okType || file.size > IMAGE_UPLOAD_RULES.maxBytes) rejected.push(file.name);
      else next.set(importImageKey(file.name), file);
    }
    if (next.size > CATALOG_IMPORT_LIMITS.maxImages) {
      setError(`Trop de photos : ${CATALOG_IMPORT_LIMITS.maxImages} maximum par import.`);
      setPhotos(new Map());
      setRejectedPhotos([]);
      return;
    }
    setPhotos(next);
    setRejectedPhotos(rejected);
  }

  function importForm(dryRun: boolean, images: Record<string, string> = {}): FormData {
    const body = new FormData();
    body.append("file", tableFile!);
    body.append("dryRun", String(dryRun));
    body.append("imageNames", JSON.stringify([...photos.keys()]));
    body.append("images", JSON.stringify(images));
    return body;
  }

  async function analyze() {
    if (!tableFile) return;
    resetReports();
    setPhase({ kind: "analyzing" });
    try {
      setPreview(
        await adminApi<CatalogImportReport>("catalog/import", {
          method: "POST",
          body: importForm(true),
        })
      );
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setPhase({ kind: "idle" });
    }
  }

  async function confirmImport() {
    if (!tableFile || !preview) return;
    setError(null);
    const needed = [
      ...new Set(
        preview.rows
          .filter((row) => (row.status === "created" || row.status === "image-added") && row.imageFile)
          .map((row) => importImageKey(row.imageFile!))
          .filter((key) => photos.has(key))
      ),
    ];
    const images: Record<string, string> = {};
    try {
      for (const [index, key] of needed.entries()) {
        setPhase({ kind: "uploading", done: index, total: needed.length });
        const body = new FormData();
        body.append("file", photos.get(key)!);
        try {
          images[key] = (
            await adminApi<{ url: string }>("catalog/images", {
              method: "POST",
              body,
            })
          ).url;
        } catch (caught) {
          throw new Error(`Photo « ${photos.get(key)!.name} » : ${(caught as Error).message}`);
        }
      }
      setPhase({ kind: "importing" });
      const report = await adminApi<CatalogImportReport>("catalog/import", {
        method: "POST",
        body: importForm(false, images),
      });
      setResult(report);
      setPreview(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
    } catch (caught) {
      setError(`${(caught as Error).message} Rien n'a été importé, vous pouvez réessayer.`);
    } finally {
      setPhase({ kind: "idle" });
    }
  }

  function startOver() {
    resetReports();
    setTableFile(null);
    setPhotos(new Map());
    setRejectedPhotos([]);
    if (tableInput.current) tableInput.current.value = "";
    if (photosInput.current) photosInput.current.value = "";
  }

  const report = result ?? preview;
  const toImport = preview ? preview.totals.created + preview.totals.imageAdded : 0;

  return (
    <AdminPage title="Importer des produits" back={{ href: routes.admin.catalogSheets, label: "Catalogue" }}>
      <AdminCard aria-labelledby="import-step-1">
        <AdminCardHeader
          id="import-step-1"
          title="1. Préparez le fichier"
          subtitle="Une ligne par produit. Les fiches rejoignent la base produits commune : chaque épicerie les référence ensuite avec son prix et son stock."
          action={
            <>
              <a href={routes.admin.catalogImportTemplateXlsx} download className={adminButtonClass("dark")}>
                <Icon name="archive" size={16} decorative />
                Modèle Excel
              </a>
              <a href={routes.admin.catalogImportTemplate} download className={adminButtonClass("outline")}>
                Modèle CSV
              </a>
            </>
          }
        />
        <div className="space-y-4 px-6 py-5 text-sm text-(--merchant-ink)">
          <p>
            Le <strong>modèle Excel</strong> est le plus lisible : colonnes à la bonne largeur, en-tête figé (colonnes obligatoires en
            foncé), liste des rayons et une feuille « Aide ». Remplacez les trois exemples, enregistrez, puis importez le fichier{" "}
            <strong>.xlsx</strong> tel quel (seule la feuille « Produits » est lue). Le modèle CSV convient à tout autre tableur :
            enregistrez-le en CSV UTF-8 (séparateur « ; » ou « , »). {formatNumber(CATALOG_IMPORT_LIMITS.maxRows)} lignes et 2 Mo au maximum
            par fichier.
          </p>
          <AdminTable caption="Colonnes du fichier" minWidth={620}>
            <thead>
              <tr>
                <Th>Colonne</Th>
                <Th>Contenu</Th>
              </tr>
            </thead>
            <tbody>
              {CATALOG_IMPORT_COLUMNS.map((column) => (
                <tr key={column.header} className="border-t border-(--merchant-line-soft)">
                  <Td className="align-top">
                    <code className="font-mono text-[13px] font-semibold">{column.header}</code>
                    {column.required && (
                      <AdminPill tone="warning" className="ml-2">
                        obligatoire
                      </AdminPill>
                    )}
                  </Td>
                  <Td className="text-ink-muted">{column.description}</Td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
          <div className="rounded-lg border border-(--merchant-line-soft) bg-[#faf7f6] px-4 py-3">
            <p className="font-semibold">Les photos, deux possibilités dans la colonne « image » :</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-muted">
              <li>
                <strong className="text-(--merchant-ink)">le nom d&apos;un fichier</strong> (« attieke-500g.jpg ») : sélectionnez les photos
                ci-dessous avec le fichier, elles sont associées par leur nom ;
              </li>
              <li>
                <strong className="text-(--merchant-ink)">une adresse https</strong> (catalogue d&apos;un fournisseur) : la photo est
                téléchargée, vérifiée et conservée sur 42markets.
              </li>
            </ul>
            <p className="mt-1.5 text-ink-muted">
              JPEG, PNG ou WebP, 5 Mo maximum. Une fiche importée sans photo peut en recevoir une plus tard depuis l&apos;onglet « Base
              produits ».
            </p>
          </div>
        </div>
      </AdminCard>

      <AdminCard aria-labelledby="import-step-2">
        <AdminCardHeader
          id="import-step-2"
          title="2. Ajoutez le fichier et ses photos"
          subtitle="Rien n'est enregistré à cette étape : le fichier est d'abord vérifié."
        />
        <div className="grid gap-5 px-6 py-5 md:grid-cols-2">
          <div>
            <label htmlFor={tableInputId} className="text-sm font-semibold text-(--merchant-ink)">
              Fichier Excel ou CSV
            </label>
            <input
              ref={tableInput}
              id={tableInputId}
              type="file"
              accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={busy}
              onChange={(event) => pickFile(event.target.files?.[0])}
              className="mt-2 block w-full text-sm text-ink-muted file:mr-3 file:rounded-md file:border file:border-[#d9cfcd] file:bg-surface file:px-3 file:py-2 file:text-sm file:font-semibold file:text-foreground-strong hover:file:bg-[#faf2f1]"
            />
          </div>
          <div>
            <label htmlFor={photosInputId} className="text-sm font-semibold text-(--merchant-ink)">
              Photos (facultatif)
            </label>
            <input
              ref={photosInput}
              id={photosInputId}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              aria-describedby={`${photosInputId}-help`}
              onChange={(event) => pickPhotos(event.target.files)}
              className="mt-2 block w-full text-sm text-ink-muted file:mr-3 file:rounded-md file:border file:border-[#d9cfcd] file:bg-surface file:px-3 file:py-2 file:text-sm file:font-semibold file:text-foreground-strong hover:file:bg-[#faf2f1]"
            />
            <p id={`${photosInputId}-help`} className="mt-1.5 text-xs text-ink-muted">
              {photos.size > 0
                ? `${photos.size} photo${photos.size > 1 ? "s" : ""} sélectionnée${photos.size > 1 ? "s" : ""}.`
                : "Celles dont le nom figure dans la colonne « image »."}
            </p>
            {rejectedPhotos.length > 0 && (
              <p className="mt-1 text-xs text-[#93000a]">
                Ignorée{rejectedPhotos.length > 1 ? "s" : ""} (format ou poids) : {rejectedPhotos.join(", ")}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-(--merchant-line-soft) px-6 py-4">
          <button type="button" className={adminButtonClass("dark")} disabled={!tableFile || busy} onClick={analyze}>
            {phase.kind === "analyzing" ? "Vérification…" : "Vérifier le fichier"}
          </button>
          {(tableFile || report) && (
            <button type="button" className={adminButtonClass("outline")} disabled={busy} onClick={startOver}>
              Recommencer
            </button>
          )}
        </div>
      </AdminCard>

      {error && (
        <p role="alert" className="rounded-lg border border-[#c9a3a3] bg-[#fff5f5] px-4 py-3 text-sm text-[#93000a]">
          {error}
        </p>
      )}

      {report && (
        <ImportReport
          report={report}
          action={
            preview ? (
              <button type="button" className={adminButtonClass("dark")} disabled={busy || toImport === 0} onClick={confirmImport}>
                {phase.kind === "uploading"
                  ? `Envoi des photos ${phase.done + 1}/${phase.total}…`
                  : phase.kind === "importing"
                    ? "Import…"
                    : toImport === 0
                      ? "Rien à importer"
                      : `Importer ${toImport} fiche${toImport > 1 ? "s" : ""}`}
              </button>
            ) : (
              <Link href={routes.admin.catalogSheets} className={adminButtonClass("outline")}>
                Voir la base produits
              </Link>
            )
          }
        />
      )}
    </AdminPage>
  );
}

function ImportReport({ report, action }: { report: CatalogImportReport; action: ReactNode }) {
  const { totals } = report;
  const done = !report.dryRun;
  const summary = [
    `${formatNumber(totals.rows)} ligne${totals.rows > 1 ? "s" : ""}`,
    `${formatNumber(totals.created)} ${done ? `créée${totals.created > 1 ? "s" : ""}` : "à créer"}`,
    totals.imageAdded > 0 &&
      `${formatNumber(totals.imageAdded)} photo${totals.imageAdded > 1 ? "s" : ""} ${done ? `ajoutée${totals.imageAdded > 1 ? "s" : ""}` : "à ajouter"}`,
    totals.existing > 0 && `${formatNumber(totals.existing)} déjà dans la base`,
    `${formatNumber(totals.errors)} erreur${totals.errors > 1 ? "s" : ""}`,
  ].filter(Boolean);

  return (
    <AdminCard aria-labelledby="import-report">
      <AdminCardHeader
        id="import-report"
        title={done ? "Import terminé" : "3. Vérifiez puis importez"}
        subtitle={
          <span aria-live="polite">
            {summary.join(" • ")}
            {!done &&
              totals.errors > 0 &&
              " — les lignes en erreur seront ignorées ; corrigez-les puis réimportez le fichier (les fiches déjà créées ne seront pas dupliquées)."}
          </span>
        }
        action={action}
      />
      {report.fileErrors.length > 0 ? (
        <ul className="list-disc space-y-1 px-10 py-5 text-sm text-[#93000a]">
          {report.fileErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : (
        <AdminTable caption={done ? "Résultat ligne par ligne" : "Aperçu ligne par ligne"} minWidth={760}>
          <thead>
            <tr>
              <Th align="right">Ligne</Th>
              <Th>Produit</Th>
              <Th>Statut</Th>
              <Th>Détails</Th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row) => (
              <tr key={row.line} className={`border-t border-(--merchant-line-soft) ${row.status === "error" ? "bg-[#fff8f7]" : ""}`}>
                <Td align="right" className="align-top tabular-nums text-ink-muted">
                  {row.line}
                </Td>
                <Td className="align-top font-semibold text-(--merchant-ink)">{row.name}</Td>
                <Td className="align-top">
                  <AdminPill tone={STATUS[row.status].tone}>{done ? STATUS[row.status].done : STATUS[row.status].preview}</AdminPill>
                </Td>
                <Td className="align-top text-[13px]">
                  {row.reference && <p className="text-ink-muted">Réf. {row.reference}</p>}
                  {row.imageFile && row.status !== "error" && <p className="text-ink-muted">Photo : {row.imageFile}</p>}
                  {row.messages.map((message) => (
                    <p key={message} className={row.status === "error" ? "text-[#93000a]" : "text-[#7a5a00]"}>
                      {message}
                    </p>
                  ))}
                </Td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
    </AdminCard>
  );
}
