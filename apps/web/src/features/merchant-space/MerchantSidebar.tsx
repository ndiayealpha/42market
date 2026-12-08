"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { usePendingOrdersCount } from "@/src/features/merchant-dashboard/MerchantPendingOrdersBadge";
import { useMerchantStockPage } from "@/src/hooks/useMerchantStock";
import { routes } from "@/src/lib/routing/routes";

import { MerchantShellIcon, type MerchantShellIconName } from "./MerchantShellIcons";
import { type MyShop, SHOP_STATUS_LABELS } from "./my-shops.types";

type NavIcon = { set: "ds"; name: IconName } | { set: "shell"; name: MerchantShellIconName };

interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: NavIcon;
  /** Only the dashboard needs an exact match — every other entry owns its sub-routes. */
  exact?: boolean;
  count?: "pendingOrders" | "activeProducts";
}

/** Figma's four entries first, then the back-office's other sections in the same style. */
const NAV_ITEMS: NavItem[] = [
  { key: "tableau", label: "Tableau", href: routes.commercant.root, icon: { set: "shell", name: "dashboard" }, exact: true },
  { key: "commandes", label: "Commandes", href: routes.commercant.orders, icon: { set: "shell", name: "receipt" }, count: "pendingOrders" },
  { key: "stocks", label: "Stocks", href: routes.commercant.stocks, icon: { set: "ds", name: "archive" }, count: "activeProducts" },
  { key: "avis", label: "Avis clients", href: routes.commercant.reviews, icon: { set: "ds", name: "star" } },
  { key: "paiements", label: "Paiements", href: routes.commercant.payouts, icon: { set: "ds", name: "credit-card" } },
  { key: "equipe", label: "Équipe", href: routes.commercant.team, icon: { set: "ds", name: "user-plus" } },
  { key: "profil", label: "Profil", href: routes.commercant.profile, icon: { set: "ds", name: "user" } },
];

/** "42 markets" — the merchant shell's own lockup (dark tile + wordmark), as in Figma. */
export function MerchantLogo({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link href={routes.commercant.root} onClick={onNavigate} aria-label="42 Markets — Tableau de bord" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center bg-foreground font-heading text-base font-bold text-white">42</span>
      <span className="font-heading text-xl font-bold leading-7 tracking-[-0.02em] text-(--merchant-ink)">markets</span>
    </Link>
  );
}

function NavCount({ value, isActive }: { value: number; isActive: boolean }) {
  if (value <= 0) return null;
  return (
    <span
      className={`ml-auto inline-flex h-5 min-w-7 items-center justify-center px-1.5 text-xs font-semibold leading-none ${
        isActive ? "bg-catalog-badge-cream text-ink-muted" : "bg-(--merchant-count) text-catalog-text-secondary"
      }`}
    >
      {value}
    </span>
  );
}

const STATUS_DOT: Record<MyShop["status"], string> = {
  ACTIVE: "bg-catalog-success",
  PENDING: "bg-dot-idle",
  SUSPENDED: "bg-catalog-danger",
};

export interface MerchantSidebarProps {
  activeShop: MyShop | null;
  /** Closes the mobile drawer after a navigation. */
  onNavigate?: () => void;
}

/**
 * The back-office's main navigation (Figma "Aside - Sidebar"): logo, nav
 * entries with live counts, and the shop's Click & Collect status card.
 * Rendered fixed at ≥lg and inside the drawer below that (`MerchantShell`).
 */
export function MerchantSidebar({ activeShop, onNavigate }: MerchantSidebarProps) {
  const pathname = usePathname();
  const pendingOrders = usePendingOrdersCount();
  // One-row page: only the shop-wide chip counts are used (the "Actifs" chip the Stocks page opens on).
  const { counts } = useMerchantStockPage("actifs", "", { limit: 1 });
  const countValues = { pendingOrders, activeProducts: counts?.actifs ?? 0 };

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-16 shrink-0 items-center border-b border-(--merchant-line-soft) px-6">
        <MerchantLogo onNavigate={onNavigate} />
      </div>

      <nav aria-label="Navigation principale commerçant" className="flex-1 overflow-y-auto px-4 pt-6">
        <ul className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex h-11 items-center gap-3 px-4 text-sm font-medium transition-colors ${
                    isActive ? "bg-foreground text-white" : "text-catalog-text-secondary hover:bg-auth-input-tint"
                  }`}
                >
                  <span className={isActive ? "text-catalog-badge-cream" : "text-ink-muted"}>
                    {item.icon.set === "ds" ? <Icon name={item.icon.name} size={22} decorative /> : <MerchantShellIcon name={item.icon.name} size={22} />}
                  </span>
                  {item.label}
                  {item.count && <NavCount value={countValues[item.count]} isActive={isActive} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {activeShop && (
        <div className="shrink-0 border-t border-(--merchant-line-soft) px-4 py-4">
          <p role="status" className="flex h-[42px] items-center gap-2.5 border border-(--merchant-card-line) bg-auth-input-tint px-3 text-xs font-semibold text-catalog-success">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[activeShop.status]}`} aria-hidden />
            {activeShop.status === "ACTIVE" ? "Click & Collect Direct" : <span className="text-ink-muted">{SHOP_STATUS_LABELS[activeShop.status]}</span>}
          </p>
        </div>
      )}
    </div>
  );
}
