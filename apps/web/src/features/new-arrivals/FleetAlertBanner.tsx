import Link from "next/link";

import { routes } from "@/src/lib/routing/routes";

/**
 * Figma "Alerte fret & débarquements directs" band. The real channel for
 * arrivals is the in-app feed (favorite shops' new arrivals and flash sales):
 * no SMS and no flight schedule exist, so none is promised (the mockup's
 * "Planning des vols" button has nothing behind it and is left out).
 */
export function FleetAlertBanner() {
  return (
    <section aria-labelledby="fleet-alert-title" className="flex flex-col gap-4 bg-mk-cocoa p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="inline-block bg-mk-brown px-2 py-0.5 text-[10px] leading-[15px] font-bold tracking-[0.5px] text-white uppercase">
          Alerte fret &amp; débarquements directs
        </p>
        <h2 id="fleet-alert-title" className="mt-2.5 max-w-[600px] font-heading text-[22px] leading-8 font-bold text-white">
          Ne ratez plus jamais un arrivage rare de mangues, safous ou tubercules frais
        </h2>
        <p className="mt-1.5 max-w-[600px] text-[11px] leading-4 text-white/80">
          Les cargaisons par avion s&apos;écoulent souvent en quelques heures. Ajoutez vos épiceries en favori : leurs arrivages apparaissent dans
          vos notifications.
        </p>
      </div>
      <Link
        href={routes.main.notifications}
        className="flex h-9 shrink-0 items-center bg-mk-butter px-4 text-xs leading-4 font-bold text-mk-brown hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Voir mes alertes arrivages
      </Link>
    </section>
  );
}
