"use client";

import NextLink from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { TextLink } from "@/src/components/atoms/Link/Link";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { AuthLayout } from "@/src/components/templates/AuthLayout/AuthLayout";
import { routes } from "@/src/lib/routing/routes";

import { AuthHeroPanel } from "../AuthHeroPanel/AuthHeroPanel";
import { useCreatedAccount } from "../../store/onboarding.store";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** apps/api allows 3 resends a minute per IP — one every 60 s never hits it. */
export const RESEND_COOLDOWN_SECONDS = 60;
/** Matches EMAIL_VERIFICATION_TTL_MS (apps/api auth.service.ts) and the e-mail's own copy. */
const LINK_VALIDITY = "1 heure";

/** Webmail shortcut for the most common providers (none for the others). */
export function webmailFor(email: string): { label: string; href: string } | null {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (domain === "gmail.com" || domain === "googlemail.com") return { label: "Ouvrir Gmail", href: "https://mail.google.com/mail/u/0/#inbox" };
  if (/^(outlook|hotmail|live|msn)\.[a-z.]+$/.test(domain)) return { label: "Ouvrir Outlook", href: "https://outlook.live.com/mail/0/" };
  if (/^yahoo\.[a-z.]+$/.test(domain)) return { label: "Ouvrir Yahoo Mail", href: "https://mail.yahoo.com/" };
  if (domain === "orange.fr" || domain === "wanadoo.fr") return { label: "Ouvrir Mail Orange", href: "https://mail.orange.fr/" };
  if (domain === "free.fr") return { label: "Ouvrir Zimbra Free", href: "https://zimbra.free.fr/" };
  if (domain === "laposte.net") return { label: "Ouvrir La Poste Mail", href: "https://www.laposte.net/accueil" };
  if (domain === "sfr.fr") return { label: "Ouvrir SFR Mail", href: "https://webmail.sfr.fr/" };
  if (domain === "icloud.com" || domain === "me.com") return { label: "Ouvrir iCloud Mail", href: "https://www.icloud.com/mail" };
  return null;
}

const PRIMARY_CTA =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-base font-bold text-white shadow-card transition-colors hover:bg-catalog-cta-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong motion-reduce:transition-none";
const SECONDARY_CTA =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-auth-input-tint px-4 text-base font-semibold text-foreground transition-colors hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground-strong disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none";

/**
 * Right after "Créer mon compte": the account exists but stays locked until
 * the link e-mailed to the user is opened. Says where the e-mail went, what
 * to do, and lets them resend it. Also works when opened directly (after a
 * refresh, the address isn't known anymore: the resend form asks for it).
 */
export function CheckEmailPage() {
  // Memory-only store (never persisted): null on the server and on a fresh
  // load alike, so there's no hydration mismatch to guard against.
  const created = useCreatedAccount();
  const knownEmail = created?.email ?? null;
  const alreadyVerified = created?.emailVerified === true;

  return (
    <AuthLayout
      scrollBehavior="sticky"
      hero={
        <AuthHeroPanel
          variant="signup"
          className="h-full"
          title="Bienvenue sur 42 Markets."
          tagline="Encore une étape et vous pourrez commander chez les épiceries de votre quartier."
          imageSrc="/signup-visual.png"
          imageAlt="Une commerçante choisissant des mangues fraîches dans son épicerie"
        />
      }
    >
      {alreadyVerified ? <AccountReady /> : <CheckInbox knownEmail={knownEmail} />}
    </AuthLayout>
  );
}

function AccountReady() {
  return (
    <section aria-labelledby="account-ready-title" className="flex flex-col gap-6">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-auth-input-tint">
        <Icon name="check-circle" size={28} decorative className="text-foreground" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 id="account-ready-title" className="text-[clamp(24px,3.4vh,30px)] font-bold leading-tight tracking-[-0.02em] text-auth-ink">
          Votre compte est créé
        </h1>
        <p className="text-base leading-6 text-auth-ink-muted">Connectez-vous pour commencer vos courses.</p>
      </div>
      <NextLink href={routes.auth.login} className={PRIMARY_CTA}>
        Se connecter
      </NextLink>
    </section>
  );
}

