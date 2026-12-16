import Link from "next/link";

import { routes } from "@/src/lib/routing/routes";

import { MaskIcon } from "./MaskIcon";

/**
 * Figma "Réseau participatif & solidaire" banner. "Recommander une épicerie"
 * goes to the contact page, like the stores listing's own CTA; "Je suis
 * commerçant" to the merchant onboarding page.
 */
export function HomeNetworkCta() {
  return (
    <section aria-labelledby="home-network-title" className="flex flex-wrap items-center justify-between gap-4 border border-mk-line/70 bg-mk-sand p-[17px]">
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <span className="flex items-center gap-1.5 bg-white px-3 py-1 text-xs leading-4 font-bold text-mk-brown">
          {/* eslint-disable-next-line @next/next/no-img-element -- static Figma glyph */}
          <img src="/figma/home/cta-handshake.svg" alt="" width={14} height={14} className="size-3.5" />
          Réseau participatif &amp; solidaire
        </span>
        <h2 id="home-network-title" className="font-heading text-base leading-6 font-bold text-mk-brown">
          Vous ne trouvez pas votre épicerie de quartier ?
        </h2>
        <p className="text-[11px] leading-[16.5px] text-mk-muted">
          Proposez un commerce indépendant pour rejoindre le réseau 42 markets et facilitez l&apos;accès aux saveurs du monde.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={routes.main.support}
          className="flex h-8 items-center gap-1.5 bg-mk-cocoa px-3 text-[11px] leading-[16.5px] font-semibold text-white hover:bg-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          <MaskIcon src="/figma/home/cta-store.svg" size={14} />
          Recommander une épicerie
        </Link>
        <Link
          href={routes.main.merchantOnboarding}
          className="flex h-8 items-center gap-1 border border-mk-line bg-white px-3 text-[11px] leading-[16.5px] font-semibold text-mk-brown hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          Je suis commerçant
          <MaskIcon src="/figma/home/cta-arrow-up-right.svg" size={12} />
        </Link>
      </div>
    </section>
  );
}
