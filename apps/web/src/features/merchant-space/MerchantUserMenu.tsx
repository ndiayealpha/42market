"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { Divider } from "@/src/components/atoms/Divider/Divider";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useSession } from "@/src/features/auth";
import { useMerchantProfile } from "@/src/hooks/useMerchantProfile";
import { routes } from "@/src/lib/routing/routes";

import { type MyShop, SHOP_ROLE_LABELS, SHOP_STATUS_LABELS } from "./my-shops.types";
import { useShopSwitch } from "./SpaceSwitcher";

export interface MerchantUserMenuProps {
  userName: string;
  shops: MyShop[];
  activeShop: MyShop | null;
}

const MENU_ITEM = "flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-catalog-text-secondary hover:bg-auth-input-tint";

/**
 * The header's user block (avatar, name, "shop • postcode") — also the
 * home of everything secondary in the back-office: the member's role, the
 * shop switcher (multi-shop accounts only), the way back to the personal
 * space, and logout. Kept out of the sidebar so it stays as lean as Figma.
 */
export function MerchantUserMenu({ userName, shops, activeShop }: MerchantUserMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const session = useSession();
  const { profile } = useMerchantProfile();
  const { switchTo, isPending, error } = useShopSwitch();
  // The profile query is dropped on every shop switch (`useShopSwitch`), so it is always the active shop's.
  const subline = [activeShop?.name, profile?.address.postalCode].filter(Boolean).join(" • ");

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Compte de ${userName}`}
        className="flex items-center gap-3 text-left"
      >
        <span className="rounded-full ring-1 ring-(--merchant-avatar-line)">
          <Avatar name={userName} size={36} />
        </span>
        <span className="hidden min-w-0 flex-col sm:flex">
          <span className="truncate text-sm font-semibold leading-5 text-(--merchant-ink)">{userName}</span>
          {subline && <span className="max-w-[200px] truncate text-xs leading-4 text-ink-muted">{subline}</span>}
        </span>
      </button>

      {open && (
        <div role="menu" aria-label="Menu du compte" className="absolute right-0 top-full z-50 mt-2 w-64 border border-(--merchant-line) bg-surface py-1 shadow-lg">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-(--merchant-ink)">{userName}</p>
            {activeShop && (
              <p className="truncate text-xs text-ink-muted">
                {SHOP_ROLE_LABELS[activeShop.role]} · {activeShop.name}
              </p>
            )}
          </div>

          {shops.length > 1 && (
            <>
              <Divider className="my-1" />
              <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Changer d&apos;épicerie</p>
              {shops.map((shop) => {
                const isActive = shop.id === activeShop?.id;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isActive}
                    disabled={isPending || isActive}
                    onClick={() => switchTo(shop.id)}
                    className={`${MENU_ITEM} disabled:cursor-default ${isActive ? "font-semibold text-foreground" : ""}`}
                  >
                    <Icon name="store" size={16} decorative />
                    <span className="min-w-0 flex-1 truncate">
                      {shop.name}
                      {shop.status !== "ACTIVE" && <span className="text-xs text-ink-muted"> — {SHOP_STATUS_LABELS[shop.status]}</span>}
                    </span>
                    {isActive && <Icon name="check-circle" size={16} decorative className="text-catalog-success" />}
                  </button>
                );
              })}
              {error && (
                <p role="alert" className="px-3 py-1 text-xs text-danger">
                  {error}
                </p>
              )}
            </>
          )}

          <Divider className="my-1" />
          <Link href={routes.main.home} role="menuitem" onClick={() => setOpen(false)} className={MENU_ITEM}>
            <Icon name="user" size={16} decorative />
            Espace personnel
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              session.logout();
            }}
            className={`${MENU_ITEM} text-catalog-danger`}
          >
            <Icon name="log-out" size={16} decorative />
            Déconnexion
          </button>
        </div>
      )}
    </div>
  );
}
