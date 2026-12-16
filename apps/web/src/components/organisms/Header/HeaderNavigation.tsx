import Image from "next/image";
import Link from "next/link";

import { NavigationItem } from "./NavigationItem";
import type { NavigationItemConfig } from "./Header.types";

export interface HeaderNavigationProps {
  items: NavigationItemConfig[];
  registrationHref: string;
}

/** The header's second row (Figma "Sub-nav"): primary nav, a divider, then the merchant sign-up link. */
export function HeaderNavigation({ items, registrationHref }: HeaderNavigationProps) {
  return (
    <nav aria-label="Navigation principale" className="border-t border-mk-line/40">
      <div className="mx-auto flex max-w-[1440px] items-center gap-5 overflow-x-auto px-4 py-1.5">
        {items.map((item) => (
          <NavigationItem key={item.href} item={item} />
        ))}
        <span aria-hidden className="h-4 w-px shrink-0 bg-mk-line/70" />
        <Link
          href={registrationHref}
          className="flex shrink-0 items-center gap-1.5 bg-catalog-chip px-2.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-foreground-strong hover:bg-catalog-chip-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong"
        >
          <Image src="/figma/home/nav-store.svg" alt="" width={14} height={14} />
          Inscrire son épicerie
        </Link>
      </div>
    </nav>
  );
}
