"use client";

import {
  ADMIN_SHOP_FILTERS,
  type AdminShopFilter,
  type AdminShopRow,
  type AdminShopsPage,
  type MerchantServiceDto,
} from "@42markets/contracts";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Link from "next/link";
import { useId, useState } from "react";

import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { MERCHANT_SERVICE_LABELS } from "@/src/domain/merchant";
import { formatPrice } from "@/src/lib/format";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import {
  formatShortDate,
  shopPill,
  STRIPE_STATUS_LABELS,
} from "./admin-labels";
import { AdminPage, useAdminSummary } from "./AdminShell";
import { useAdminZones } from "./AdminZonesSection";
import {
  AdminCard,
  AdminEmpty,
  AdminError,
  AdminPagination,
  AdminPill,
  AdminSearch,
  AdminSkeletonRows,
  AdminTable,
  adminButtonClass,
  ConfirmDialog,
  FilterTabs,
  rowTone,
  Td,
  Th,
  Thumb,
} from "./ui/admin-ui";
import { adminListQuery, useAdminListParams } from "./use-admin-params";

const FILTER_LABELS: Record<AdminShopFilter, string> = {
  all: "Toutes",
  pending: "En attente KYC",
  active: "Validées",
  suspended: "Suspendues",
};
const LIMIT = 20;

/** Figma "Épiceries & Onboarding": KYC banner, directory with tabs, suspend / reactivate. */
export function AdminShopsView() {
  const params = useAdminListParams(ADMIN_SHOP_FILTERS);
  const shops = useQuery({
    queryKey: ["admin", "shops", params.filter, params.q, params.cursor],
    queryFn: () =>
      adminApi<AdminShopsPage>(
        `shops?${adminListQuery({ filter: params.filter, q: params.q, cursor: params.cursor, limit: LIMIT })}`,
      ),
    placeholderData: keepPreviousData,
  });
  const [target, setTarget] = useState<{
    shop: AdminShopRow;
    status: "ACTIVE" | "SUSPENDED";
  } | null>(null);
  const [servicesShop, setServicesShop] = useState<AdminShopRow | null>(null);
  const [zoneShop, setZoneShop] = useState<AdminShopRow | null>(null);
  const pending = shops.data?.counts.pending ?? 0;
  const pendingAddressChanges =
    useAdminSummary().data?.pendingAddressChanges ?? 0;

  return (
    <AdminPage
      title="Épiceries & Onboarding"
      actions={
        <Link
          href={routes.admin.applications}
          className={adminButtonClass("outline")}
        >
          Toutes les demandes d&apos;ouverture
        </Link>
      }
    >
      {pending > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e3dabd] bg-[#fff7d6] px-6 py-5">
          <div>
            <p className="font-heading text-lg font-semibold text-(--merchant-ink)">
              {pending} dossier{pending > 1 ? "s" : ""} KYC en attente de
              validation
            </p>
            <p className="text-sm text-[#5d4a2f]">
              Vérifiez le SIRET, le Kbis et l&apos;adresse avant de valider
              l&apos;épicerie.
            </p>
          </div>
          <Link
            href={routes.admin.applications}
            className={adminButtonClass("dark")}
          >
            Examiner les dossiers
          </Link>
        </div>
      )}

      {pendingAddressChanges > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e3dabd] bg-[#fff7d6] px-6 py-5">
          <div>
            <p className="font-heading text-lg font-semibold text-(--merchant-ink)">
              {pendingAddressChanges} changement
              {pendingAddressChanges > 1 ? "s" : ""} d&apos;adresse à valider
            </p>
            <p className="text-sm text-[#5d4a2f]">
              Une épicerie qui change de code postal attend votre validation
              avant d&apos;être déplacée sur la carte.
            </p>
          </div>
          <Link
            href={`${routes.admin.applications}#admin-address-changes`}
            className={adminButtonClass("dark")}
          >
            Examiner les changements
          </Link>
        </div>
      )}

      <AdminCard>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--merchant-line-soft) px-6 py-5">
          <FilterTabs
            label="Filtrer les épiceries"
            value={params.filter}
            onChange={params.setFilter}
            options={ADMIN_SHOP_FILTERS.map((value) => ({
              value,
              label: FILTER_LABELS[value],
              count: shops.data?.counts[value],
              tone: value === "pending" ? "cream" : undefined,
            }))}
          />
          <AdminSearch
            label="Rechercher une épicerie"
            placeholder="Nom, ville, SIRET, e-mail…"
            value={params.q}
            onSearch={params.setQ}
          />
        </div>
        {shops.isError ? (
          <div className="p-6">
            <AdminError onRetry={() => shops.refetch()}>
              Impossible de charger les épiceries.
            </AdminError>
          </div>
        ) : shops.data && shops.data.shops.length === 0 ? (
          <AdminEmpty title="Aucune épicerie" icon="store">
            {params.q
              ? `Aucun résultat pour « ${params.q} ».`
              : "Aucune épicerie dans cette catégorie."}
          </AdminEmpty>
        ) : (
          <AdminTable caption="Annuaire des épiceries" minWidth={980}>
            <thead>
              <tr>
                <Th>Épicerie</Th>
                <Th>Gérant</Th>
                <Th>Statut</Th>
                <Th>Paiement carte</Th>
                <Th align="right">Ventes 30 j</Th>
                <Th align="right">Actions</Th>
              </tr>
            </thead>
            {!shops.data ? (
              <AdminSkeletonRows columns={6} />
            ) : (
              <tbody className={shops.isPlaceholderData ? "opacity-60" : ""}>
                {shops.data.shops.map((shop) => (
                  <ShopRow
                    key={shop.id}
                    shop={shop}
                    onStatus={(status) => setTarget({ shop, status })}
                    onServices={() => setServicesShop(shop)}
                    onZone={() => setZoneShop(shop)}
                  />
                ))}
              </tbody>
            )}
          </AdminTable>
        )}
        {shops.data && (
          <AdminPagination
            cursor={params.cursor}
            limit={LIMIT}
            totalCount={shops.data.totalCount}
            shownCount={shops.data.shops.length}
            noun={["épicerie", "épiceries"]}
            onCursorChange={params.setCursor}
          />
        )}
      </AdminCard>

      <ShopStatusDialog target={target} onClose={() => setTarget(null)} />
      {servicesShop && (
        <ShopServicesDialog
          key={servicesShop.id}
          shop={servicesShop}
          onClose={() => setServicesShop(null)}
        />
      )}
      {zoneShop && (
        <ShopZoneDialog
          key={zoneShop.id}
          shop={zoneShop}
          onClose={() => setZoneShop(null)}
        />
      )}
    </AdminPage>
  );
}

