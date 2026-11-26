"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useIsTextInputFocused } from "@/src/hooks/useIsTextInputFocused";

import { MERCHANT_BOTTOM_NAV_TABS } from "./MerchantBottomNav.constants";

/** The merchant back-office's own tab bar — distinct from the customer app's `BottomNav` (different destinations, no cart/favorites badges), same shell/behavior otherwise (mobile-only, hides while the keyboard is likely open). */
export function MerchantBottomNav() {
  const pathname = usePathname();
  const keyboardLikelyOpen = useIsTextInputFocused();

  return (
    <nav
      aria-label="Navigation principale commerçant"
      className={`fixed inset-x-0 bottom-0 z-40 rounded-t-3xl bg-surface shadow-[0_-4px_16px_rgba(0,0,0,0.08)] transition-transform duration-200 pb-[env(safe-area-inset-bottom)] md:hidden ${
        keyboardLikelyOpen ? "translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="flex h-[72px] items-stretch justify-around px-1">
        {MERCHANT_BOTTOM_NAV_TABS.map((tab) => {
          const isActive = tab.href === pathname || (tab.href !== "/commercant" && pathname.startsWith(tab.href));

          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-w-11 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? "text-foreground-strong" : "text-muted-foreground"
              }`}
            >
              <Icon name={tab.icon} size={24} decorative />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
