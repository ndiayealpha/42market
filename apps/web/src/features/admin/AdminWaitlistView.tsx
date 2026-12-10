"use client";

import type { AdminWaitlistResponse } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";

import { Card } from "@/src/components/atoms/Card/Card";
import { adminApi } from "@/src/lib/backend/admin-api";
import { formatLongDate } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

/**
 * "Pas d'épicerie près de chez moi": confirmed requests per postal code,
 * busiest first — where to recruit the next shops. The CSV (with e-mails)
 * is for the team only and must not leave it.
 */
export function AdminWaitlistView() {
  const query = useQuery({ queryKey: ["admin", "waitlist"], queryFn: () => adminApi<AdminWaitlistResponse>("waitlist") });
  const data = query.data;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-extrabold text-foreground-strong">Liste d&apos;attente</h1>
          <p className="text-sm text-muted-foreground">
            Inscriptions confirmées par e-mail, par code postal.
            {data && data.unconfirmedCount > 0 && ` ${data.unconfirmedCount} en attente de confirmation (non comptées).`}
          </p>
        </div>
        <a href={routes.admin.waitlistCsv} className="rounded-xl bg-catalog-chip px-4 py-2 text-sm font-bold text-foreground-strong hover:bg-catalog-chip-hover" download>
          Exporter en CSV
        </a>
      </div>

      {query.isError ? (
        <p className="text-sm text-danger">{query.error.message}</p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : data.areas.length === 0 ? (
        <Card variant="elevated">
          <p className="text-sm text-muted-foreground">Aucune inscription confirmée pour l&apos;instant.</p>
        </Card>
      ) : (
        <Card variant="elevated" className="overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-catalog-line text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Code postal</th>
                <th scope="col" className="px-4 py-3 font-semibold">Ville</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Clients</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Épiciers</th>
                <th scope="col" className="px-4 py-3 font-semibold">Dernière inscription</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-catalog-line">
              {data.areas.map((area) => (
                <tr key={area.postalCode}>
                  <td className="px-4 py-3 font-semibold text-foreground-strong">{area.postalCode}</td>
                  <td className="px-4 py-3">{area.city}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{area.customers}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{area.merchants}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatLongDate(area.latestAtIso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
