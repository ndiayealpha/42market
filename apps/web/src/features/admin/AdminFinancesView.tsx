"use client";

import { ADMIN_FINANCE_PERIODS, ADMIN_TRANSACTION_FILTERS, type AdminFinancesDto, type AdminTransactionFilter, type AdminTransactionsPage } from "@42markets/contracts";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { formatNumber, formatPrice } from "@/src/lib/format";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";

import { formatDateTime, PAYMENT_STATUS_LABELS, STRIPE_STATUS_LABELS } from "./admin-labels";
import { AdminPage } from "./AdminShell";
import { AdminCard, AdminCardHeader, AdminEmpty, AdminError, AdminPagination, AdminPill, AdminSkeletonBlock, AdminSkeletonRows, AdminTable, FilterTabs, KpiCard, rowTone, Td, Th } from "./ui/admin-ui";
import { adminListQuery, useAdminListParams } from "./use-admin-params";

type Period = (typeof ADMIN_FINANCE_PERIODS)[number];
const TRANSACTION_LABELS: Record<AdminTransactionFilter, string> = { all: "Toutes", succeeded: "Réussies", pending: "En cours", failed: "Échouées", cancelled: "Annulées" };
const LIMIT = 20;

/**
 * Figma "Finances, Commissions & Pubs", on what the platform really runs:
 * card payments through Stripe Connect (the shop's share goes straight to
 * its Stripe account, the platform keeps its fee), on-site payments at the
 * counter. No manual payouts and no ad sales exist, so none are shown.
 */
