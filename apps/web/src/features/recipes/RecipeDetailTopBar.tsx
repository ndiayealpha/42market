"use client";

import Link from "next/link";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { FavoriteButton } from "@/src/components/atoms/FavoriteButton/FavoriteButton";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { Recipe } from "@/src/domain/recipe";
import { useFavorites } from "@/src/hooks/useFavorites";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

export interface RecipeDetailTopBarProps {
  recipe: Pick<Recipe, "slug" | "title" | "countries" | "region">;
}

const ACTION_CLASS = "flex h-9 items-center justify-center text-mk-brown hover:bg-mk-sand";

/** Breadcrumb on the left; "Toutes les recettes", favorite and share on the right. */
export function RecipeDetailTopBar({ recipe }: RecipeDetailTopBarProps) {
  const { favoriteIds } = useFavorites("recipe");
  const toast = useToast();
  // Recipe favorites are keyed by slug.
  const isFavorite = favoriteIds.has(recipe.slug);

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.show("Lien de la recette copié.", "success");
    } catch {
      toast.show("Impossible de copier le lien.", "error");
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <Breadcrumb
        className="min-w-0 [&_ol]:text-sm"
        items={[
          { label: "Accueil", href: routes.main.home },
          { label: "Recettes du Monde", href: routes.main.recipes },
          ...(recipe.countries[0] ? [{ label: recipe.countries[0], href: `${routes.main.recipes}?region=${recipe.region}` }] : []),
          { label: recipe.title },
        ]}
      />
      <div className="flex items-center gap-2">
        <Link href={routes.main.recipes} className={`${ACTION_CLASS} gap-2 bg-mk-page px-3.5 text-sm`}>
          <Icon name="arrow-right" size={14} className="rotate-180" decorative />
          Toutes les recettes
        </Link>
        <FavoriteButton
          itemId={recipe.slug}
          isFavorite={isFavorite}
          label={isFavorite ? `Retirer ${recipe.title} des favoris` : `Ajouter ${recipe.title} aux favoris`}
          kind="recipe"
          tone="outline"
        />
        <button type="button" aria-label="Partager cette recette" onClick={handleShare} className={`${ACTION_CLASS} w-9 bg-mk-page`}>
          <Icon name="share" size={16} decorative />
        </button>
      </div>
    </div>
  );
}
