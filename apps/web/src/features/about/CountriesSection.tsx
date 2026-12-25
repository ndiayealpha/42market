"use client";

import { getStoreOrigins } from "@/src/domain/store-listing";
import { useAllStores } from "@/src/hooks/useAllStores";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

import { aboutStats, originChips } from "./about.constants";
import { CountryChipsGrid } from "./CountryChipsGrid";

export function CountriesSection() {
  const rules = usePlatformRules();
  // Live figures: the shop count and the origins on the shelves come from the API — nothing typed here.
  const { stores, isLoading, isError } = useAllStores();
  const hasData = !isLoading && !isError;
  const chips = hasData ? originChips(getStoreOrigins(stores)) : [];
  const stats = aboutStats(rules, hasData ? stores.length : null);

  return (
    <section aria-labelledby="about-together-title" className="flex flex-col items-center gap-8 text-center">
      <div className="max-w-2xl">
        <p className="text-[13px] font-bold tracking-wide text-mk-olive-ink uppercase">Ce qui nous rassemble</p>
        <h2 id="about-together-title" className="mt-2 font-heading text-2xl font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[32px]">
          Plus qu&apos;une marketplace, un pont entre les cultures.
        </h2>
        <p className="mt-3 text-sm text-mk-muted sm:text-base">
          Nous cartographions et outillons numériquement les épiceries de quartier indépendantes qui font battre le cœur de nos villes, pour que
          personne ne renonce aux saveurs qui l&apos;ont fait grandir.
        </p>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-xs text-mk-muted">Origines des produits en rayon aujourd&apos;hui, d&apos;après les épiceries référencées</p>
          <CountryChipsGrid chips={chips} />
        </div>
      )}

      <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col items-center gap-1 bg-mk-page px-4 py-6">
            <p className="font-heading text-2xl font-extrabold text-mk-forest sm:text-4xl">{stat.value}</p>
            <p className="font-heading text-base font-bold text-mk-brown sm:text-lg">{stat.label}</p>
            <p className="text-xs leading-5 text-mk-muted">{stat.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
