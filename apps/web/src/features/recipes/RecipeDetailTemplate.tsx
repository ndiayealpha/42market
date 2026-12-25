import type { Recipe } from "@/src/domain/recipe";

import { RecipeDetailTopBar } from "./RecipeDetailTopBar";
import { RecipeHero } from "./RecipeHero";
import { RecipeMetaTips } from "./RecipeMetaTips";
import { RecipeOrderPanel } from "./RecipeOrderPanel";
import { RecipeReviewsSection } from "./RecipeReviewsSection";
import { RecipeStepsSection } from "./RecipeStepsSection";
import { RecipeSubstitutionTip } from "./RecipeSubstitutionTip";
import { RelatedRecipesSection } from "./RelatedRecipesSection";

export interface RecipeDetailTemplateProps {
  recipe: Recipe;
  /** Other published recipes ("Vous aimerez aussi"), and how many there are in all. */
  relatedRecipes: Recipe[];
  totalRecipeCount: number;
}

/**
 * Figma "Détail recette" (desktop 1440, square corners): breadcrumb + actions,
 * the hero card, then the recipe (accord/matériel, steps, substitutions) next
 * to a sticky shopping column, the customers' reviews and the other recipes.
 * One column on mobile, in that same reading order. Every block renders only
 * from real recipe data (a missing tip, split, rating… hides its block).
 */
export function RecipeDetailTemplate({ recipe, relatedRecipes, totalRecipeCount }: RecipeDetailTemplateProps) {
  return (
    <div className="mk-square mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-1.5 pb-10 sm:px-6">
      <div className="flex flex-col gap-2.5">
        <RecipeDetailTopBar recipe={recipe} />
        <RecipeHero recipe={recipe} />
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-6 lg:grid-cols-[802fr_566fr]">
        <div className="flex min-w-0 flex-col gap-8">
          <RecipeMetaTips recipe={recipe} />
          <RecipeStepsSection recipeTitle={recipe.title} steps={recipe.detail.steps} />
          {recipe.detail.substitutionTip && <RecipeSubstitutionTip tip={recipe.detail.substitutionTip} />}
        </div>
        <RecipeOrderPanel recipe={recipe} />
      </div>

      <RecipeReviewsSection recipeSlug={recipe.slug} recipeTitle={recipe.title} />
      <RelatedRecipesSection recipe={recipe} relatedRecipes={relatedRecipes} totalRecipeCount={totalRecipeCount} />
    </div>
  );
}
