"use client";

import { ADMIN_ORDER_FILTERS, type AdminOrderFilter, type AdminOrderRow, type AdminOrdersPage } from "@42markets/contracts";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { formatPrice } from "@/src/lib/format";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";

import { formatDateTime, orderPill } from "./admin-labels";
import { AdminPage } from "./AdminShell";
import { AdminCard, AdminEmpty, AdminError, AdminPagination, AdminPill, AdminSearch, AdminSkeletonRows, AdminTable, adminButtonClass, FilterTabs, rowTone, Td, Th } from "./ui/admin-ui";
import { adminListQuery, useAdminListParams } from "./use-admin-params";

const FILTER_LABELS: Record<AdminOrderFilter, string> = {
  all: "Toutes",
  incidents: "Incidents",
  resolved: "Incidents traités",
  "in-progress": "En cours",
  ready: "Prêtes",
  completed: "Retirées",
  cancelled: "Annulées",
};
const LIMIT = 20;

/** Figma "Commandes & Litiges": every order of the platform, incidents first-class, CSV export. */
export function AdminOrdersView() {
  const params = useAdminListParams(ADMIN_ORDER_FILTERS);
  const orders = useQuery({
    queryKey: ["admin", "orders", params.filter, params.q, params.cursor],
    queryFn: () => adminApi<AdminOrdersPage>(`orders?${adminListQuery({ filter: params.filter, q: params.q, cursor: params.cursor, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  });
  const csvHref = `${routes.admin.ordersCsv}?${adminListQuery({ filter: params.filter, q: params.q })}`;

  return (
    <AdminPage
      title="Commandes & Litiges"
      actions={
        <a href={csvHref} download className={adminButtonClass("outline")}>
          Exporter CSV
        </a>
      }
    >
      <AdminCard>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--merchant-line-soft) px-6 py-5">
          <FilterTabs
            label="Filtrer les commandes"
            value={params.filter}
            onChange={params.setFilter}
            options={ADMIN_ORDER_FILTERS.map((value) => ({ value, label: FILTER_LABELS[value], count: orders.data?.counts[value], tone: value === "incidents" ? "danger" : undefined }))}
          />
          <AdminSearch label="Rechercher une commande" placeholder="Référence, client, épicerie…" value={params.q} onSearch={params.setQ} />
        </div>
        {params.filter === "incidents" && (
          <p className="border-b border-(--merchant-line-soft) bg-[#fff5f5] px-6 py-3 text-[13px] text-[#93000a]">
            Paiement échoué, refus de l&apos;épicerie, commande expirée ou produits manquants à la préparation. Une fois traité depuis la fiche de la commande,
            l&apos;incident passe dans « Incidents traités ».
          </p>
        )}
        {orders.isError ? (
          <div className="p-6">
            <AdminError onRetry={() => orders.refetch()}>Impossible de charger les commandes.</AdminError>
          </div>
        ) : orders.data && orders.data.orders.length === 0 ? (
          <AdminEmpty title="Aucune commande" icon="package">
            {params.q ? `Aucun résultat pour « ${params.q} ».` : params.filter === "incidents" ? "Aucun incident à traiter : tout va bien." : params.filter === "resolved" ? "Aucun incident traité pour l'instant." : "Aucune commande dans cette catégorie."}
          </AdminEmpty>
        ) : (
          <AdminTable caption="Commandes de la plateforme" minWidth={980}>
            <thead>
              <tr>
                <Th>Commande</Th>
                <Th>Client</Th>
                <Th>Épicerie</Th>
                <Th>Statut</Th>
                <Th align="right">Montant</Th>
                <Th align="right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            {!orders.data ? (
              <AdminSkeletonRows columns={6} />
            ) : (
              <tbody className={orders.isPlaceholderData ? "opacity-60" : ""}>
                {orders.data.orders.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </tbody>
            )}
          </AdminTable>
        )}
        {orders.data && (
          <AdminPagination cursor={params.cursor} limit={LIMIT} totalCount={orders.data.totalCount} shownCount={orders.data.orders.length} noun={["commande", "commandes"]} onCursorChange={params.setCursor} />
        )}
      </AdminCard>
    </AdminPage>
  );
}

export function OrderRow({ order, showCustomer = true }: { order: AdminOrderRow; showCustomer?: boolean }) {
  const pill = orderPill(order);
  const openIncident = order.incident !== null && order.incidentResolvedAtIso === null;
  return (
    <tr className={`border-t border-(--merchant-line-soft) ${rowTone(openIncident ? "rose" : null)}`}>
      <Td>
        <Link href={routes.admin.order(order.id)} className="font-semibold text-(--merchant-ink) hover:underline">
          {order.reference}
        </Link>
        <p className="text-xs text-ink-muted">{formatDateTime(order.createdAtIso)}</p>
      </Td>
      {showCustomer && (
        <Td>
          <p className="font-medium text-(--merchant-ink)">{order.customer.name}</p>
          <p className="break-all text-xs text-ink-muted">{order.customer.email}</p>
        </Td>
      )}
      <Td>
        <p className="font-medium text-(--merchant-ink)">{order.shop.name}</p>
        <p className="text-xs text-ink-muted">{order.shop.city}</p>
      </Td>
      <Td>
        <AdminPill tone={pill.tone} dot>
          {pill.label}
        </AdminPill>
        <p className="mt-1 text-xs text-ink-muted">
          {order.paymentMethod === "ONLINE" ? "Carte" : "Sur place"}
          {order.incident && order.incidentResolvedAtIso && " • incident traité"}
        </p>
      </Td>
      <Td align="right">
        <p className="font-semibold tabular-nums text-(--merchant-ink)">{formatPrice(order.orderedAmount - order.missingAmount)}</p>
        {order.missingAmount > 0 && <p className="text-xs text-[#93000a]">−{formatPrice(order.missingAmount)} manquants</p>}
      </Td>
      <Td align="right">
        <Link href={routes.admin.order(order.id)} className={adminButtonClass(openIncident ? "dark" : "outline", "sm")}>
          {openIncident ? "Examiner" : "Détails"}
          <span className="sr-only"> la commande {order.reference}</span>
        </Link>
      </Td>
    </tr>
  );
}
