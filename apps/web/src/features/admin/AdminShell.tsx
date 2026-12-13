"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

const TABS = [
  { href: routes.admin.root, label: "Tableau de bord" },
  { href: routes.admin.applications, label: "Épiceries" },
  { href: routes.admin.messages, label: "Messages" },
  { href: routes.admin.reviews, label: "Avis" },
  { href: routes.admin.waitlist, label: "Liste d'attente" },
  { href: routes.admin.homePromos, label: "Page d'accueil" },
];

/** Plain, functional frame for the platform team — not a customer-facing screen. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="flex items-center gap-2 font-heading text-base font-extrabold text-foreground-strong">
            <Icon name="shield" size={18} decorative />
            42 Markets · Administration
          </p>
          <nav aria-label="Administration" className="flex flex-wrap items-center gap-1">
            {TABS.map((tab) => {
              const isActive = tab.href === routes.admin.root ? pathname === tab.href : pathname.startsWith(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ${isActive ? "bg-foreground-strong text-white" : "text-foreground hover:bg-catalog-chip"}`}
                >
                  {tab.label}
                </Link>
              );
            })}
            <Link href={routes.main.home} className="ml-2 text-sm text-muted-foreground underline-offset-2 hover:underline">
              Retour au site
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
