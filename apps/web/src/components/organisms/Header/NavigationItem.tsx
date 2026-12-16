"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import Image from "next/image";

import { Icon } from "@/src/components/atoms/Icon/Icon";

import type { NavigationItemConfig } from "./Header.types";

export function NavigationItem({ item }: { item: NavigationItemConfig }) {
  const pathname = usePathname();
  const isActive = pathname === item.href;
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ left: number; top: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hasDropdown = item.suffix === "chevron" && item.dropdownItems && item.dropdownItems.length > 0;

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      // The menu is portaled to `document.body` (see below), so it's never
      // a real DOM descendant of `containerRef` — without also checking
      // `menuRef`, every click on a menu item reads as "outside" and
      // closes the menu on `mousedown`, before the item's own `click`
      // (and its navigation) ever gets to fire.
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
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

  // The nav row scrolls horizontally (`overflow-x-auto` in `HeaderNavigation`),
  // which forces its vertical overflow to clip too — any `absolute` panel
  // nested inside it gets cut off at the row's bottom edge. Portaling to
  // `document.body` with a `fixed` position computed from the trigger's own
  // rect escapes that clip; it's tracked on scroll/resize while open so it
  // stays anchored under the trigger.
  useEffect(() => {
    if (!open) return;

    function updatePosition() {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) setMenuPosition({ left: rect.left, top: rect.bottom + 8 });
    }

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  // Figma "Sub-nav": 12px medium ink; the current page reads bold.
  const labelClasses = `inline-flex shrink-0 items-center whitespace-nowrap text-xs leading-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong ${
    isActive ? "font-bold text-foreground-strong" : "font-medium text-mk-ink hover:text-foreground-strong"
  }`;

  if (!hasDropdown) {
    return (
      <Link href={item.href} aria-current={isActive ? "page" : undefined} className={`${labelClasses} gap-1.5`}>
        {item.leadingImage ? <Image src={item.leadingImage} alt="" width={16} height={16} /> : item.leadingIcon && <Icon name={item.leadingIcon} size={16} decorative />}
        {item.label}
        {item.suffix === "fire" && <span aria-hidden>🔥</span>}
        {item.suffix === "new" && <span className="bg-mk-sky-line px-1.5 py-0.5 text-[10px] leading-4 font-bold text-mk-sky-ink">NEW</span>}
        {item.suffix === "chevron" && <Image src="/figma/home/nav-chevron-down.svg" alt="" width={14} height={14} />}
      </Link>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-haspopup="menu" aria-expanded={open} className={`${labelClasses} gap-1`}>
        {item.label}
        <Image src="/figma/home/nav-chevron-down.svg" alt="" width={14} height={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open &&
        menuPosition &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={item.label}
            style={{ left: menuPosition.left, top: menuPosition.top }}
            className="fixed z-40 w-48 border border-mk-line bg-surface p-1 shadow-lg"
          >
            {item.dropdownItems?.map((dropdownItem) => (
              <Link
                key={dropdownItem.href}
                href={dropdownItem.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block px-3 py-2 text-xs text-mk-ink hover:bg-mk-page"
              >
                {dropdownItem.label}
              </Link>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}
