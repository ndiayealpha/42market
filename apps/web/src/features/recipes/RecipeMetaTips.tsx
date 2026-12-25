import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import type { Recipe } from "@/src/domain/recipe";

export interface RecipeMetaTipsProps {
  recipe: Recipe;
}

/** "Accord idéal" / "Matériel requis": only the ones the recipe actually has. */
export function RecipeMetaTips({ recipe }: RecipeMetaTipsProps) {
  const tips: Array<{ icon: IconName; label: string; text: string }> = [];
  if (recipe.detail.pairingTip) tips.push({ icon: "glass", label: "Accord idéal", text: recipe.detail.pairingTip });
  if (recipe.detail.equipmentTip) tips.push({ icon: "cooking", label: "Matériel requis", text: recipe.detail.equipmentTip });
  if (tips.length === 0) return null;

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {tips.map((tip) => (
        <li key={tip.label} className="flex items-center gap-4 bg-mk-page p-4">
          <span className="flex size-10 shrink-0 items-center justify-center bg-[#eee6e4] text-mk-brown">
            <Icon name={tip.icon} size={20} decorative />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.06em] text-mk-muted uppercase">{tip.label}</p>
            <p className="text-sm font-bold text-mk-brown">{tip.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
