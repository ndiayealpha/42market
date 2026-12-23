import Link from "next/link";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import type { NotificationCategory, NotificationCategoryCount } from "@/src/domain/notifications";
import { NOTIFICATION_CATEGORY_CONFIG } from "@/src/domain/notifications";

export interface NotificationCategoryChipsProps {
  active: NotificationCategory | "all";
  totalCount: number;
  byCategory: NotificationCategoryCount[];
  getCategoryHref: (category: NotificationCategory | "all") => string;
}

/** N3 — counts follow the active Toutes/Non lues filter (rule: "ils suivent le filtre"), passed in already computed by the view. Square bordered tabs, horizontally scrollable on mobile. */
export function NotificationCategoryChips({ active, totalCount, byCategory, getCategoryHref }: NotificationCategoryChipsProps) {
  return (
    <nav aria-label="Filtrer par catégorie" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0">
      <ul role="list" className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        <li>
          <CategoryTab href={getCategoryHref("all")} label="Toutes" count={totalCount} isActive={active === "all"} />
        </li>
        {byCategory.map(({ category, total }) => (
          <li key={category}>
            <CategoryTab
              href={getCategoryHref(category)}
              label={NOTIFICATION_CATEGORY_CONFIG[category].label}
              icon={NOTIFICATION_CATEGORY_CONFIG[category].icon}
              count={total}
              isActive={active === category}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function CategoryTab({ href, label, icon, count, isActive }: { href: string; label: string; icon?: IconName; count: number; isActive: boolean }) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={`flex h-9 items-center gap-2.5 border px-3.5 text-sm font-bold whitespace-nowrap transition-colors ${
        isActive ? "border-mk-brown bg-mk-brown text-white" : "border-mk-line bg-white text-mk-brown hover:bg-mk-page"
      }`}
    >
      {icon && <Icon name={icon} size={15} className={isActive ? "text-white" : "text-mk-cocoa"} />}
      {label}
      <span className={`min-w-5 px-1.5 py-0.5 text-center text-[11px] ${isActive ? "bg-white/20 text-white" : "bg-mk-page text-mk-muted"}`}>{count}</span>
    </Link>
  );
}
