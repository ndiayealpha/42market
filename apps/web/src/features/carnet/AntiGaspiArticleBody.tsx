"use client";

import Link from "next/link";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import type { ArticleLinkedProduct } from "@/src/domain/article";
import { routes } from "@/src/lib/routing/routes";

import { ArticleLinkedProductCard } from "./ArticleLinkedProductCard";

export interface AntiGaspiArticleBodyProps {
  flashProducts: ArticleLinkedProduct[];
}

const MATURITY_STAGES = [
  { stage: "Stade 1 : Vert vif", sugarPercent: "75% amidon", texture: "Ferme, chair dense. Idéal pour chips salées ou bouilli." },
  { stage: "Stade 2 : Jaune tacheté", sugarPercent: "50/50", texture: "Polyvalence idéale. Cuisson au four, poêlée ou braisé à l'arachide." },
  { stage: "Stade 3 : Peau noire", sugarPercent: "85% fructose", texture: "L'apothéose pour l'Alloco fondant. Texture caramélisée naturellement sans sucre ajouté." },
];

/** Editorial ideas — the link searches the épiceries' real catalogs for the main ingredient (no invented product, price or stock). */
const MINI_RECIPES = [
  { id: "alloco-croustillant", title: "Alloco croustillant à la fleur de sel", timeLabel: "15 min", ingredients: ["Plantains très mûrs", "Huile d'arachide & fleur de sel"], searchTerm: "plantain" },
  { id: "klaklo-ivoirien", title: "Klaklo ivoirien (beignets plantain, maïs & gingembre)", timeLabel: "20 min", ingredients: ["Plantains surmûris", "Farine de maïs & gingembre râpé"], searchTerm: "plantain" },
  { id: "coulis-mangue", title: "Coulis de mangue épicé au piment végétarien", timeLabel: "8 min", ingredients: ["Mangues Kent surmûries", "Piment végétarien & citron vert"], searchTerm: "mangue" },
];

export function AntiGaspiArticleBody({ flashProducts }: AntiGaspiArticleBodyProps) {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-lg font-extrabold text-foreground-strong">La fausse rupture, la vraie maturité : pourquoi la peau noire est un trésor</h2>
          <p className="text-sm text-ink-muted">
            Dans les standards aseptisés des grandes surfaces, une banane tigrée ou noircie est condamnée à l&apos;arrachage de rayon. Pour les
            cuisiniers du golfe de Guinée, des Antilles et de la vallée du Bani, c&apos;est exactement l&apos;inverse : c&apos;est le commencement
            de la saveur.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {MATURITY_STAGES.map((stage) => (
              <div key={stage.stage} className="rounded-xl bg-surface-subtle p-3">
                <p className="text-sm font-bold text-foreground-strong">{stage.stage}</p>
                <p className="text-xs font-semibold text-success">{stage.sugarPercent}</p>
                <p className="mt-1 text-xs text-ink-muted">{stage.texture}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4 border-t border-border pt-4">
          <h2 className="font-heading text-lg font-extrabold text-foreground-strong">Les Pépites Dorées du Placard</h2>
          <p className="text-sm text-ink-muted">Rapides et irrésistibles pour sublimer vos surplus de la semaine.</p>
          <div className="flex flex-col gap-3">
            {MINI_RECIPES.map((recipe) => (
              <div key={recipe.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-subtle p-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-heading text-sm font-bold text-foreground-strong">
                    <Icon name="clock" size={14} className="text-muted-foreground" />
                    {recipe.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {recipe.timeLabel} · {recipe.ingredients.join(" · ")}
                  </p>
                </div>
                <Link
                  href={`${routes.main.search}?q=${encodeURIComponent(recipe.searchTerm)}`}
                  className="shrink-0 rounded-full bg-foreground-strong px-3 py-1.5 text-xs font-bold text-white hover:bg-catalog-cta-hover"
                >
                  Trouver les ingrédients
                </Link>
              </div>
            ))}
          </div>
        </section>
      </div>

      {flashProducts.length > 0 && (
        <div className="rounded-2xl bg-surface p-4 shadow-card">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-danger">
            <Icon name="zap" size={14} /> Ventes Flash · Date Courte
          </p>
          <p className="mt-2 text-sm font-bold text-foreground-strong">Réservez vos surplus en Click &amp; Collect</p>
          <div className="mt-3 grid grid-cols-1 gap-3">
            {flashProducts.map((product) => (
              <ArticleLinkedProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
