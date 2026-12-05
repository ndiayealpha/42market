"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Badge } from "@/src/components/atoms/Badge/Badge";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useMerchantStats } from "@/src/hooks/useMerchantOrders";
import { routes } from "@/src/lib/routing/routes";

import { MERCHANT_BOTTOM_NAV_TABS } from "../MerchantBottomNav/MerchantBottomNav.constants";

export interface MerchantHeaderProps {
  merchantName?: string;
  /** Orders waiting to be prepared — the bell's badge. Defaults to the live count from the active shop's orders. */
  notificationCount?: number;
  /** Shop switcher + "Espace personnel" link (see `SpaceSwitcher`). */
  switcher?: React.ReactNode;
}

/**
 * Desktop-only site chrome for the merchant back-office (`hidden md:block`).
 * On mobile, `MerchantBottomNav` + `MerchantPageHeader`'s top bar already
 * carry navigation and the title/bell row, so this stays out of the way
 * there. Shares its destinations with `MerchantBottomNav`
 * (`MERCHANT_BOTTOM_NAV_TABS`) so the two navs never drift apart.
 */
export function MerchantHeader({ merchantName, notificationCount, switcher }: MerchantHeaderProps) {
  const pathname = usePathname();
  const { stats } = useMerchantStats({ enabled: notificationCount === undefined });
  const pendingCount = notificationCount ?? stats?.orderCounts["a-preparer"] ?? 0;

  return (
    <header className="sticky top-0 z-40 hidden border-b border-border bg-surface md:block">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 xl:px-0">
        <Link href={routes.commercant.root} className="flex shrink-0 items-center gap-2 text-base font-extrabold text-foreground-strong">
          <Icon name="store" size={22} decorative />
          Espace Commerçant
        </Link>

        <nav aria-label="Navigation principale commerçant" className="flex items-center gap-1">
          {MERCHANT_BOTTOM_NAV_TABS.map((tab) => {
            const isActive = tab.href === pathname || (tab.href !== routes.commercant.root && pathname.startsWith(tab.href));

            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
                  isActive ? "bg-catalog-chip text-foreground-strong" : "text-muted-foreground hover:text-foreground-strong"
                }`}
              >
                <Icon name={tab.icon} size={18} decorative />
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-4">
          <Link
            href={routes.commercant.orders}
            aria-label="Voir les commandes"
            className="relative inline-flex h-9 w-9 items-center justify-center text-foreground-strong"
          >
            <Icon name="bell" size={20} decorative />
            {pendingCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5">
                <Badge variant="count" color="danger">
                  {pendingCount}
                </Badge>
              </span>
            )}
          </Link>
          {switcher}
          {merchantName && (
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground-strong">
              <Icon name="user" size={18} decorative />
              {merchantName}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
