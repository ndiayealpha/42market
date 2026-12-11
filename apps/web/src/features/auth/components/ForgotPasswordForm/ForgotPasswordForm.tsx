"use client";

import { useState, useTransition } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { TextLink } from "@/src/components/atoms/Link/Link";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { routes } from "@/src/lib/routing/routes";
import { Button } from "@/src/stories/Button";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ForgotPasswordFormProps {
  /**
   * Passed down from the page (a Server Component) rather than imported
   * here directly — this file is a Client Component, and a direct import of
   * a "use server" action alongside this feature's other `next/headers`-only
   * exports breaks the Next.js build (see auth-client.ts's own version of
   * this same constraint, used for login/logout the same way).
   */
  action: (email: string) => Promise<{ message: string }>;
}

export function ForgotPasswordForm({ action }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    if (isPending) return;
    setError(null);
    if (!email || !EMAIL_PATTERN.test(email)) {
      setError("Adresse e-mail invalide.");
      return;
    }
    startTransition(async () => {
      const result = await action(email);
      setMessage(result.message);
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-auth-input-border bg-white p-8 shadow-sm">
        <h1 className="text-lg font-semibold text-foreground">Mot de passe oublié</h1>
        <p className="mt-2 text-sm text-auth-ink-muted">
          Indiquez votre adresse e-mail, nous vous enverrons un lien de réinitialisation.
        </p>

        {message ? (
          <p className="mt-6 text-sm text-foreground">{message}</p>
        ) : (
          <form
            className="mt-6 flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
            noValidate
          >
            <FormField
              label="Adresse e-mail"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="exemple@domaine.fr"
              icon={<Icon name="mail" decorative />}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={error ?? undefined}
              required
            />
            <Button
              primary
              fullWidth
              disabled={isPending}
              label={isPending ? "Envoi…" : "Envoyer le lien"}
              onClick={submit}
            />
          </form>
        )}

        <TextLink href={routes.auth.login} className="mt-6 inline-block">
          Retour à la connexion
        </TextLink>
      </div>
    </div>
  );
}
