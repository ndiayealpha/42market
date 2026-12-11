"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import type { MerchantOrder } from "@/src/domain/merchant-orders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderIcon } from "./MerchantOrderIcons";

/** The row's "⋮" menu: the secondary actions of an order (open the detail, report a problem while it can still be refused). */
export function MerchantOrderRowMenu({ order }: { order: MerchantOrder }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const canRefuse = order.status === "a-accepter" || order.status === "a-preparer" || order.status === "en-preparation";

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={`Plus d'actions pour la commande ${order.number}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 w-6 items-center justify-center text-ink-muted hover:text-foreground-strong"
      >
        <MerchantOrderIcon name="kebab" size={18} />
      </button>
      {open && (
        <div id={menuId} role="menu" className="absolute right-0 top-9 z-20 flex w-56 flex-col border border-(--merchant-line) bg-surface py-1 text-left shadow-card">
          <Link role="menuitem" href={routes.commercant.orderDetail(order.id)} className="px-4 py-2.5 text-sm text-foreground-strong hover:bg-auth-input-tint">
            Voir le détail
          </Link>
          {canRefuse && (
            <Link role="menuitem" href={routes.commercant.orderRefusal(order.id)} className="px-4 py-2.5 text-sm text-catalog-danger hover:bg-auth-input-tint">
              Signaler un problème
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
