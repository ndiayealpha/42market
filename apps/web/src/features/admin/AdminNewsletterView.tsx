"use client";

import type { AdminNewsletterResponse } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";

import { Card } from "@/src/components/atoms/Card/Card";
import { adminApi } from "@/src/lib/backend/admin-api";
import { formatLongDate } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

/**
 * Footer "Newsletter Bons Plans": addresses confirmed by e-mail (double
 * opt-in), latest first. The CSV holds only active subscribers — the list a
 * mailing may use; e-mails stay within the team.
 */
export function AdminNewsletterView() {
  const query = useQuery({ queryKey: ["admin", "newsletter"], queryFn: () => adminApi<AdminNewsletterResponse>("newsletter") });
  const data = query.data;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {data
            ? `${data.activeCount} abonné${data.activeCount > 1 ? "s" : ""} actif${data.activeCount > 1 ? "s" : ""}${data.unsubscribedCount > 0 ? ` · ${data.unsubscribedCount} désinscrit${data.unsubscribedCount > 1 ? "s" : ""}` : ""}. Seules les adresses confirmées par e-mail sont comptées.`
            : "Inscriptions confirmées par e-mail."}
        </p>
        <a href={routes.admin.newsletterCsv} className="rounded-xl bg-catalog-chip px-4 py-2 text-sm font-bold text-foreground-strong hover:bg-catalog-chip-hover" download>
          Exporter les abonnés actifs (CSV)
        </a>
      </div>

      {query.isError ? (
        <p className="text-sm text-danger">{query.error.message}</p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : data.subscribers.length === 0 ? (
        <Card variant="elevated">
          <p className="text-sm text-muted-foreground">Aucune inscription confirmée pour l&apos;instant.</p>
        </Card>
      ) : (
        <Card variant="elevated" className="overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-catalog-line text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">E-mail</th>
                <th scope="col" className="px-4 py-3 font-semibold">Inscription</th>
                <th scope="col" className="px-4 py-3 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-catalog-line">
              {data.subscribers.map((subscriber) => (
                <tr key={subscriber.id}>
                  <td className="px-4 py-3 font-semibold text-foreground-strong">{subscriber.email}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatLongDate(subscriber.consentedAtIso)}</td>
                  <td className="px-4 py-3">
                    {subscriber.unsubscribedAtIso ? (
                      <span className="text-muted-foreground">Désinscrit le {formatLongDate(subscriber.unsubscribedAtIso)}</span>
                    ) : (
                      <span className="font-semibold text-catalog-success">Abonné</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
