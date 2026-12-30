"use client";

import type { AdminIntervention, AdminOverviewDto } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { formatNumber, formatPrice } from "@/src/lib/format";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";

import { formatDateTime, ORDER_INCIDENT_LABELS, trendPercent } from "./admin-labels";
import { AdminPage } from "./AdminShell";
import { AdminCard, AdminCardHeader, AdminEmpty, AdminError, AdminPill, AdminSkeletonBlock, adminButtonClass, KpiCard, Thumb } from "./ui/admin-ui";

const INTERVENTION_ICONS: Record<AdminIntervention["kind"], IconName> = { APPLICATION: "store", CONTACT: "mail", ORDER: "package" };

/** Figma "Tableau de bord": 4 KPIs over 30 days, the intervention queue, the top shops. */
export function AdminOverviewView() {
  const overview = useQuery({ queryKey: ["admin", "overview"], queryFn: () => adminApi<AdminOverviewDto>("overview") });
  const data = overview.data;

  return (
    <AdminPage
      title="Vue globale de la plateforme"
      actions={
        // A plain link: the browser downloads the file through the session proxy.
        <a href={routes.admin.exportXlsx} download className={adminButtonClass("outline")}>
          Exporter en Excel
        </a>
      }
    >
      {overview.isError && <AdminError onRetry={() => overview.refetch()}>Impossible de charger la vue globale.</AdminError>}
      {overview.isPending && (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <AdminSkeletonBlock key={index} className="h-36" />
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <AdminSkeletonBlock className="h-80" />
            <AdminSkeletonBlock className="h-80" />
          </div>
        </>
      )}
      {data && <OverviewBody data={data} />}
    </AdminPage>
  );
}

function OverviewBody({ data }: { data: AdminOverviewDto }) {
  const trend = trendPercent(data.salesVolume.amount, data.salesVolume.previousAmount);
  const { interventions } = data;
  return (
    <>
      <p className="-mt-2 text-sm text-ink-muted">Chiffres des {data.periodDays} derniers jours, calculés sur les commandes réelles.</p>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          tone="dark"
          label={`Volume d'affaires (${data.periodDays} j)`}
          value={formatPrice(data.salesVolume.amount)}
          badge={trend ? <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold text-white">{trend}</span> : undefined}
          detail={
            <>
              Commission plateforme ({formatNumber(data.commission.percent)} %) : <strong className="font-semibold text-catalog-badge-cream">{formatPrice(data.commission.amount)}</strong>
            </>
          }
        />
        <KpiCard
          label="Épiceries en ligne"
          value={formatNumber(data.shops.listed)}
          icon="store"
          href={routes.admin.shops}
          detail={
            data.shops.topCities.length > 0 ? data.shops.topCities.map((city) => `${city.city} (${city.count})`).join(" • ") : "Aucune épicerie en ligne pour l'instant."
          }
        />
        <KpiCard
          label={`Clients actifs (${data.periodDays} j)`}
          value={formatNumber(data.customers.active)}
          icon="user"
          href={routes.admin.customers}
          detail={
            <>
              {formatNumber(data.customers.orders)} commande{data.customers.orders > 1 ? "s" : ""}
              {data.customers.completionPercent !== null && <> • {formatNumber(data.customers.completionPercent)} % retirées</>}
            </>
          }
        />
        <KpiCard
          tone={interventions.total > 0 ? "alert" : "light"}
          label="Interventions requises"
          value={formatNumber(interventions.total)}
          icon="help-circle"
          detail={
            interventions.total > 0 ? (
              <span className="flex flex-wrap gap-1.5">
                {interventions.pendingApplications > 0 && <AdminPill tone="warning">{interventions.pendingApplications} KYC</AdminPill>}
                {interventions.orderIncidents > 0 && <AdminPill tone="danger">{interventions.orderIncidents} incident{interventions.orderIncidents > 1 ? "s" : ""}</AdminPill>}
                {interventions.newContactRequests > 0 && <AdminPill tone="neutral">{interventions.newContactRequests} message{interventions.newContactRequests > 1 ? "s" : ""}</AdminPill>}
              </span>
            ) : (
              "Rien à traiter."
            )
          }
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <AdminCard aria-labelledby="queue-title">
          <AdminCardHeader
            id="queue-title"
            title="Interventions prioritaires"
            subtitle="Demandes d'ouverture, commandes en incident (7 derniers jours) et messages non traités — les plus anciens d'abord."
          />
          {interventions.queue.length === 0 ? (
            <AdminEmpty title="Aucune intervention en attente" icon="check-circle">
              Les nouvelles demandes d&apos;ouverture, incidents de commande et messages de contact apparaîtront ici.
            </AdminEmpty>
          ) : (
            <ul className="divide-y divide-(--merchant-line-soft)">
              {interventions.queue.map((item) => (
                <InterventionRow key={`${item.kind}-${item.id}`} item={item} />
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard aria-labelledby="top-title">
          <AdminCardHeader id="top-title" title="Top épiceries" subtitle={`Ventes remises sur ${data.periodDays} jours`} />
          {data.topShops.length === 0 ? (
            <AdminEmpty title="Pas encore de ventes" icon="store">
              Le classement se remplit dès les premières commandes retirées.
            </AdminEmpty>
          ) : (
            <ol className="divide-y divide-(--merchant-line-soft)">
              {data.topShops.map((shop, index) => (
                <li key={shop.id} className="flex items-center gap-3 px-6 py-4">
                  <span className="w-5 text-sm font-bold text-ink-muted">{index + 1}</span>
                  <Thumb src={shop.imageUrl} />
                  <div className="min-w-0 flex-1">
                    <Link href={`${routes.admin.shops}?q=${encodeURIComponent(shop.name)}`} className="block truncate font-semibold text-(--merchant-ink) hover:underline">
                      {shop.name}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {shop.city} • {shop.completedOrders} commande{shop.completedOrders > 1 ? "s" : ""}
                      {shop.reliabilityPercent !== null && <> • fiabilité {formatNumber(shop.reliabilityPercent)} %</>}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-(--merchant-ink)">{formatPrice(shop.revenue)}</span>
                </li>
              ))}
            </ol>
          )}
        </AdminCard>
      </div>
    </>
  );
}

function InterventionRow({ item }: { item: AdminIntervention }) {
  const pill =
    item.kind === "APPLICATION" ? (
      <AdminPill tone="warning">Validation KYC</AdminPill>
    ) : item.kind === "CONTACT" ? (
      <AdminPill tone="neutral">Message</AdminPill>
    ) : (
      <AdminPill tone="danger">{item.incident ? ORDER_INCIDENT_LABELS[item.incident] : "Incident"}</AdminPill>
    );
  const action = item.kind === "APPLICATION" ? "Examiner" : item.kind === "CONTACT" ? "Lire" : "Voir";
  return (
    <li className={`flex flex-wrap items-center gap-4 px-6 py-4 ${item.kind === "ORDER" ? "bg-[#fff5f5]" : item.kind === "APPLICATION" ? "bg-[#fffcf1]" : ""}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-(--merchant-line) bg-surface text-(--merchant-ink)">
        <Icon name={INTERVENTION_ICONS[item.kind]} size={18} decorative />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-(--merchant-ink)">{item.title}</p>
          {pill}
        </div>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          {item.detail} • {formatDateTime(item.createdAtIso)}
        </p>
      </div>
      <Link href={item.href} className={adminButtonClass(item.kind === "ORDER" ? "dark" : "outline", "sm")}>
        {action}
        <span className="sr-only"> : {item.title}</span>
      </Link>
    </li>
  );
}
