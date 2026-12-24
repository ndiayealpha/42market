"use client";

import type { AdminSummaryDto } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { useFocusTrap } from "@/src/components/molecules/Dialog/useFocusTrap";
import { MERCHANT_SHELL_VARS } from "@/src/features/merchant-space/merchant-shell-context";
import {
  MerchantShellIcon,
  type MerchantShellIconName,
} from "@/src/features/merchant-space/MerchantShellIcons";
import { adminApi } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";

import { Initials } from "./ui/admin-ui";

export const ADMIN_SUMMARY_KEY = ["admin", "summary"] as const;

type NavIcon =
  { set: "ds"; name: IconName } | { set: "shell"; name: MerchantShellIconName };

interface NavItem {
  label: string;
  href: string;
  icon: NavIcon;
  exact?: boolean;
  count?: { key: keyof AdminSummaryDto; tone: "cream" | "danger" };
}

/** Figma's entries first (Vue globale → Finances), then the team's other tools, Paramètres last. */
const NAV_ITEMS: NavItem[] = [
  {
    label: "Vue globale",
    href: routes.admin.root,
    icon: { set: "shell", name: "dashboard" },
    exact: true,
  },
  {
    label: "Épiceries",
    href: routes.admin.shops,
    icon: { set: "ds", name: "store" },
    count: { key: "pendingApplications", tone: "cream" },
  },
  {
    label: "Commandes",
    href: routes.admin.orders,
    icon: { set: "shell", name: "receipt" },
    count: { key: "orderIncidents", tone: "danger" },
  },
  {
    label: "Clients & Support",
    href: routes.admin.customers,
    icon: { set: "ds", name: "user" },
    count: { key: "newContactRequests", tone: "cream" },
  },
  {
    label: "Catalogue",
    href: routes.admin.catalog,
    icon: { set: "ds", name: "archive" },
  },
  {
    label: "Finances",
    href: routes.admin.finances,
    icon: { set: "ds", name: "credit-card" },
  },
  {
    label: "Avis",
    href: routes.admin.reviews,
    icon: { set: "ds", name: "star" },
  },
  {
    label: "Liste d'attente",
    href: routes.admin.waitlist,
    icon: { set: "ds", name: "location" },
  },
  {
    label: "Newsletter",
    href: routes.admin.newsletter,
    icon: { set: "ds", name: "mail" },
  },
  {
    label: "Page d'accueil",
    href: routes.admin.homePromos,
    icon: { set: "ds", name: "home" },
  },
  {
    label: "Paramètres",
    href: routes.admin.settings,
    icon: { set: "ds", name: "sliders" },
  },
];

interface AdminShellContextValue {
  userName: string;
  openMenu: () => void;
  menuOpen: boolean;
  interventions: number | null;
}

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

export function useAdminSummary() {
  return useQuery({
    queryKey: ADMIN_SUMMARY_KEY,
    queryFn: () => adminApi<AdminSummaryDto>("summary"),
    refetchInterval: 60_000,
  });
}

function AdminLogo() {
  return (
    <Link
      href={routes.admin.root}
      aria-label="42 Markets — administration, vue globale"
      className="flex items-center gap-2.5"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-md bg-foreground font-heading text-base font-bold text-white">
        42
      </span>
      <span className="font-heading text-xl font-bold leading-7 tracking-[-0.02em] text-(--merchant-ink)">
        markets
      </span>
      <span className="ml-1 rounded-full border border-[#e3dabd] bg-[#fff7d6] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-foreground-strong">
        Admin
      </span>
    </Link>
  );
}

