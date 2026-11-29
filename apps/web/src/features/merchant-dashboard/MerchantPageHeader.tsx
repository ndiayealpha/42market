import Link from "next/link";

import { Badge } from "@/src/components/atoms/Badge/Badge";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

export interface MerchantPageHeaderProps {
  title: string;
  /** Defaults to the stocks list — every screen in this journey is reached from there except the dashboard itself. Pass `null` on a bottom-nav root screen (dashboard/commandes/profil/stocks) to hide the back link entirely. */
  backHref?: string | null;
  /** Still a placeholder count — no merchant notifications feed exists yet this phase (see compte-rendu). The bell links to the orders list, the closest real destination for "needs attention" items. */
  notificationCount?: number;
}

/**
 * The back/title/notifications row shared by every merchant screen (fiche
 * produit, stocks list, anti-gaspi, ...) — built once here instead of
 * repeated per page. Renders two responsive layouts: the full mobile app
 * bar (`md:hidden`), and on desktop (`hidden md:flex`) a simple back-link +
 * page heading, since the site-chrome `MerchantHeader` already carries nav
 * and notifications there.
 */
export function MerchantPageHeader({ title, backHref = routes.commercant.stocks, notificationCount = 3 }: MerchantPageHeaderProps) {
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 py-3 md:hidden">
        {backHref ? (
          <Link href={backHref} aria-label="Retour" className="flex h-9 w-9 items-center justify-center text-foreground-strong">
            <Icon name="chevron-left" size={24} decorative />
          </Link>
        ) : (
          <span className="h-9 w-9" aria-hidden />
        )}
        <h1 className="truncate text-base font-bold text-foreground-strong">{title}</h1>
        <Link
          href={routes.commercant.orders}
          aria-label="Voir les commandes"
          className="relative inline-flex h-9 w-9 items-center justify-center text-foreground-strong"
        >
          <Icon name="bell" size={22} decorative />
          {notificationCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5">
              <Badge variant="count" color="danger">
                {notificationCount}
              </Badge>
            </span>
          )}
        </Link>
      </div>

      <div className="hidden flex-col gap-1 py-2 md:flex">
        {backHref && (
          <Link href={backHref} className="inline-flex w-fit items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground-strong">
            <Icon name="chevron-left" size={16} decorative />
            Retour
          </Link>
        )}
        <h1 className="text-2xl font-extrabold text-foreground-strong">{title}</h1>
      </div>
    </>
  );
}
