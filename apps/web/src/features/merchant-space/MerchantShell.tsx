"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";

import { useFocusTrap } from "@/src/components/molecules/Dialog/useFocusTrap";
import { MerchantPendingOrdersBadge } from "@/src/features/merchant-dashboard/MerchantPendingOrdersBadge";
import { ORDER_FILTER_CONFIG } from "@/src/domain/merchant-orders";
import { STOCK_FILTER_CONFIG } from "@/src/domain/merchant-stock";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

import { MERCHANT_SHELL_VARS, MerchantShellContext, type MerchantShellContextValue } from "./merchant-shell-context";
import { MerchantShellIcon } from "./MerchantShellIcons";
import { MerchantLogo, MerchantSidebar } from "./MerchantSidebar";
import { MerchantUserMenu } from "./MerchantUserMenu";
import type { MyShop } from "./my-shops.types";

/**
 * Shown in the header until the page's own `MerchantPageHeader` takes over
 * after hydration (portals don't server-render) — the same strings those
 * pages pass, so there is no visible swap. Section roots only: a detail
 * route's title depends on data the shell doesn't have.
 */
const FALLBACK_TITLES: Record<string, string> = {
  [routes.commercant.root]: "Tableau de bord",
  [routes.commercant.orders]: ORDER_FILTER_CONFIG.toutes.pageTitle,
  [routes.commercant.stocks]: STOCK_FILTER_CONFIG.actifs.pageTitle,
  [routes.commercant.profile]: "Profil épicerie",
  [routes.commercant.team]: "Équipe",
  [routes.commercant.reviews]: "Avis clients",
  [routes.commercant.payouts]: "Paiements",
};

export interface MerchantShellProps {
  userName: string;
  shops: MyShop[];
  activeShop: MyShop | null;
  children: ReactNode;
}

/**
 * The back-office page shell (Figma "Aside - Sidebar" + "Header"): a
 * 256px sidebar at ≥lg, a drawer behind a menu button below that, and a
 * sticky 64px top header carrying the page's title/back/pill (portaled in
 * by `MerchantPageHeader`), the live orders bell and the user menu.
 */
export function MerchantShell({ userName, shops, activeShop, children }: MerchantShellProps) {
  const pathname = usePathname();
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  const [pageHeaderCount, setPageHeaderCount] = useState(0);
  // The drawer remembers the route it was opened on: any navigation (link, browser back, shop-switch redirect) closes it.
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === pathname;
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeDrawer = useCallback(() => setDrawerPath(null), []);

  useFocusTrap(drawerOpen, closeDrawer, drawerRef);

  const registerPageHeader = useCallback(() => {
    setPageHeaderCount((count) => count + 1);
    return () => setPageHeaderCount((count) => count - 1);
  }, []);
  const context = useMemo<MerchantShellContextValue>(() => ({ headerSlot, registerPageHeader }), [headerSlot, registerPageHeader]);
  const fallbackTitle = pageHeaderCount === 0 ? FALLBACK_TITLES[pathname] : undefined;

  return (
    <MerchantShellContext.Provider value={context}>
      <div style={MERCHANT_SHELL_VARS} className="flex min-h-screen w-full bg-(--merchant-canvas)">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-(--merchant-line) lg:block">
          <MerchantSidebar activeShop={activeShop} />
        </aside>

        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div aria-hidden onClick={closeDrawer} className="absolute inset-0 bg-foreground-strong/50" />
            <div ref={drawerRef} role="dialog" aria-modal="true" aria-label="Menu de l'espace épicier" className="relative h-full w-64 max-w-[85vw] shadow-xl">
              <MerchantSidebar activeShop={activeShop} onNavigate={closeDrawer} />
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Fermer le menu"
                className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center text-ink-muted hover:text-foreground"
              >
                <Icon name="close" size={20} decorative />
              </button>
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-(--merchant-line) bg-surface px-4 py-2 sm:px-6 lg:gap-6">
            <button
              type="button"
              onClick={() => setDrawerPath(pathname)}
              aria-label="Ouvrir le menu"
              aria-expanded={drawerOpen}
              className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center text-foreground lg:hidden"
            >
              <MerchantShellIcon name="menu" size={22} />
            </button>
            <span className="hidden shrink-0 sm:block lg:hidden">
              <MerchantLogo />
            </span>

            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 lg:gap-x-4">
              {fallbackTitle && <h1 className="truncate font-heading text-lg font-semibold text-(--merchant-ink) lg:text-2xl">{fallbackTitle}</h1>}
              {/* `contents`: what pages portal in lays out as this row's own flex items. */}
              <div ref={setHeaderSlot} className="contents" />
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-4">
              <Link href={routes.commercant.orders} aria-label="Voir les commandes à préparer" className="relative flex h-11 w-8 items-center justify-center text-ink-muted hover:text-foreground">
                <Icon name="bell" size={20} decorative />
                <MerchantPendingOrdersBadge />
              </Link>
              <div className="flex items-center border-l border-(--merchant-line-soft) pl-3 sm:pl-4">
                <MerchantUserMenu userName={userName} shops={shops} activeShop={activeShop} />
              </div>
            </div>
          </header>

          {/* xl:px-8 = Figma's 32px content gutter; below xl, pages' own `Container` already pads (it drops to px-0 at xl). */}
          <main className="flex-1 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0 xl:px-8">{children}</main>
        </div>
      </div>
    </MerchantShellContext.Provider>
  );
}
