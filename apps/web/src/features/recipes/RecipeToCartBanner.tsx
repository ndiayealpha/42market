"use client";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { formatRecipeCountLabel } from "@/src/domain/recipe";
import { expressLabel } from "@/src/domain/pickup-promise";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

export interface RecipeToCartBannerProps {
  totalCount: number;
}

const STEPS: { icon: IconName; title: string | null; getSubtitle: (totalCount: number) => string }[] = [
  { icon: "cooking", title: "Choisissez un plat", getSubtitle: (count) => `${formatRecipeCountLabel(count)} authentiques` },
  { icon: "check-circle", title: "Ajoutez les ingrédients en rayon", getSubtitle: () => "Prix et stock réels de votre épicerie" },
  { icon: "basket", title: null /* the express promise, from the platform rules */, getSubtitle: () => "Retrait gratuit, aux heures d'ouverture" },
];

export function RecipeToCartBanner({ totalCount }: RecipeToCartBannerProps) {
  const rules = usePlatformRules();
  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-catalog-badge-cream/40 p-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-center gap-2 text-sm font-bold text-foreground-strong">
        <Icon name="zap" size={18} />
        Comment fonctionne le Recette-to-Cart ?
      </p>
      <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
        {STEPS.map((step, index) => (
          <div key={step.icon} className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground-strong text-xs font-extrabold text-white">
              {index + 1}
            </span>
            <div>
              <p className="font-heading text-sm font-bold text-foreground-strong">{step.title ?? expressLabel(rules)}</p>
              <p className="text-xs text-muted-foreground">{step.getSubtitle(totalCount)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
