"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Divider } from "@/src/components/atoms/Divider/Divider";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";
import { useSession } from "@/src/features/auth";
import { isOptimizableSrc } from "@/src/lib/images/image-src";
import { useMyShops } from "@/src/features/merchant-space/useMyShops";

export interface UserMenuProps {
  name: string;
  tier?: string;
  avatarSrc?: string;
}

/**
 * Signed-in user summary in the header, expanding into the account menu
 * (Profile / Settings / Log out) — the only place those are reachable
 * from since the header replaced the authenticated app's own nav bar.
 */
function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function UserMenu({ name, tier, avatarSrc }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const session = useSession();
  // Offered only to members of at least one shop — same account, no second login.
  const { shops } = useMyShops();

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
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
        className="flex items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong"
      >
        {/* Figma: a 32px square portrait with a hairline border (initials when there's no photo). */}
        <span className="sr-only">Menu du compte de {name}</span>
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center overflow-hidden border border-mk-line bg-catalog-chip text-[11px] font-bold text-foreground-strong">
          {avatarSrc && isOptimizableSrc(avatarSrc) ? (
            <Image src={avatarSrc} alt="" width={32} height={32} quality={60} className="size-full object-cover" />
          ) : avatarSrc ? (
            // Arbitrary user-provided URL: next/image would need every host declared up front.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarSrc} alt="" className="size-full object-cover" />
          ) : (
            initialsOf(name)
          )}
        </span>
        <span aria-hidden className="hidden flex-col xl:flex">
          <span className="max-w-[150px] truncate text-xs leading-4 font-semibold text-mk-ink">{name}</span>
          {tier && <span className="text-[10px] leading-[12.5px] text-ink-muted">{tier}</span>}
        </span>
        <Image src="/figma/home/header-chevron-down.svg" alt="" width={14} height={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Menu du compte"
          className="absolute right-0 top-full z-20 mt-2 w-52 border border-mk-line bg-surface p-1 shadow-lg"
        >
          <Link
            href={routes.main.profile}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm text-foreground hover:bg-background"
          >
            Mon profil
          </Link>
          <Link
            href={routes.main.security}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm text-foreground hover:bg-background"
          >
            Sécurité et données
          </Link>
          {shops.length > 0 && (
            <>
              <Divider className="my-1" />
              <Link
                href={routes.commercant.root}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-foreground-strong hover:bg-background"
              >
                <Icon name="store" size={16} decorative />
                Espace épicier
              </Link>
            </>
          )}
          {session.user?.role === "admin" && (
            <>
              <Divider className="my-1" />
              <Link
                href={routes.admin.root}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-foreground-strong hover:bg-background"
              >
                <Icon name="shield" size={16} decorative />
                Administration
              </Link>
            </>
          )}
          <Divider className="my-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              session.logout();
            }}
            className="block w-full rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-background"
          >
            Déconnexion
          </button>
        </div>
      )}
    </div>
  );
}
