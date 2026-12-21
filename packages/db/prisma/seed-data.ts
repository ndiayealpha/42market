/**
 * Demo catalog for LoirIvoire — taken from apps/web's former fixtures
 * (src/data/catalog.mock.ts for the 24-product catalog, store-detail.mock.ts
 * for the offers / limited-stock / best-seller rails), now real rows the
 * customer catalog and the merchant "Stocks" screen both read.
 *
 * Stock figures follow what those fixtures displayed ("En stock (4
 * restants)", "Rupture", "Arrivé ce matin"…); everything else in stock is
 * given a plain, unremarkable quantity.
 */
export interface SeedProduct {
  slug: string;
  name: string;
  aisle: "fruits" | "epices" | "feculents" | "viandes" | "epicerie-fine" | "boissons" | "legumes";
  packagingLabel: string;
  price: number;
  compareAtPrice?: number;
  image?: string;
  tag?: "FRAIS" | "MUR_A_POINT" | "FORT" | "ARRIVAGE" | "EN_CAS" | "TOP_VENTE" | "PARFUME_DOUX" | "ARTISANAL";
  origin?: string;
  stockQuantity: number;
  lowStockThreshold?: number;
  stockUnit?: string;
  /** Days from the seed run — drives the computed "date courte" state. */
  expiresInDays?: number;
  /** Days before the seed run — drives the computed "nouveauté" state (< 14 days). */
  createdDaysAgo: number;
}

