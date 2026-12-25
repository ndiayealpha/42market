import Link from "next/link";

import { Flag } from "@/src/components/atoms/Flag/Flag";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { formatRating } from "@/src/domain/reviews";
import { isRecipeBasketComplete, RECIPE_DIFFICULTY_CONFIG, recipeBasketFrom, type Recipe } from "@/src/domain/recipe";
import { formatDuration, formatPrice } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

export interface RelatedRecipeCardProps {
  recipe: Recipe;
}

/** "Vous aimerez aussi cuisiner" card: photo with origin and the real basket price (when in stock), figures, title, summary and a link to the recipe. */
export function RelatedRecipeCard({ recipe }: RelatedRecipeCardProps) {
  const basket = recipeBasketFrom(recipe);
  const href = routes.main.recipeDetail(recipe.slug);

  return (
    <article className="group relative flex h-full flex-col border border-mk-line/60 bg-white">
      <ProductImage
        src={recipe.image.src}
        alt={recipe.image.alt}
        aspectRatio="auto"
        sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
        className="h-44"
        topLeft={
          <span className="flex items-center gap-1.5 bg-white px-2 py-1 text-[11px] font-bold text-mk-brown">
            <Flag code={recipe.flag} size={12} />
            {recipe.countries.join(" · ")}
          </span>
        }
        bottomRight={
          basket !== null ? (
            <span className="bg-mk-brown/90 px-2.5 py-1 text-xs font-bold text-white">
              {isRecipeBasketComplete(recipe) ? `${formatPrice(basket)} le panier` : `Panier dès ${formatPrice(basket)}`}
            </span>
          ) : undefined
        }
      />
      <div className="flex flex-1 flex-col gap-2.5 p-5">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-mk-muted">
          <span className="flex items-center gap-1">
            <Icon name="clock" size={13} decorative />
            {formatDuration(recipe.durationMinutes)}
          </span>
          <span aria-hidden>·</span>
          <span>Niveau {RECIPE_DIFFICULTY_CONFIG[recipe.difficulty].label}</span>
          {recipe.rating && (
            <>
              <span aria-hidden>·</span>
              <span className="flex items-center gap-0.5 font-bold text-mk-brown">
                <Icon name="star" size={12} className="text-warning" decorative />
                {formatRating(recipe.rating.average)}
                <span className="sr-only"> sur 5</span>
              </span>
            </>
          )}
        </p>
        <h3 className="line-clamp-2 font-heading text-lg leading-7 font-bold text-mk-brown">
          <Link href={href} className="after:absolute after:inset-0">
            {recipe.title}
          </Link>
        </h3>
        <p className="line-clamp-3 text-sm leading-5 text-mk-muted">{recipe.description}</p>
        {/* The mockup's button tone (#4A312E), a touch lighter than the cocoa token. */}
        <span aria-hidden className="mt-auto flex h-10 items-center justify-center gap-2 bg-[#4a312e] text-sm font-bold text-white group-hover:bg-mk-brown">
          Voir la recette &amp; ingrédients
          <Icon name="chevron-right" size={12} decorative />
        </span>
      </div>
    </article>
  );
}
