import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";

interface Challenge {
  icon: IconName;
  title: string;
  description: string;
  tag: string;
}

/** The founders' own story — qualitative on purpose: no measured figure ("3 h", "+60 %") and no named competitor is claimed. */
const CHALLENGES: Challenge[] = [
  {
    icon: "truck",
    title: "Parcourir des kilomètres",
    description:
      "Prendre deux métros, un RER et un bus un samedi pluvieux, sans aucune garantie que l'épicerie ait reçu le bissap frais, le piment végétarien ou l'igname souhaitée.",
    tag: "Du temps perdu chaque semaine",
  },
  {
    icon: "tag",
    title: "Des prix qui s'envolent",
    description:
      "Pour un produit rare, les revendeurs en ligne affichent parfois des tarifs sans commune mesure avec ceux de l'épicerie du quartier.",
    tag: "Des surcoûts sur les produits rares",
  },
  {
    icon: "store",
    title: "Courir 4 magasins différents",
    description: "Un commerce pour le piment habanero, un deuxième pour le manioc frais, un troisième pour les épices rares. La fragmentation permanente d'un même repas.",
    tag: "Éparpillement et fatigue d'achat",
  },
];

export function ChallengesSection() {
  return (
    <section aria-labelledby="about-before-title" className="flex flex-col items-center gap-8 text-center">
      <div className="max-w-2xl">
        <p className="text-[13px] font-bold tracking-wide text-mk-olive-ink uppercase">Avant 42 Markets</p>
        <h2 id="about-before-title" className="mt-2 font-heading text-2xl font-extrabold tracking-[-0.02em] text-mk-brown sm:text-[32px]">
          Le parcours du combattant culinaire
        </h2>
        <p className="mt-3 text-sm text-mk-muted sm:text-base">
          Trouver un paquet de fonio ou du vrai poivre de Penja ne devrait jamais demander un jour de congé ou un salaire entier.
        </p>
      </div>

      <ul role="list" className="grid w-full grid-cols-1 gap-4 md:grid-cols-3">
        {CHALLENGES.map((challenge) => (
          <li key={challenge.title} className="flex flex-col items-start gap-4 bg-surface p-6 text-left shadow-card">
            <span className="flex size-12 items-center justify-center bg-mk-page">
              <Icon name={challenge.icon} size={20} className="text-mk-red" decorative />
            </span>
            <h3 className="font-heading text-lg font-bold text-mk-brown">{challenge.title}</h3>
            <p className="text-sm leading-6 text-mk-muted">{challenge.description}</p>
            <span className="mt-auto inline-flex w-full items-center gap-2 bg-mk-page px-3 py-2.5 text-xs font-semibold text-mk-slate">
              <Icon name="close" size={12} className="shrink-0 text-mk-red" decorative />
              {challenge.tag}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
