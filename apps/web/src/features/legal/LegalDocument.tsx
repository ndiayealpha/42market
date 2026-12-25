import type { ReactNode } from "react";

import { Breadcrumb } from "@/src/components/atoms/Breadcrumb/Breadcrumb";
import { legalValue } from "@/src/config/legal-entity";
import { routes } from "@/src/lib/routing/routes";

/**
 * Building blocks of the legal pages (Figma "Parcours utilisateur", legal
 * documents): a reading column, articles separated by thin rules, bold
 * lead-ins, quoted contact blocks, small notes. The texts themselves live in
 * each page's content file, as the team wrote them.
 */
export function LegalDocument({ title, children, width = "default" }: { title: string; children: ReactNode; width?: "default" | "wide" }) {
  return (
    <div id="haut-de-page" className={`mx-auto flex flex-col px-4 pt-6 pb-16 sm:px-6 ${width === "wide" ? "max-w-[1080px]" : "max-w-[1040px]"}`}>
      <Breadcrumb items={[{ label: "Accueil", href: routes.main.home }, { label: title }]} />
      <div className="mt-6 flex flex-col">{children}</div>
    </div>
  );
}

export function LegalTitle({ children }: { children: ReactNode }) {
  return <h1 className="font-heading text-[30px] leading-tight font-bold text-foreground-strong sm:text-[40px]">{children}</h1>;
}

export function LegalLead({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">{children}</p>;
}

/** Small capitals line above a title ("VERSION 1.0 MVP (2026) • …"). */
export function LegalMeta({ children }: { children: ReactNode }) {
  return <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{children}</div>;
}

export function LegalRule() {
  return <hr className="my-8 border-border" />;
}

/**
 * One article: its heading and body. `id` makes it linkable; `reference` is the
 * law-article badge the mockups put at the right of the title ("Art. 6-III-1 LCEN").
 */
export function LegalSection({
  id,
  eyebrow,
  title,
  reference,
  children,
  size = "md",
}: {
  id?: string;
  eyebrow?: string;
  title: ReactNode;
  reference?: string;
  children: ReactNode;
  size?: "md" | "lg";
}) {
  const heading = (
    <h2 className={`font-heading font-bold text-foreground-strong ${size === "lg" ? "text-2xl sm:text-[32px] sm:leading-tight" : "text-xl sm:text-2xl"}`}>{title}</h2>
  );
  return (
    <section id={id} className="mt-10 flex scroll-mt-24 flex-col gap-3 first:mt-0 [hr+&]:mt-0">
      {eyebrow && <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">{eyebrow}</p>}
      {reference ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3">
          {heading}
          <span className="rounded-full bg-mk-blush px-3 py-1 text-[11px] font-semibold tracking-wide whitespace-nowrap text-foreground-strong">{reference}</span>
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}

export function LegalSubheading({ children }: { children: ReactNode }) {
  return <h3 className="mt-2 text-base font-bold text-foreground-strong">{children}</h3>;
}

export function LegalP({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`text-[15px] leading-relaxed text-foreground ${className}`}>{children}</p>;
}

/** "**Label :** text" items, slightly indented, as the mockups list them. */
export function LegalTerms({ items, indent = true }: { items: Array<{ label?: ReactNode; text: ReactNode }>; indent?: boolean }) {
  return (
    <div className={`flex flex-col gap-2.5 ${indent ? "sm:pl-4" : ""}`}>
      {items.map((item, index) => (
        <p key={index} className="text-[15px] leading-relaxed text-foreground">
          {item.label && <strong className="font-semibold text-foreground-strong">{item.label} : </strong>}
          {item.text}
        </p>
      ))}
    </div>
  );
}

export function LegalBullets({ items }: { items: Array<{ label: ReactNode; text: ReactNode }> }) {
  return (
    <ul className="flex list-disc flex-col gap-2.5 pl-6">
      {items.map((item, index) => (
        <li key={index} className="text-[15px] leading-relaxed text-foreground">
          <strong className="font-semibold text-foreground-strong">{item.label} : </strong>
          {item.text}
        </li>
      ))}
    </ul>
  );
}

/** Left-ruled block: a contact point, a quoted rule. */
export function LegalQuote({ children }: { children: ReactNode }) {
  return <div className="border-l-2 border-foreground-strong pl-4 text-[15px] leading-relaxed text-foreground">{children}</div>;
}

export function LegalBox({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-mk-blush p-5 text-[15px] leading-relaxed text-foreground">{children}</div>;
}

export function LegalNote({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;
}

export function LegalLink({ href, children }: { href: string; children: ReactNode }) {
  const external = /^https?:|^mailto:/.test(href);
  return (
    <a href={href} className="font-semibold text-foreground-strong underline underline-offset-2" {...(external && !href.startsWith("mailto:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}

/** Rounded badge of a document's header row ("OBLIGATOIRE LCEN ART. 6", "Version 1.0"…). */
export function LegalPill({ children, tone = "soft" }: { children: ReactNode; tone?: "dark" | "soft" | "green" }) {
  const tones = {
    dark: "bg-foreground-strong text-white",
    soft: "bg-mk-blush text-foreground-strong",
    green: "bg-success-subtle text-catalog-success",
  } as const;
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

/** The visible marker of a legal field the team has not provided yet (see src/config/legal-entity.ts). */
export function LegalToComplete({ label = "À compléter" }: { label?: string }) {
  return (
    <span
      data-legal-missing
      className="ml-1 inline-block rounded bg-catalog-badge-cream px-2 py-0.5 align-middle text-[11px] font-bold tracking-wide whitespace-nowrap text-foreground-strong uppercase ring-1 ring-warning/50"
    >
      {label}
    </span>
  );
}

/** A configured text value, or the « À compléter » tag when it is not known. */
export function LegalText({ value }: { value: string | null | undefined }) {
  const text = legalValue(value);
  return text ? <>{text}</> : <LegalToComplete />;
}

/** A configured e-mail address as a mailto link, or the « À compléter » tag. */
export function LegalEmail({ value }: { value: string | null | undefined }) {
  const email = legalValue(value);
  return email ? <LegalLink href={`mailto:${email}`}>{email}</LegalLink> : <LegalToComplete />;
}

/** Label / value rows under a left rule — the identity block of the mentions légales. */
export function LegalFields({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="flex flex-col gap-3 border-l-2 border-border pl-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
          <dt className="shrink-0 text-[15px] font-semibold text-foreground-strong">{item.label} :</dt>
          <dd className="text-[15px] leading-relaxed text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Two-column cards (hosting provider, DPO / authority) that stack on mobile. */
export function LegalColumns({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 sm:grid-cols-2">{children}</div>;
}

/** "Sommaire": anchors to the articles of a long document. */
export function LegalToc({ items }: { items: Array<{ id: string; label: string }> }) {
  return (
    <nav aria-label="Sommaire" className="rounded-2xl border border-border p-5 print:hidden">
      <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Sommaire</p>
      <ol className="mt-3 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} className="text-foreground-strong underline-offset-2 hover:underline">
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Revision line shared by every legal page's header ("Version 1.0 • Dernière mise à jour : …"). */
export function LegalRevision({ version, updatedAt }: { version: string; updatedAt: string }) {
  return (
    <>
      <LegalPill>Version {version}</LegalPill>
      <span aria-hidden>•</span>
      <span>Dernière mise à jour : {updatedAt}</span>
    </>
  );
}
