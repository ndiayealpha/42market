import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

/**
 * Figma "Une question sur votre panier ?" card. The mockup's phone number
 * isn't real: this points at the real contact form and FAQ instead.
 */
export function CheckoutHelpCard() {
  return (
    <aside aria-label="Aide" className="flex items-center gap-3 border border-mk-line bg-white p-4">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center border border-mk-line bg-mk-page text-mk-brown">
        <Icon name="headset" size={18} decorative />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-mk-brown">Une question sur votre panier ?</p>
        <p className="text-xs text-mk-muted">
          Écrivez à l&apos;équipe 42 Markets ou consultez la{" "}
          <Link href={routes.main.faq} className="font-semibold text-mk-brown underline underline-offset-2">
            FAQ
          </Link>
          .
        </p>
      </div>
      <Link
        href={routes.main.contact}
        className="shrink-0 text-sm font-bold text-mk-brown hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
      >
        Aide
      </Link>
    </aside>
  );
}
