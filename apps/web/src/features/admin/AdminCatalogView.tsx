"use client";

import {
  ADMIN_CATALOG_FILTERS,
  type AdminCatalogFilter,
  type AdminCatalogPage,
  type AdminCatalogSheet,
  type AdminCatalogSheetsPage,
  type AdminListing,
  catalogCategorySlugSchema,
  IMAGE_UPLOAD_RULES,
  subcategoriesOf,
} from "@42markets/contracts";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useCallback, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { PhotoPickButton } from "@/src/components/molecules/PhotoPickButton/PhotoPickButton";
import { useToast } from "@/src/providers/toast-provider";

import { formatNumber, formatPrice } from "@/src/lib/format";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";

import { ADMIN_FIELD_CLASS, AISLE_LABELS, DeleteListingDialog, DeleteSheetDialog, EditSheetDialog, RenameListingDialog } from "./AdminCatalogDialogs";
import { formatShortDate } from "./admin-labels";
import { AdminPage } from "./AdminShell";
import { adminButtonClass, AdminCard, AdminEmpty, AdminError, AdminPagination, AdminPill, AdminSearch, AdminSkeletonRows, AdminTable, FilterTabs, KpiCard, rowTone, Td, Th, Thumb } from "./ui/admin-ui";
import { adminListQuery, useAdminListParams } from "./use-admin-params";

const FILTER_LABELS: Record<AdminCatalogFilter, string> = { all: "Tous", "anti-gaspi": "Anti-gaspi", promo: "En promo", "out-of-stock": "Ruptures", inactive: "Masqués" };
const TABS = [...ADMIN_CATALOG_FILTERS, "base"] as const;
type Tab = (typeof TABS)[number];
const LIMIT = 20;

/**
 * Figma "Catalogue & Anti-Gaspi": every listing of every shop, with the
 * anti-gaspi / promo / stock-out views, and the shared product base.
 * A listing's price, stock and visibility belong to its shop's team (hiding
 * it here would be undone from their back-office); the platform team may
 * rename it or delete it (moderation: wrong or forbidden product). The base
 * can be fed from a CSV / Excel file; its sheets get photos, can be
 * corrected and deleted.
 */
