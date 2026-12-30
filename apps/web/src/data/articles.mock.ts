import type { Article } from "@/src/domain/article";

/**
 * Editorial content of the Carnet du Terroir (photos from the client's Figma
 * mockups). Shopping blocks never carry a price or a product id: they are
 * resolved against the real catalog (`basket`, `linkedRecipeSlug`). The
 * `linkedProducts` of the portrait and anti-gaspi articles are still fixtures.
 */
export const ARTICLES: Article[] = [
  {
    id: "art-thieboudienne",
    slug: "art-du-thieboudienne",
    kind: "recette",
    title: "L'art du Thiéboudienne : anatomie du trésor national sénégalais et ses secrets de marmite",
    excerpt:
      "Pourquoi le choix du riz brisé deux fois et la qualité du concentré changent tout. Rencontre avec des cuisinières de Saint-Étienne et Dakar qui nous livrent les gestes transmis de génération en génération.",
    breadcrumbTitle: "L'art du Thiéboudienne",
    cardTitle: "L'art du Thiéboudienne de Saint-Louis",
    cardLabel: "Dossier terroir",
    teaser: "De l'héritage de Penda Mbaye jusqu'au fond croustillant du Xooñ sénégalais.",
    heroImage: { src: "/figma/carnet/thieboudienne-hero.jpg", alt: "Thiéboudienne au poisson dans un grand plat en terre cuite" },
    heroCaption: {
      quote:
        "« Autour de la fonte noire, chaque ingrédient dialogue : la chair ferme du mérou se gorge d'arômes iodés tandis que le grain brisé recueille le sang épicé du bouillon. »",
      credit: "Saint-Louis · Patrimoine UNESCO",
    },
    publishedAtIso: "2026-08-18T00:00:00Z",
    author: {
      name: "Mamadou Konaté",
      role: "Épicier sélectionneur & cuisinier passionné · Saint-Étienne",
      avatarUrl: "/figma/carnet/auteur-mamadou-konate.jpg",
    },
    tags: ["À la une", "Dossier terroir"],
    lead: [
      { text: "De l'héritage de Penda Mbaye à Saint-Louis jusqu'au fond croustillant du " },
      { text: "Xooñ", em: true },
      { text: ", une traversée culinaire pour comprendre et réussir le " },
      { text: "Ceebu Jën", em: true },
      { text: " dans les règles de l'art." },
    ],
    body: [
      {
        kind: "paragraph",
        text: [
          { text: "Inscrit au patrimoine immatériel de l'UNESCO, le " },
          { text: "Ceebu Jën", em: true },
          {
            text: " — littéralement « riz au poisson » en wolof — n'est pas seulement le plat fétiche des dimanches sénégalais : c'est une leçon d'économie rurale, d'ingéniosité maritime et de générosité partagée autour d'un grand bol commun.",
          },
        ],
      },
      { kind: "chapter", kicker: "Chapitre I", title: "Le geste ancestral & l'héritage de Penda Mbaye" },
      {
        kind: "paragraph",
        text: [
          { text: "Au XIXe siècle, dans l'ancienne capitale de " },
          { text: "Saint-Louis (Ndar)", strong: true },
          { text: ", une pénurie de blé pousse une cuisinière d'exception, " },
          { text: "Penda Mbaye", strong: true },
          {
            text: ", à improviser. En mariant les arrivages de poissons frais de l'embouchure du fleuve Sénégal aux cargaisons de riz asiatique concassé, elle compose ce chef-d'œuvre de la ",
          },
          { text: "Teranga", em: true },
          { text: "." },
        ],
      },
      {
        kind: "paragraph",
        text: [
          { text: "La véritable révolution réside dans l'utilisation du " },
          { text: "riz brisé deux fois (« Gañe »)", strong: true },
          {
            text: ". Contrairement aux grains longs qui restent fermes, cette granulométrie particulière permet d'absorber jusqu'à trois fois son volume de bouillon concentré sans jamais s'empâter, tout en captant les sucs caramélisés de la marmite.",
          },
        ],
      },
      {
        kind: "quote",
        text: "« Le secret ne tient pas à la quantité d'épices, mais à la patience du Roff : persil plat, ail doux, piment oiseau et sel de mer pilés au mortier, puis incisés à même la chair du mérou avant la friture. »",
        attribution: "Mamadou Konaté, Épicier à Saint-Étienne",
      },
      {
        kind: "figures",
        figures: [
          {
            image: { src: "/figma/carnet/thieboudienne-poisson.jpg", alt: "Daurade sur la glace d'un étal de poissonnier" },
            caption: [{ text: "Chair ferme de mérou ou daurade incisée au couteau pour accueillir le " }, { text: "Roff", em: true }, { text: "." }],
          },
          {
            image: { src: "/figma/carnet/thieboudienne-riz.jpg", alt: "Sachet kraft rempli, posé sur une table en bois" },
            caption: [{ text: "Riz brisé deux fois (" }, { text: "Gañe", em: true }, { text: "), lavé quatre fois puis pré-cuit à la vapeur du bouillon." }],
          },
        ],
      },
      { kind: "chapter", kicker: "Chapitre II", title: "Les quatre temps de la marmite", meta: "Temps total : 1h45" },
      {
        kind: "steps",
        steps: [
          {
            title: "Le rissolage & le Roff aromatique",
            meta: "180°C · 15 min",
            description: [
              {
                text: "Farcir le poisson écaillé avec le pilonnage d'herbes fraîches. Dorer les darnes dans l'huile d'arachide fumante avec les oignons ciselés jusqu'à obtenir une croûte ambrée, puis réserver hors du feu.",
              },
            ],
          },
          {
            title: "L'infusion profonde du bouillon",
            meta: "100°C · 35 min",
            description: [
              { text: "Faire revenir le concentré de tomate pur sans le brûler, déglacer à 1,5 L d'eau frémissante, puis intégrer le " },
              { text: "yet", em: true },
              { text: ", le " },
              { text: "gueye-salé", em: true },
              { text: ", le soumbala et les légumes racines (manioc, patate douce, chou blanc, aubergine amère)." },
            ],
          },
          {
            title: "La pré-cuisson vapeur du riz Gañe",
            meta: "Vapeur · 15 min",
            description: [
              {
                text: "Laver le riz brisé quatre fois à l'eau claire pour éliminer l'excès d'amidon de surface, puis le pré-cuire quinze minutes à la vapeur au-dessus du bouillon parfumé afin d'ouvrir son pouvoir d'absorption.",
              },
            ],
          },
          {
            title: "Le piment intact & le fond croustillant (Xooñ)",
            meta: "Feu doux · 25 min",
            description: [
              {
                text: "Retirer poissons et légumes, verser le riz pré-cuit dans le jus réduit, déposer un piment Habanero entier sans le percer et laisser cuire à l'étouffée jusqu'à ce que se forme au fond le célèbre ",
              },
              { text: "Xooñ", em: true },
              { text: " doré et croustillant." },
            ],
          },
        ],
      },
    ],
    basket: { name: "Cuisiner le Thiéboudienne", kicker: "Cuisiner ce dossier", heading: "Les ingrédients du terroir", noun: "ingrédient" },
    linkedRecipeSlug: "thieboudienne-rouge-ceebu-jen",
    relatedArticleSlugs: ["condiments-sacres-afrique-ouest", "sauver-plantains-mangues", "fatou-ibrahim-carnot"],
  },
  {
    id: "art-guide-epices",
    slug: "condiments-sacres-afrique-ouest",
    kind: "guide",
    title: "Poivre de Penja, Maniguette & Soumbala : le guide ultime des condiments sacrés d'Afrique de l'Ouest",
    excerpt:
      "Comment doser et torréfier ces trésors méconnus pour sublimer vos sauces quotidiennes sans masquer leur délicatesse. Traversée sensorielle au cœur des sols volcaniques du Littoral camerounais.",
    breadcrumbTitle: "Penja, Maniguette & Soumbala",
    cardTitle: "Poivre de Penja, Maniguette & Soumbala",
    cardLabel: "Guide botanique",
    teaser: "Traversée sensorielle au cœur des sols volcaniques du Cameroun et du Fouta-Djalon.",
    heroImage: { src: "/figma/carnet/epices-hero.jpg", alt: "Mortier en pierre entouré de coupelles d'épices" },
    heroCaption: {
      quote: "« Mortier rituel en basalte taillé : baies immatures séchées, graines d'or et pépites de néré fermenté. »",
      credit: "Récolte manuelle · Séchage solaire",
    },
    publishedAtIso: "2026-08-12T00:00:00Z",
    author: { name: "Aminata S.", role: "Cheffe nomade & Sommelière d'épices des terroirs subsahariens", avatarUrl: "/figma/carnet/auteur-aminata.jpg" },
    tags: ["Guide botanique", "Épices"],
    lead: [{ text: "Traversée sensorielle au cœur des sols volcaniques du Littoral camerounais et des savanes arborées du Fouta-Djalon." }],
    body: [
      {
        kind: "paragraph",
        text: [
          {
            text: "De la vallée du Moungo aux marchés de Bamako, trois condiments structurent la grammaire aromatique ouest-africaine : le poivre volcanique de Penja, la graine de paradis dite Maniguette et les pépites fermentées du Soumbala.",
          },
        ],
      },
      { kind: "chapter", kicker: "Chapitre I", title: "Pourquoi le poivre de Penja bénéficie de la première IGP africaine" },
      {
        kind: "paragraph",
        text: [
          { text: "Niché sur les flancs du Mont Koupé dans la vallée verdoyante du Moungo au Cameroun, le terroir de Penja offre " },
          { text: "120 mètres de sols volcaniques noirs", strong: true },
          { text: " gorgés de minéraux. Récoltées à la main puis séchées au soleil, ses baies développent une longueur en bouche incomparable." },
        ],
      },
      {
        kind: "paragraph",
        text: [
          { text: "Reconnu en " },
          { text: "2013", strong: true },
          { text: " par l'OAPI grâce à un criblage et un dépulpage 100 % manuels, le " },
          { text: "Poivre de Penja", strong: true },
          { text: " est devenu la toute première Indication Géographique Protégée du continent africain." },
        ],
      },
      {
        kind: "quote",
        text: "« Le Soumbala n'assaisonne pas seulement le bouillon : il lui confère une âme vivante et tellurique, héritée de siècles de fermentation en calebasse. »",
        attribution: "Hadja Mariam, Maîtresse fermentière à Bamako",
      },
      {
        kind: "figures",
        figures: [
          {
            image: { src: "/figma/carnet/epices-penja.jpg", alt: "Bocal de poivre blanc de Penja en grains" },
            caption: [{ text: "Baies de Penja triées à la main après rouissage en eau vive du Moungo." }],
          },
          {
            image: { src: "/figma/carnet/epices-piments.jpg", alt: "Panier de piments frais sur une table en bois" },
            caption: [{ text: "Familles Piperaceae, Zingiberaceae et Fabaceae séchées à l'ombre avant mouture." }],
          },
        ],
      },
      { kind: "chapter", kicker: "Chapitre II", title: "La Matrice Sensorielle des 3 Trésors", meta: "Profils organoleptiques" },
      {
        kind: "steps",
        steps: [
          {
            title: "Poivre de Penja · Piper Guineense",
            meta: "Piquant 4/5",
            description: [
              { text: "L'aristocrate de la baie noire et blanche : notes boisées nobles, mentholées, camphre léger et cuir blond frais sur les viandes grillées et poissons blancs." },
            ],
          },
          {
            title: "Maniguette · Aframomum melegueta",
            meta: "Agrume 5/5",
            description: [
              { text: "Surnommée Graine de Paradis : éclats zestés de bergamote, résine de pin et gingembre sec offrant une chaleur vive sans agresser le palais." },
            ],
          },
          {
            title: "Soumbala (Nététou) · Parkia biglobosa",
            meta: "Umami 5/5",
            description: [
              { text: "L'umami noir issu des graines de néré fermentées : bouillon profond, cacao torréfié et salinité naturelle pour remplacer tout cube industriel." },
            ],
          },
        ],
      },
    ],
    basket: {
      name: "Les épices de ce guide",
      kicker: "Cuisiner ce guide",
      heading: "Les épices du guide",
      noun: "épice",
      searchTerms: ["penja", "maniguette", "soumbala"],
    },
    relatedArticleSlugs: ["art-du-thieboudienne", "sauver-plantains-mangues", "fatou-ibrahim-carnot"],
  },
  {
    id: "art-portrait-carnot",
    slug: "fatou-ibrahim-carnot",
    kind: "portrait",
    title: "Fatou & Ibrahim : 25 ans d'étals et de convivialité au cœur du quartier Carnot",
    excerpt:
      "De l'étal ambulant de 1999 au Click & Collect 42 Markets, plongée intime dans l'un des bastions culinaires les plus vibrants de Saint-Étienne, où chaque graine et tubercule raconte un bout d'exil et d'hospitalité.",
    breadcrumbTitle: "Fatou & Ibrahim",
    cardTitle: "Fatou & Ibrahim : 25 ans à Carnot",
    cardLabel: "Portrait",
    teaser: "De l'étal ambulant de 1999 au Click & Collect 42 Markets rue Bergson.",
    heroImage: { src: "/figma/carnet/portrait-fatou-ibrahim.jpg", alt: "Deux épiciers souriants derrière leur comptoir" },
    readingMinutes: 6,
    publishedAtIso: "2026-08-16T00:00:00Z",
    author: { name: "Julien D.", role: "Photographe & reporter de quartier · Saint-Étienne" },
    tags: ["Portraits d'Épiciers", "Coulisses & Terroir"],
    relatedArticleSlugs: ["art-du-thieboudienne", "condiments-sacres-afrique-ouest"],
    linkedProducts: [
      {
        id: "saveurs-huile-palme",
        name: "Huile de Palme Rouge Pure 1L",
        packagingLabel: "Pressée à froid selon la tradition",
        price: 3.2,
        image: { src: "/login-info-thumbnail.jpg", alt: "Huile de Palme Rouge Pure" },
        storeSlug: "saveurs-dafrique",
        storeName: "Saveurs d'Afrique",
      },
      {
        id: "saveurs-gombo-frais",
        name: "Gombo Frais Sélection Extra",
        packagingLabel: "Barquette 400g",
        price: 3.4,
        image: { src: "/stock-carrots.jpg", alt: "Gombo Frais Sélection Extra" },
        storeSlug: "saveurs-dafrique",
        storeName: "Saveurs d'Afrique",
      },
      {
        id: "saveurs-fonio",
        name: "Fonio Précuit Bio",
        packagingLabel: "Sachet kraft 500g",
        price: 4.5,
        image: { src: "/login-visual.jpg", alt: "Fonio Précuit Bio" },
        storeSlug: "saveurs-dafrique",
        storeName: "Saveurs d'Afrique",
      },
    ],
  },
  {
    id: "art-anti-gaspi-plantains",
    slug: "sauver-plantains-mangues",
    kind: "anti-gaspi",
    title: "Bananes Plantains Noires & Mangues Trop Mûres : 5 recettes dorées pour zéro gaspillage",
    excerpt:
      "Une peau tigrée ou noircie n'est pas le signal de la poubelle : c'est l'indice suprême de la friandise. Pour les cuisiniers du golfe de Guinée, de la vallée du Bani ou des Antilles, c'est le commencement de la saveur.",
    breadcrumbTitle: "Plantains noirs & Mangues",
    cardTitle: "Plantains noirs & Mangues trop mûres",
    cardLabel: "Anti-Gaspi",
    teaser: "Cinq recettes dorées pour sublimer la pleine maturité des fruits tropicaux.",
    heroImage: { src: "/figma/carnet/plantains-mangues.jpg", alt: "Poêlée de plantains caramélisés et mangue" },
    readingMinutes: 5,
    publishedAtIso: "2026-08-10T00:00:00Z",
    author: { name: "Collectif Épiciers Solidaires 42", role: "En réseau avec les épiceries partenaires de Saint-Étienne" },
    tags: ["Engagements RSE", "Anti-Gaspi & Ventes Flash"],
    relatedArticleSlugs: ["art-du-thieboudienne", "fatou-ibrahim-carnot"],
    linkedProducts: [
      {
        id: "antigaspi-plantains-tres-murs",
        name: "Lot 4 Plantains très mûrs",
        packagingLabel: "Fin de vente, lots restants",
        price: 1.2,
        image: { src: "/promo-banner-market.jpg", alt: "Lot de plantains très mûrs" },
        storeSlug: "saveurs-dafrique",
        storeName: "Saveurs d'Afrique",
      },
      {
        id: "antigaspi-mangues-kent-mali",
        name: "Cagette 2 Mangues Kent Mali",
        packagingLabel: "Pic de sucre",
        price: 2.7,
        image: { src: "/terroir-mali-market.jpg", alt: "Cagette de mangues Kent du Mali" },
        storeSlug: "loirivoire",
        storeName: "LoirIvoire",
      },
      {
        id: "antigaspi-lait-coco",
        name: "Lait de coco pressé bio",
        packagingLabel: "400ml",
        price: 1.6,
        image: { src: "/login-info-thumbnail.jpg", alt: "Lait de coco pressé bio" },
        storeSlug: "loirivoire",
        storeName: "LoirIvoire",
      },
    ],
  },
];
