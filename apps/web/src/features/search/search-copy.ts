/**
 * "N résultat(s) Click & Collect • M épicerie(s) partenaire(s) active(s) à
 * {ville}" ("à {ville}" left out when the épiceries are in several towns) — fr-FR pluralization, 0 treated as plural (same convention
 * already used by `formatRelativeTime` in
 * `src/lib/format.ts`). The one new pure formatter this page needs beyond
 * what `src/domain/search.ts` already provides.
 */
export function formatSearchResultsSummary(totalResults: number, totalStoresWithResults: number, cityLabel: string): string {
  const resultsLabel = totalResults === 1 ? "1 résultat" : `${totalResults} résultats`;
  const storesLabel = totalStoresWithResults === 1 ? "1 épicerie partenaire active" : `${totalStoresWithResults} épiceries partenaires actives`;
  return `${resultsLabel} Click & Collect • ${storesLabel}${cityLabel ? ` à ${cityLabel}` : ""}`;
}