export const LOIRIVOIRE_PRODUCTS: SeedProduct[] = [
  // — catalog.mock.ts —
  { slug: "bananes-plantain-vertes", name: "Bananes Plantain Vertes", aisle: "feculents", packagingLabel: "le régime (approx. 1,2kg)", price: 2.5, image: "/products/brocoli-frais.jpg", origin: "Côte d'Ivoire", stockQuantity: 18, stockUnit: "régimes", createdDaysAgo: 60 },
  { slug: "bananes-douces-mures", name: "Bananes Douces Mûres", aisle: "fruits", packagingLabel: "la botte de 5 pièces", price: 2.5, image: "/products/poivrons-rouges.jpg", stockQuantity: 12, stockUnit: "bottes", expiresInDays: 2, createdDaysAgo: 40 },
  { slug: "avocats-hass-selection", name: "Avocats Hass Sélection", aisle: "fruits", packagingLabel: "le lot de 2 pièces", price: 2.5, tag: "MUR_A_POINT", image: "/products/poivrons-tricolores.jpg", stockQuantity: 20, stockUnit: "lots", createdDaysAgo: 30 },
  { slug: "piments-antillais-habanero", name: "Piments Antillais Habanero", aisle: "epices", packagingLabel: "barquette 150g", price: 2.5, tag: "FORT", image: "/products/courgettes.jpg", stockQuantity: 25, stockUnit: "barquettes", createdDaysAgo: 45 },
  { slug: "riz-parfume-1x-brise", name: "Riz Parfumé 1x Brisé", aisle: "feculents", packagingLabel: "sachet de 1kg", price: 2.5, image: "/products/courge-butternut.jpg", stockQuantity: 40, stockUnit: "sachets", createdDaysAgo: 90 },
  { slug: "chinchard-tilapia-frais", name: "Chinchard & Tilapia Frais", aisle: "viandes", packagingLabel: "la pièce nettoyée", price: 3.5, tag: "ARRIVAGE", image: "/products/choux-de-bruxelles.jpg", stockQuantity: 10, expiresInDays: 1, createdDaysAgo: 2 },
  { slug: "haricots-prepares-trofai", name: "Haricots Préparés Trofai", aisle: "epicerie-fine", packagingLabel: "boite 400g", price: 2.5, image: "/products/brocoli-frais.jpg", stockQuantity: 30, stockUnit: "boites", createdDaysAgo: 120 },
  { slug: "farine-infantile-cerelac", name: "Farine Infantile Cérélac", aisle: "epicerie-fine", packagingLabel: "boite métal 400g", price: 4.1, image: "/products/poivrons-rouges.jpg", stockQuantity: 14, stockUnit: "boites", createdDaysAgo: 120 },
  { slug: "pate-piments-piles", name: "Pâte de Piments Pilés", aisle: "epices", packagingLabel: "bocal verre 200g", price: 2.5, image: "/products/poivrons-tricolores.jpg", stockQuantity: 22, stockUnit: "bocaux", createdDaysAgo: 75 },
  { slug: "pois-dangole-secs", name: "Pois d'Angole Secs", aisle: "feculents", packagingLabel: "sachet 1kg", price: 2.5, image: "/products/courgettes.jpg", stockQuantity: 16, stockUnit: "sachets", createdDaysAgo: 80 },
  { slug: "petits-colas-garcinia", name: "Petits Colas (Garcinia)", aisle: "epicerie-fine", packagingLabel: "sachet 500g", price: 4.8, image: "/products/courge-butternut.jpg", stockQuantity: 9, stockUnit: "sachets", createdDaysAgo: 50 },
  { slug: "chin-chin-traditionnel", name: "Chin Chin Traditionnel", aisle: "epicerie-fine", packagingLabel: "sachet 250g", price: 2.5, tag: "EN_CAS", image: "/products/choux-de-bruxelles.jpg", stockQuantity: 35, stockUnit: "sachets", createdDaysAgo: 5 },
  { slug: "huile-palme-rouge-pure", name: "Huile de Palme Rouge Pure", aisle: "epicerie-fine", packagingLabel: "bouteille 1L", price: 3.9, image: "/products/brocoli-frais.jpg", stockQuantity: 20, stockUnit: "bouteilles", createdDaysAgo: 100 },
  { slug: "feuilles-manioc-pilees", name: "Feuilles de Manioc Pilées", aisle: "legumes", packagingLabel: "sachet 500g surgelé", price: 2.5, image: "/products/poivrons-rouges.jpg", stockQuantity: 15, stockUnit: "sachets", createdDaysAgo: 70 },
  { slug: "farine-foufou-pure", name: "Farine de Foufou Pure", aisle: "feculents", packagingLabel: "le sac de 1kg", price: 2.5, image: "/products/poivrons-tricolores.jpg", stockQuantity: 24, stockUnit: "sacs", createdDaysAgo: 85 },
  { slug: "fleurs-bissap-dorigine", name: "Fleurs de Bissap d'Origine", aisle: "boissons", packagingLabel: "sachet 250g séché", price: 2.5, stockQuantity: 18, stockUnit: "sachets", createdDaysAgo: 65 },
  { slug: "attieke-frais-deshydrate", name: "Attiéké Frais Déshydraté", aisle: "feculents", packagingLabel: "paquet 500g", price: 2.5, image: "/products/courgettes.jpg", stockQuantity: 26, stockUnit: "paquets", createdDaysAgo: 55 },
  { slug: "gari-blanc-extra-fin", name: "Gari Blanc Extra Fin", aisle: "feculents", packagingLabel: "sac de 1kg", price: 2.5, image: "/products/courge-butternut.jpg", stockQuantity: 0, stockUnit: "sacs", createdDaysAgo: 95 },
  { slug: "piments-vegetariens-doux", name: "Piments Végétariens Doux", aisle: "legumes", packagingLabel: "barquette 150g", price: 2.8, tag: "PARFUME_DOUX", image: "/products/choux-de-bruxelles.jpg", stockQuantity: 11, stockUnit: "barquettes", createdDaysAgo: 35 },
  { slug: "sauce-creole-pimentee", name: "Sauce Créole Pimentée", aisle: "epices", packagingLabel: "flacon 150ml", price: 2.5, image: "/products/brocoli-frais.jpg", stockQuantity: 19, stockUnit: "flacons", createdDaysAgo: 110 },
  { slug: "poudre-masale-creole", name: "Poudre Masalé Créole", aisle: "epices", packagingLabel: "pot verre 120g", price: 2.5, image: "/products/poivrons-rouges.jpg", stockQuantity: 13, stockUnit: "pots", createdDaysAgo: 110 },
  { slug: "gombos-frais-de-saison", name: "Gombos Frais de Saison", aisle: "legumes", packagingLabel: "barquette 300g", price: 2.6, tag: "FRAIS", image: "/products/poivrons-tricolores.jpg", stockQuantity: 14, stockUnit: "barquettes", expiresInDays: 3, createdDaysAgo: 3 },
  { slug: "manioc-frais-du-pays", name: "Manioc Frais du Pays", aisle: "legumes", packagingLabel: "le kilo brut", price: 2.9, tag: "ARTISANAL", image: "/products/courgettes.jpg", stockQuantity: 21, stockUnit: "kg", createdDaysAgo: 25 },
  { slug: "confiture-goyave-pays", name: "Confiture Goyave Pays", aisle: "epicerie-fine", packagingLabel: "pot verre 325g", price: 3.8, image: "/products/courge-butternut.jpg", stockQuantity: 10, stockUnit: "pots", createdDaysAgo: 60 },

  // — store-detail.mock.ts: offers rail —
  { slug: "attieke-frais-abidjan", name: "Attiéké Frais d'Abidjan sous vide", aisle: "feculents", packagingLabel: "sachet sous vide 500g", price: 1.9, image: "/products/choux-de-bruxelles.jpg", origin: "Côte d'Ivoire", stockQuantity: 8, stockUnit: "sachets", expiresInDays: 2, createdDaysAgo: 1 },
  { slug: "gombo-frais-extra-tendre", name: "Gombo Frais Extra Tendre", aisle: "legumes", packagingLabel: "barquette 400g", price: 1.85, image: "/products/brocoli-frais.jpg", stockQuantity: 12, stockUnit: "barquettes", createdDaysAgo: 20 },
  { slug: "igname-pona-blanche", name: "Igname Pona Blanche Fraîche", aisle: "feculents", packagingLabel: "1 kg", price: 3.2, compareAtPrice: 4.25, image: "/products/poivrons-rouges.jpg", origin: "Ghana", stockQuantity: 15, stockUnit: "kg", createdDaysAgo: 28 },
  { slug: "riz-royal-lion-5kg", name: "Riz Parfumé Brisé Tiep Royal Lion", aisle: "feculents", packagingLabel: "format éco 5 kg", price: 8.9, compareAtPrice: 10.5, image: "/products/poivrons-tricolores.jpg", stockQuantity: 12, stockUnit: "sacs", createdDaysAgo: 45 },
  { slug: "piments-habanero-bec-doiseau", name: "Piments Habanero Frais 'Bec d'Oiseau'", aisle: "epices", packagingLabel: "barquette 150g", price: 1.1, compareAtPrice: 1.4, image: "/products/courgettes.jpg", stockQuantity: 20, stockUnit: "barquettes", createdDaysAgo: 15 },

  // — store-detail.mock.ts: limited-stock rail —
  { slug: "carottes-nouvelles-maraicheres", name: "Carottes Nouvelles Maraîchères", aisle: "legumes", packagingLabel: "la botte croquante 500g", price: 2.5, image: "/products/courge-butternut.jpg", stockQuantity: 4, lowStockThreshold: 5, stockUnit: "bottes", createdDaysAgo: 10 },
  { slug: "fraises-au-chaudron", name: "Fraises au chaudron", aisle: "epicerie-fine", packagingLabel: "pot d'exception 250g", price: 4.8, image: "/products/choux-de-bruxelles.jpg", stockQuantity: 2, lowStockThreshold: 5, stockUnit: "pots", createdDaysAgo: 30 },
  { slug: "avocat-hass-bio-calibre-12", name: "Avocat Hass Bio Calibre 12", aisle: "fruits", packagingLabel: "la pièce", price: 1.9, stockQuantity: 0, createdDaysAgo: 40 },

  // — store-detail.mock.ts: best-sellers rail (ranked by real order lines, see the seeded orders) —
  { slug: "piment-scotch-bonnet", name: "Piment Scotch Bonnet", aisle: "epices", packagingLabel: "100g", price: 1.5, tag: "TOP_VENTE", image: "/products/brocoli-frais.jpg", stockQuantity: 30, stockUnit: "sachets", createdDaysAgo: 150 },
  { slug: "grenailles-de-la-loire", name: "Grenailles de la Loire", aisle: "legumes", packagingLabel: "le filet", price: 2.2, image: "/products/poivrons-rouges.jpg", origin: "Loire (42)", stockQuantity: 17, stockUnit: "filets", createdDaysAgo: 150 },
  { slug: "bissap-maison-menthe", name: "Bissap Maison Menthe", aisle: "boissons", packagingLabel: "bouteille 1L", price: 3.5, image: "/products/poivrons-tricolores.jpg", stockQuantity: 9, stockUnit: "bouteilles", expiresInDays: 4, createdDaysAgo: 150 },
  { slug: "huile-de-palme-pure", name: "Huile de Palme Pure", aisle: "epicerie-fine", packagingLabel: "bouteille 500ml", price: 4.2, image: "/products/courgettes.jpg", stockQuantity: 16, stockUnit: "bouteilles", createdDaysAgo: 150 },
  // Fresh vegetables with their own product photos (public/products/).
  { slug: "brocoli-frais", name: "Brocoli Frais", aisle: "legumes", packagingLabel: "la pièce (approx. 500g)", price: 2.2, tag: "FRAIS", image: "/products/brocoli-frais.jpg", stockQuantity: 14, createdDaysAgo: 3 },
  { slug: "poivrons-rouges", name: "Poivrons Rouges", aisle: "legumes", packagingLabel: "le lot de 2", price: 2.9, image: "/products/poivrons-rouges.jpg", stockQuantity: 18, stockUnit: "lots", createdDaysAgo: 4 },
  { slug: "poivrons-tricolores", name: "Poivrons Tricolores", aisle: "legumes", packagingLabel: "le lot de 3", price: 3.5, image: "/products/poivrons-tricolores.jpg", stockQuantity: 12, stockUnit: "lots", createdDaysAgo: 5 },
  { slug: "courgettes", name: "Courgettes", aisle: "legumes", packagingLabel: "le kg", price: 2.8, image: "/products/courgettes.jpg", stockQuantity: 20, stockUnit: "kg", createdDaysAgo: 6 },
  { slug: "courge-butternut", name: "Courge Butternut", aisle: "legumes", packagingLabel: "la pièce (approx. 1kg)", price: 2.4, image: "/products/courge-butternut.jpg", stockQuantity: 9, createdDaysAgo: 7 },
  { slug: "choux-de-bruxelles", name: "Choux de Bruxelles", aisle: "legumes", packagingLabel: "barquette 500g", price: 2.9, image: "/products/choux-de-bruxelles.jpg", stockQuantity: 10, stockUnit: "barquettes", createdDaysAgo: 8 },
];