export function AdminCatalogView() {
  const params = useAdminListParams<Tab>(TABS);
  const isBase = params.filter === "base";
  const aisle = params.searchParams.get("rayon") ?? "";
  const subcategory = params.searchParams.get("sous") ?? "";
  const catalog = useQuery({
    queryKey: ["admin", "catalog", params.filter, params.q, params.cursor],
    queryFn: () => adminApi<AdminCatalogPage>(`catalog?${adminListQuery({ filter: params.filter, q: params.q, cursor: params.cursor, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
    enabled: !isBase,
  });
  /** The KPIs: whole platform, whatever the search. */
  const totals = useQuery({ queryKey: ["admin", "catalog", "totals"], queryFn: () => adminApi<AdminCatalogPage>("catalog?limit=1") });
  const counts = totals.data?.counts;
  const tabCounts = isBase || !catalog.data ? counts : catalog.data.counts;

  return (
    <AdminPage
      title="Catalogue & Anti-Gaspi"
      actions={
        <Link href={routes.admin.catalogImport} className={adminButtonClass("dark")}>
          <Icon name="upload" size={16} decorative />
          Importer des produits
        </Link>
      }
    >
      <div className="grid gap-5 sm:grid-cols-3">
        <KpiCard label="Produits référencés" value={counts ? formatNumber(counts.all) : "…"} detail={totals.data ? `${formatNumber(totals.data.globalSheets)} fiches dans la base globale` : undefined} icon="package" />
        <KpiCard label="Anti-gaspi (≤ 3 jours)" value={counts ? formatNumber(counts["anti-gaspi"]) : "…"} detail="En stock, date limite dans 3 jours ou moins" icon="leaf" />
        <KpiCard tone={counts && counts["out-of-stock"] > 0 ? "alert" : "light"} label="Ruptures de stock" value={counts ? formatNumber(counts["out-of-stock"]) : "…"} detail="Produits actifs à stock nul" icon="archive" />
      </div>

      <AdminCard>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--merchant-line-soft) px-6 py-5">
          <FilterTabs
            label="Filtrer le catalogue"
            value={params.filter}
            onChange={params.setFilter}
            options={TABS.map((value) =>
              value === "base"
                ? { value, label: "Base produits", count: totals.data?.globalSheets }
                : { value, label: FILTER_LABELS[value], count: tabCounts?.[value], tone: value === "out-of-stock" ? ("danger" as const) : undefined }
            )}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Link href={routes.admin.catalogImport} className={adminButtonClass("outline", "md", "md:hidden")}>
              <Icon name="upload" size={16} decorative />
              Importer des produits
            </Link>
            <AdminSearch
              key={params.filter === "base" ? "base" : "listings"}
              label="Rechercher un produit"
              placeholder={isBase ? "Nom, marque, EAN, référence…" : "Produit, épicerie…"}
              value={params.q}
              onSearch={params.setQ}
            />
          </div>
        </div>
        {isBase && (
          <div className="flex flex-wrap items-center gap-3 border-b border-(--merchant-line-soft) px-6 py-3">
            <select aria-label="Filtrer par rayon" value={aisle} onChange={(event) => params.update({ rayon: event.target.value, sous: null })} className={`${ADMIN_FIELD_CLASS} sm:w-60`}>
              <option value="">Tous les rayons</option>
              {catalogCategorySlugSchema.options.map((slug) => (
                <option key={slug} value={slug}>
                  {AISLE_LABELS.get(slug) ?? slug}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par sous-catégorie"
              value={subcategory}
              disabled={subcategoriesOf(aisle).length === 0}
              onChange={(event) => params.update({ sous: event.target.value })}
              className={`${ADMIN_FIELD_CLASS} sm:w-72`}
            >
              <option value="">Toutes les sous-catégories</option>
              {subcategoriesOf(aisle).map((label) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}
        {isBase ? <GlobalSheets q={params.q} aisle={aisle} subcategory={subcategory} cursor={params.cursor} onCursorChange={params.setCursor} /> : <Listings catalog={catalog} q={params.q} cursor={params.cursor} onCursorChange={params.setCursor} />}
      </AdminCard>
    </AdminPage>
  );
}

type ListingAction = { kind: "rename" | "delete"; listing: AdminListing };

function Listings({ catalog, q, cursor, onCursorChange }: { catalog: ReturnType<typeof useQuery<AdminCatalogPage>>; q: string; cursor: number; onCursorChange: (cursor: number) => void }) {
  const [action, setAction] = useState<ListingAction | null>(null);
  // Stable: the dialog re-focuses its first control whenever `onClose` changes.
  const close = useCallback(() => setAction(null), []);
  if (catalog.isError)
    return (
      <div className="p-6">
        <AdminError onRetry={() => catalog.refetch()}>Impossible de charger le catalogue.</AdminError>
      </div>
    );
  if (catalog.data && catalog.data.listings.length === 0)
    return (
      <AdminEmpty title="Aucun produit" icon="package">
        {q ? `Aucun résultat pour « ${q} ».` : "Aucun produit dans cette catégorie."}
      </AdminEmpty>
    );
  return (
    <>
      <AdminTable caption="Produits des épiceries" minWidth={1080}>
        <thead>
          <tr>
            <Th>Produit</Th>
            <Th>Épicerie</Th>
            <Th align="right">Prix</Th>
            <Th align="right">Stock</Th>
            <Th>État</Th>
            <Th align="right">Actions</Th>
          </tr>
        </thead>
        {!catalog.data ? (
          <AdminSkeletonRows columns={6} />
        ) : (
          <tbody className={catalog.isPlaceholderData ? "opacity-60" : ""}>
            {catalog.data.listings.map((listing) => (
              <ListingRow key={listing.id} listing={listing} onAction={(kind) => setAction({ kind, listing })} />
            ))}
          </tbody>
        )}
      </AdminTable>
      {catalog.data && <AdminPagination cursor={cursor} limit={LIMIT} totalCount={catalog.data.totalCount} shownCount={catalog.data.listings.length} noun={["produit", "produits"]} onCursorChange={onCursorChange} />}
      {action?.kind === "rename" && <RenameListingDialog listing={action.listing} onClose={close} />}
      {action?.kind === "delete" && (
        <DeleteListingDialog
          listing={action.listing}
          onClose={close}
          onDeleted={() => {
            close();
            // The page's last row is gone: step back rather than show an empty page.
            if (cursor > 0 && catalog.data?.listings.length === 1) onCursorChange(cursor - LIMIT);
          }}
        />
      )}
    </>
  );
}

function ListingRow({ listing, onAction }: { listing: AdminListing; onAction: (kind: ListingAction["kind"]) => void }) {
  const outOfStock = listing.isActive && listing.stockQuantity <= 0;
  return (
    <tr className={`border-t border-(--merchant-line-soft) ${rowTone(outOfStock ? "rose" : listing.isShortDated ? "cream" : null)}`}>
      <Td>
        <div className="flex items-center gap-3">
          <Thumb src={listing.imageUrl} previewName={listing.name} />
          <div className="min-w-0">
            {listing.shop.isListed && listing.isActive ? (
              <a href={routes.main.epicerieProduit(listing.shop.slug, listing.slug)} target="_blank" rel="noreferrer" className="font-semibold text-(--merchant-ink) hover:underline">
                {listing.name}
                <span className="sr-only"> (nouvel onglet)</span>
              </a>
            ) : (
              <p className="font-semibold text-(--merchant-ink)">{listing.name}</p>
            )}
            <p className="text-xs text-ink-muted">
              {listing.packagingLabel} • {listing.category}
              {listing.isFromGlobalCatalog && <> • base globale</>}
            </p>
          </div>
        </div>
      </Td>
      <Td>
        <p className="font-medium text-(--merchant-ink)">{listing.shop.name}</p>
        <p className="text-xs text-ink-muted">
          {listing.shop.city}
          {!listing.shop.isListed && <> • hors ligne</>}
        </p>
      </Td>
      <Td align="right">
        <p className="font-semibold tabular-nums text-(--merchant-ink)">{formatPrice(listing.price)}</p>
        {listing.compareAtPrice !== null && <p className="text-xs text-ink-muted line-through">{formatPrice(listing.compareAtPrice)}</p>}
      </Td>
      <Td align="right">
        <span className={`tabular-nums ${outOfStock ? "font-semibold text-[#93000a]" : "text-(--merchant-ink)"}`}>
          {formatNumber(listing.stockQuantity)} {listing.stockUnit}
        </span>
      </Td>
      <Td>
        <div className="flex flex-wrap gap-1.5">
          {!listing.isActive && <AdminPill tone="neutral">Masqué</AdminPill>}
          {outOfStock && <AdminPill tone="danger">Rupture</AdminPill>}
          {listing.isShortDated && listing.expiresAtIso && <AdminPill tone="warning">DLC {formatShortDate(listing.expiresAtIso)}</AdminPill>}
          {listing.compareAtPrice !== null && <AdminPill tone="success">Promo</AdminPill>}
          {listing.isActive && !outOfStock && !listing.isShortDated && listing.compareAtPrice === null && <AdminPill tone="success">En vente</AdminPill>}
        </div>
      </Td>
      <Td align="right">
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => onAction("rename")} aria-label={`Renommer « ${listing.name} » (${listing.shop.name})`} className={adminButtonClass("outline", "sm")}>
            Renommer
          </button>
          <button type="button" onClick={() => onAction("delete")} aria-label={`Supprimer « ${listing.name} » (${listing.shop.name})`} className={adminButtonClass("danger-outline", "sm")}>
            Supprimer
          </button>
        </div>
      </Td>
    </tr>
  );
}

type SheetAction = { kind: "edit" | "delete"; sheet: AdminCatalogSheet };

function GlobalSheets({ q, aisle, subcategory, cursor, onCursorChange }: { q: string; aisle: string; subcategory: string; cursor: number; onCursorChange: (cursor: number) => void }) {
  const sheets = useQuery({
    queryKey: ["admin", "catalog", "sheets", q, aisle, subcategory, cursor],
    queryFn: () => adminApi<AdminCatalogSheetsPage>(`catalog/sheets?${adminListQuery({ q, category: aisle, subcategory, cursor, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  });
  const [action, setAction] = useState<SheetAction | null>(null);
  const close = useCallback(() => setAction(null), []);
  /** The dialog follows the re-read row (a shop may have listed the sheet meanwhile). */
  const target = action && (sheets.data?.sheets.find((sheet) => sheet.id === action.sheet.id) ?? action.sheet);
  if (sheets.isError)
    return (
      <div className="p-6">
        <AdminError onRetry={() => sheets.refetch()}>Impossible de charger la base produits.</AdminError>
      </div>
    );
  if (sheets.data && sheets.data.sheets.length === 0)
    return (
      <AdminEmpty title="Aucune fiche" icon="archive">
        {q ? `Aucun résultat pour « ${q} ».` : aisle ? "Aucune fiche dans ce rayon ou cette sous-catégorie." : "La base globale se remplit quand les épiceries créent des fiches produits."}
      </AdminEmpty>
    );
  return (
    <>
      <p className="border-b border-(--merchant-line-soft) px-6 py-3 text-[13px] text-ink-muted">
        Fiches de la base produits commune : une même fiche peut être référencée par plusieurs épiceries. Corriger un nom met aussi à jour les annonces qui portent encore l&apos;ancien.{" "}
        <Link href={routes.admin.catalogImport} className="font-semibold text-(--merchant-ink) underline">
          Ajouter des fiches depuis un fichier Excel ou CSV
        </Link>
      </p>
      <AdminTable caption="Base produits globale" minWidth={1100}>
        <thead>
          <tr>
            <Th>Fiche</Th>
            <Th>Catégorie</Th>
            <Th>Sous-catégorie</Th>
            <Th align="right">Épiceries</Th>
            <Th>Créée par</Th>
            <Th align="right">Actions</Th>
          </tr>
        </thead>
        {!sheets.data ? (
          <AdminSkeletonRows columns={6} />
        ) : (
          <tbody className={sheets.isPlaceholderData ? "opacity-60" : ""}>
            {sheets.data.sheets.map((sheet) => (
              <tr key={sheet.id} className="border-t border-(--merchant-line-soft)">
                <Td>
                  <div className="flex items-center gap-3">
                    <Thumb src={sheet.imageUrl} previewName={sheet.name} />
                    <div className="min-w-0">
                      <p className="font-semibold text-(--merchant-ink)">{sheet.name}</p>
                      <p className="text-xs text-ink-muted">
                        {[sheet.brand, sheet.packagingLabel, sheet.gtin ? `EAN ${sheet.gtin}` : `Réf. ${sheet.reference}`].filter(Boolean).join(" • ")}
                      </p>
                    </div>
                  </div>
                </Td>
                <Td>
                  <p className="text-(--merchant-ink)">{AISLE_LABELS.get(sheet.category) ?? sheet.category}</p>
                  {sheet.origin && <p className="text-xs text-ink-muted">Origine : {sheet.origin}</p>}
                </Td>
                <Td>
                  <p className="text-(--merchant-ink)">{sheet.subcategory ?? "—"}</p>
                </Td>
                <Td align="right">
                  <span className="font-semibold tabular-nums text-(--merchant-ink)">{sheet.listingsCount}</span>
                </Td>
                <Td>
                  <p className="text-(--merchant-ink)">{sheet.createdByShop?.name ?? "—"}</p>
                  <p className="text-xs text-ink-muted">{formatShortDate(sheet.createdAtIso)}</p>
                </Td>
                <Td align="right">
                  <div className="flex justify-end gap-2">
                    <SheetPhotoButton sheet={sheet} />
                    <button type="button" onClick={() => setAction({ kind: "edit", sheet })} aria-label={`Modifier « ${sheet.name} »`} className={adminButtonClass("outline", "sm")}>
                      Modifier
                    </button>
                    <button type="button" onClick={() => setAction({ kind: "delete", sheet })} aria-label={`Supprimer « ${sheet.name} »`} className={adminButtonClass("danger-outline", "sm")}>
                      Supprimer
                    </button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        )}
      </AdminTable>
      {sheets.data && <AdminPagination cursor={cursor} limit={LIMIT} totalCount={sheets.data.totalCount} shownCount={sheets.data.sheets.length} noun={["fiche", "fiches"]} onCursorChange={onCursorChange} />}
      {action?.kind === "edit" && target && <EditSheetDialog key={target.id} sheet={action.sheet} onClose={close} />}
      {action?.kind === "delete" && target && (
        <DeleteSheetDialog
          sheet={target}
          onClose={close}
          onDeleted={() => {
            close();
            if (cursor > 0 && sheets.data?.sheets.length === 1) onCursorChange(cursor - LIMIT);
          }}
        />
      )}
    </>
  );
}

/** Adds (or replaces) a sheet's photo; listings of the sheet that have none get it too. */
function SheetPhotoButton({ sheet }: { sheet: AdminCatalogSheet }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function upload(file: File) {
    if (file.size > IMAGE_UPLOAD_RULES.maxBytes) {
      toast.show("Photo trop lourde : 5 Mo maximum.", "error");
      return;
    }
    setSaving(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const { url } = await adminApi<{ url: string }>("catalog/images", { method: "POST", body });
      await adminApi(`catalog/sheets/${encodeURIComponent(sheet.id)}/image`, { method: "PATCH", body: { imageUrl: url } });
      toast.show(`Photo enregistrée pour « ${sheet.name} ».`, "success");
      await queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
    } catch (error) {
      toast.show((error as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  const label = sheet.imageUrl ? "Changer la photo" : "Ajouter une photo";
  return (
    <PhotoPickButton
      onPick={upload}
      disabled={saving}
      ariaLabel={`${label} de « ${sheet.name} »`}
      className={adminButtonClass(sheet.imageUrl ? "outline" : "cream", "sm")}
    >
      {saving ? "Envoi…" : sheet.imageUrl ? "Changer" : "Ajouter une photo"}
    </PhotoPickButton>
  );
}