function ShopRow({
  shop,
  onStatus,
  onServices,
  onZone,
}: {
  shop: AdminShopRow;
  onStatus: (status: "ACTIVE" | "SUSPENDED") => void;
  onServices: () => void;
  onZone: () => void;
}) {
  const pill = shopPill(shop);
  const stripe = STRIPE_STATUS_LABELS[shop.stripeAccountStatus];
  return (
    <tr
      className={`border-t border-(--merchant-line-soft) ${rowTone(shop.status === "PENDING" ? "cream" : null)}`}
    >
      <Td>
        <div className="flex items-center gap-3">
          <Thumb src={shop.imageUrl} />
          <div className="min-w-0">
            <p className="font-semibold text-(--merchant-ink)">{shop.name}</p>
            <p className="text-xs text-ink-muted">
              {[shop.postalCode, shop.city].filter(Boolean).join(" ")}
              {shop.siret && <> • SIRET {shop.siret}</>}
            </p>
            <p className="text-xs text-ink-muted">
              Zone : {shop.zone ? shop.zone.name : "non définie"}
            </p>
            {shop.services.length > 0 && (
              <p className="text-xs text-ink-muted">
                Services :{" "}
                {shop.services
                  .map(
                    (service) =>
                      MERCHANT_SERVICE_LABELS[service].split(" (")[0],
                  )
                  .join(", ")}
              </p>
            )}
          </div>
        </div>
      </Td>
      <Td>
        {shop.owner ? (
          <>
            <p className="font-medium text-(--merchant-ink)">
              {shop.owner.name}
            </p>
            <p className="break-all text-xs text-ink-muted">
              {shop.owner.email}
            </p>
          </>
        ) : (
          <span className="text-ink-muted">—</span>
        )}
      </Td>
      <Td>
        <AdminPill tone={pill.tone} dot>
          {pill.label}
        </AdminPill>
        <p className="mt-1 text-xs text-ink-muted">
          Inscrite le {formatShortDate(shop.createdAtIso)}
        </p>
      </Td>
      <Td>
        <AdminPill tone={stripe.tone}>{stripe.label}</AdminPill>
      </Td>
      <Td align="right">
        <p className="font-semibold tabular-nums text-(--merchant-ink)">
          {formatPrice(shop.revenue30d)}
        </p>
        <p className="text-xs text-ink-muted">
          {shop.orders30d} commande{shop.orders30d > 1 ? "s" : ""}
        </p>
      </Td>
      <Td align="right">
        <div className="flex flex-wrap justify-end gap-2">
          {shop.status === "PENDING" && shop.application ? (
            <Link
              href={routes.admin.application(shop.application.id)}
              className={adminButtonClass("dark", "sm")}
            >
              Valider KYC<span className="sr-only"> de {shop.name}</span>
            </Link>
          ) : (
            <>
              {shop.application && (
                <Link
                  href={routes.admin.application(shop.application.id)}
                  className={adminButtonClass("outline", "sm")}
                >
                  Dossier<span className="sr-only"> de {shop.name}</span>
                </Link>
              )}
              <button
                type="button"
                onClick={onServices}
                className={adminButtonClass("outline", "sm")}
              >
                Services<span className="sr-only"> de {shop.name}</span>
              </button>
              <button
                type="button"
                onClick={onZone}
                className={adminButtonClass("outline", "sm")}
              >
                Zone<span className="sr-only"> de {shop.name}</span>
              </button>
              {shop.isListed && (
                <a
                  href={routes.main.epicerieDetail(shop.slug)}
                  target="_blank"
                  rel="noreferrer"
                  className={adminButtonClass("outline", "sm")}
                >
                  Voir
                  <span className="sr-only">
                    {" "}
                    la page publique de {shop.name} (nouvel onglet)
                  </span>
                </a>
              )}
              {shop.status === "ACTIVE" && (
                <button
                  type="button"
                  onClick={() => onStatus("SUSPENDED")}
                  className={adminButtonClass("danger-outline", "sm")}
                >
                  Suspendre<span className="sr-only"> {shop.name}</span>
                </button>
              )}
              {shop.status === "SUSPENDED" &&
                shop.application?.status !== "REJECTED" && (
                  <button
                    type="button"
                    onClick={() => onStatus("ACTIVE")}
                    className={adminButtonClass("cream", "sm")}
                  >
                    Réactiver<span className="sr-only"> {shop.name}</span>
                  </button>
                )}
            </>
          )}
        </div>
      </Td>
    </tr>
  );
}

