"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { Flag } from "@/src/components/atoms/Flag/Flag";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { getAvailableIngredientProducts, RECIPE_DIFFICULTY_CONFIG, type Recipe, recipesWithPhotoFirst } from "@/src/domain/recipe";
import { useRecipes } from "@/src/hooks/useRecipes";
import { formatDuration, formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

/** Figma shows one row of 4 recipes. */
const HOME_RECIPES_COUNT = 4;
/** Fetched to pick the 4 from: the latest ones with a photo of their dish come first. */
const HOME_RECIPES_POOL = 12;

/** What the in-stock ingredients cost together: the cheapest real basket for this recipe; null when none is in stock. */
export function recipeBasketFrom(recipe: Recipe): number | null {
  const products = getAvailableIngredientProducts(recipe);
  if (products.length === 0) return null;
  return Math.round(products.reduce((sum, ingredient) => sum + ingredient.product.price, 0) * 100) / 100;
}

function HomeRecipeCard({ recipe }: { recipe: Recipe }) {
  const [imageFailed, setImageFailed] = useState(false);
  const basket = recipeBasketFrom(recipe);
  const href = routes.main.recipeDetail(recipe.slug);

  return (
    <article className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(33,13,11,0.06),0_4px_14px_rgba(33,13,11,0.08)]">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-mk-page">
        {imageFailed || !recipe.image.src ? (
          <div className="flex size-full items-center justify-center">
            <Icon name="cooking" size={28} className="text-mk-muted" />
          </div>
        ) : (
          <Image src={recipe.image.src} alt={recipe.image.alt} fill sizes="(min-width: 1440px) 290px, 22vw" className="object-cover" onError={() => setImageFailed(true)} />
        )}
        <span className="absolute top-2 left-2 flex items-center gap-1 bg-white px-1.5 py-0.5 text-[10px] leading-[15px] font-semibold text-mk-brown">
          <Flag code={recipe.flag} size={10} />
          {recipe.countries.join(" · ")}
        </span>
        <span className="absolute right-2 bottom-2 rounded-md bg-mk-brown/85 px-1.5 py-0.5 text-[10px] leading-[15px] text-white">
          {formatDuration(recipe.durationMinutes)} · {RECIPE_DIFFICULTY_CONFIG[recipe.difficulty].label}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <h3 className="truncate text-xs leading-[18px] font-bold text-mk-brown">
          <Link href={href} className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-mk-brown">
            {recipe.title}
          </Link>
        </h3>
        <p className="line-clamp-2 text-[11px] leading-[16.5px] text-mk-muted">{recipe.description}</p>
        <div className="mt-auto flex items-end justify-between gap-2 border-t border-mk-line/60 pt-[9px]">
          {basket !== null ? (
            <div>
              <p className="text-[9px] leading-[13.5px] font-bold tracking-[0.45px] whitespace-nowrap text-mk-muted uppercase">Panier dès</p>
              <p className="text-xs leading-4 font-bold text-mk-brown">{formatPrice(basket)}</p>
            </div>
          ) : (
            <div>
              <p className="text-[9px] leading-[13.5px] font-bold tracking-[0.45px] text-mk-muted uppercase">Ingrédients</p>
              <p className="text-xs leading-4 font-bold text-mk-brown">{recipe.detail.ingredients.length}</p>
            </div>
          )}
          <span aria-hidden className="rounded-full bg-mk-cocoa px-2.5 py-1 text-[11px] leading-[16.5px] font-semibold whitespace-nowrap text-white">
            Voir le panier →
          </span>
        </div>
      </div>
    </article>
  );
}

/** Figma "Les recettes du terroir à cuisiner chez vous": heading + "Voir tout", one row of 4 recipe cards. Hidden when none is published. */
export function HomeRecipesSection() {
  const { recipes: latest, totalCount } = useRecipes({ limit: HOME_RECIPES_POOL });
  const recipes = recipesWithPhotoFirst(latest).slice(0, HOME_RECIPES_COUNT);
  if (recipes.length === 0) return null;

  return (
    <section aria-labelledby="home-recipes-title" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="home-recipes-title" className="font-heading text-lg leading-7 font-bold text-mk-brown">
          Les recettes du terroir à cuisiner chez vous
        </h2>
        <Link href={routes.main.recipes} className="shrink-0 rounded-full border border-mk-line bg-white px-[11px] py-[5px] text-[11px] leading-[16.5px] font-semibold text-mk-brown hover:bg-mk-page">
          Voir tout ({totalCount}) →
        </Link>
      </div>
      <ul className="flex gap-2.5">
        {recipes.map((recipe) => (
          <li key={recipe.id} className="flex min-w-0 flex-1">
            <HomeRecipeCard recipe={recipe} />
          </li>
        ))}
        {/* Fewer than 4 recipes: keep the Figma card width instead of stretching. */}
        {Array.from({ length: Math.max(0, HOME_RECIPES_COUNT - recipes.length) }).map((_, index) => (
          <li key={`empty-${index}`} aria-hidden className="flex-1" />
        ))}
      </ul>
    </section>
  );
}
