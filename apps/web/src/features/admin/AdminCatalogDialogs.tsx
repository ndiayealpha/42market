"use client";

import {
  type AdminCatalogSheet,
  type AdminListing,
  CATALOG_AISLES,
  catalogCategorySlugSchema,
  type DeleteAdminCatalogSheetResponse,
  type DeleteAdminListingResponse,
  normalizeCatalogSubcategory,
  subcategoriesOf,
  type UpdateAdminCatalogSheetRequest,
  updateAdminCatalogSheetSchema,
  type UpdateAdminCatalogSheetResponse,
  updateAdminListingSchema,
} from "@42markets/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";

import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { adminApi, AdminApiError } from "@/src/lib/backend/admin-api";
import { useToast } from "@/src/providers/toast-provider";

import { adminButtonClass, ConfirmDialog } from "./ui/admin-ui";

export const AISLE_LABELS = new Map(CATALOG_AISLES.map((aisle) => [aisle.slug, aisle.label]));

export const ADMIN_FIELD_CLASS =
  "h-10 w-full rounded-md border border-(--merchant-line,#e5dbda) bg-[#fffbfa] px-3 text-sm text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong disabled:opacity-60";

/** A catalogue write: toast, then every catalogue list is re-read (also after a refusal: the row may be stale). */
function useCatalogMutation<T>(run: () => Promise<T>, onDone: (data: T) => string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: run,
    onSuccess: (data) => toast.show(onDone(data), "success"),
    onError: (error) => toast.show((error as Error).message, "error"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] }),
  });
}

function ErrorLine({ error }: { error: Error | null }) {
  if (!error) return null;
  const detail = error instanceof AdminApiError ? error.fieldErrors[0]?.message : undefined;
  return (
    <p role="alert" className="mt-2 text-sm font-semibold text-[#93000a]">
      {detail && detail !== error.message ? `${error.message} ${detail}` : error.message}
    </p>
  );
}

const detachedNote = (count: number) => (count > 0 ? ` ${count} ingrédient(s) de recette n'ont plus de produit associé.` : "");

export function DeleteSheetDialog({ sheet, onClose, onDeleted }: { sheet: AdminCatalogSheet; onClose: () => void; onDeleted: () => void }) {
  const listed = sheet.listingsCount;
  const remove = useCatalogMutation(
    () => adminApi<DeleteAdminCatalogSheetResponse>(`catalog/sheets/${encodeURIComponent(sheet.id)}?withListings=${listed > 0}`, { method: "DELETE" }),
    (data) => {
      onDeleted();
      return `Fiche « ${sheet.name} » supprimée${data.listingsDeleted > 0 ? ` avec ${data.listingsDeleted} annonce(s)` : ""}.${detachedNote(data.detachedIngredients)}`;
    }
  );
  return (
    <ConfirmDialog
      open
      title="Supprimer la fiche"
      confirmLabel={listed > 0 ? "Supprimer la fiche et les annonces" : "Supprimer"}
      pending={remove.isPending}
      onConfirm={() => remove.mutate()}
      onClose={onClose}
    >
      {listed > 0 ? (
        <p>
          <strong className="text-foreground-strong">
            {listed} boutique{listed > 1 ? "s proposent" : " propose"}
          </strong>{" "}
          « {sheet.name} » ({listed} annonce{listed > 1 ? "s" : ""}). Supprimer la fiche retire aussi {listed > 1 ? "ces annonces" : "cette annonce"} du site. Les commandes passées gardent leurs lignes.
        </p>
      ) : (
        <p>
          Supprimer définitivement « {sheet.name} » de la base produits ? Aucune boutique ne la propose.
        </p>
      )}
      <ErrorLine error={remove.error} />
    </ConfirmDialog>
  );
}

export function DeleteListingDialog({ listing, onClose, onDeleted }: { listing: AdminListing; onClose: () => void; onDeleted: () => void }) {
  const remove = useCatalogMutation(
    () => adminApi<DeleteAdminListingResponse>(`catalog/listings/${encodeURIComponent(listing.id)}`, { method: "DELETE" }),
    (data) => {
      onDeleted();
      return `« ${listing.name} » retiré de ${listing.shop.name}.${detachedNote(data.detachedIngredients)}`;
    }
  );
  return (
    <ConfirmDialog open title="Supprimer l'annonce" confirmLabel="Supprimer" pending={remove.isPending} onConfirm={() => remove.mutate()} onClose={onClose}>
      <p>
        Supprimer définitivement « {listing.name} » de la boutique <strong className="text-foreground-strong">{listing.shop.name}</strong> ? Les commandes passées gardent leurs lignes.
        {listing.isFromGlobalCatalog && " La fiche de la base produits est conservée : la boutique peut la proposer à nouveau."}
      </p>
      <ErrorLine error={remove.error} />
    </ConfirmDialog>
  );
}

function FormActions({ pending, onClose }: { pending: boolean; onClose: () => void }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" onClick={onClose} className={adminButtonClass("outline")}>
        Annuler
      </button>
      <button type="submit" disabled={pending} className={adminButtonClass("dark")}>
        {pending ? "En cours…" : "Enregistrer"}
      </button>
    </div>
  );
}

