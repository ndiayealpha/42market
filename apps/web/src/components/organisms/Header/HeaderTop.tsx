import Image from "next/image";
import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { HeaderSearch } from "@/src/components/molecules/HeaderSearch/HeaderSearch";
import { UserMenu } from "@/src/components/molecules/UserMenu/UserMenu";
import { routes } from "@/src/lib/routing/routes";

import type { HeaderActionConfig, HeaderLocation, HeaderUser } from "./Header.types";

export interface HeaderTopProps {
  location: HeaderLocation;
  actions: HeaderActionConfig[];
  user?: HeaderUser;
  onSearch?: (query: string) => void;
  onLocationClick: () => void;
}

/** Figma glyph per action — the same assets as the mockup's "User Actions" group. */
const ACTION_ICON_SRC: Record<string, string> = {
  favorites: "/figma/home/header-heart.svg",
  notifications: "/figma/home/header-bell.svg",
  basket: "/figma/home/header-basket.svg",
};

function HeaderTopAction({ action }: { action: HeaderActionConfig }) {
  const count = action.count ?? 0;
  const iconSrc = ACTION_ICON_SRC[action.key];
  return (
    <Link
      href={action.href}
      aria-current={action.isActive ? "page" : undefined}
      className="relative flex shrink-0 flex-col items-center text-mk-ink hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong"
    >
      {iconSrc ? <Image src={iconSrc} alt="" width={20} height={20} /> : <Icon name={action.icon} size={20} decorative />}
      <span className={`text-[10px] leading-[15px] ${action.isActive ? "font-bold" : "font-medium"}`}>{action.label}</span>
      {count > 0 && (
        <span
          aria-hidden
          className={`absolute -top-1 right-0 flex size-4 items-center justify-center rounded-full border border-white text-[10px] leading-[15px] font-bold text-white ${
            action.badgeColor === "danger" ? "bg-mk-red" : "bg-foreground"
          }`}
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
      {count > 0 && <span className="sr-only"> ({count})</span>}
    </Link>
  );
}

/** The header's first row (Figma "Nouvelle Top barre"): brand, search, actions and the account. */
export function HeaderTop({ location, actions, user, onSearch, onLocationClick }: HeaderTopProps) {
  return (
    <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2 lg:gap-8">
      <Link href={routes.main.home} aria-label="42 Markets, retour à l'accueil" className="shrink-0">
        <Image src="/figma/home/header-logo.svg" alt="" width={169.285} height={32.644} priority className="w-[130px] lg:w-[169.285px]" />
      </Link>

      <div className="flex min-w-0 flex-1 justify-center">
        <HeaderSearch location={location.location} radiusLabel={location.radiusLabel} onSearch={onSearch} onLocationClick={onLocationClick} />
      </div>

      <div className="flex shrink-0 items-center gap-4">
        {actions.map((action) => (
          <HeaderTopAction key={action.key} action={action} />
        ))}
        <div className="flex items-center border-l border-mk-line/60 pl-[9px]">
          {user ? (
            <UserMenu name={user.name} tier={user.tier} avatarSrc={user.avatarSrc} />
          ) : (
            <Link
              href={routes.auth.login}
              className="flex h-8 items-center gap-1.5 border border-mk-line px-3 text-xs leading-4 font-semibold whitespace-nowrap text-foreground-strong hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong"
            >
              <Icon name="log-in" size={14} decorative />
              Connexion
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