function ShopStatusDialog({
  target,
  onClose,
}: {
  target: { shop: AdminShopRow; status: "ACTIVE" | "SUSPENDED" } | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: (body: { status: "ACTIVE" | "SUSPENDED"; reason?: string }) =>
      adminApi<AdminShopRow>(`shops/${target!.shop.id}/status`, {
        method: "PATCH",
        body,
      }),
    onSuccess: (_, body) => {
      toast.show(
        body.status === "SUSPENDED"
          ? `« ${target!.shop.name} » est suspendue : elle n'apparaît plus aux clients. Le gérant a été prévenu par e-mail.`
          : `« ${target!.shop.name} » est réactivée. Le gérant a été prévenu par e-mail.`,
        "success",
      );
      setReason("");
      onClose();
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.show(error.message, "error"),
  });
  if (!target) return null;
  const suspending = target.status === "SUSPENDED";
  return (
    <ConfirmDialog
      open
      title={
        suspending
          ? `Suspendre « ${target.shop.name} » ?`
          : `Réactiver « ${target.shop.name} » ?`
      }
      confirmLabel={
        suspending ? "Suspendre l'épicerie" : "Réactiver l'épicerie"
      }
      tone={suspending ? "danger" : "dark"}
      pending={mutation.isPending}
      onClose={() => {
        setReason("");
        onClose();
      }}
      onConfirm={() =>
        mutation.mutate({
          status: target.status,
          ...(suspending && reason.trim() ? { reason: reason.trim() } : {}),
        })
      }
      reasonLabel={
        suspending ? "Motif (facultatif, envoyé au gérant)" : undefined
      }
      reason={reason}
      onReasonChange={suspending ? setReason : undefined}
    >
      {suspending ? (
        <p>
          L&apos;épicerie disparaît immédiatement de la recherche, de la carte
          et de sa page publique : plus aucune nouvelle commande. Les commandes
          déjà passées ne sont pas annulées automatiquement. Le gérant est
          prévenu par e-mail.
        </p>
      ) : (
        <p>
          L&apos;épicerie redevient visible pour les clients (si son équipe
          l&apos;avait déjà ouverte). Le gérant est prévenu par e-mail.
        </p>
      )}
    </ConfirmDialog>
  );
}

