"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import { useFocusTrap } from "@/src/components/molecules/Dialog/useFocusTrap";

export interface HomeWelcomeModalProps {
  /** "15–20 min": how soon an order is usually ready (platform rules). */
  readyLabel: string;
  /** Takes the visitor to the shops list once the modal is closed. */
  onDiscover: () => void;
}

/** The service's promises, all true for every order (no invented figure or code). */
function promises(readyLabel: string): Array<{ icon: IconName; title: string; detail: string; tint: string }> {
  return [
    { icon: "store", title: "Épiceries indépendantes", detail: "Les commerçants du monde de votre quartier", tint: "bg-mk-butter" },
    { icon: "clock", title: `Click & Collect ${readyLabel}`, detail: "Votre cabas prêt au comptoir, sans attente", tint: "bg-[#E3F1DC]" },
    { icon: "tag", title: "Bons plans & Recettes", detail: "Les promos de vos épiceries et les ingrédients d'une recette en 1 clic", tint: "bg-mk-red-soft" },
  ];
}

/**
 * Welcome on the home: what 42 markets is and its promises, in a closable
 * modal (×, Escape, backdrop or the CTA). Shown on every load of the home
 * (visit or refresh, product decision); closing only hides it until the next one.
 */
export function HomeWelcomeModal({ readyLabel, onDiscover }: HomeWelcomeModalProps) {
  const [open, setOpen] = useState(true);
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useFocusTrap(open, close, dialogRef);

  // No page scroll behind the modal.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="mk-rounded mk-type-native fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div aria-hidden onClick={close} className="absolute inset-0 bg-mk-brown/45 backdrop-blur-[2px]" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-welcome-title"
        className="relative grid max-h-[calc(100dvh-2rem)] w-full max-w-[700px] overflow-y-auto rounded-2xl bg-white shadow-[0_24px_60px_rgba(33,13,11,0.25)] sm:grid-cols-[290px_minmax(0,1fr)]"
      >
        {/* Photo side (from 640px): logo, Click & Collect tag and the tagline over the picture. */}
        <div className="relative hidden min-h-[440px] overflow-hidden bg-mk-brown sm:block">
          <Image src="/recipes/jollof-rice-poulet.jpg" alt="" fill sizes="290px" className="object-cover" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-mk-brown/55 via-mk-brown/10 to-mk-brown/90" />
          <div className="absolute inset-0 flex flex-col justify-between p-5 text-white">
            <Image src="/logo.svg" alt="" width={124} height={28} className="h-7 w-auto brightness-0 invert" />
            <div className="flex flex-col gap-2">
              <span className="flex w-fit items-center gap-1.5 rounded-full bg-mk-butter px-2.5 py-1 text-[11px] font-bold tracking-wide text-mk-brown uppercase">
                <Icon name="basket" size={12} decorative />
                Click & Collect
              </span>
              <p className="font-heading text-xl leading-6 font-bold">
                Le goût du terroir,
                <br />à portée de main.
              </p>
              <p className="text-xs text-white/80">Frais · Authentique · Sans attente</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="flex items-center gap-1.5 rounded-full bg-[#E3F1DC] px-2.5 py-1 text-[11px] font-bold tracking-wide text-mk-forest uppercase">
              <span aria-hidden className="size-1.5 rounded-full bg-mk-forest" />
              Bienvenue sur 42 markets
            </span>
            <button
              type="button"
              onClick={close}
              aria-label="Fermer"
              className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-mk-line bg-mk-red-soft/60 text-mk-brown hover:bg-mk-red-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
            >
              <Icon name="close" size={16} decorative />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <h2 id="home-welcome-title" className="font-heading text-2xl leading-7 font-bold text-mk-brown sm:text-[26px] sm:leading-8">
              Vos épiceries du monde, prêtes en {readyLabel}.
            </h2>
            <p className="text-sm text-mk-slate">Commandez vos produits et récupérez-les en boutique, sans attente.</p>
          </div>

          <ul className="flex flex-col gap-3">
            {promises(readyLabel).map((promise) => (
              <li key={promise.title} className="flex items-start gap-3">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-mk-brown ${promise.tint}`}>
                  <Icon name={promise.icon} size={17} decorative />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-mk-brown">{promise.title}</span>
                  <span className="block text-xs text-mk-slate">{promise.detail}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-auto flex flex-col gap-3">
            <p className="flex items-center gap-2 rounded-lg border border-dashed border-[#E9C46A] bg-mk-butter/60 px-3 py-2.5 text-sm text-mk-brown">
              <Icon name="credit-card" size={16} decorative className="shrink-0" />
              <span>
                <strong>Retrait gratuit</strong> · payez en boutique, espèces ou CB
              </span>
            </p>
            <button
              type="button"
              onClick={() => {
                close();
                onDiscover();
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-lg bg-mk-cocoa px-5 text-sm font-semibold text-white hover:bg-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown"
            >
              Découvrir les épiceries
              <Icon name="arrow-right" size={16} decorative />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
