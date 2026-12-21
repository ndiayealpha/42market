"use client";

import Link from "next/link";

import { howItWorksSteps } from "@/src/features/how-it-works/HowItWorks.constants";
import { routes } from "@/src/lib/routing/routes";
import { usePlatformRules } from "@/src/providers/platform-rules-provider";

import { StepBrowse, StepLocate, StepPickup, StepReserve } from "./illustrations";

/** One illustration and one tint per step, in the steps' order. */
const STEP_ART = [
  { Art: StepLocate, tint: "bg-mk-sky/60" },
  { Art: StepBrowse, tint: "bg-mk-butter" },
  { Art: StepReserve, tint: "bg-[#E3F1DC]" },
  { Art: StepPickup, tint: "bg-mk-red-soft/70" },
];

/** The "Comment ça marche" page's 4 steps, condensed: a first-time visitor sees how ordering works without leaving the home. */
export function HomeHowItWorks() {
  const rules = usePlatformRules();
  const steps = howItWorksSteps(rules);

  return (
    <section aria-labelledby="home-how-title" className="mk-type-native flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 id="home-how-title" className="font-heading text-xl leading-7 font-bold text-mk-brown lg:text-lg">
          Comment ça marche ?
        </h2>
        <Link
          href={routes.main.howItWorks}
          className="flex h-8 shrink-0 items-center rounded-full border border-mk-line bg-white px-3 text-[12px] leading-4 font-semibold text-mk-brown hover:bg-mk-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown lg:text-[11px]"
        >
          En savoir plus →
        </Link>
      </div>
      {/* Phones swipe through the steps (the next one peeks) instead of scrolling past four stacked cards. */}
      <ol className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-4 [&::-webkit-scrollbar]:hidden">
        {steps.map((step, index) => {
          const { Art, tint } = STEP_ART[index % STEP_ART.length];
          return (
            <li key={step.number} className="flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(33,13,11,0.06),0_4px_14px_rgba(33,13,11,0.08)] sm:w-auto sm:max-w-none">
              <div className={`relative flex h-32 items-center justify-center ${tint}`}>
                <Art className="h-24 w-auto" />
                <span className="absolute top-2.5 left-2.5 flex size-8 items-center justify-center rounded-full bg-mk-brown font-heading text-sm font-bold text-white">{index + 1}</span>
              </div>
              <div className="flex flex-col gap-1 p-3.5">
                <h3 className="text-sm leading-5 font-bold text-mk-brown">{step.title}</h3>
                <p className="line-clamp-3 text-xs leading-[18px] text-mk-slate">{step.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
