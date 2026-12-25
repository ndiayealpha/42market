/**
 * The editorial recipes (moved from apps/web's former recipes.mock.ts).
 * The per-store prices/distances that fixture carried were invented, so
 * they are gone: an ingredient is a shopping-list line, linked to a real
 * seeded product (`productSlug`) only where the match is unambiguous.
 */
import type { PrismaClient } from "../generated/prisma/client.js";

export interface SeedRecipe {
  key: string;
  slug: string;
  title: string;
  subtitle: string | null;
  countries: string[];
  flag: string | null;
  region: string;
  durationMinutes: number;
  /** Optional split of `durationMinutes` (left untouched by the seed when absent). */
  prepMinutes?: number;
  cookMinutes?: number;
  servings: number;
  difficulty: "facile" | "moyen" | "difficile";
  description: string;
  imageUrl: string | null;
  imageAlt: string;
  originTag: string | null;
  originBadge: string | null;
  /** Spreads the publication dates so "Plus récentes" keeps the editorial order. */
  publishedDaysAgo: number;
  content: {
    chefTipAuthor: string;
    chefTip: string;
    pairingTip: string | null;
    equipmentTip: string | null;
    substitutionTip: string | null;
    steps: Array<{
      order: number;
      title: string;
      description: string;
      durationLabel: string | null;
    }>;
  };
  ingredients: Array<{
    key: string;
    label: string;
    quantityLabel: string;
    productSlug: string | null;
  }>;
}

