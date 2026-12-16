import { type CommuneDto, type CommunesResponse, isValidSiret, type MerchantApplicationRequest, type SiretCheckDto } from "@42markets/contracts";

import { isValidEmail, isValidFrenchPhone } from "@/src/lib/validators";

/** Vocabularies below come from `merchantApplicationRequestSchema` (@42markets/contracts) — the API validates against the same lists. */
export type MerchantSpecialty = MerchantApplicationRequest["specialties"][number];

export const MERCHANT_SPECIALTY_LABELS: Record<MerchantSpecialty, string> = {
  "afrique-ouest": "Afrique de l'Ouest",
  "afrique-centrale": "Afrique Centrale",
  "maghreb-epices": "Maghreb & Épices",
  "antilles-caraibes": "Antilles & Caraïbes",
  "ocean-indien": "Océan Indien",
  "asie-exotique": "Asie & Exotique",
};

export type MerchantService = MerchantApplicationRequest["services"][number];

export const MERCHANT_SERVICE_LABELS: Record<MerchantService, string> = {
  "transfert-argent": "Transfert d'argent (Ria / Western Union)",
  "point-relais-colis": "Point Relais Colis (Mondial Relay / DPD)",
  "envoi-colis": "Envoi de colis (vers l'étranger)",
  "boucherie-halal": "Boucherie Halal / Découpe",
  cosmetiques: "Cosmétiques / Mèches & Soins",
};

/** F7 (2026-11-17 UAT): the pricing section (plan picker, tiers, billing toggle) is gone — every application submits this one remaining plan. */
export type MerchantPlan = MerchantApplicationRequest["plan"];

export interface MerchantApplicationInput {
  managerName: string;
  storeName: string;
  siret: string;
  address: string;
  city: string;
  postalCode: string;
  phone: string;
  email: string;
  specialties: MerchantSpecialty[];
  services: MerchantService[];
  estimatedReferenceCount: number;
  plan: MerchantPlan;
  /** As picked by the applicant (shown to the team). */
  kbisFileName: string;
  /** The uploaded file's private key (`POST /uploads/kbis`), set just before submitting. */
  kbisStorageKey?: string;
}

export interface MerchantApplication extends MerchantApplicationInput {
  id: string;
  /** The PENDING épicerie the application created (`shops.slug`). */
  shopSlug: string;
  createdAtIso: string;
}

export interface MerchantApplicationErrors {
  managerName?: string;
  storeName?: string;
  siret?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  phone?: string;
  email?: string;
  kbisFileName?: string;
}

const SIRET_PATTERN = /^\d{14}$/;
export const SIRET_KEY_ERROR = "Numéro SIRET invalide : vérifiez les chiffres (clé de contrôle).";

/** "894 123 456 00010" as printed on a Kbis → "89412345600010". */
export function normalizeSiret(value: string): string {
  return value.replace(/[\s.-]/g, "");
}
const POSTAL_CODE_PATTERN = /^\d{5}$/;

export function validateMerchantApplication(input: MerchantApplicationInput): MerchantApplicationErrors {
  const errors: MerchantApplicationErrors = {};

  if (input.managerName.trim().length < 2) errors.managerName = "Indiquez le nom du gérant.";
  if (input.storeName.trim().length < 2) errors.storeName = "Indiquez le nom de l'épicerie.";
  const siret = normalizeSiret(input.siret);
  if (!SIRET_PATTERN.test(siret)) errors.siret = "Le SIRET doit comporter exactement 14 chiffres.";
  else if (!isValidSiret(siret)) errors.siret = SIRET_KEY_ERROR;
  if (input.address.trim().length < 5) errors.address = "Indiquez l'adresse complète du magasin.";
  if (input.city.trim().length < 2) errors.city = "Indiquez la ville.";
  if (!POSTAL_CODE_PATTERN.test(input.postalCode.trim())) errors.postalCode = "Le code postal doit comporter 5 chiffres.";
  if (!isValidFrenchPhone(input.phone)) errors.phone = "Numéro de téléphone invalide.";
  if (!isValidEmail(input.email)) errors.email = "Adresse email professionnelle invalide.";
  if (!input.kbisFileName) errors.kbisFileName = "L'extrait Kbis (ou attestation INSEE) est requis.";

  return errors;
}

export function hasMerchantApplicationErrors(errors: MerchantApplicationErrors): boolean {
  return Object.values(errors).some((value) => value !== undefined);
}

/** "St-Étienne", "saint etienne" and "SAINT-ETIENNE" all compare equal. */
export function normalizeCommuneName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^st(e?) /, (_match, feminine: string) => (feminine ? "sainte " : "saint "));
}

/** The commune among `communes` whose name is `city`, if any. */
export function findCommune(communes: readonly CommuneDto[], city: string): CommuneDto | undefined {
  const wanted = normalizeCommuneName(city);
  return wanted ? communes.find((commune) => normalizeCommuneName(commune.name) === wanted) : undefined;
}

export interface CommuneOption {
  city: string;
  postalCode: string;
}

/** One pickable line per (commune, postal code) — Saint-Étienne has three. */
export function toCommuneOptions(communes: readonly CommuneDto[], limit = 8): CommuneOption[] {
  return communes.flatMap((commune) => commune.postalCodes.map((postalCode) => ({ city: commune.name, postalCode }))).slice(0, limit);
}

/** Sirene's verdict as a field error — none while unchecked, active, or when the register can't be reached (the team checks the Kbis). */
export function siretRegistryError(check: SiretCheckDto | undefined): string | undefined {
  if (check?.status === "not-found") return "SIRET introuvable au répertoire Sirene : vérifiez le numéro.";
  if (check?.status === "closed") return `Établissement fermé au répertoire Sirene (${check.name}).`;
  return undefined;
}

/** Town and postal code must agree; nothing is claimed when the lookup is missing or the service was down. */
export function communeErrors(
  { city, postalCode }: { city: string; postalCode: string },
  lookup: CommunesResponse | undefined
): Pick<MerchantApplicationErrors, "city" | "postalCode"> {
  if (!lookup?.available) return {};
  if (lookup.communes.length === 0) return { postalCode: "Code postal inconnu." };
  if (city.trim() && !findCommune(lookup.communes, city)) return { city: `Ne correspond pas au code postal ${postalCode.trim()}.` };
  return {};
}