export function AdminFinancesView() {
  const params = useAdminListParams(ADMIN_TRANSACTION_FILTERS, { filter: "paiements" });
  const rawPeriod = params.searchParams.get("periode");
  const period: Period = (ADMIN_FINANCE_PERIODS as readonly string[]).includes(rawPeriod ?? "") ? (rawPeriod as Period) : "30";
  const finances = useQuery({
    queryKey: ["admin", "finances", period],
    queryFn: () => adminApi<AdminFinancesDto>(`finances?period=${period}`),
    placeholderData: keepPreviousData,
  });
  const transactions = useQuery({
    queryKey: ["admin", "finances", "transactions", period, params.filter, params.cursor],
    queryFn: () => adminApi<AdminTransactionsPage>(`finances/transactions?${adminListQuery({ period, filter: params.filter, cursor: params.cursor, limit: LIMIT })}`),
    placeholderData: keepPreviousData,
  });
  const data = finances.data;

  return (
    <AdminPage title="Finances & Commissions">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          label="Période"
          value={period}
          onChange={(value) => params.update({ periode: value === "30" ? null : value })}
          options={ADMIN_FINANCE_PERIODS.map((value) => ({ value, label: `${value} jours` }))}
        />
        {data && !data.stripeEnabled && (
          <AdminPill tone="warning" className="text-[13px]">
            Paiement par carte désactivé sur cet environnement
          </AdminPill>
        )}
      </div>

      {finances.isError && <AdminError onRetry={() => finances.refetch()}>Impossible de charger les finances.</AdminError>}
      {!data && finances.isPending && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <AdminSkeletonBlock key={index} className="h-32" />
          ))}
        </div>
      )}
      {data && (
        <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-4 ${finances.isPlaceholderData ? "opacity-60" : ""}`}>
          <KpiCard tone="dark" label={`Commission plateforme (${formatNumber(data.commission.percent)} %)`} value={formatPrice(data.commission.amount)} detail="Prélevée sur les paiements carte encaissés" />
          <KpiCard label="Volume d'affaires" value={formatPrice(data.salesVolume)} detail="Commandes retirées, carte et sur place" icon="basket" />
          <KpiCard label="Encaissé par carte" value={formatPrice(data.cardCaptured)} detail="Versé aux épiceries via Stripe Connect, commission déduite" icon="credit-card" />
          <KpiCard label="Payé sur place" value={formatPrice(data.onsiteVolume)} detail="Réglé directement à l'épicerie" icon="store" />
        </div>
      )}

      {data && (
        <AdminCard aria-labelledby="by-shop-title">
          <AdminCardHeader id="by-shop-title" title="Par épicerie" subtitle={`Commandes retirées sur ${data.periodDays} jours. Les virements sont faits automatiquement par Stripe.`} />
          {data.byShop.length === 0 ? (
            <AdminEmpty title="Aucune vente sur la période" icon="credit-card" />
          ) : (
            <AdminTable caption="Ventilation par épicerie" minWidth={820}>
              <thead>
                <tr>
                  <Th>Épicerie</Th>
                  <Th>Compte Stripe</Th>
                  <Th align="right">Carte encaissée</Th>
                  <Th align="right">Commission</Th>
                  <Th align="right">Net épicerie</Th>
                  <Th align="right">Sur place</Th>
                </tr>
              </thead>
              <tbody>
                {data.byShop.map((row) => {
                  const stripe = STRIPE_STATUS_LABELS[row.stripeAccountStatus];
                  return (
                    <tr key={row.shop.id} className="border-t border-(--merchant-line-soft)">
                      <Td>
                        <Link href={`${routes.admin.shops}?q=${encodeURIComponent(row.shop.name)}`} className="font-semibold text-(--merchant-ink) hover:underline">
                          {row.shop.name}
                        </Link>
                        <p className="text-xs text-ink-muted">{row.shop.city}</p>
                      </Td>
                      <Td>
                        <AdminPill tone={stripe.tone}>{stripe.label}</AdminPill>
                      </Td>
                      <Td align="right" className="tabular-nums">
                        {formatPrice(row.cardCaptured)}
                      </Td>
                      <Td align="right" className="tabular-nums text-ink-muted">
                        {formatPrice(row.commission)}
                      </Td>
                      <Td align="right" className="font-semibold tabular-nums text-(--merchant-ink)">
                        {formatPrice(row.net)}
                      </Td>
                      <Td align="right" className="tabular-nums">
                        {formatPrice(row.onsiteVolume)}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </AdminTable>
          )}
        </AdminCard>
      )}

      <AdminCard aria-labelledby="transactions-title">
        <AdminCardHeader id="transactions-title" title="Paiements par carte" subtitle="Commandes payées en ligne passées sur la période, par issue du paiement." />
        <div className="border-b border-(--merchant-line-soft) px-6 py-4">
          <FilterTabs
            label="Issue du paiement"
            value={params.filter}
            onChange={params.setFilter}
            options={ADMIN_TRANSACTION_FILTERS.map((value) => ({
              value,
              label: TRANSACTION_LABELS[value],
              count: data?.payments[value].count,
              tone: value === "failed" ? ("danger" as const) : undefined,
            }))}
          />
        </div>
        {transactions.isError ? (
          <div className="p-6">
            <AdminError onRetry={() => transactions.refetch()}>Impossible de charger les paiements.</AdminError>
          </div>
        ) : transactions.data && transactions.data.transactions.length === 0 ? (
          <AdminEmpty title="Aucun paiement" icon="credit-card">
            Aucun paiement par carte dans cette catégorie sur la période.
          </AdminEmpty>
        ) : (
          <AdminTable caption="Paiements par carte" minWidth={820}>
            <thead>
              <tr>
                <Th>Commande</Th>
                <Th>Épicerie</Th>
                <Th>Client</Th>
                <Th>Statut</Th>
                <Th align="right">Montant</Th>
                <Th align="right">Commission</Th>
              </tr>
            </thead>
            {!transactions.data ? (
              <AdminSkeletonRows columns={6} />
            ) : (
              <tbody className={transactions.isPlaceholderData ? "opacity-60" : ""}>
                {transactions.data.transactions.map((transaction) => {
                  const status = PAYMENT_STATUS_LABELS[transaction.paymentStatus];
                  return (
                    <tr key={transaction.orderId} className={`border-t border-(--merchant-line-soft) ${rowTone(transaction.paymentStatus === "FAILED" ? "rose" : null)}`}>
                      <Td>
                        <Link href={routes.admin.order(transaction.orderId)} className="font-semibold text-(--merchant-ink) hover:underline">
                          {transaction.reference}
                        </Link>
                        <p className="text-xs text-ink-muted">{formatDateTime(transaction.createdAtIso)}</p>
                      </Td>
                      <Td>{transaction.shopName}</Td>
                      <Td>{transaction.customerName}</Td>
                      <Td>
                        <AdminPill tone={status.tone}>{status.label}</AdminPill>
                      </Td>
                      <Td align="right" className="font-semibold tabular-nums text-(--merchant-ink)">
                        {formatPrice(transaction.amount)}
                      </Td>
                      <Td align="right" className="tabular-nums text-ink-muted">
                        {transaction.fee === null ? "—" : formatPrice(transaction.fee)}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </AdminTable>
        )}
        {transactions.data && (
          <AdminPagination
            cursor={params.cursor}
            limit={LIMIT}
            totalCount={transactions.data.totalCount}
            shownCount={transactions.data.transactions.length}
            noun={["paiement", "paiements"]}
            onCursorChange={params.setCursor}
          />
        )}
      </AdminCard>
    </AdminPage>
  );
}
