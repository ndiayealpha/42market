import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { routes } from "@/src/lib/routing/routes";

/** Mirrors the real recipe page: ingredients linked to shops' real products are pre-ticked (best-covered shop), the customer unticks what they own and adds the rest to the cabas (RecipeOrderPanel). */
export function RecipeBasketTeaser() {
  return (
    <div className="flex flex-col items-start gap-4 bg-mk-sand p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <span className="inline-flex items-center bg-mk-olive px-2 py-1 text-xs leading-4 font-bold text-mk-olive-ink">Exemple Recette-Panier</span>
        <h2 className="mt-3 font-heading text-xl font-extrabold text-mk-brown sm:text-2xl">Un Mafé authentique ou un Colombo maison en 1 clic</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-mk-muted">
          Choisissez une recette traditionnelle : 42 Markets présélectionne les ingrédients en stock chez l&apos;épicerie qui en propose le plus, aux
          prix réels. Il ne reste qu&apos;à décocher ce que vous avez déjà et à ajouter le tout à votre cabas.
        </p>
      </div>
      <ButtonLink variant="primary-md" href={routes.main.recipes} icon={<Icon name="cooking" size={16} />} className="shrink-0">
        Découvrir les Paniers Recettes
      </ButtonLink>
    </div>
  );
}
