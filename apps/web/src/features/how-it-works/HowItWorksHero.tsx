export function HowItWorksHero() {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className="text-[13px] leading-4 font-bold tracking-wide text-mk-olive-ink uppercase">Le parcours en 4 étapes</span>
      <h1 className="max-w-2xl font-heading text-3xl leading-tight font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[40px]">Comment ça marche ?</h1>
      <p className="max-w-2xl text-sm text-mk-muted sm:text-base">
        Trouvez une épicerie près de chez vous, réservez vos produits en ligne et retirez-les en boutique : tout le parcours tient en 4 étapes.
      </p>
      <span className="inline-flex items-center bg-mk-butter px-3 py-1.5 text-[13px] leading-4 font-bold text-mk-brown">Simple • Rapide • Sans engagement</span>
    </div>
  );
}
