import Image from "next/image";
import Link from "next/link";

import { SOCIAL_LINKS, SOCIAL_NETWORKS } from "@/src/config/social-links";
import { NewsletterFooterForm } from "@/src/features/newsletter/NewsletterFooterForm";
import { routes } from "@/src/lib/routing/routes";

import { FOOTER_DESKTOP_BLURB, FOOTER_DESKTOP_COLUMNS, FOOTER_DESKTOP_LEGAL_LINKS } from "./Footer.constants";

/** Figma "Nouveau Footer" (compact): brand + socials, two link columns, the newsletter, the legal notices, the copyright bar. */
export function FooterDesktop({ year }: { year: number }) {
  const socials = SOCIAL_NETWORKS.flatMap(({ network, label }) => {
    const href = SOCIAL_LINKS[network];
    return href ? [{ network, label, href }] : [];
  });

  return (
    <div className="border-t border-mk-line/60 bg-surface">
      <div className="mx-auto grid max-w-[1440px] grid-cols-12 gap-8 px-8 pt-7 pb-5">
        <div className="col-span-12 flex flex-col items-start gap-[9.3px] lg:col-span-4">
          <Link href={routes.main.home} aria-label="42 Markets, retour à l'accueil">
            <Image src="/figma/home/footer-logo.svg" alt="" width={147} height={28.346} />
          </Link>
          <p className="max-w-[384px] text-xs leading-[19.5px] text-ink-muted">{FOOTER_DESKTOP_BLURB}</p>
          {socials.length > 0 && (
            <ul aria-label="Nos réseaux sociaux" className="flex flex-wrap items-center gap-2 pt-[6.7px]">
              {socials.map((social) => (
                <li key={social.network}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="flex size-7 items-center justify-center rounded-full bg-foreground hover:bg-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong"
                  >
                    <Image src={`/figma/home/social-${social.network}.svg`} alt="" width={14} height={14} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {FOOTER_DESKTOP_COLUMNS.map((column, index) => (
          <nav key={column.title} aria-label={column.title} className={`flex flex-col gap-2 ${index === 0 ? "col-span-4 lg:col-span-2" : "col-span-4 lg:col-span-3"}`}>
            <h3 className="text-sm leading-5 font-bold tracking-[0.14px] text-foreground-strong">{column.title}</h3>
            <ul className="flex flex-col gap-1.5">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className={`text-xs leading-4 hover:underline ${link.emphasis ? "font-semibold text-foreground-strong" : "text-ink-muted hover:text-foreground-strong"}`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="col-span-4 flex flex-col gap-2 lg:col-span-3">
          <h3 className="text-sm leading-5 font-bold tracking-[0.14px] text-foreground-strong">Newsletter Bons Plans</h3>
          <NewsletterFooterForm />
        </div>
      </div>

      {/* Regulatory notices (Code de la santé publique, art. L.3342-1; mangerbouger.fr), on one row. */}
      <div className="mx-auto flex max-w-[1280px] items-start justify-center gap-2 px-4 pb-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 border border-mk-line/60 bg-surface px-[11px] py-[7px]">
          <span aria-hidden className="flex h-5 w-8 shrink-0 border border-mk-line/60 p-px">
            <span className="flex-1 bg-foreground" />
            <span className="flex-1 bg-white" />
            <span className="flex-1 bg-mk-red" />
          </span>
          <p className="text-[10px] leading-[15px] font-bold text-mk-ink">
            Vente d&apos;alcool interdite aux -18 ans<span className="font-normal text-ink-muted"> (Code de la Santé Publique, Art. L.3342-1).</span>
          </p>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3 border border-mk-line/60 bg-mk-page px-[11px] py-[9.5px]">
          <p className="text-[10px] leading-[15px] text-mk-ink">
            <span className="font-bold">Pour votre santé</span>, pratiquez une activité physique régulière.
          </p>
          <a
            href="https://www.mangerbouger.fr"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-[10px] leading-[15px] font-semibold text-foreground-strong hover:underline"
          >
            www.mangerbouger.fr
          </a>
        </div>
      </div>

      <div className="bg-foreground py-2">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4">
          <p className="text-[10px] leading-[15px] text-white">© 42 Markets {year}. Tous droits réservés — Le réseau des épiceries exotiques indépendantes · <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">IP Geolocation by DB-IP</a></p>
          <ul className="flex shrink-0 items-center gap-4">
            {FOOTER_DESKTOP_LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-[10px] leading-[15px] text-white hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
