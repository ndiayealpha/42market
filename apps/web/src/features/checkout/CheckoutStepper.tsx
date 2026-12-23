"use client";

import Link from "next/link";

import type { CheckoutStepId, CheckoutStepState } from "@/src/domain/checkout";

export interface CheckoutStepperProps {
  storeName: string;
  selectedSlotLabel?: string;
  stepStates: Record<CheckoutStepId, CheckoutStepState>;
}

const STEPS: { id: CheckoutStepId; number: number; title: string; anchor: string; headingId: string }[] = [
  { id: "store", number: 1, title: "Point de retrait", anchor: "point-de-retrait", headingId: "point-de-retrait-heading" },
  { id: "slot", number: 2, title: "Moment choisi", anchor: "moment-choisi", headingId: "moment-choisi-heading" },
  { id: "payment", number: 3, title: "Validation", anchor: "validation", headingId: "validation-heading" },
];

const CARD_CLASSES: Record<CheckoutStepState, string> = {
  done: "bg-white text-mk-brown hover:bg-mk-page",
  current: "bg-mk-cocoa text-white",
  upcoming: "bg-white text-mk-brown hover:bg-mk-page",
};

const NUMBER_CLASSES: Record<CheckoutStepState, string> = {
  done: "bg-mk-cocoa text-white",
  current: "bg-white text-mk-brown",
  upcoming: "border border-mk-line bg-mk-page text-mk-brown",
};

function subLabel(step: CheckoutStepId, storeName: string, selectedSlotLabel?: string): string {
  switch (step) {
    case "store":
      return storeName;
    case "slot":
      return selectedSlotLabel ?? "—";
    case "payment":
      return "Paiement & notification";
    default: {
      const exhaustive: never = step;
      throw new Error(`Unhandled checkout step: ${JSON.stringify(exhaustive)}`);
    }
  }
}

/**
 * K2 — new primitive (Phase 0 audit): nothing like a 3-card progress
 * stepper existed. Each card both reflects `getCheckoutStepStates` and
 * acts as an in-page anchor that also moves focus to the target section's
 * heading on click, so keyboard/screen-reader users land somewhere
 * meaningful, not just a visual scroll.
 */
export function CheckoutStepper({ storeName, selectedSlotLabel, stepStates }: CheckoutStepperProps) {
  function focusSection(headingId: string) {
    requestAnimationFrame(() => {
      document.getElementById(headingId)?.focus();
    });
  }

  return (
    <ol className="grid grid-cols-3 border border-mk-line">
      {STEPS.map((step, index) => {
        const state = stepStates[step.id];
        return (
          <li key={step.id} className={index > 0 ? "border-l border-mk-line" : undefined}>
            <Link
              href={`#${step.anchor}`}
              onClick={() => focusSection(step.headingId)}
              aria-current={state === "current" ? "step" : undefined}
              className={`flex h-full flex-col items-center gap-1.5 px-1.5 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-mk-butter sm:flex-row sm:gap-4 sm:px-4 sm:py-4 sm:text-left ${CARD_CLASSES[state]}`}
            >
              <span aria-hidden className={`flex size-[26px] shrink-0 items-center justify-center text-xs font-bold ${NUMBER_CLASSES[state]}`}>
                {state === "done" ? "✓" : step.number}
              </span>
              <span className="w-full min-w-0">
                <span className={`block text-[11px] leading-tight sm:text-xs ${state === "current" ? "text-white/75" : "text-mk-muted"}`}>{step.title}</span>
                <span className="hidden truncate font-heading text-[15px] font-bold sm:block">{subLabel(step.id, storeName, selectedSlotLabel)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
