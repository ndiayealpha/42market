"use client";

import { usePlatformRules } from "@/src/providers/platform-rules-provider";

import { howItWorksSteps } from "./HowItWorks.constants";
import { HowItWorksStepCard } from "./HowItWorksStepCard";

export function HowItWorksSteps() {
  const rules = usePlatformRules();
  return (
    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {howItWorksSteps(rules).map((step) => (
        <li key={step.number} className="h-full">
          <HowItWorksStepCard step={step} />
        </li>
      ))}
    </ol>
  );
}