export const SEED_RECIPES: SeedRecipe[] = [
  {
    key: "thieboudienne",
    slug: "thieboudienne-rouge-ceebu-jen",
    title: "Thiéboudienne Rouge (Ceebu Jën)",
    subtitle: "Thiéboudienne Traditionnelle au Poisson",
    countries: ["Sénégal"],
    flag: "sn",
    region: "afrique-ouest",
    durationMinutes: 75,
    servings: 4,
    difficulty: "moyen",
    description:
      "Chef-d'œuvre de la gastronomie sénégalaise, ce plat légendaire combine la chair délicate de la daurade royale farcie au roff (herbes pilonnées), un riz brisé imprégné d'un bouillon de tomates intenses et le parfum envoûtant de guedj et yet marins.",
    imageUrl: "/login-visual.jpg",
    imageAlt: "Thiéboudienne, riz au poisson sénégalais",
    originTag: "Origine Authentique",
    originBadge: "Patrimoine culturel · Inscrit à l'UNESCO (2021)",
    publishedDaysAgo: 50,
    content: {
      chefTipAuthor: "Chef Fodé (Saint-Étienne)",
      chefTip:
        "Faites cuire le riz deux fois : une première fois à la vapeur au-dessus de la cocotte, puis plongez-le dans le bouillon réduit pour qu'il s'imbibe sans jamais coller.",
      pairingTip: "Jus de Bissap rouge glacé à la menthe",
      equipmentTip: "Grande marmite en fonte ou couscoussier",
      substitutionTip:
        "Pas de Yet sous la main ? Ne renoncez pas au plat ! Remplacez-le par 2 filets d'anchois à l'huile écrasés ou une cuillère de pâte de miso brun dans la sauce tomate : vous obtiendrez cette rondeur marine et fermentée sans dénaturer la tradition.",
      steps: [
        {
          order: 1,
          title: "La Farce Aromatique & Piquage (Le Roff)",
          description:
            "Dans un mortier, pilez généreusement le persil frais lavé, 4 gousses d'ail violet, la moitié d'un piment habanero épépiné, du sel marin et du poivre noir concassé. Incisez profondément les darnes de daurade et insérez cette pâte verte parfumée au cœur de la chair.",
          durationLabel: "15 min",
        },
        {
          order: 2,
          title: "Saisie des Poissons & Base Tomatée Rouge",
          description:
            "Faites chauffer une généreuse quantité d'huile dans votre marmite en fonte. Faites dorer les morceaux de poisson farcis pendant 4 à 5 minutes par face, puis réservez-les. Dans la même huile parfumée, faites revenir les oignons hachés, délayez le concentré de tomate pur.",
          durationLabel: "15 min",
        },
        {
          order: 3,
          title: "Mijotage Noble des Légumes Racines & Bouillon",
          description:
            "Mouillez avec 1,5 litre d'eau chaude. Incorporez le morceau de poisson séché (guedj) et le yet préalablement rincé. Ajoutez les tronçons de manioc, carottes, quartiers de chou blanc et la pâte de tamarin délayée.",
          durationLabel: "25 min",
        },
        {
          order: 4,
          title: "Cuisson & Absorption du Riz Brisé Parfumé",
          description:
            "Retirez les légumes cuits et le poisson du bouillon. Versez le riz brisé lavé plusieurs fois. Le bouillon doit recouvrir le riz d'environ 1,5 cm. Couvrez hermétiquement et baissez le feu au minimum pour une cuisson à l'étouffée par absorption totale.",
          durationLabel: "20 min",
        },
        {
          order: 5,
          title: "Le Dressage & La Croûte Dorée Magique (Le Xoox)",
          description:
            "Dressez le riz rouge aéré au centre d'un grand plat commun. Disposez harmonieusement les darnes de poisson doré entourées de manioc fondant, carottes et quartier de chou. Raclez le fond de la cocotte pour recueillir le « Xoox », la croûte croustillante et caramélisée tant convoitée.",
          durationLabel: "5 min",
        },
      ],
    },
    ingredients: [
      {
        key: "thieb-daurade",
        label: "Daurade Royale fraîche vidée",
        quantityLabel: "Criée sélectionnée · 2 x 400g",
        productSlug: null,
      },
      {
        key: "thieb-riz",
        label: "Riz Parfumé Brisé 1 fois pur",
        quantityLabel: "Vallée du Fleuve Sénégal · Sac 1kg",
        productSlug: "riz-parfume-1x-brise",
      },
      {
        key: "thieb-concentre",
        label: "Concentré de Tomate Intense pur",
        quantityLabel: "Double concentré · Boîte 140g",
        productSlug: null,
      },
      {
        key: "thieb-manioc",
        label: "Racine de Manioc Doux sélectionné",
        quantityLabel: "Tubercule frais · 500g",
        productSlug: "manioc-frais-du-pays",
      },
      {
        key: "thieb-legumes",
        label: "Carottes Maraîchères & Chou Blanc",
        quantityLabel: "Terroir Loire · Lot garni 600g",
        productSlug: null,
      },
      {
        key: "thieb-piment-gombo",
        label: "Piment Habanero frais & Gombos verts",
        quantityLabel: "Saveur intense · Barquette 150g",
        productSlug: null,
      },
      {
        key: "thieb-tamarin",
        label: "Pâte de Tamarin acidulée pure",
        quantityLabel: "Gousse · 50g",
        productSlug: null,
      },
      {
        key: "thieb-guedj",
        label: "Guedj (poisson séché)",
        quantityLabel: "Morceau · 100g",
        productSlug: null,
      },
      {
        key: "thieb-yet",
        label: "Yet artisanal (mollusque fermenté)",
        quantityLabel: "Sachet · 50g",
        productSlug: null,
      },
    ],
  },
  {
    key: "poulet-yassa",
    slug: "poulet-yassa-oignons-caramelises",
    title: "Poulet Yassa aux Oignons Caramélisés",
    subtitle: "Le classique sénégalais aux oignons fondants et au citron",
    countries: ["Sénégal"],
    flag: "sn",
    region: "afrique-ouest",
    durationMinutes: 45,
    servings: 4,
    difficulty: "facile",
    description:
      "Poulet mariné au jus de citron vert et à la moutarde forte de Dijon, braisé puis mijoté sur un lit d'oignons fondus.",
    imageUrl: "/recipes/poulet-yassa.jpg",
    imageAlt: "Poulet Yassa aux oignons caramélisés",
    originTag: "Classique Revisité",
    originBadge: null,
    publishedDaysAgo: 43,
    content: {
      chefTipAuthor: "Fatou, épicerie LoirIvoire",
      chefTip:
        "L'acidité combinée de 4 citrons verts frais et d'une cuillère généreuse de moutarde de Dijon attendrit les fibres du poulet avant de le dorer à feu vif.",
      pairingTip: "Riz blanc parfumé ou attiéké",
      equipmentTip:
        "Grande sauteuse ou cocotte à couvercle",
      substitutionTip:
        "Pas de citrons verts ? Du jus de citron jaune convient, à doser un peu moins généreusement. Pour un yassa plus relevé, ajoutez un piment entier, sans le percer, pendant le mijotage et retirez-le au service.",
      steps: [
        {
          order: 1,
          title: "La Marinade aux Citrons Verts",
          description:
            "Mélangez le jus de 4 citrons verts, la moutarde forte, les oignons émincés et le poivre. Laissez mariner les morceaux de poulet au moins 20 minutes, idéalement 2h au frais.",
          durationLabel: "20 min (repos)",
        },
        {
          order: 2,
          title: "Le Dorage & la Caramélisation des Oignons",
          description:
            "Égouttez le poulet (gardez la marinade), faites-le dorer à l'huile. Réservez, puis faites fondre longuement les oignons de la marinade jusqu'à caramélisation dorée.",
          durationLabel: "15 min",
        },
        {
          order: 3,
          title: "Le Mijotage Final",
          description:
            "Remettez le poulet dans les oignons, ajoutez un fond de bouillon et laissez mijoter à couvert jusqu'à ce que la sauce soit onctueuse.",
          durationLabel: "10 min",
        },
      ],
    },
    ingredients: [
      {
        key: "yassa-poulet",
        label: "Cuisses de Poulet Fermier",
        quantityLabel: "1,2kg",
        productSlug: null,
      },
      {
        key: "yassa-citron",
        label: "Citrons Verts Frais",
        quantityLabel: "Filet de 6",
        productSlug: null,
      },
      {
        key: "yassa-oignons",
        label: "Oignons Jaunes",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "yassa-moutarde",
        label: "Moutarde Forte de Dijon",
        quantityLabel: "Pot 200g",
        productSlug: null,
      },
      {
        key: "yassa-huile",
        label: "Huile Végétale",
        quantityLabel: "1L",
        productSlug: null,
      },
    ],
  },
  {
    key: "mafe-boeuf",
    slug: "mafe-onctueux-boeuf-pate-arachide",
    title: "Mafé Onctueux au Bœuf & Pâte d'Arachide",
    subtitle: "La sauce arachide, grand classique d'Afrique de l'Ouest",
    countries: ["Mali", "Sénégal"],
    flag: "ml",
    region: "afrique-ouest",
    durationMinutes: 50,
    servings: 6,
    difficulty: "facile",
    description:
      "Mijoté réconfortant à la sauce arachide dorée, patates douces fondantes et morceaux de bœuf marinés aux épices du Sahel.",
    imageUrl: "/recipes/mafe-boeuf.jpg",
    imageAlt: "Mafé onctueux au bœuf",
    originTag: null,
    originBadge: null,
    publishedDaysAgo: 36,
    content: {
      chefTipAuthor: "Idrissa, Saveurs d'Afrique",
      chefTip:
        "Une noix de tamarin diluée dans un peu d'eau tiède équilibre le gras de la pâte d'arachide. Un demi-morceau de guedj apporte l'umami authentique et indomptable.",
      pairingTip:
        "Riz blanc nature et jus de bissap glacé",
      equipmentTip:
        "Cocotte en fonte à couvercle",
      substitutionTip:
        "Pas de bœuf ? L'agneau ou des cuisses de poulet désossées se cuisinent de la même façon : raccourcissez le mijotage pour le poulet. À défaut de pâte d'arachide, prenez du beurre de cacahuète nature, sans sucre ajouté, en le délayant bien dans le bouillon.",
      steps: [
        {
          order: 1,
          title: "La Saisie du Bœuf",
          description:
            "Faites dorer les morceaux de bœuf à l'huile chaude dans une cocotte, sur toutes les faces.",
          durationLabel: "10 min",
        },
        {
          order: 2,
          title: "La Sauce Arachide",
          description:
            "Délayez la pâte d'arachide dans un peu de bouillon chaud, ajoutez au bœuf avec le concentré de tomate et laissez mijoter à couvert.",
          durationLabel: "25 min",
        },
        {
          order: 3,
          title: "Les Légumes & la Finition",
          description:
            "Ajoutez patates douces et gombos en fin de cuisson pour qu'ils restent fermes. Rectifiez l'assaisonnement avant de servir sur riz blanc.",
          durationLabel: "15 min",
        },
      ],
    },
    ingredients: [
      {
        key: "mafe-boeuf",
        label: "Bœuf à mijoter",
        quantityLabel: "800g",
        productSlug: null,
      },
      {
        key: "mafe-arachide",
        label: "Pâte d'Arachide Bonmafé",
        quantityLabel: "Pot 500g",
        productSlug: null,
      },
      {
        key: "mafe-patate",
        label: "Patates Douces",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "mafe-gombo",
        label: "Gombos Frais",
        quantityLabel: "400g",
        productSlug: "gombos-frais-de-saison",
      },
      {
        key: "mafe-tomate",
        label: "Concentré de Tomate",
        quantityLabel: "Boîte 140g",
        productSlug: null,
      },
    ],
  },
  {
    key: "jollof-rice",
    slug: "jollof-rice-poulet-party",
    title: "Jollof Rice & Poulet",
    subtitle: "Le riz « party » rouge et parfumé d'Afrique de l'Ouest",
    countries: ["Nigéria"],
    flag: "ng",
    region: "afrique-ouest",
    durationMinutes: 50,
    servings: 6,
    difficulty: "facile",
    description:
      "Riz party au coulis de poivrons rouges fumés, tomates fraîches, épices secrètes et bananes pesées.",
    imageUrl: "/recipes/jollof-rice-poulet.jpg",
    imageAlt: "Jollof Rice au poulet",
    originTag: null,
    originBadge: null,
    publishedDaysAgo: 29,
    content: {
      chefTipAuthor: "la communauté du Carnet",
      chefTip:
        "Faites revenir le riz une minute dans l'huile parfumée avant d'ajouter le bouillon : chaque grain reste détaché, jamais collant.",
      pairingTip:
        "Salade fraîche de chou et de concombre",
      equipmentTip:
        "Grande casserole à fond épais et à couvercle bien ajusté",
      substitutionTip:
        "Pas de piment scotch bonnet ? Un piment habanero, de la même famille, convient : ajoutez-le entier au coulis et retirez-le avant de servir pour un plat relevé sans excès. Les bananes plantains peuvent être remplacées par des patates douces dorées à la poêle.",
      steps: [
        {
          order: 1,
          title: "Le Coulis de Poivrons Fumés",
          description:
            "Mixez poivrons rouges, tomates et piment scotch bonnet, puis faites réduire à feu moyen.",
          durationLabel: "15 min",
        },
        {
          order: 2,
          title: "Le Riz au Bouillon Parfumé",
          description:
            "Faites revenir le riz, versez le coulis réduit et le bouillon, couvrez et laissez cuire à l'étouffée.",
          durationLabel: "25 min",
        },
        {
          order: 3,
          title: "Le Poulet Grillé & le Dressage",
          description:
            "Servez le riz avec le poulet grillé et des bananes pesées dorées à la poêle.",
          durationLabel: "10 min",
        },
      ],
    },
    ingredients: [
      {
        key: "jollof-riz",
        label: "Riz Long Parfumé",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "jollof-poivrons",
        label: "Poivrons Rouges & Tomates",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "jollof-poulet",
        label: "Poulet Grillé (cuisses)",
        quantityLabel: "800g",
        productSlug: null,
      },
      {
        key: "jollof-banane",
        label: "Bananes Plantains",
        quantityLabel: "1kg",
        productSlug: "bananes-plantain-vertes",
      },
    ],
  },
  {
    key: "attieke-grand-lahou",
    slug: "attieke-grand-lahou-poisson-braise",
    title: "Attiéké de Grand-Lahou",
    subtitle: "Le poisson braisé et son attiéké, classique de la cuisine ivoirienne",
    countries: ["Côte d'Ivoire"],
    flag: "ci",
    region: "afrique-ouest",
    durationMinutes: 35,
    servings: 4,
    difficulty: "facile",
    description:
      "Semoule de manioc fermentée ultra légère servie avec tilapia entier braisé aux épices douces et oignons.",
    imageUrl: "/recipes/attieke-poisson-braise.jpg",
    imageAlt: "Attiéké de Grand-Lahou et poisson braisé",
    originTag: null,
    originBadge: null,
    publishedDaysAgo: 22,
    content: {
      chefTipAuthor: "l'épicerie Marché Gouro",
      chefTip:
        "Humidifiez légèrement l'attiéké à la vapeur avant de le servir : il retrouve tout son moelleux sans devenir pâteux.",
      pairingTip:
        "Jus de gingembre frais bien glacé",
      equipmentTip:
        "Four ou grill, et passoire à vapeur",
      substitutionTip:
        "Pas de tilapia ? Une daurade ou un bar entier se braisent de la même façon : ajustez le temps à l'épaisseur du poisson. À défaut d'attiéké, de la semoule de couscous fine, humidifiée puis passée à la vapeur, s'en rapproche par la texture.",
      steps: [
        {
          order: 1,
          title: "Le Braisage du Poisson",
          description:
            "Assaisonnez le tilapia entier d'épices douces et d'oignons émincés, puis braisez-le au four ou au grill jusqu'à ce que la peau soit dorée.",
          durationLabel: "20 min",
        },
        {
          order: 2,
          title: "La Vapeur de l'Attiéké",
          description:
            "Réchauffez l'attiéké à la vapeur quelques minutes pour qu'il retrouve son moelleux.",
          durationLabel: "10 min",
        },
        {
          order: 3,
          title: "Le Dressage",
          description:
            "Servez le poisson sur l'attiéké avec piment et oignons crus en accompagnement.",
          durationLabel: "5 min",
        },
      ],
    },
    ingredients: [
      {
        key: "attieke-semoule",
        label: "Attiéké Frais d'Abidjan",
        quantityLabel: "Boule 500g",
        productSlug: "attieke-frais-abidjan",
      },
      {
        key: "attieke-tilapia",
        label: "Tilapia Entier",
        quantityLabel: "Pièce ~600g",
        productSlug: "chinchard-tilapia-frais",
      },
      {
        key: "attieke-oignons",
        label: "Oignons & Piment",
        quantityLabel: "Lot 300g",
        productSlug: null,
      },
    ],
  },
  {
    key: "couscous-berbere",
    slug: "couscous-berbere-7-legumes",
    title: "Couscous Berbère aux 7 Légumes",
    subtitle: "Semoule à la vapeur, agneau et bouillon safrané",
    countries: ["Maroc"],
    flag: "ma",
    region: "maghreb",
    durationMinutes: 90,
    servings: 6,
    difficulty: "moyen",
    description:
      "Semoule roulée main, agneau fermier du Forez, pois chiches de plaine et bouillon safrané aux 7 légumes.",
    imageUrl: "/login-visual.jpg",
    imageAlt: "Couscous berbère aux 7 légumes",
    originTag: null,
    originBadge: null,
    publishedDaysAgo: 15,
    content: {
      chefTipAuthor: "l'épicerie Souk des Saveurs",
      chefTip:
        "Arrosez la semoule d'un filet d'huile d'olive et travaillez-la à la main entre chaque vapeur : elle reste aérée, jamais compacte.",
      pairingTip: "Thé à la menthe fraîche",
      equipmentTip:
        "Couscoussier, ou grande marmite surmontée d'un panier vapeur",
      substitutionTip:
        "Pas d'agneau ? Des morceaux de poulet fermier conviennent : raccourcissez le mijotage de la viande. Pour une version végétarienne, doublez les pois chiches et prolongez de quelques minutes la cuisson des légumes. Les légumes peuvent varier selon la saison : gardez l'équilibre entre légumes racines et légumes tendres.",
      steps: [
        {
          order: 1,
          title: "Le Mijotage de l'Agneau",
          description:
            "Faites dorer l'agneau avec oignons et épices (safran, gingembre, cannelle), puis mouillez et laissez mijoter.",
          durationLabel: "45 min",
        },
        {
          order: 2,
          title: "Les 7 Légumes",
          description:
            "Ajoutez carottes, navets, courgettes, pois chiches et potiron dans le bouillon safrané en fin de cuisson.",
          durationLabel: "25 min",
        },
        {
          order: 3,
          title: "La Semoule à la Vapeur",
          description:
            "Roulez la semoule à l'huile d'olive et passez-la 3 fois à la vapeur du couscoussier pour une texture aérée.",
          durationLabel: "20 min",
        },
      ],
    },
    ingredients: [
      {
        key: "couscous-agneau",
        label: "Agneau Fermier du Forez",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "couscous-semoule",
        label: "Semoule Moyenne Roulée Main",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "couscous-pois-chiches",
        label: "Pois Chiches Secs",
        quantityLabel: "500g",
        productSlug: null,
      },
      {
        key: "couscous-legumes",
        label: "Légumes du Couscous (7 variétés)",
        quantityLabel: "Panier 1,5kg",
        productSlug: null,
      },
      {
        key: "couscous-epices",
        label: "Épices à Couscous (safran, ras-el-hanout)",
        quantityLabel: "Lot de pots",
        productSlug: null,
      },
    ],
  },
  {
    key: "colombo-cabri",
    slug: "colombo-cabri-christophines",
    title: "Colombo de Cabri",
    subtitle: "Le curry créole des Antilles, parfumé à la poudre de colombo",
    countries: ["Guadeloupe", "Martinique"],
    flag: "fr",
    region: "caraibes-ocean-indien",
    durationMinutes: 75,
    servings: 6,
    difficulty: "moyen",
    description:
      "Morceaux tendres de cabri marinés au bois d'Inde, poudre de colombo torréfiée et christophines du jardin.",
    imageUrl: "/login-visual.jpg",
    imageAlt: "Colombo de cabri antillais",
    originTag: null,
    originBadge: null,
    publishedDaysAgo: 8,
    content: {
      chefTipAuthor: "l'Épicerie du Monde",
      chefTip:
        "Torréfiez la poudre de colombo à sec 1 minute avant de l'incorporer : ses arômes se réveillent instantanément.",
      pairingTip:
        "Riz blanc créole et rondelles de citron vert",
      equipmentTip:
        "Grande cocotte en fonte à couvercle",
      substitutionTip:
        "Pas de cabri ? L'épaule d'agneau coupée en morceaux se cuisine de la même façon, avec un temps de mijotage proche. Sans bois d'Inde, une feuille de laurier et une pincée de quatre-épices donnent un parfum voisin. Les christophines peuvent être remplacées par des courgettes, ajoutées en toute fin de cuisson.",
      steps: [
        {
          order: 1,
          title: "La Marinade au Bois d'Inde",
          description:
            "Marinez le cabri avec citron vert, ail, bois d'Inde et poudre de colombo.",
          durationLabel: "30 min (repos)",
        },
        {
          order: 2,
          title: "Le Mijotage",
          description:
            "Faites revenir la viande, mouillez à hauteur et laissez mijoter à couvert jusqu'à tendreté.",
          durationLabel: "35 min",
        },
        {
          order: 3,
          title: "Les Christophines",
          description:
            "Ajoutez les christophines coupées en dés en fin de cuisson pour qu'elles restent fondantes sans se défaire.",
          durationLabel: "10 min",
        },
      ],
    },
    ingredients: [
      {
        key: "colombo-cabri",
        label: "Cabri à mijoter",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "colombo-poudre",
        label: "Poudre de Colombo",
        quantityLabel: "Pot 100g",
        productSlug: null,
      },
      {
        key: "colombo-christophine",
        label: "Christophines Fraîches",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "colombo-boisdinde",
        label: "Bois d'Inde & Ail",
        quantityLabel: "Lot aromates",
        productSlug: null,
      },
    ],
  },
  {
    key: "rougail-saucisses",
    slug: "rougail-saucisses-fume",
    title: "Rougail Saucisses Fumé",
    subtitle: "Le grand classique de la cuisine réunionnaise",
    countries: ["La Réunion"],
    flag: "fr",
    region: "caraibes-ocean-indien",
    durationMinutes: 45,
    servings: 4,
    difficulty: "facile",
    description:
      "Saucisses artisanales fumées au bois de hêtre, concassé de tomates de pays, combava et piment.",
    imageUrl: "/login-visual.jpg",
    imageAlt: "Rougail saucisses fumé réunionnais",
    originTag: null,
    originBadge: null,
    publishedDaysAgo: 1,
    content: {
      chefTipAuthor: "l'Épicerie du Monde",
      chefTip:
        "Piquez légèrement les saucisses avant de les saisir : elles rendront leur gras fumé directement dans le rougail.",
      pairingTip:
        "Riz blanc, grains rouges et achards de légumes",
      equipmentTip:
        "Grande sauteuse à couvercle",
      substitutionTip:
        "Pas de combava sous la main ? Remplacez-le par le zeste fin d'un citron vert et un filet de son jus. Le piment se dose selon votre goût : retirez les graines pour un rougail plus doux, ou ajoutez-en un second pour le relever.",
      steps: [
        {
          order: 1,
          title: "La Saisie des Saucisses",
          description:
            "Faites dorer les saucisses fumées entières dans un peu d'huile, puis réservez.",
          durationLabel: "10 min",
        },
        {
          order: 2,
          title: "Le Rougail de Tomates",
          description:
            "Faites revenir oignons et ail, ajoutez tomates concassées, combava et piment, laissez compoter.",
          durationLabel: "25 min",
        },
        {
          order: 3,
          title: "La Finition",
          description:
            "Remettez les saucisses tranchées dans le rougail et laissez mijoter à couvert jusqu'à ce que la sauce épaississe.",
          durationLabel: "10 min",
        },
      ],
    },
    ingredients: [
      {
        key: "rougail-saucisses",
        label: "Saucisses Fumées Artisanales",
        quantityLabel: "600g",
        productSlug: null,
      },
      {
        key: "rougail-tomates",
        label: "Tomates de Pays Concassées",
        quantityLabel: "1kg",
        productSlug: null,
      },
      {
        key: "rougail-combava",
        label: "Combava Frais",
        quantityLabel: "Lot de 3",
        productSlug: null,
      },
    ],
  },
];

