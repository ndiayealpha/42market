import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

/** Only what really happens to a recommendation — no visit delay or voucher is promised. */
const STEPS = [
  { title: "Votre recommandation nous parvient", text: "Elle est enregistrée et transmise à l'équipe 42 markets de Saint-Étienne." },
  { title: "Nous contactons l'épicerie", text: "Nous présentons 42 markets au commerçant et l'accompagnons s'il souhaite rejoindre le réseau." },
  { title: "Vous êtes prévenu", text: "Si vous l'avez demandé, un email vous avertit dès que la boutique ouvre son Click & Collect." },
];

export function StoreRecommendationSidebar() {
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="recommend-how-title" className="border border-mk-line/70 bg-mk-page p-5">
        <h2 id="recommend-how-title" className="font-heading text-lg font-bold text-mk-brown">
          Comment ça marche ?
        </h2>
        <ol className="mt-4 flex flex-col gap-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span
                aria-hidden="true"
                className={`flex size-7 shrink-0 items-center justify-center text-xs font-bold ${
                  index === STEPS.length - 1 ? "border border-mk-line bg-mk-butter text-mk-brown" : "bg-mk-cocoa text-white"
                }`}
              >
                {index + 1}
              </span>
              <div>
                <p className="text-sm font-bold text-mk-brown">{step.title}</p>
                <p className="mt-0.5 text-xs leading-5 text-mk-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="recommend-owner-title" className="border border-mk-line/70 bg-white p-5">
        <h2 id="recommend-owner-title" className="flex items-center gap-2 font-heading text-lg font-bold text-mk-brown">
          <Icon name="store" size={18} />
          Vous êtes le gérant ?
        </h2>
        <p className="mt-2 text-xs leading-5 text-mk-muted">
          Inscrivez directement votre boutique sur 42 markets et proposez le retrait au comptoir à vos clients.
        </p>
        <Link
          href={routes.main.merchantOnboarding}
          className="mt-4 flex h-11 items-center justify-center gap-2 border border-mk-brown text-sm font-bold text-mk-brown hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
        >
          Inscrire mon épicerie
          <Icon name="chevron-right" size={14} />
        </Link>
      </section>
    </div>
  );
}