function CheckInbox({ knownEmail }: { knownEmail: string | null }) {
  // The e-mail has just been sent: no "resend" straight away.
  const [cooldown, setCooldown] = useState(knownEmail ? RESEND_COOLDOWN_SECONDS : 0);
  const [status, setStatus] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [typedEmail, setTypedEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function resend() {
    const email = knownEmail ?? typedEmail.trim();
    setEmailError(null);
    if (!EMAIL_PATTERN.test(email)) {
      setEmailError("Adresse e-mail invalide.");
      return;
    }
    if (sending || cooldown > 0) return;
    setSending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (response.status === 429) {
        setStatus({ tone: "error", text: "Trop de demandes. Patientez une minute avant de réessayer." });
      } else if (!response.ok) {
        setStatus({ tone: "error", text: "L'envoi a échoué. Réessayez dans un instant." });
      } else {
        setStatus({
          tone: "success",
          text: knownEmail ? "Un nouvel e-mail vient d'être envoyé. Seul le dernier lien reçu est valable." : "Si un compte en attente d'activation existe pour cette adresse, un nouvel e-mail vient d'être envoyé.",
        });
      }
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setStatus({ tone: "error", text: "Impossible de contacter le serveur. Vérifiez votre connexion." });
    } finally {
      setSending(false);
    }
  }

  const webmail = knownEmail ? webmailFor(knownEmail) : null;
  const resendLabel = sending ? "Envoi…" : cooldown > 0 ? `Renvoyer l'e-mail (${cooldown} s)` : "Renvoyer l'e-mail";

  return (
    <section aria-labelledby="check-email-title" className="flex flex-col gap-6">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-auth-input-tint">
        <Icon name="mail" size={28} decorative className="text-foreground" />
      </span>

      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-auth-ink-muted">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-foreground" />
          Dernière étape
        </p>
        <h1 id="check-email-title" className="text-[clamp(24px,3.4vh,30px)] font-bold leading-tight tracking-[-0.02em] text-auth-ink">
          {/* Non-breaking hyphen: never "e-" / "mail" across two lines. */}
          Vérifiez votre adresse e‑mail
        </h1>
      </div>

      {/* The key fact, announced by screen readers as soon as the page opens. */}
      <div role="status" className="flex gap-3 rounded-2xl border border-success/40 bg-success/10 p-4">
        <Icon name="check-circle" size={22} decorative className="mt-0.5 shrink-0 text-success" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-base font-semibold leading-6 text-auth-ink">
            {knownEmail ? (
              <>
                Un e-mail a été envoyé à <span className="break-words">{knownEmail}</span>
              </>
            ) : (
              <>Un e-mail a été envoyé à votre adresse</>
            )}
          </p>
          <p className="text-sm leading-6 text-auth-ink-muted">
            Ouvrez-le et cliquez sur le lien pour vérifier votre adresse e-mail. Votre compte sera activé et vous pourrez vous connecter.
          </p>
        </div>
      </div>

      <ol className="flex flex-col gap-3 rounded-2xl border border-auth-input-border bg-white p-5">
        {[
          <>
            Ouvrez l&apos;e-mail <span className="font-semibold text-auth-ink">« Confirmez votre adresse e-mail — 42 Markets »</span>.
          </>,
          <>
            Cliquez sur <span className="font-semibold text-auth-ink">« Vérifier mon adresse e-mail »</span>. Le lien est valable {LINK_VALIDITY}.
          </>,
          <>Revenez ici et connectez-vous avec votre e-mail et votre mot de passe.</>,
        ].map((step, index) => (
          <li key={index} className="flex gap-3 text-sm leading-6 text-auth-ink-muted">
            <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-white">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-3">
        {webmail && (
          <a href={webmail.href} target="_blank" rel="noopener noreferrer" className={PRIMARY_CTA}>
            {webmail.label}
            <Icon name="arrow-right" size={18} decorative />
          </a>
        )}
        <NextLink href={routes.auth.login} className={webmail ? SECONDARY_CTA : PRIMARY_CTA}>
          J&apos;ai activé mon compte, me connecter
        </NextLink>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-auth-input-tint p-5">
        <h2 className="text-sm font-semibold text-auth-ink">Vous ne trouvez pas l&apos;e-mail ?</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-auth-ink-muted">
          <li>Regardez dans les courriers indésirables (spam) et l&apos;onglet « Promotions ».</li>
          <li>L&apos;e-mail peut mettre quelques minutes à arriver.</li>
        </ul>

        <form
          className="flex flex-col gap-3"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void resend();
          }}
        >
          {!knownEmail && (
            <FormField
              label="Votre adresse e-mail"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="exemple@domaine.fr"
              icon={<Icon name="mail" decorative />}
              value={typedEmail}
              onChange={(event) => setTypedEmail(event.target.value)}
              error={emailError ?? undefined}
              required
            />
          )}
          <button type="submit" className={`${SECONDARY_CTA} bg-white`} disabled={sending || cooldown > 0}>
            <Icon name="refresh" size={18} decorative />
            {resendLabel}
          </button>
        </form>

        <p aria-live="polite" className={`text-sm ${status?.tone === "error" ? "text-danger" : "text-auth-ink"}`}>
          {status?.text}
        </p>
      </div>

      <p className="text-center text-sm text-auth-ink-muted">
        {knownEmail ? "Ce n'est pas la bonne adresse ? " : "Pas encore de compte ? "}
        <TextLink href={routes.auth.createAccount}>{knownEmail ? "Créer le compte avec une autre adresse" : "Créer un compte"}</TextLink>
      </p>
    </section>
  );
}
