import { Icon } from "@/src/components/atoms/Icon/Icon";
import { BannerSurface } from "@/src/components/layout/BannerSurface/BannerSurface";

/**
 * Founders' name spelled "Amadou" consistently — the maquette itself switches between "Amadou" (heading) and "Ahmadou" (card caption); one
 * canonical spelling is used everywhere here. No portrait is shown: the one in the maquette is not a photo we can vouch for (see the
 * report), so the card carries the founders' initials rather than a fabricated picture.
 */
export function ManifestoSection() {
  return (
    <section aria-labelledby="about-manifesto-title" className="flex flex-col items-center gap-5 text-center">
      <span className="inline-flex items-center gap-1.5 bg-mk-butter px-3 py-1.5 text-[13px] leading-4 font-bold text-mk-brown uppercase">
        <Icon name="archive" size={14} decorative />
        Genèse d&apos;une mission
      </span>
      <h2 id="about-manifesto-title" className="font-heading text-2xl font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[32px]">
        Le manifeste de Sam &amp; Amadou
      </h2>

      <BannerSurface tone="brown" className="w-full px-6 py-10 shadow-card sm:px-12 sm:py-14">
        <blockquote className="mx-auto max-w-3xl font-heading text-lg leading-relaxed text-white sm:text-2xl sm:leading-10">
          « Je connais cette sensation. Tu arrives dans un nouveau pays avec tes rêves, tes projets et l&apos;envie de construire quelque chose de
          meilleur. Puis un jour, sans prévenir, une odeur, un plat ou un simple ingrédient te manque. Tu repenses aux repas en famille, aux marchés
          animés du dimanche matin, au bruit des mortiers, aux recettes transmises de bouche à oreille par ta mère, ton père ou ta grand-mère… »
        </blockquote>
        <div className="mx-auto mt-8 flex max-w-3xl items-center justify-center gap-4 border-t border-white/15 pt-6">
          <span aria-hidden className="flex size-14 shrink-0 items-center justify-center border border-mk-butter/60 bg-white/10 font-heading text-lg font-bold text-mk-butter">
            SA
          </span>
          <div className="text-left">
            <p className="font-heading text-base font-bold text-mk-butter">Sam &amp; Amadou</p>
            <p className="text-xs text-white/70">Co-fondateurs de 42 Markets · Rennes &amp; Saint-Étienne</p>
          </div>
        </div>
      </BannerSurface>
    </section>
  );
}