export function RenameListingDialog({ listing, onClose }: { listing: AdminListing; onClose: () => void }) {
  const id = useId();
  const [name, setName] = useState(listing.name);
  const parsed = updateAdminListingSchema.safeParse({ name });
  const rename = useCatalogMutation(
    () => adminApi(`catalog/listings/${encodeURIComponent(listing.id)}`, { method: "PATCH", body: { name } }),
    () => {
      onClose();
      return "Nom de l'annonce mis à jour.";
    }
  );
  return (
    <Dialog open onClose={onClose} title="Renommer l'annonce">
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed.success) rename.mutate();
        }}
      >
        <p className="text-sm text-ink-muted">Seule l&apos;annonce de {listing.shop.name} change ; la fiche commune et les autres boutiques gardent leur nom.</p>
        <Field label="Nom" htmlFor={id} error={parsed.success ? undefined : parsed.error.issues[0]?.message}>
          <input id={id} value={name} maxLength={120} onChange={(event) => setName(event.target.value)} className={ADMIN_FIELD_CLASS} />
        </Field>
        <ErrorLine error={rename.error} />
        <FormActions pending={rename.isPending} onClose={onClose} />
      </form>
    </Dialog>
  );
}

function Field({ label, htmlFor, error, children }: { label: string; htmlFor: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-foreground-strong">
        {label}
      </label>
      {children}
      {error && <p className="text-xs font-semibold text-[#93000a]">{error}</p>}
    </div>
  );
}

export function EditSheetDialog({ sheet, onClose }: { sheet: AdminCatalogSheet; onClose: () => void }) {
  const id = useId();
  const initial = { name: sheet.name, brand: sheet.brand ?? "", categorySlug: sheet.category, subcategory: sheet.subcategory ?? "", packagingLabel: sheet.packagingLabel };
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const update = (field: keyof typeof values, value: string) => setValues((current) => ({ ...current, [field]: value }));

  const options = subcategoriesOf(values.categorySlug);
  /** A value imported outside the list stays selectable as long as the aisle doesn't change. */
  const offList = values.categorySlug === sheet.category && sheet.subcategory && !options.includes(sheet.subcategory) ? sheet.subcategory : null;

  const changes = Object.fromEntries(Object.entries(values).filter(([field, value]) => value !== initial[field as keyof typeof initial]));
  const save = useCatalogMutation(
    () => adminApi<UpdateAdminCatalogSheetResponse>(`catalog/sheets/${encodeURIComponent(sheet.id)}`, { method: "PATCH", body: changes satisfies UpdateAdminCatalogSheetRequest }),
    (data) => {
      onClose();
      const followed = Math.max(data.listingsRenamed, data.listingsRepackaged, data.listingsMoved);
      return `Fiche mise à jour${followed > 0 ? `, ainsi que les annonces concernées (${followed})` : ""}.`;
    }
  );

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (Object.keys(changes).length === 0) return onClose();
    const parsed = updateAdminCatalogSheetSchema.safeParse(changes);
    setErrors(parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
    if (parsed.success) save.mutate();
  }

  return (
    <Dialog open onClose={onClose} title="Modifier la fiche" className="max-h-[90vh] overflow-y-auto">
      <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
        <Field label="Nom" htmlFor={`${id}-name`} error={errors.name}>
          <input id={`${id}-name`} value={values.name} maxLength={120} onChange={(event) => update("name", event.target.value)} className={ADMIN_FIELD_CLASS} />
        </Field>
        <Field label="Marque" htmlFor={`${id}-brand`} error={errors.brand}>
          <input id={`${id}-brand`} value={values.brand} maxLength={80} onChange={(event) => update("brand", event.target.value)} className={ADMIN_FIELD_CLASS} />
        </Field>
        <Field label="Rayon" htmlFor={`${id}-aisle`} error={errors.categorySlug}>
          <select
            id={`${id}-aisle`}
            value={values.categorySlug}
            onChange={(event) => {
              const categorySlug = event.target.value;
              const subcategory = categorySlug === sheet.category ? initial.subcategory : (normalizeCatalogSubcategory(categorySlug, values.subcategory) ?? "");
              setValues((current) => ({ ...current, categorySlug, subcategory }));
            }}
            className={ADMIN_FIELD_CLASS}
          >
            {catalogCategorySlugSchema.options.map((slug) => (
              <option key={slug} value={slug}>
                {AISLE_LABELS.get(slug) ?? slug}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Sous-catégorie" htmlFor={`${id}-subcategory`} error={errors.subcategory}>
          <select id={`${id}-subcategory`} value={values.subcategory} onChange={(event) => update("subcategory", event.target.value)} className={ADMIN_FIELD_CLASS}>
            <option value="">— aucune —</option>
            {offList && <option value={offList}>{offList} (hors liste)</option>}
            {options.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Conditionnement" htmlFor={`${id}-packaging`} error={errors.packagingLabel}>
          <input id={`${id}-packaging`} value={values.packagingLabel} maxLength={80} onChange={(event) => update("packagingLabel", event.target.value)} className={ADMIN_FIELD_CLASS} />
        </Field>
        {sheet.listingsCount > 0 && (
          <p className="text-xs leading-5 text-ink-muted">
            Les annonces des boutiques qui portent encore l&apos;ancien nom, conditionnement ou rayon suivent la fiche ; une annonce renommée à part garde son nom.
          </p>
        )}
        <ErrorLine error={save.error} />
        <FormActions pending={save.isPending} onClose={onClose} />
      </form>
    </Dialog>
  );
}
