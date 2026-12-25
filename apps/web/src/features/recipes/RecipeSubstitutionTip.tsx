import { Icon } from "@/src/components/atoms/Icon/Icon";

export interface RecipeSubstitutionTipProps {
  tip: string;
}

export function RecipeSubstitutionTip({ tip }: RecipeSubstitutionTipProps) {
  return (
    <aside className="flex gap-4 bg-mk-page p-5 shadow-card sm:p-6">
      <span className="flex size-12 shrink-0 items-center justify-center bg-mk-butter text-mk-brown">
        <Icon name="leaf" size={22} decorative />
      </span>
      <div className="min-w-0">
        <h2 className="font-heading text-lg leading-7 font-bold text-mk-brown">Astuce de Cuistot &amp; Substitutions Disponibles</h2>
        <p className="mt-1 text-sm leading-[22px] text-mk-slate sm:pr-16">{tip}</p>
      </div>
    </aside>
  );
}
