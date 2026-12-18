/**
 * What a customer types → the forms searched for. Lowercase, without
 * accents ("Attiéké" and "atieke" are the same search), plus the other
 * names the same product goes by in the shops' catalogs.
 */
const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["attieke", "atieke", "acheke"],
  ["foufou", "foutou", "fufu"],
  ["gombo", "okra"],
  ["bissap", "hibiscus", "oseille de guinee"],
  ["manioc", "cassava"],
  ["plantain", "banane plantain"],
  ["igname", "yam"],
  ["piment", "pili pili", "pilipili"],
  ["arachide", "cacahuete"],
  ["gingembre", "ginger"],
  ["soumbala", "netetou", "dawadawa"],
  ["niebe", "haricot cornille", "black eyed"],
];

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** The query and its synonyms, normalized; at most 8 forms. */
export function expandSearchTerms(query: string): string[] {
  const base = normalizeSearchText(query);
  if (!base) return [];
  const terms = new Set([base]);
  for (const group of SYNONYM_GROUPS) {
    if (group.some((word) => base.includes(word))) {
      const match = group.find((word) => base.includes(word)) as string;
      for (const word of group) terms.add(base.replace(match, word));
    }
  }
  return [...terms].slice(0, 8);
}

/** Under this, `word_similarity` matches unrelated names (measured on the demo catalog: noise ≤ 0.35). */
export const FUZZY_MIN_SIMILARITY = 0.4;
/** Fuzzy matching on very short words ("riz", "mil") only adds noise. */
export const FUZZY_MIN_LENGTH = 4;
