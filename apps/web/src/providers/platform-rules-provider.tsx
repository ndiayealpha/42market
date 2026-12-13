"use client";

import { DEFAULT_PLATFORM_RULES, type PlatformRules } from "@42markets/contracts";
import { createContext, type ReactNode, useContext } from "react";

const PlatformRulesContext = createContext<PlatformRules>(DEFAULT_PLATFORM_RULES);

/** The order rules the root layout read from apps/api, for every client component. */
export function PlatformRulesProvider({ rules, children }: { rules: PlatformRules; children: ReactNode }) {
  return <PlatformRulesContext.Provider value={rules}>{children}</PlatformRulesContext.Provider>;
}

/** The platform's current order rules (the historical defaults outside the provider: Storybook, tests). */
export function usePlatformRules(): PlatformRules {
  return useContext(PlatformRulesContext);
}