/** The in-store services the listing shows for this shop (the shop edits them too, in Profil épicerie). */
function ShopServicesDialog({
  shop,
  onClose,
}: {
  shop: AdminShopRow;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [services, setServices] = useState<MerchantServiceDto[]>(shop.services);
  const mutation = useMutation({
    mutationFn: () =>
      adminApi<AdminShopRow>(`shops/${shop.id}/services`, {
        method: "PUT",
        body: { services },
      }),
    onSuccess: () => {
      toast.show(`Services de « ${shop.name} » mis à jour.`, "success");
      onClose();
      void queryClient.invalidateQueries({ queryKey: ["admin", "shops"] });
    },
    onError: (error) => toast.show(error.message, "error"),
  });
  return (
    <ConfirmDialog
      open
      title={`Services de « ${shop.name} »`}
      confirmLabel="Enregistrer"
      tone="dark"
      pending={mutation.isPending}
      onClose={onClose}
      onConfirm={() => mutation.mutate()}
    >
      <p>
        Affichés sur la fiche de l&apos;épicerie dans la liste et utilisés par
        les filtres « Services en boutique ».
      </p>
      <fieldset className="mt-3 flex flex-col gap-2">
        <legend className="sr-only">Services proposés</legend>
        {(
          Object.entries(MERCHANT_SERVICE_LABELS) as Array<
            [MerchantServiceDto, string]
          >
        ).map(([value, label]) => (
          <label
            key={value}
            className="flex items-center gap-2 text-sm text-(--merchant-ink)"
          >
            <Checkbox
              checked={services.includes(value)}
              onChange={() =>
                setServices((current) =>
                  current.includes(value)
                    ? current.filter((service) => service !== value)
                    : [...current, value],
                )
              }
            />
            {label}
          </label>
        ))}
      </fieldset>
    </ConfirmDialog>
  );
}

/** Where the shop belongs. It joins one by itself once geolocated; this corrects it (or detaches it). */
function ShopZoneDialog({
  shop,
  onClose,
}: {
  shop: AdminShopRow;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const zones = useAdminZones();
  const [zoneId, setZoneId] = useState(shop.zone?.id ?? "");
  const selectId = useId();
  const mutation = useMutation({
    mutationFn: () =>
      adminApi<AdminShopRow>(`shops/${shop.id}/zone`, {
        method: "PATCH",
        body: { zoneId: zoneId || null },
      }),
    onSuccess: (saved) => {
      toast.show(
        saved.zone
          ? `« ${shop.name} » est rattachée à la zone ${saved.zone.name}.`
          : `« ${shop.name} » n'est plus rattachée à une zone.`,
        "success",
      );
      onClose();
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.show(error.message, "error"),
  });
  return (
    <ConfirmDialog
      open
      title={`Zone de « ${shop.name} »`}
      confirmLabel="Enregistrer"
      tone="dark"
      pending={mutation.isPending}
      onClose={onClose}
      onConfirm={() => mutation.mutate()}
    >
      <p>
        Une épicerie géolocalisée rejoint seule la zone qui contient son
        adresse. Choisissez-en une autre pour la corriger.
      </p>
      <label
        htmlFor={selectId}
        className="mt-3 block text-sm font-semibold text-foreground-strong"
      >
        Zone
      </label>
      <select
        id={selectId}
        value={zoneId}
        onChange={(event) => setZoneId(event.target.value)}
        disabled={zones.isPending}
        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong"
      >
        <option value="">Aucune zone</option>
        {zones.data?.map((zone) => (
          <option key={zone.id} value={zone.id}>
            {zone.name}
            {zone.isActive ? "" : " (inactive)"}
          </option>
        ))}
      </select>
      {zones.isError && (
        <p role="alert" className="mt-2 text-sm text-danger">
          Impossible de charger les zones.
        </p>
      )}
    </ConfirmDialog>
  );
}
