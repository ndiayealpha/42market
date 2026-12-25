export function FaqHero() {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className="inline-flex items-center bg-mk-olive px-3 py-1 text-[13px] leading-4 font-bold text-mk-olive-ink uppercase">Foire Aux Questions</span>
      <h1 className="max-w-3xl font-heading text-3xl leading-tight font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[40px]">
        FAQ Diaspora &amp; Connaissance du Marché
      </h1>
      <p className="max-w-2xl text-sm text-mk-muted sm:text-base">
        Réponses concrètes aux questions les plus fréquentes sur la commande, le paiement et le retrait en épicerie.
      </p>
    </div>
  );
}
