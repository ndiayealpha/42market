import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

/** Shared frame of the account sub-pages (informations, sécurité): back to the profile + a title. */
export function AccountPageShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <div className="flex flex-col gap-2">
        <Link href={routes.main.profile} className="flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground-strong">
          <Icon name="chevron-left" size={16} decorative />
          Mon profil
        </Link>
        <h1 className="font-heading text-2xl font-extrabold text-foreground-strong">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}
