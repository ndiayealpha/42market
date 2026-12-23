import {
  storeRecommendationSchema,
  type StoreRecommendationInput,
  type StoreRecommendationSpecialtyDto,
} from "@42markets/contracts";

/** apps/api's vocabulary — `storeRecommendationSpecialtySchema` in @42markets/contracts. */
export type StoreRecommendationSpecialty = StoreRecommendationSpecialtyDto;

/** Same labels as apps/api's `STORE_RECOMMENDATION_SPECIALTY_LABELS` (the team email). */
export const STORE_RECOMMENDATION_SPECIALTY_LABELS: Record<StoreRecommendationSpecialty, string> = {
  "afrique-ouest": "Afrique de l'Ouest",
  "afrique-centrale": "Afrique Centrale",
  "maghreb-orient": "Maghreb & Orient",
  "antilles-creole": "Antilles & Créole",
  "asie-monde": "Asie & Monde",
  "frais-boucherie": "Produits Frais & Boucherie",
  "epices-vrac": "Épices & Vrac",
  traiteur: "Traiteur & Plats maison",
};

export const STORE_RECOMMENDATION_SPECIALTIES = Object.keys(STORE_RECOMMENDATION_SPECIALTY_LABELS) as StoreRecommendationSpecialty[];

/** Raw form state — every text field as typed, possibly empty. */
export interface StoreRecommendationFormValues {
  shopName: string;
  area: string;
  address: string;
  specialties: StoreRecommendationSpecialty[];
  reason: string;
  shopContact: string;
  email: string;
  notifyWhenJoined: boolean;
}

export type StoreRecommendationField = "shopName" | "area" | "address" | "reason" | "shopContact" | "email";
export type StoreRecommendationFormErrors = Partial<Record<StoreRecommendationField, string>>;

/** The API body: trimmed, and optional fields left empty are omitted rather than sent as "". */
export function toStoreRecommendationInput(values: StoreRecommendationFormValues): StoreRecommendationInput {
  const optional = (value: string) => value.trim() || undefined;
  return {
    shopName: values.shopName.trim(),
    area: values.area.trim(),
    address: optional(values.address),
    specialties: values.specialties,
    reason: optional(values.reason),
    shopContact: optional(values.shopContact),
    email: optional(values.email),
    notifyWhenJoined: values.notifyWhenJoined,
  };
}

const FIELD_MESSAGES: Record<StoreRecommendationField, string> = {
  shopName: "Indiquez le nom de l'épicerie (2 caractères minimum).",
  area: "Indiquez le quartier ou la commune.",
  address: "Adresse trop longue (200 caractères maximum).",
  reason: "Texte trop long (2000 caractères maximum).",
  shopContact: "Contact trop long (120 caractères maximum).",
  email: "Indiquez une adresse email valide.",
};

/** Validated with the API's own schema, so the form and `POST /store-recommendations` can never disagree. */
export function validateStoreRecommendation(values: StoreRecommendationFormValues): StoreRecommendationFormErrors {
  const result = storeRecommendationSchema.safeParse(toStoreRecommendationInput(values));
  if (result.success) return {};

  const errors: StoreRecommendationFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string" || !(field in FIELD_MESSAGES) || errors[field as StoreRecommendationField]) continue;
    const key = field as StoreRecommendationField;
    errors[key] = key === "email" && values.notifyWhenJoined && !values.email.trim() ? "Indiquez votre email pour être prévenu." : FIELD_MESSAGES[key];
  }
  return errors;
}

export function toggleSpecialty(selected: StoreRecommendationSpecialty[], specialty: StoreRecommendationSpecialty): StoreRecommendationSpecialty[] {
  return selected.includes(specialty) ? selected.filter((value) => value !== specialty) : [...selected, specialty];
}
