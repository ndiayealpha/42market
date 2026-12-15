"use client";

import { useId, useState, useTransition } from "react";

import { Input } from "@/src/components/atoms/Input/Input";
import { buttonVariants } from "@/src/components/atoms/Button/button.variants";

import { restrictedLoginAction } from "./site-access.actions";

/** E-mail + password form of the "Accès restreint" gate (admins only — see `restrictedLoginAction`). */
export function RestrictedAccessForm({ callbackUrl }: { callbackUrl?: string }) {
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    if (!email || !password) {
      setError("Renseignez votre adresse e-mail et votre mot de passe.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await restrictedLoginAction(email, password, callbackUrl);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={emailId} className="text-sm font-semibold text-foreground-strong">
          Adresse e-mail
        </label>
        <Input id={emailId} name="email" type="email" autoComplete="email" required aria-describedby={error ? errorId : undefined} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={passwordId} className="text-sm font-semibold text-foreground-strong">
          Mot de passe
        </label>
        <Input id={passwordId} name="password" type="password" autoComplete="current-password" required aria-describedby={error ? errorId : undefined} />
      </div>
      {error && (
        <p id={errorId} role="alert" className="rounded-lg bg-[#fff5f5] px-3 py-2 text-sm text-[#93000a]">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={buttonVariants("primary-lg", false)}>
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
