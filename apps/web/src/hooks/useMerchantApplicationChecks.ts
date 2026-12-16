"use client";

import { isValidSiret } from "@42markets/contracts";
import { useQuery } from "@tanstack/react-query";

import { useDebounced } from "@/src/hooks/useDebounced";
import { communesRepository } from "@/src/services/communes.repository";
import { merchantRepository } from "@/src/services/merchant.repository";

const POSTAL_CODE_PATTERN = /^\d{5}$/;
const STALE_MS = 10 * 60_000;

export const siretCheckQuery = (siret: string) => ({
  queryKey: ["siret-check", siret] as const,
  queryFn: () => merchantRepository.checkSiret(siret),
  staleTime: STALE_MS,
  retry: false,
});

export const communesByPostalCodeQuery = (postalCode: string) => ({
  queryKey: ["communes", "postal-code", postalCode] as const,
  queryFn: () => communesRepository.search({ postalCode }),
  staleTime: STALE_MS,
});

/** The Sirene check of a well-formed SIRET (valid check digit) — idle otherwise. */
export function useSiretCheck(siret: string) {
  return useQuery({ ...siretCheckQuery(siret), enabled: isValidSiret(siret) });
}

/** The communes behind a 5-digit postal code — idle otherwise. */
export function useCommunesByPostalCode(postalCode: string) {
  return useQuery({ ...communesByPostalCodeQuery(postalCode), enabled: POSTAL_CODE_PATTERN.test(postalCode) });
}

/** Towns whose name starts like `name` (biggest first), once typing pauses. */
export function useCommunesByName(name: string, enabled: boolean) {
  const debounced = useDebounced(name.trim(), 250);
  return useQuery({
    queryKey: ["communes", "name", debounced.toLowerCase()],
    queryFn: () => communesRepository.search({ name: debounced }),
    enabled: enabled && debounced.length >= 2,
    staleTime: STALE_MS,
  });
}
