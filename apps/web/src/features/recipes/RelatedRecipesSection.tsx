import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { formatRecipeCountLabel, type Recipe } from "@/src/domain/recipe";
import { routes } from "@/src/lib/routing/routes";

import { RelatedRecipeCard } from "./RelatedRecipeCard";

export interface RelatedRecipesSectionProps {
  recipe: Recipe;
  /** A page of published recipes (may include the current one). */
  relatedRecipes: Recipe[];
  totalRecipeCount: number;
}

/** Figma shows one row of 4. */
const RELATED_COUNT = 4;

/** Same region first, then any other recipe — never the current one, never fabricated. */
export function RelatedRecipesSection({ recipe, relatedRecipes, totalRecipeCount }: RelatedRecipesSectionProps) {
  const others = relatedRecipes.filter((candidate) => candidate.id !== recipe.id);
  const sameRegion = others.filter((candidate) => candidate.region === recipe.region);
  const rest = others.filter((candidate) => candidate.region !== recipe.region);
  const related = [...sameRegion, ...rest].slice(0, RELATED_COUNT);

  if (related.length === 0) return null;

  return (
    <section aria-labelledby="related-recipes-title" className="flex flex-col gap-6 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="related-recipes-title" className="font-heading text-2xl font-bold text-mk-brown sm:text-[28px]">
          Vous Aimerez Aussi Cuisiner
        </h2>
        <Link href={routes.main.recipes} className="flex items-center gap-2 text-[13px] font-bold text-mk-brown hover:underline">
          Découvrir nos {formatRecipeCountLabel(totalRecipeCount)}
          <Icon name="arrow-right" size={14} decorative />
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {related.map((candidate) => (
          <li key={candidate.id}>
            <RelatedRecipeCard recipe={candidate} />
          </li>
        ))}
      </ul>
    </section>
  );
}
