/**
 * Legal identity of the company behind 42 Markets — the ONE place the legal
 * pages (mentions légales, CGU/CGV, confidentialité, médiation, conditions
 * vendeurs) read it from. A value stays `null` until the real, verified
 * information is known: the pages then show a visible « À compléter » tag
 * instead of a made-up figure. Never type a placeholder number here; fill it
 * in only with what appears on the company's Kbis / registration certificate.
 */
export interface LegalEntityConfig {
  site: {
    /** Public name of the service. */
    name: string;
    /** Production domain (.env.prod.example `DOMAIN`). */
    domain: string;
    url: string;
  };
  company: {
    /** Dénomination sociale (as on the Kbis). */
    name: string | null;
    /** SAS, SASU, SARL, micro-entreprise… */
    legalForm: string | null;
    /** e.g. « 10 000 € ». */
    shareCapital: string | null;
    /** Siège social, one line. */
    registeredOffice: string | null;
    /** Registry and number, e.g. « RCS <ville> <numéro> » (or the RNE number for a micro-entrepreneur). */
    registration: string | null;
    siren: string | null;
    siret: string | null;
    /** Code APE / NAF. */
    apeCode: string | null;
    /** N° de TVA intracommunautaire. */
    vatNumber: string | null;
    phone: string | null;
  };
  /** Directeur de la publication (name, as required by LCEN art. 6-III-1). */
  publicationDirector: string | null;
  emails: {
    /** General contact address (the site's contact form is always available). */
    contact: string | null;
    /** Legal enquiries (mentions légales). */
    legal: string | null;
    /** Data-protection contact / DPO, for GDPR requests. */
    dpo: string | null;
    /** Single contact point for reports of illegal content (DSA). */
    dsa: string | null;
  };
  /** Délégué à la protection des données, if one is appointed. */
  dpo: { name: string | null; postalAddress: string | null };
  /** The hosting provider (LCEN art. 6-III-2). Production runs on an OVH VPS; the datacenter is deliberately not stated. */
  host: {
    name: string;
    website: string;
    /** Legal entity as registered, e.g. « <société>, SAS au capital de … ». */
    companyName: string | null;
    address: string | null;
    registration: string | null;
    phone: string | null;
  };
  /** Médiateur de la consommation 42 Markets has adhered to (Code de la consommation L.612-1). */
  mediator: { name: string | null; address: string | null; website: string | null };
  /** Transactional e-mail provider (SMTP), not named in the repository. */
  emailProvider: string | null;
}

export const LEGAL_ENTITY: LegalEntityConfig = {
  site: { name: "42 Markets", domain: "42markets.fr", url: "https://42markets.fr" },
  company: {
    name: null,
    legalForm: null,
    shareCapital: null,
    registeredOffice: null,
    registration: null,
    siren: null,
    siret: null,
    apeCode: null,
    vatNumber: null,
    phone: null,
  },
  publicationDirector: null,
  emails: { contact: null, legal: null, dpo: null, dsa: null },
  dpo: { name: null, postalAddress: null },
  host: { name: "OVHcloud", website: "https://www.ovhcloud.com", companyName: null, address: null, registration: null, phone: null },
  mediator: { name: null, address: null, website: null },
  emailProvider: null,
};

/** Version and revision date shown on every legal page (revise both when a text changes). */
export const LEGAL_DOCUMENTS = {
  version: "1.0",
  updatedAt: "25 décembre 2026",
} as const;

/** Dotted paths of every field of `entity` still `null` — what the user has left to provide. */
export function listMissingLegalFields(entity: object = LEGAL_ENTITY, prefix = ""): string[] {
  return Object.entries(entity).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value === null) return [path];
    if (typeof value === "object") return listMissingLegalFields(value, path);
    return [];
  });
}

/** `value`, trimmed, or null when it is missing/blank — the pages' single "is it known?" test. */
export function legalValue(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}
