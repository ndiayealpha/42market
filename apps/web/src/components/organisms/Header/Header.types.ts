import type { BadgeColor } from "@/src/components/atoms/Badge/Badge";
import type { IconName } from "@/src/components/atoms/Icon/Icon";

export interface NavigationDropdownItem {
  label: string;
  href: string;
}

export interface NavigationItemConfig {
  label: string;
  href: string;
  /** Rendered right before the label (e.g. the house icon on "Maison" — Figma). */
  leadingIcon?: IconName;
  /** Same slot, from a design asset in `public/` (wins over `leadingIcon`). */
  leadingImage?: string;
  /** Rendered right after the label. */
  suffix?: "fire" | "new" | "chevron";
  /** When present (with `suffix: "chevron"`), the item opens this menu instead of navigating directly — same `UserMenu` open/outside-click/Escape pattern. */
  dropdownItems?: NavigationDropdownItem[];
}

export interface HeaderActionConfig {
  key: string;
  icon: IconName;
  label: string;
  href: string;
  count?: number;
  badgeColor?: BadgeColor;
  /** Current route matches this action's `href` — rendered with `aria-current="page"` and a stronger label color. */
  isActive?: boolean;
}

export interface HeaderUser {
  name: string;
  tier?: string;
  avatarSrc?: string;
}

export interface HeaderLocation {
  location: string;
  radiusLabel: string;
}