function AdminSidebar({
  summary,
  onNavigate,
}: {
  summary: AdminSummaryDto | undefined;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-16 shrink-0 items-center border-b border-(--merchant-line-soft) px-6">
        <AdminLogo />
      </div>
      <nav
        aria-label="Navigation de l'administration"
        className="flex-1 overflow-y-auto px-4 pt-6"
      >
        <ul className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const count = item.count && summary ? summary[item.count.key] : 0;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex h-11 items-center gap-3 rounded-xl px-4 text-[15px] font-medium transition-colors ${isActive ? "bg-[#39211f] text-white" : "text-catalog-text-secondary hover:bg-[#faf2f1]"}`}
                >
                  <span
                    className={
                      isActive ? "text-catalog-badge-cream" : "text-ink-muted"
                    }
                  >
                    {item.icon.set === "ds" ? (
                      <Icon name={item.icon.name} size={20} decorative />
                    ) : (
                      <MerchantShellIcon name={item.icon.name} size={20} />
                    )}
                  </span>
                  {item.label}
                  {count > 0 && (
                    <span
                      className={`ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                        item.count!.tone === "danger"
                          ? isActive
                            ? "bg-[#ba1a1a] text-white"
                            : "bg-[#ffdad6] text-[#93000a]"
                          : isActive
                            ? "bg-[#fff7d6] text-foreground-strong"
                            : "bg-[#fff7d6] text-foreground-strong"
                      }`}
                    >
                      <span className="sr-only">(</span>
                      {count}
                      <span className="sr-only"> à traiter)</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="shrink-0 border-t border-(--merchant-line-soft) p-4">
        <Link
          href={routes.main.home}
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-xl border border-(--merchant-card-line) bg-[#faf2f1] px-3 py-3 text-[13px] font-semibold text-foreground-strong hover:brightness-95"
        >
          <Icon
            name="arrow-right"
            size={16}
            decorative
            className="rotate-180"
          />
          Retour au site 42markets
        </Link>
      </div>
    </div>
  );
}

/**
 * The admin space's frame (Figma "Aside - Admin Sidebar"): a 256px sidebar
 * at ≥lg with live counts, a drawer below that. Each page renders its own
 * top bar through `AdminPage`.
 */
export function AdminShell({
  userName,
  children,
}: {
  userName: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const summary = useAdminSummary();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setMenuPath(null), []);
  useFocusTrap(menuOpen, closeMenu, drawerRef);

  const interventions = summary.data
    ? summary.data.pendingApplications +
      summary.data.pendingAddressChanges +
      summary.data.newContactRequests +
      summary.data.orderIncidents
    : null;
  const context = useMemo<AdminShellContextValue>(
    () => ({
      userName,
      openMenu: () => setMenuPath(pathname),
      menuOpen,
      interventions,
    }),
    [userName, pathname, menuOpen, interventions],
  );

  return (
    <AdminShellContext.Provider value={context}>
      <div
        style={MERCHANT_SHELL_VARS}
        className="flex min-h-screen w-full bg-(--merchant-canvas)"
      >
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-(--merchant-line) lg:block">
          <AdminSidebar summary={summary.data} />
        </aside>
        {menuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div
              aria-hidden
              onClick={closeMenu}
              className="absolute inset-0 bg-foreground-strong/50"
            />
            <div
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Menu de l'administration"
              className="relative h-full w-64 max-w-[85vw] shadow-xl"
            >
              <AdminSidebar summary={summary.data} onNavigate={closeMenu} />
              <button
                type="button"
                onClick={closeMenu}
                aria-label="Fermer le menu"
                className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center text-ink-muted hover:text-foreground"
              >
                <Icon name="close" size={20} decorative />
              </button>
            </div>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </AdminShellContext.Provider>
  );
}

/**
 * A page of the admin space: the sticky top bar (menu button below lg,
 * optional back link, title, header actions, alerts bell, user) then the
 * page body on the canvas.
 */
export function AdminPage({
  title,
  back,
  actions,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
  children: ReactNode;
}) {
  const shell = useContext(AdminShellContext);
  return (
    <>
      <header className="sticky top-0 z-40 flex min-h-16 items-center gap-3 border-b border-(--merchant-line) bg-surface px-4 py-2 sm:px-6 lg:gap-5 lg:px-6">
        {shell && (
          <button
            type="button"
            onClick={shell.openMenu}
            aria-label="Ouvrir le menu"
            aria-expanded={shell.menuOpen}
            className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center text-foreground lg:hidden"
          >
            <MerchantShellIcon name="menu" size={22} />
          </button>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
          {back && (
            <Link
              href={back.href}
              className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-foreground"
            >
              <Icon
                name="arrow-right"
                size={16}
                decorative
                className="rotate-180"
              />
              {back.label}
            </Link>
          )}
          <h1 className="min-w-0 truncate font-heading text-lg font-semibold text-(--merchant-ink) sm:text-xl lg:text-2xl">
            {title}
          </h1>
        </div>
        {actions && (
          <div className="hidden shrink-0 items-center gap-2 md:flex">
            {actions}
          </div>
        )}
        {shell && (
          <div className="flex shrink-0 items-center gap-3 sm:gap-5">
            <Link
              href={routes.admin.root}
              aria-label={
                shell.interventions
                  ? `${shell.interventions} intervention(s) à traiter`
                  : "Interventions"
              }
              className="relative flex h-10 w-8 items-center justify-center text-ink-muted hover:text-foreground"
            >
              <Icon name="bell" size={20} decorative />
              {shell.interventions ? (
                <span
                  aria-hidden
                  className="absolute right-0 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ba1a1a] px-1 text-[10px] font-bold text-white"
                >
                  {shell.interventions > 99 ? "99+" : shell.interventions}
                </span>
              ) : null}
            </Link>
            <div className="hidden items-center gap-3 border-l border-(--merchant-line-soft) pl-5 sm:flex">
              <Initials name={shell.userName} />
              <div className="leading-tight">
                <p className="text-sm font-semibold text-(--merchant-ink)">
                  {shell.userName}
                </p>
                <p className="text-xs text-ink-muted">
                  Administrateur • 42 Markets
                </p>
              </div>
            </div>
          </div>
        )}
      </header>
      {actions && (
        <div className="flex flex-wrap gap-2 px-4 pt-4 sm:px-6 md:hidden">
          {actions}
        </div>
      )}
      <main className="flex flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </>
  );
}
