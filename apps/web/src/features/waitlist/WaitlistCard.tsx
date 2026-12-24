"use client";

import type { WaitlistRoleDto } from "@42markets/contracts";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { SegmentedControl } from "@/src/components/atoms/SegmentedControl/SegmentedControl";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { formatSearchArea, isValidFrenchPostalCode, type UserPlace } from "@/src/domain/user-location";
import { waitlistRepository } from "@/src/services/waitlist.repository";

export interface WaitlistCardProps {
  place: UserPlace;
  radiusKm: number;
}

const ROLE_OPTIONS: Array<{ value: WaitlistRoleDto; label: string }> = [
  { value: "CUSTOMER", label: "Je veux faire mes courses" },
  { value: "MERCHANT", label: "Je tiens une épicerie" },
];

/**
 * Shown where no shop is within reach of the visitor's place: "prévenez-moi
 * quand une épicerie ouvre près de chez moi" (or "je veux ouvrir ici"), no
 * account needed. Nothing counts until the e-mailed link is confirmed.
 */
export function WaitlistCard({ place, radiusKm }: WaitlistCardProps) {
  const [email, setEmail] = useState("");
  const [postalCode, setPostalCode] = useState(place.postalCode);
  const [role, setRole] = useState<WaitlistRoleDto>("CUSTOMER");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; postalCode?: string; consent?: string }>({});

  const join = useMutation({ mutationFn: waitlistRepository.join });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const next = {
      email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Entrez une adresse e-mail valide.",
      postalCode: isValidFrenchPostalCode(postalCode) ? undefined : "Entrez un code postal à 5 chiffres.",
      consent: consent ? undefined : "Cochez la case pour être prévenu.",
    };
    setErrors(next);
    if (next.email || next.postalCode || next.consent) return;
    join.mutate({
      email: email.trim(),
      postalCode: postalCode.trim(),
      city: place.city || place.label,
      latitude: place.coordinates.latitude,
      longitude: place.coordinates.longitude,
      role,
      consent: true,
    });
  }

  return (
    <Card variant="elevated" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-bold text-foreground-strong">Pas encore d&apos;épicerie {formatSearchArea(place, radiusKm)}</h2>
        <p className="text-sm text-ink-muted">
          42 Markets ouvre ville après ville. Laissez votre e-mail : nous vous écrirons dès qu&apos;une épicerie ouvre près de chez vous. Vous tenez une épicerie ? Dites-le
          nous, c&apos;est ce qui nous fait venir.
        </p>
      </div>

      {join.isSuccess ? (
        <p role="status" className="rounded-xl bg-catalog-chip px-4 py-3 text-sm font-semibold text-foreground-strong">
          Presque fini : ouvrez l&apos;e-mail que nous venons d&apos;envoyer à {email.trim()} et confirmez votre inscription. Sans confirmation, elle n&apos;est pas prise en compte.
        </p>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
          <SegmentedControl
            ariaLabel="Vous êtes"
            value={role}
            onChange={setRole}
            options={ROLE_OPTIONS}
            className="flex-wrap"
          />
          <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <FormField label="E-mail" type="email" autoComplete="email" data-waitlist-email="" value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email} />
            <FormField label="Code postal" inputMode="numeric" value={postalCode} onChange={(event) => setPostalCode(event.target.value)} error={errors.postalCode} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="flex items-start gap-2 text-sm text-foreground-strong">
              <Checkbox checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5" />
              <span>
                J&apos;accepte de recevoir un e-mail quand 42 Markets arrive près de chez moi. Mon adresse n&apos;est jamais transmise à des tiers et je peux me
                désinscrire à tout moment.
              </span>
            </label>
            {errors.consent && <p className="text-xs text-danger">{errors.consent}</p>}
          </div>
          {join.isError && <p className="text-sm text-danger">{join.error.message}</p>}
          <Button variant="primary-md" type="submit" disabled={join.isPending} className="w-fit">
            {join.isPending ? "Envoi…" : "Me prévenir"}
          </Button>
        </form>
      )}
    </Card>
  );
}
