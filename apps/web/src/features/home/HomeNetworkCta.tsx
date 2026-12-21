import Link from "next/link";

import { routes } from "@/src/lib/routing/routes";

import { Shopfront } from "./illustrations";
import { MaskIcon } from "./MaskIcon";

/**
 * Figma "Réseau participatif & solidaire" banner. "Recommander une épicerie"
 * goes to the contact page, like the stores listing's own CTA; "Je suis
 * commerçant" to the merchant onboarding page.
 */
export function HomeNetworkCta() {
  return (
    <section aria-labelledby="home-network-title" className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl bg-mk-butter p-6">
      <Shopfront className="hidden w-40 shrink-0 md:block" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <span className="flex items-center gap-1.5 bg-white px-3 py-1 text-xs leading-4 font-bold text-mk-brown">
          {/* eslint-disable-next-line @next/next/no-img-element -- static Figma glyph */}
          <img src="/figma/home/cta-handshake.svg" alt="" width={14} height={14} className="size-3.5" />
          Réseau participatif &amp; solidaire
        </span>
        <h2 id="home-network-title" className="font-heading text-xl leading-7 font-bold text-mk-brown">
          Vous ne trouvez pas votre épicerie de quartier ?
        </h2>
        <p className="max-w-[560px] text-xs leading-[18px] text-mk-slate">
          Proposez un commerce indépendant pour rejoindre le réseau 42 markets et facilitez l&apos;accès aux saveurs du monde.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={routes.main.support}
          className="flex h-10 items-center gap-1.5 rounded-full bg-mk-cocoa px-5 text-xs leading-4 font-semibold text-white hover:bg-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          <MaskIcon src="/figma/home/cta-store.svg" size={14} />
          Recommander une épicerie
        </Link>
        <Link
          href={routes.main.merchantOnboarding}
          className="flex h-10 items-center gap-1 rounded-full border-2 border-mk-brown bg-white px-5 text-xs leading-4 font-semibold text-mk-brown hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          Je suis commerçant
          <MaskIcon src="/figma/home/cta-arrow-up-right.svg" size={12} />
        </Link>
      </div>
    </section>
  );
}
