import type { RecipeStep } from "@/src/domain/recipe";

export interface RecipeStepsSectionProps {
  recipeTitle: string;
  steps: RecipeStep[];
}

/** Numbered steps on a hairline timeline; a step's duration only when the recipe gives one. */
export function RecipeStepsSection({ recipeTitle, steps }: RecipeStepsSectionProps) {
  if (steps.length === 0) return null;
  const count = `${steps.length} étape${steps.length > 1 ? "s" : ""}`;

  return (
    <section aria-labelledby="recipe-steps-title" className="bg-white p-5 shadow-card sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="recipe-steps-title" className="font-heading text-2xl font-bold text-mk-brown sm:text-[28px] sm:leading-9">
            Étapes de Préparation
          </h2>
          <p className="mt-1 text-[13px] text-mk-muted">
            Suivez les {count} pour réussir {recipeTitle}.
          </p>
        </div>
        <span className="bg-mk-page px-2.5 py-1 text-[11px] font-bold text-mk-brown">
          {steps.length} Étape{steps.length > 1 ? "s" : ""} Clé{steps.length > 1 ? "s" : ""}
        </span>
      </div>

      <ol className="mt-8 flex flex-col sm:mt-10">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          return (
            <li key={step.order} className="relative flex gap-4 pb-10 last:pb-0 sm:pb-12">
              {/* Hairline joining this step's number to the next one. */}
              {!isLast && <span aria-hidden className="absolute top-11 bottom-3 left-[17px] w-0.5 bg-[#eee6e4]" />}
              <span
                className={`z-10 flex size-9 shrink-0 items-center justify-center text-sm font-bold text-white ${
                  isLast && steps.length > 1 ? "bg-mk-olive-ink" : "bg-mk-brown"
                }`}
              >
                {step.order}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <h3 className="font-heading text-lg leading-7 font-bold text-mk-brown">{step.title}</h3>
                  {step.durationLabel && <span className="shrink-0 bg-mk-page px-2 py-0.5 text-[11px] font-bold text-mk-brown">{step.durationLabel}</span>}
                </div>
                <p className="mt-1 text-[15px] leading-[26px] text-mk-slate sm:pr-24">{step.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
