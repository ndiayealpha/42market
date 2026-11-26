import type { MerchantOrder } from "@/src/domain/merchant-orders";

/** `now` frozen for this demo session, same spirit as `MERCHANT_STOCK_NOW` — built in UTC so it lines up exactly with `formatTime`/`formatRelativeTime`, which both format in the UTC timezone. */
export const MERCHANT_ORDERS_NOW = new Date("2026-11-21T16:05:00Z");

function minutesAgo(minutes: number): string {
  return new Date(MERCHANT_ORDERS_NOW.getTime() - minutes * 60_000).toISOString();
}

function pickupAt(hour: number, minute: number): string {
  return new Date(Date.UTC(2026, 10, 21, hour, minute)).toISOString();
}

export const MERCHANT_ORDERS: MerchantOrder[] = [
  {
    id: "cmd-8492",
    number: "8492",
    customerName: "Aïssatou Diallo",
    status: "en-preparation",
    isUrgent: false,
    pickupAtIso: pickupAt(17, 30),
    receivedAtIso: minutesAgo(10),
    note: "Bonjour, pourriez-vous choisir des mangues bien mûres pour ce soir s'il vous plaît ? Merci !",
    estimatedWeightKg: 8.5,
    items: [
      { id: "mangues-mali", name: "Mangues du Mali", image: { src: "/terroir-senegal-market.jpg", alt: "Mangues du Mali" }, quantity: 3, unitLabel: "pièces", unitPrice: 2.5, detail: "Cat. 1 • Calibre A", isAvailable: true, isPacked: false },
      { id: "pain-campagne", name: "Pain de Campagne", image: { src: "/login-info-thumbnail.jpg", alt: "Pain de Campagne" }, quantity: 1, unitLabel: "pièce", unitPrice: 3.2, detail: "Tranché : Non • 500g", isAvailable: true, isPacked: false },
      { id: "bananes-plantain-1", name: "Bananes Plantain", image: { src: "/offer-riz-royal-lion.jpg", alt: "Bananes Plantain" }, quantity: 1, unitLabel: "lot 1kg", unitPrice: 2.8, detail: "Vertes", isAvailable: true, isPacked: false },
      { id: "bananes-plantain-2", name: "Bananes Plantain", image: { src: "/offer-riz-royal-lion.jpg", alt: "Bananes Plantain" }, quantity: 1, unitLabel: "lot 1kg", unitPrice: 2.8, detail: "Vertes", isAvailable: true, isPacked: false },
    ],
  },
  {
    id: "cmd-8491",
    number: "8491",
    customerName: "Nouffou Aline",
    status: "en-preparation",
    isUrgent: false,
    pickupAtIso: pickupAt(18, 0),
    receivedAtIso: minutesAgo(25),
    estimatedWeightKg: 6.2,
    items: [
      { id: "riz-royal", name: "Riz Royal Lion", image: { src: "/offer-riz-royal-lion.jpg", alt: "Riz Royal Lion" }, quantity: 2, unitLabel: "sacs 5kg", unitPrice: 11.9, isAvailable: true, isPacked: true },
      { id: "attieke-frais", name: "Attiéké Frais", image: { src: "/offer-attieke-frais.jpg", alt: "Attiéké Frais" }, quantity: 3, unitLabel: "pièces", unitPrice: 1.8, isAvailable: true, isPacked: true },
      { id: "confiture-fraise", name: "Confiture de Fraise", image: { src: "/stock-strawberry-jam.jpg", alt: "Confiture de Fraise" }, quantity: 1, unitLabel: "pot", unitPrice: 4.5, isAvailable: true, isPacked: true },
      { id: "carottes", name: "Carottes", image: { src: "/stock-carrots.jpg", alt: "Carottes" }, quantity: 1, unitLabel: "lot 1kg", unitPrice: 2.1, isAvailable: true, isPacked: false },
      { id: "huile-palme", name: "Huile de Palme", image: { src: "/login-visual.jpg", alt: "Huile de Palme" }, quantity: 1, unitLabel: "bouteille", unitPrice: 5.8, isAvailable: true, isPacked: false },
    ],
  },
  {
    id: "cmd-4090",
    number: "4090",
    customerName: "Jean-Paul D.",
    status: "a-preparer",
    isUrgent: false,
    pickupAtIso: pickupAt(14, 45),
    receivedAtIso: minutesAgo(12),
    estimatedWeightKg: 4,
    items: [
      { id: "gombo-frais", name: "Gombo Frais", image: { src: "/promo-banner-market.jpg", alt: "Gombo Frais" }, quantity: 1, unitLabel: "barquette", unitPrice: 3.2, isAvailable: true, isPacked: false },
      { id: "farine-manioc", name: "Farine de Manioc", image: { src: "/stock-carrots.jpg", alt: "Farine de Manioc" }, quantity: 1, unitLabel: "sac 5kg", unitPrice: 7.8, isAvailable: true, isPacked: false },
      { id: "bissap-rouge", name: "Bissap Rouge Séché", image: { src: "/terroir-senegal-market.jpg", alt: "Bissap Rouge Séché" }, quantity: 2, unitLabel: "sachets", unitPrice: 4.6, isAvailable: true, isPacked: false },
    ],
  },
  {
    id: "cmd-4089",
    number: "4089",
    customerName: "Sophie T.",
    status: "a-preparer",
    isUrgent: true,
    pickupAtIso: pickupAt(14, 15),
    receivedAtIso: minutesAgo(25),
    estimatedWeightKg: 9.1,
    items: [
      { id: "poivre-penja", name: "Poivre Blanc de Penja", image: { src: "/login-visual.jpg", alt: "Poivre Blanc de Penja" }, quantity: 1, unitLabel: "pot", unitPrice: 7.5, isAvailable: true, isPacked: false },
      { id: "safous-congo", name: "Safous Frais du Congo", image: { src: "/stock-carrots.jpg", alt: "Safous Frais du Congo" }, quantity: 1, unitLabel: "cagette 2kg", unitPrice: 12, isAvailable: true, isPacked: false },
      { id: "gari-blanc", name: "Gari Blanc", image: { src: "/stock-carrots.jpg", alt: "Gari Blanc" }, quantity: 2, unitLabel: "sachets", unitPrice: 4.2, isAvailable: true, isPacked: false },
      { id: "huile-rouge", name: "Huile Rouge", image: { src: "/login-info-thumbnail.jpg", alt: "Huile Rouge" }, quantity: 1, unitLabel: "bouteille", unitPrice: 5.2, isAvailable: true, isPacked: false },
      { id: "piment-pili-pili", name: "Piment Pili-Pili Entier", image: { src: "/offer-attieke-frais.jpg", alt: "Piment Pili-Pili Entier" }, quantity: 1, unitLabel: "sachet", unitPrice: 2.95, isAvailable: true, isPacked: false },
    ],
  },
  {
    id: "cmd-4830",
    number: "4830",
    customerName: "Marie L.",
    status: "pret",
    isUrgent: false,
    pickupAtIso: pickupAt(14, 45),
    receivedAtIso: minutesAgo(22),
    estimatedWeightKg: 2.5,
    items: [
      { id: "attieke-grand-format", name: "Attiéké Frais Grand Format", image: { src: "/offer-attieke-frais.jpg", alt: "Attiéké Frais Grand Format" }, quantity: 1, unitLabel: "pièce", unitPrice: 1.8, isAvailable: true, isPacked: true },
      { id: "gari-blanc-2", name: "Gari Blanc", image: { src: "/stock-carrots.jpg", alt: "Gari Blanc" }, quantity: 1, unitLabel: "sachet", unitPrice: 4.2, isAvailable: true, isPacked: true },
    ],
  },
  {
    id: "cmd-4832",
    number: "4832",
    customerName: "Thomas P.",
    status: "pret",
    isUrgent: false,
    pickupAtIso: pickupAt(15, 0),
    receivedAtIso: minutesAgo(45),
    estimatedWeightKg: 1.6,
    items: [
      { id: "bissap-rouge-2", name: "Bissap Rouge Séché", image: { src: "/terroir-senegal-market.jpg", alt: "Bissap Rouge Séché" }, quantity: 1, unitLabel: "sachet", unitPrice: 4.6, isAvailable: true, isPacked: true },
      { id: "piment-scotch", name: "Piment Scotch Frais", image: { src: "/offer-attieke-frais.jpg", alt: "Piment Scotch Frais" }, quantity: 1, unitLabel: "kg", unitPrice: 8.5, isAvailable: true, isPacked: true },
    ],
  },
  // Completed yesterday — gives `summarizeRevenue`'s day-over-day trend a real previous-day figure to compare against (never a hardcoded percentage).
  {
    id: "cmd-4790",
    number: "4790",
    customerName: "Awa Diouf",
    status: "termine",
    isUrgent: false,
    pickupAtIso: new Date(Date.UTC(2026, 10, 20, 14, 30)).toISOString(),
    receivedAtIso: new Date(Date.UTC(2026, 10, 20, 14, 20)).toISOString(),
    estimatedWeightKg: 4.1,
    items: [
      { id: "riz-royal-y1", name: "Riz Royal Lion", image: { src: "/offer-riz-royal-lion.jpg", alt: "Riz Royal Lion" }, quantity: 1, unitLabel: "sacs 5kg", unitPrice: 11.9, isAvailable: true, isPacked: true },
      { id: "bananes-plantain-y1", name: "Bananes Plantain", image: { src: "/offer-riz-royal-lion.jpg", alt: "Bananes Plantain" }, quantity: 2, unitLabel: "lot 1kg", unitPrice: 2.8, isAvailable: true, isPacked: true },
      { id: "pain-campagne-y1", name: "Pain de Campagne", image: { src: "/login-info-thumbnail.jpg", alt: "Pain de Campagne" }, quantity: 1, unitLabel: "pièce", unitPrice: 3.2, isAvailable: true, isPacked: true },
    ],
  },
  {
    id: "cmd-4785",
    number: "4785",
    customerName: "Mamadou Ba",
    status: "termine",
    isUrgent: false,
    pickupAtIso: new Date(Date.UTC(2026, 10, 20, 10, 15)).toISOString(),
    receivedAtIso: new Date(Date.UTC(2026, 10, 20, 10, 5)).toISOString(),
    estimatedWeightKg: 2.8,
    items: [
      { id: "attieke-frais-y1", name: "Attiéké Frais", image: { src: "/offer-attieke-frais.jpg", alt: "Attiéké Frais" }, quantity: 4, unitLabel: "pièces", unitPrice: 1.8, isAvailable: true, isPacked: true },
      { id: "confiture-fraise-y1", name: "Confiture de Fraise", image: { src: "/stock-strawberry-jam.jpg", alt: "Confiture de Fraise" }, quantity: 2, unitLabel: "pot", unitPrice: 4.5, isAvailable: true, isPacked: true },
      { id: "huile-palme-y1", name: "Huile de Palme", image: { src: "/login-visual.jpg", alt: "Huile de Palme" }, quantity: 1, unitLabel: "bouteille", unitPrice: 5.8, isAvailable: true, isPacked: true },
    ],
  },
  {
    id: "cmd-4778",
    number: "4778",
    customerName: "Khady Sarr",
    status: "termine",
    isUrgent: false,
    pickupAtIso: new Date(Date.UTC(2026, 10, 20, 9, 30)).toISOString(),
    receivedAtIso: new Date(Date.UTC(2026, 10, 20, 9, 15)).toISOString(),
    estimatedWeightKg: 3.6,
    items: [
      { id: "carottes-y1", name: "Carottes", image: { src: "/stock-carrots.jpg", alt: "Carottes" }, quantity: 3, unitLabel: "lot 1kg", unitPrice: 2.1, isAvailable: true, isPacked: true },
      { id: "gari-blanc-y1", name: "Gari Blanc", image: { src: "/stock-carrots.jpg", alt: "Gari Blanc" }, quantity: 2, unitLabel: "sachets", unitPrice: 4.2, isAvailable: true, isPacked: true },
      { id: "bissap-rouge-y1", name: "Bissap Rouge Séché", image: { src: "/terroir-senegal-market.jpg", alt: "Bissap Rouge Séché" }, quantity: 2, unitLabel: "sachets", unitPrice: 4.6, isAvailable: true, isPacked: true },
    ],
  },
  // Already-completed orders (earlier today) — feed the dashboard's "chiffre d'affaires du jour" with real, non-zero arithmetic (see `summarizeRevenue`), never a hardcoded figure.
  {
    id: "cmd-4818",
    number: "4818",
    customerName: "Fatou Ndiaye",
    status: "termine",
    isUrgent: false,
    pickupAtIso: pickupAt(11, 30),
    receivedAtIso: minutesAgo(240),
    estimatedWeightKg: 3.2,
    items: [
      { id: "mangues-mali-t1", name: "Mangues du Mali", image: { src: "/terroir-senegal-market.jpg", alt: "Mangues du Mali" }, quantity: 4, unitLabel: "pièces", unitPrice: 2.5, isAvailable: true, isPacked: true },
      { id: "pain-campagne-t1", name: "Pain de Campagne", image: { src: "/login-info-thumbnail.jpg", alt: "Pain de Campagne" }, quantity: 2, unitLabel: "pièce", unitPrice: 3.2, isAvailable: true, isPacked: true },
    ],
  },
  {
    id: "cmd-4812",
    number: "4812",
    customerName: "Moussa Sow",
    status: "termine",
    isUrgent: false,
    pickupAtIso: pickupAt(12, 15),
    receivedAtIso: minutesAgo(190),
    estimatedWeightKg: 7.4,
    items: [
      { id: "riz-royal-t1", name: "Riz Royal Lion", image: { src: "/offer-riz-royal-lion.jpg", alt: "Riz Royal Lion" }, quantity: 3, unitLabel: "sacs 5kg", unitPrice: 11.9, isAvailable: true, isPacked: true },
      { id: "huile-palme-t1", name: "Huile de Palme", image: { src: "/login-visual.jpg", alt: "Huile de Palme" }, quantity: 2, unitLabel: "bouteille", unitPrice: 5.8, isAvailable: true, isPacked: true },
    ],
  },
  {
    id: "cmd-4805",
    number: "4805",
    customerName: "Ibrahima Fall",
    status: "termine",
    isUrgent: false,
    pickupAtIso: pickupAt(10, 0),
    receivedAtIso: minutesAgo(300),
    estimatedWeightKg: 5.1,
    items: [
      { id: "attieke-frais-t1", name: "Attiéké Frais", image: { src: "/offer-attieke-frais.jpg", alt: "Attiéké Frais" }, quantity: 5, unitLabel: "pièces", unitPrice: 1.8, isAvailable: true, isPacked: true },
      { id: "confiture-fraise-t1", name: "Confiture de Fraise", image: { src: "/stock-strawberry-jam.jpg", alt: "Confiture de Fraise" }, quantity: 3, unitLabel: "pot", unitPrice: 4.5, isAvailable: true, isPacked: true },
      { id: "carottes-t1", name: "Carottes", image: { src: "/stock-carrots.jpg", alt: "Carottes" }, quantity: 2, unitLabel: "lot 1kg", unitPrice: 2.1, isAvailable: true, isPacked: true },
    ],
  },
];
