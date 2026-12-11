"use client";

import { useState, useTransition } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { PasswordField } from "@/src/components/molecules/PasswordField/PasswordField";
import { PasswordStrengthMeter } from "@/src/components/molecules/PasswordStrengthMeter/PasswordStrengthMeter";
import { usePasswordStrength } from "@/src/features/auth/hooks/usePasswordStrength";
import { useToast } from "@/src/providers/toast-provider";

import { changePasswordAction } from "./account.actions";

const EMPTY = { currentPassword: "", newPassword: "", confirmation: "" };

/** Every other device is signed out after the change — said up front, since it surprises otherwise. */
export function ChangePasswordForm() {
  const [values, setValues] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const strength = usePasswordStrength(values.newPassword);
  const toast = useToast();

  function update(key: keyof typeof EMPTY, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: "" }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (values.newPassword !== values.confirmation) {
      setFieldErrors({ confirmation: "Les deux mots de passe ne correspondent pas." });
      return;
    }
    startTransition(async () => {
      const result = await changePasswordAction({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      if ("error" in result) {
        setFieldErrors(result.fieldErrors);
        toast.show(result.error, "error");
        return;
      }
      setValues(EMPTY);
      toast.show("Mot de passe modifié. Vos autres appareils ont été déconnectés.", "success");
    });
  }

  return (
    <Card variant="elevated">
      <h2 className="mb-1 font-heading text-base font-bold text-foreground-strong">Changer de mot de passe</h2>
      <p className="mb-4 text-sm text-muted-foreground">Au moins 8 caractères, dont une majuscule, un chiffre et un caractère spécial. Vos autres appareils seront déconnectés.</p>
      <form className="flex flex-col gap-1" onSubmit={submit} noValidate>
        <PasswordField label="Mot de passe actuel" value={values.currentPassword} onChange={(event) => update("currentPassword", event.target.value)} error={fieldErrors.currentPassword} autoComplete="current-password" />
        <PasswordField label="Nouveau mot de passe" value={values.newPassword} onChange={(event) => update("newPassword", event.target.value)} error={fieldErrors.newPassword} autoComplete="new-password" />
        {values.newPassword && <PasswordStrengthMeter score={strength.score} label={strength.label} className="-mt-2 mb-3" />}
        <PasswordField label="Confirmez le nouveau mot de passe" value={values.confirmation} onChange={(event) => update("confirmation", event.target.value)} error={fieldErrors.confirmation} autoComplete="new-password" />
        <Button type="submit" variant="primary-lg" disabled={isPending || !values.currentPassword || !values.newPassword || !values.confirmation}>
          {isPending ? "Modification…" : "Modifier le mot de passe"}
        </Button>
      </form>
    </Card>
  );
}
