"use client";

import type { PersonalInfoDto } from "@42markets/contracts";
import { useState, useTransition } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { useToast } from "@/src/providers/toast-provider";

import { updatePersonalInfoAction } from "./account.actions";

export interface PersonalInfoFormProps {
  initial: PersonalInfoDto;
}

/** Name, phone and newsletter — the e-mail is shown, not editable (changing it would need a new verification). */
export function PersonalInfoForm({ initial }: PersonalInfoFormProps) {
  const [values, setValues] = useState({
    firstName: initial.firstName,
    lastName: initial.lastName,
    phone: initial.phone ?? "",
    newsletterOptIn: initial.newsletterOptIn,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  function update<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: "" }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await updatePersonalInfoAction(values);
      if ("error" in result) {
        setFieldErrors(result.fieldErrors);
        toast.show(result.error, "error");
        return;
      }
      setValues({ ...result.data, phone: result.data.phone ?? "" });
      toast.show("Informations enregistrées.", "success");
    });
  }

  return (
    <Card variant="elevated">
      <form className="flex flex-col gap-2" onSubmit={submit} noValidate>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <FormField label="Prénom" value={values.firstName} onChange={(event) => update("firstName", event.target.value)} error={fieldErrors.firstName} autoComplete="given-name" required />
          <FormField label="Nom" value={values.lastName} onChange={(event) => update("lastName", event.target.value)} error={fieldErrors.lastName} autoComplete="family-name" required />
        </div>
        <FormField label="E-mail" value={initial.email} readOnly disabled aria-describedby="email-hint" />
        <p id="email-hint" className="-mt-4 mb-2 text-xs text-muted-foreground">
          Pour changer d&apos;adresse e-mail, écrivez-nous depuis la page Contact.
        </p>
        <FormField
          label="Téléphone (facultatif)"
          type="tel"
          inputMode="tel"
          placeholder="06 12 34 56 78"
          value={values.phone}
          onChange={(event) => update("phone", event.target.value)}
          error={fieldErrors.phone}
          autoComplete="tel"
        />
        <label className="mb-4 flex items-start gap-3 text-sm text-foreground">
          <Checkbox checked={values.newsletterOptIn} onChange={(event) => update("newsletterOptIn", event.target.checked)} />
          <span>Recevoir la newsletter des terroirs (nouveaux arrivages, recettes).</span>
        </label>
        <Button type="submit" variant="primary-lg" disabled={isPending}>
          {isPending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </form>
    </Card>
  );
}
