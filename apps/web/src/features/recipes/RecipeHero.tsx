import { Flag } from "@/src/components/atoms/Flag/Flag";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { RECIPE_DIFFICULTY_CONFIG, type Recipe } from "@/src/domain/recipe";
import { formatRating } from "@/src/domain/reviews";
import { formatDuration } from "@/src/lib/format";

export interface RecipeHeroProps {
  recipe: Recipe;
}

/** "Le secret de Chef Fodé (Saint-Étienne) :", "Le secret d'Idrissa, Saveurs d'Afrique :" — the author is free text. */
function chefTipLabel(author: string | undefined): string {
  if (!author) return "Le secret du chef :";
  return `Le secret ${/^[aeiouyéèêàâîôû]/i.test(author) ? "d'" : "de "}${author} :`;
}

/** "Patrimoine culturel · Inscrit à l'UNESCO (2021)" -> label line + detail line (one line when there is no separator). */
function splitHeritage(badge: string): { label: string | null; detail: string } {
  const [label, ...rest] = badge.split(" · ");
  return rest.length > 0 ? { label, detail: rest.join(" · ") } : { label: null, detail: badge };
}

/** The four figures: the time (split when the recipe details it), difficulty, the customers' rating once there is one, then servings / ingredients. */
function heroStats(recipe: Recipe): Array<{ label: string; value: React.ReactNode }> {
  const hasSplit = recipe.prepMinutes !== undefined && recipe.cookMinutes !== undefined;
  const time = hasSplit
    ? [
        { label: "Préparation", value: formatDuration(recipe.prepMinutes ?? 0) },
        { label: "Cuisson", value: formatDuration(recipe.cookMinutes ?? 0) },
      ]
    : [{ label: "Durée totale", value: formatDuration(recipe.durationMinutes) }];
  const rating = recipe.rating
    ? [
        {
          label: "Note gourmets",
          value: (
            <span className="inline-flex items-center gap-1">
              <Icon name="star" size={14} className="text-warning" decorative />
              {formatRating(recipe.rating.average)}
            </span>
          ),
        },
      ]
    : [];
  return [
    ...time,
    { label: "Difficulté", value: RECIPE_DIFFICULTY_CONFIG[recipe.difficulty].label },
    ...rating,
    { label: "Portions", value: `${recipe.servings} pers.` },
    { label: "Ingrédients", value: String(recipe.detail.ingredients.length) },
  ].slice(0, 4);
}

/** Hero card: the dish photo (with the heritage badge when the recipe has one) beside origin, title, description, key figures and the chef's tip. */
export function RecipeHero({ recipe }: RecipeHeroProps) {
  const heritage = recipe.originBadge ? splitHeritage(recipe.originBadge) : null;

  return (
    <section aria-labelledby="recipe-title" className="grid grid-cols-1 bg-white shadow-[0_4px_12px_rgba(0,0,0,0.08)] lg:grid-cols-[812fr_580fr]">
      {/* Desktop: the photo fills the card's full height, whatever the text column needs. */}
      <div className="relative lg:min-h-[588px]">
        <ProductImage
          src={recipe.image.src}
          alt={recipe.image.alt}
          aspectRatio="4/3"
          sizes="(min-width: 1024px) 58vw, 100vw"
          className="lg:absolute lg:inset-0 lg:h-full lg:w-full"
          priority
          topLeft={
            heritage ? (
              <span className="flex max-w-[calc(100%-1rem)] items-center gap-3 bg-mk-page/95 px-4 py-3 text-mk-brown">
                <span aria-hidden className="size-2 shrink-0 bg-mk-forest" />
                <span className="flex flex-col">
                  {heritage.label && <span className="text-[11px] font-semibold tracking-[0.08em] whitespace-nowrap text-mk-muted uppercase">{heritage.label}</span>}
                  <span className="text-sm leading-5 font-bold whitespace-nowrap">{heritage.detail}</span>
                </span>
              </span>
            ) : undefined
          }
        />
      </div>

      <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-8 lg:justify-center lg:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 bg-mk-olive px-2.5 py-1 text-xs font-bold text-mk-brown">
            <Flag code={recipe.flag} size={14} />
            {recipe.countries.join(" · ")}
          </span>
          {recipe.originTag && <span className="bg-mk-butter px-2.5 py-1 text-xs font-bold text-mk-brown">{recipe.originTag}</span>}
        </div>

        <h1 id="recipe-title" className="font-heading text-[26px] leading-9 font-bold text-mk-brown sm:text-[32px] sm:leading-10">
          {recipe.title}
        </h1>
        {recipe.subtitle && <p className="-mt-1 text-sm text-mk-muted italic">{recipe.subtitle}</p>}
        <p className="text-[15px] leading-[26px] text-mk-cocoa">{recipe.description}</p>

        <dl className="mt-2 grid grid-cols-2 gap-y-4 border border-mk-line/40 bg-white py-5 text-center sm:grid-cols-4">
          {heroStats(recipe).map((stat) => (
            <div key={stat.label} className="px-2">
              <dt className="text-xs text-mk-muted">{stat.label}</dt>
              <dd className="mt-1 text-lg leading-6 font-bold text-mk-brown">{stat.value}</dd>
            </div>
          ))}
        </dl>

        {recipe.detail.chefTip && (
          <div className="flex gap-4 bg-mk-page p-4 text-[13px] leading-5 text-mk-cocoa sm:p-5">
            <Icon name="cooking" size={22} className="mt-0.5 shrink-0 text-mk-brown" decorative />
            <p>
              <strong className="font-bold text-mk-brown">{chefTipLabel(recipe.detail.chefTipAuthor)}</strong> « {recipe.detail.chefTip} »
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
