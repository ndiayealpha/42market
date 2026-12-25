"use client";

import { useSyncExternalStore } from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";

/** The grocer-and-customer photo of the Figma banner (its left side is plain brown, under the text). */
const PHOTO = "/home/banniere-epicerie.jpg";

const STORAGE_KEY = "mk-home-intro-dismissed";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function dismiss() {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Private mode: hidden until the next load only.
  }
  listeners.forEach((listener) => listener());
}

export interface HomeIntroBannerProps {
  /** "15–20 min": how soon an order is usually ready (platform rules). */
  readyLabel: string;
  /** Takes the visitor to the shops list (or to the waitlist, when out of area). */
  onOrder: () => void;
  /**
   * No partner shop within the visitor's radius: no "order now / pickup in
   * N min" promise, the banner points to the waitlist instead.
   * `areaLabel` = "à Rennes" / "près de chez vous".
   */
  outOfArea?: { areaLabel: string };
  /** The visitor's place or the shops around it are still loading: no promise either way yet. */
  pending?: boolean;
}

const STEPS: Array<{ icon: IconName; label: (ready: string) => string }> = [
  { icon: "store", label: () => "Choisis ta boutique" },
  { icon: "basket", label: () => "Remplis ton cabas" },
  { icon: "qr-code", label: (ready) => `Retire en ${ready}` },
];

/**
 * Figma "Bannière compacte dismissible": what 42 markets is and how it works
 * (3 steps), over the grocer photo. Closed once, it stays closed on this
 * browser. Every promise is true for every order: the timing comes from the
 * platform rules, and pickup is always free.
 */
export function HomeIntroBanner({ readyLabel, onOrder, outOfArea, pending = false }: HomeIntroBannerProps) {
  // Shown on the server render; hidden after hydration for a visitor who closed it.
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => false);
  if (dismissed) return null;

  return (
    <section
      aria-labelledby="home-intro-title"
      className="relative overflow-hidden border border-mk-line/70 bg-mk-cocoa bg-cover bg-right"
      style={{ backgroundImage: `url(${PHOTO})` }}
    >
      {/* Darker on the left for the text, clear on the right for the produce and the people. */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(90deg,rgba(33,13,11,0.82)_0%,rgba(33,13,11,0.6)_35%,rgba(33,13,11,0.1)_58%,rgba(33,13,11,0)_100%)]"
      />

      <div className="relative flex min-h-[206px] flex-col justify-between gap-4 p-5">
        <div className="flex flex-col gap-[18px]">
          <ul className="flex flex-wrap items-center gap-2 text-[10px] leading-[15px] font-bold tracking-[0.5px] uppercase">
            <li className="flex items-center gap-1 bg-mk-butter px-2 py-0.5 text-mk-brown">
              <Icon name="store" size={12} />
              {outOfArea ? "Bientôt près de chez vous" : "Épiceries de votre ville"}
            </li>
            {!outOfArea && !pending && (
              <li className="flex items-center gap-1 bg-mk-red px-2 py-0.5 text-white">
                <Icon name="zap" size={12} />
                Retrait {readyLabel} · 0 € frais
              </li>
            )}
          </ul>
          {pending ? (
            <h2 id="home-intro-title" className="max-w-[560px] font-heading text-[26px] leading-[32px] sm:text-[32px] sm:leading-[38px] font-bold text-white">
              Les épiceries exotiques près de chez vous.
            </h2>
          ) : outOfArea ? (
            <div className="flex max-w-[560px] flex-col gap-2">
              <h2 id="home-intro-title" className="font-heading text-[26px] leading-[32px] sm:text-[32px] sm:leading-[38px] font-bold text-white">
                Pas encore d&apos;épicerie partenaire {outOfArea.areaLabel}.
              </h2>
              <p className="text-sm leading-5 text-white/85">Laissez votre e-mail : nous vous prévenons dès qu&apos;une épicerie ouvre près de chez vous.</p>
            </div>
          ) : (
            <h2 id="home-intro-title" className="max-w-[560px] font-heading text-[26px] leading-[32px] sm:text-[32px] sm:leading-[38px] font-bold text-white">
              <span className="underline decoration-2 underline-offset-[5px]">Commandez</span> maintenant dans les épiceries exotiques de votre ville.
            </h2>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {!pending && (
            <button
              type="button"
              onClick={onOrder}
              className="flex h-8 items-center gap-2 bg-mk-butter px-4 text-[13px] leading-4 font-semibold text-mk-brown hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {outOfArea ? "Être prévenu de l'ouverture" : "Commander maintenant"}
              <Icon name="arrow-right" size={16} />
            </button>
          )}

          {!outOfArea && (
            <ol
              aria-label="Comment ça marche"
              className="flex flex-col items-start gap-1.5 border border-white/40 bg-mk-brown/60 px-[11px] py-2 text-xs leading-[17px] text-white backdrop-blur-[2px] sm:h-8 sm:flex-row sm:items-center sm:py-0"
            >
              {STEPS.map((step, index) => (
                <li key={step.icon} className="flex items-center gap-1.5">
                  {/* Stacked on phones: no arrow between the steps. */}
                  {index > 0 && <Icon name="arrow-right" size={12} className="mr-0.5 hidden opacity-80 sm:block" />}
                  <span
                    aria-hidden
                    className="flex size-4 items-center justify-center rounded-full bg-white text-[10px] leading-[15px] font-bold text-mk-brown"
                  >
                    {index + 1}
                  </span>
                  <Icon name={step.icon} size={12} />
                  {step.label(readyLabel)}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={dismiss}
        aria-label="Fermer la bannière"
        className="absolute top-[11px] right-[11px] flex size-7 items-center justify-center rounded-full bg-mk-brown/60 text-white hover:bg-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Icon name="close" size={16} />
      </button>
    </section>
  );
}
