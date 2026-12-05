"use client";

import { useState, useTransition } from "react";

import { TextLink } from "@/src/components/atoms/Link/Link";
import { PasswordField } from "@/src/components/molecules/PasswordField/PasswordField";
import { routes } from "@/src/lib/routing/routes";
import { Button } from "@/src/stories/Button";

import { PASSWORD_RULES } from "../../schemas/password.rules";

const PASSWORD_REQUIREMENTS_MESSAGE = "8 caractères min., avec une majuscule, un chiffre et un caractère spécial.";

export interface ResetPasswordFormProps {
  /** `null` when the page was opened without a `?token=` — see the page component. */
  token: string | null;
  /** Passed down from the page (a Server Component) — see ForgotPasswordForm's own comment on why. */
  action: (token: string, password: string) => Promise<{ error?: string }>;
}

export function ResetPasswordForm({ token, action }: ResetPasswordFormProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(token ? null : "Lien de réinitialisation invalide.");
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  function submit() {
    if (isPending || !token) return;
    setError(null);

    if (!PASSWORD_RULES.every((rule) => rule.test(password))) {
      setError(PASSWORD_REQUIREMENTS_MESSAGE);
      return;
    }

    startTransition(async () => {
      const result = await action(token, password);
      if (result.error) setError(result.error);
      else setDone(true);
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-auth-input-border bg-white p-8 shadow-sm">
        <h1 className="text-lg font-semibold text-foreground">Réinitialiser le mot de passe</h1>

        {done ? (
          <>
            <p className="mt-2 text-sm text-auth-ink-muted">
              Votre mot de passe a été réinitialisé. Vous pouvez maintenant vous connecter.
            </p>
            <TextLink href={routes.auth.login} className="mt-6 inline-block">
              Se connecter
            </TextLink>
          </>
        ) : (
          <form
            className="mt-6 flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
            noValidate
          >
            <PasswordField
              label="Nouveau mot de passe"
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={error ?? undefined}
              required
              disabled={!token}
            />
            <Button
              primary
              fullWidth
              disabled={isPending || !token}
              label={isPending ? "Enregistrement…" : "Réinitialiser"}
              onClick={submit}
            />
          </form>
        )}
      </div>
    </div>
  );
}
