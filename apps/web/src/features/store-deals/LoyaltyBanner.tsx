import Link from "next/link";

import { LOYALTY_PROGRAM_CONFIG } from "@/src/domain/profile";

export interface LoyaltyBannerProps {
  ctaHref: string;
}

/**
 * D4 — Figma "Programme fidélité 42 Markets" band (square, cocoa). The text
 * stays the real programme (points per euro, VIP threshold), not the
 * mockup's "5 % en cagnotte" which does not exist. Hidden entirely for an
 * already-VIP profile — see `assembleDealsBlocks`.
 */
export function LoyaltyBanner({ ctaHref }: LoyaltyBannerProps) {
  return (
    <section aria-labelledby="loyalty-banner-title" className="flex flex-col gap-4 bg-mk-cocoa px-5 py-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="inline-block bg-mk-butter px-2 py-0.5 text-[10px] leading-[15px] font-bold tracking-[0.5px] text-mk-brown uppercase">
          Programme fidélité 42 Markets
        </p>
        <h2 id="loyalty-banner-title" className="mt-2.5 font-heading text-xl leading-7 font-bold text-white">
          {LOYALTY_PROGRAM_CONFIG.pointsPerEuro} point par euro, à chaque commande retirée
        </h2>
        <p className="mt-1 text-[11px] leading-4 text-white/85">
          Vos points s&apos;accumulent automatiquement sur votre compte, dans toutes les épiceries partenaires. Dès{" "}
          {LOYALTY_PROGRAM_CONFIG.vipThresholdPoints} points, votre profil passe au statut VIP.
        </p>
      </div>
      <Link
        href={ctaHref}
        className="flex h-9 shrink-0 items-center self-start bg-white px-4 text-[11px] leading-4 font-bold tracking-[0.5px] text-mk-brown uppercase hover:bg-mk-butter focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:self-center"
      >
        Voir mes points
      </Link>
    </section>
  );
}