/**
 * Upserts the editorial recipes by slug, and their ingredients by stable id.
 * Never deletes anything, never changes a recipe's publication state or date
 * once created, and only links a product that exists (`prd_<slug>`, the
 * demo seed's ids). Safe to re-run on a database holding real data.
 */
export async function upsertSeedRecipes(
  prisma: PrismaClient,
): Promise<{ recipes: number; linkedIngredients: number }> {
  const slugs = [
    ...new Set(
      SEED_RECIPES.flatMap((recipe) =>
        recipe.ingredients.flatMap((ingredient) =>
          ingredient.productSlug ? [ingredient.productSlug] : [],
        ),
      ),
    ),
  ];
  const existing = new Set(
    (
      await prisma.product.findMany({
        where: { id: { in: slugs.map((slug) => `prd_${slug}`) } },
        select: { id: true },
      })
    ).map((row) => row.id),
  );
  let linkedIngredients = 0;

  for (const recipe of SEED_RECIPES) {
    const data = {
      title: recipe.title,
      subtitle: recipe.subtitle,
      countries: recipe.countries,
      flag: recipe.flag,
      region: recipe.region,
      durationMinutes: recipe.durationMinutes,
      ...(recipe.prepMinutes !== undefined && { prepMinutes: recipe.prepMinutes }),
      ...(recipe.cookMinutes !== undefined && { cookMinutes: recipe.cookMinutes }),
      servings: recipe.servings,
      difficulty: recipe.difficulty,
      description: recipe.description,
      imageUrl: recipe.imageUrl,
      imageAlt: recipe.imageAlt,
      originTag: recipe.originTag,
      originBadge: recipe.originBadge,
      content: recipe.content,
    };
    const row = await prisma.recipe.upsert({
      where: { slug: recipe.slug },
      update: data,
      create: {
        id: `rcp_${recipe.key}`,
        slug: recipe.slug,
        ...data,
        publishedAt: new Date(
          Date.now() - recipe.publishedDaysAgo * 86_400_000,
        ),
      },
    });
    for (const [position, ingredient] of recipe.ingredients.entries()) {
      const candidate = ingredient.productSlug
        ? `prd_${ingredient.productSlug}`
        : null;
      const productId = candidate && existing.has(candidate) ? candidate : null;
      if (productId) linkedIngredients += 1;
      const fields = {
        position,
        label: ingredient.label,
        quantityLabel: ingredient.quantityLabel,
        productId,
      };
      await prisma.recipeIngredient.upsert({
        where: { id: `ing_${ingredient.key}` },
        update: fields,
        create: { id: `ing_${ingredient.key}`, recipeId: row.id, ...fields },
      });
    }
  }
  return { recipes: SEED_RECIPES.length, linkedIngredients };
}
