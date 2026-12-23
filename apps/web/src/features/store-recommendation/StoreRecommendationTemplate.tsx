import Link from "next/link";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

import { StoreRecommendationForm } from "./StoreRecommendationForm";
import { StoreRecommendationSidebar } from "./StoreRecommendationSidebar";

export interface StoreRecommendationTemplateProps {
  areaSuggestions: string[];
  initialEmail: string;
}

/** Figma "Recommander une épicerie de quartier": intro band, then the "how it works" column next to the form. */
export function StoreRecommendationTemplate({ areaSuggestions, initialEmail }: StoreRecommendationTemplateProps) {
  return (
    <div className="mk-square mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb
          items={[
            { label: "Accueil", href: routes.main.home },
            { label: "Épiceries de la ville", href: routes.main.epiceries },
            { label: "Recommander une épicerie" },
          ]}
        />
        <Link href={routes.main.epiceries} className="flex items-center gap-1.5 text-xs font-bold text-mk-brown hover:underline">
          <Icon name="chevron-left" size={14} />
          Retour aux épiceries
        </Link>
      </div>

      <section aria-labelledby="recommend-title" className="mt-4 border border-mk-line/70 bg-mk-page px-5 py-6 sm:px-6">
        <span className="inline-flex items-center gap-1.5 bg-mk-butter px-3 py-1 text-xs font-bold text-mk-brown">
          <Icon name="leaf" size={12} />
          Réseau citoyen • Saint-Étienne &amp; Loire
        </span>
        <h1 id="recommend-title" className="mt-3 font-heading text-2xl font-bold text-mk-brown sm:text-[32px] sm:leading-10">
          Recommander une épicerie de quartier
        </h1>
        <p className="mt-2 max-w-[520px] text-sm leading-6 text-mk-cocoa sm:text-base">
          Faites-nous découvrir votre commerçant exotique favori. Notre équipe locale l&apos;accompagne pour activer le Click &amp; Collect sur 42
          markets.
        </p>
      </section>

      <div className="mt-6 flex flex-col-reverse gap-6 lg:flex-row lg:items-start">
        <div className="w-full shrink-0 lg:w-[360px]">
          <StoreRecommendationSidebar />
        </div>
        <div className="min-w-0 flex-1">
          <StoreRecommendationForm areaSuggestions={areaSuggestions} initialEmail={initialEmail} />
        </div>
      </div>
    </div>
  );
}
