import { IconTile } from "@/src/components/atoms/IconTile/IconTile";

import { HOW_IT_WORKS_VALUES } from "./HowItWorks.constants";

export function ValuesSection() {
  return (
    <section aria-labelledby="how-values-title" className="flex flex-col items-center gap-8 text-center">
      <div className="max-w-2xl">
        <span className="text-[13px] leading-4 font-bold tracking-wide text-mk-olive-ink uppercase">Nos valeurs</span>
        <h2 id="how-values-title" className="mt-2 font-heading text-2xl font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[32px]">
          Les 3 Engagements 42 Markets
        </h2>
        <p className="mt-3 text-sm text-mk-muted sm:text-base">
          Nous avons conçu cette plateforme en respectant les épiciers indépendants qui sélectionnent et vendent ces trésors culinaires au quotidien.
        </p>
      </div>

      <ul role="list" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {HOW_IT_WORKS_VALUES.map((value) => (
          <li key={value.title} className="flex flex-col items-start gap-3 bg-mk-page p-6 text-left">
            <IconTile icon={value.icon} tone="cream" size={44} />
            <span className="text-[11px] leading-4 font-bold tracking-wide text-mk-olive-ink uppercase">{value.eyebrowLabel}</span>
            <h3 className="font-heading text-xl leading-7 font-bold text-mk-brown">{value.title}</h3>
            <p className="text-sm leading-6 text-mk-muted">{value.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
