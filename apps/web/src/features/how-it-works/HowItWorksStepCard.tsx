import { Icon } from "@/src/components/atoms/Icon/Icon";
import { IconTile } from "@/src/components/atoms/IconTile/IconTile";

import type { HowItWorksStep } from "./HowItWorks.constants";

export interface HowItWorksStepCardProps {
  step: HowItWorksStep;
}

export function HowItWorksStepCard({ step }: HowItWorksStepCardProps) {
  return (
    <div className="flex h-full flex-col gap-4 border border-mk-line/60 bg-surface p-6">
      <div className="flex items-start justify-between">
        <span className="font-heading text-3xl font-extrabold text-mk-olive">{step.number}</span>
        <IconTile icon={step.icon} tone="cream" size={40} />
      </div>
      <div>
        <h3 className="font-heading text-xl leading-7 font-bold text-mk-brown">{step.title}</h3>
        <p className="mt-2 text-sm leading-6 text-mk-muted">{step.description}</p>
      </div>
      {/* Informative only — a `<span>`, never a `<button>`. */}
      <span className="mt-auto flex w-full items-center gap-2 bg-mk-cocoa px-3 py-3 text-xs font-bold text-white">
        <Icon name="check-circle" size={14} className="shrink-0" decorative />
        {step.confirmationLabel}
      </span>
    </div>
  );
}
