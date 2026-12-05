"use client";

import type { AdminSummaryDto } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { Card } from "@/src/components/atoms/Card/Card";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";

export function AdminDashboardView() {
  const summary = useQuery({ queryKey: ["admin", "summary"], queryFn: () => adminApi<AdminSummaryDto>("summary") });
  const tiles = [
    { href: routes.admin.applications, count: summary.data?.pendingApplications, label: "demande(s) d'ouverture à vérifier" },
    { href: routes.admin.messages, count: summary.data?.newContactRequests, label: "message(s) de contact non traité(s)" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-heading text-2xl font-extrabold text-foreground-strong">Tableau de bord</h1>
      {summary.isError && <p role="alert" className="text-sm text-danger">Impossible de charger les compteurs.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {tiles.map((tile) => (
          <Link key={tile.href} href={tile.href}>
            <Card variant="elevated" className="flex flex-col gap-1 hover:shadow-lg">
              <span className="font-heading text-4xl font-extrabold text-foreground-strong">{tile.count ?? "…"}</span>
              <span className="text-sm text-muted-foreground">{tile.label}</span>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
