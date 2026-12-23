"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import {
  STORE_RECOMMENDATION_SPECIALTIES,
  STORE_RECOMMENDATION_SPECIALTY_LABELS,
  toggleSpecialty,
  toStoreRecommendationInput,
  validateStoreRecommendation,
  type StoreRecommendationFormErrors,
  type StoreRecommendationFormValues,
} from "@/src/domain/store-recommendation";
import { useSubmitStoreRecommendation } from "@/src/hooks/useSubmitStoreRecommendation";
import { routes } from "@/src/lib/routing/routes";
import { StoreRecommendationSubmitError } from "@/src/services/store-recommendation.repository";

export interface StoreRecommendationFormProps {
  /** Real neighborhoods/communes already covered — suggestions only, the field stays free text. */
  areaSuggestions: string[];
  /** The signed-in visitor's address, or "". */
  initialEmail: string;
}

const INPUT_CLASS =
  "h-11 w-full border border-mk-line bg-white px-3 text-sm text-mk-brown placeholder:text-mk-muted/80 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-mk-brown aria-[invalid=true]:border-mk-red";

function Field({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-mk-brown">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs font-semibold text-mk-red">
          {error}
        </p>
      )}
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-heading text-xl font-bold text-mk-brown sm:text-2xl">{children}</h2>;
}

/**
 * `honeypot`: same anti-spam trick as `ContactForm` — a hidden field real
 * visitors never fill; a submission with it filled "succeeds" silently.
 */
export function StoreRecommendationForm({ areaSuggestions, initialEmail }: StoreRecommendationFormProps) {
  const uid = useId();
  const [values, setValues] = useState<StoreRecommendationFormValues>({
    shopName: "",
    area: "",
    address: "",
    specialties: [],
    reason: "",
    shopContact: "",
    email: initialEmail,
    notifyWhenJoined: Boolean(initialEmail),
  });
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState<StoreRecommendationFormErrors>({});
  const [submittedAsSpam, setSubmittedAsSpam] = useState(false);
  const submit = useSubmitStoreRecommendation();

  const id = (name: string) => `${uid}-${name}`;
  const set = <K extends keyof StoreRecommendationFormValues>(key: K, value: StoreRecommendationFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));
  const errorProps = (name: keyof StoreRecommendationFormErrors) =>
    errors[name] ? { "aria-invalid": true, "aria-describedby": `${id(name)}-error` } : {};

  function handleSubmit() {
    if (honeypot) {
      setSubmittedAsSpam(true);
      return;
    }
    const nextErrors = validateStoreRecommendation(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      document.getElementById(id(Object.keys(nextErrors)[0]))?.focus();
      return;
    }
    submit.mutate(toStoreRecommendationInput(values));
  }

  if (submit.isSuccess || submittedAsSpam) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 border border-mk-line/70 bg-white px-6 py-12 text-center">
        <Icon name="check-circle" size={32} className="text-mk-forest" />
        <p className="font-heading text-xl font-bold text-mk-brown">Merci pour votre recommandation !</p>
        <p className="max-w-md text-sm leading-6 text-mk-muted">
          {values.shopName.trim() || "L'épicerie"} a bien été transmise à notre équipe.
          {values.notifyWhenJoined && values.email.trim() ? " Nous vous écrirons dès qu'elle rejoindra 42 markets." : ""}
        </p>
        <Link href={routes.main.epiceries} className="mt-2 flex h-11 items-center bg-mk-cocoa px-5 text-sm font-bold text-white hover:bg-mk-brown">
          Voir les épiceries de la ville
        </Link>
      </div>
    );
  }

  const submitError = submit.error instanceof StoreRecommendationSubmitError ? submit.error.message : submit.error ? "Une erreur est survenue." : null;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
      className="flex flex-col gap-6 border border-mk-line/70 bg-white p-5 sm:p-6"
    >
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor={id("company")}>Votre entreprise</label>
        <input id={id("company")} type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(event) => setHoneypot(event.target.value)} />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-mk-line/70 pb-4">
        <SectionTitle>1. L&apos;épicerie à recommander</SectionTitle>
        <p className="text-xs text-mk-muted">Champs obligatoires *</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field id={id("shopName")} label="Nom de l'épicerie" required error={errors.shopName}>
          <input
            id={id("shopName")}
            className={INPUT_CLASS}
            placeholder="Ex : Épicerie Soleil d'Or"
            value={values.shopName}
            onChange={(event) => set("shopName", event.target.value)}
            maxLength={120}
            required
            {...errorProps("shopName")}
          />
        </Field>
        <Field id={id("area")} label="Quartier ou commune" required error={errors.area}>
          <input
            id={id("area")}
            className={INPUT_CLASS}
            placeholder="Ex : Bellevue, Saint-Chamond…"
            list={id("area-list")}
            value={values.area}
            onChange={(event) => set("area", event.target.value)}
            maxLength={120}
            required
            {...errorProps("area")}
          />
          <datalist id={id("area-list")}>
            {areaSuggestions.map((area) => (
              <option key={area} value={area} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field id={id("address")} label="Adresse ou rue (si vous la connaissez)" error={errors.address}>
        <input
          id={id("address")}
          className={INPUT_CLASS}
          placeholder="Ex : 18 rue Charles de Gaulle, 42000 Saint-Étienne"
          autoComplete="off"
          value={values.address}
          onChange={(event) => set("address", event.target.value)}
          maxLength={200}
          {...errorProps("address")}
        />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="contents">
          <SectionTitle>2. Spécialités &amp; terroirs proposés</SectionTitle>
        </legend>
        <p className="-mt-1 border-b border-mk-line/70 pb-3 text-xs text-mk-muted">Sélectionnez un ou plusieurs univers présents en boutique.</p>
        <div className="flex flex-wrap gap-2">
          {STORE_RECOMMENDATION_SPECIALTIES.map((specialty) => {
            const selected = values.specialties.includes(specialty);
            return (
              <button
                key={specialty}
                type="button"
                aria-pressed={selected}
                onClick={() => set("specialties", toggleSpecialty(values.specialties, specialty))}
                className={`flex h-9 items-center gap-1.5 border px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown ${
                  selected ? "border-mk-cocoa bg-mk-cocoa text-white" : "border-mk-line bg-mk-page text-mk-brown hover:border-mk-cocoa"
                }`}
              >
                {selected && <Icon name="check-circle" size={12} />}
                {STORE_RECOMMENDATION_SPECIALTY_LABELS[specialty]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <SectionTitle>3. Ce que vous appréciez &amp; suivi</SectionTitle>
      <Field id={id("reason")} label="Pourquoi recommandez-vous cette épicerie ? (produits phares, accueil…)" error={errors.reason}>
        <textarea
          id={id("reason")}
          rows={4}
          className={`${INPUT_CLASS} h-auto py-2.5 leading-6`}
          placeholder="Ex : Attiéké frais tous les vendredis, épices introuvables ailleurs et accueil très chaleureux."
          value={values.reason}
          onChange={(event) => set("reason", event.target.value)}
          maxLength={2000}
          {...errorProps("reason")}
        />
      </Field>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field id={id("shopContact")} label="Téléphone ou page Instagram du magasin" error={errors.shopContact}>
          <input
            id={id("shopContact")}
            className={INPUT_CLASS}
            placeholder="Ex : 04 77 … ou @epicerie_soleil"
            autoComplete="off"
            value={values.shopContact}
            onChange={(event) => set("shopContact", event.target.value)}
            maxLength={120}
            {...errorProps("shopContact")}
          />
        </Field>
        <Field id={id("email")} label="Votre email (pour être prévenu)" error={errors.email}>
          <input
            id={id("email")}
            type="email"
            autoComplete="email"
            className={INPUT_CLASS}
            placeholder="vous@exemple.fr"
            value={values.email}
            onChange={(event) => set("email", event.target.value)}
            maxLength={254}
            {...errorProps("email")}
          />
        </Field>
      </div>
      <label className="flex cursor-pointer items-start gap-3 border border-mk-line/70 bg-mk-page px-4 py-3 text-xs leading-5 text-mk-brown">
        <input
          type="checkbox"
          checked={values.notifyWhenJoined}
          onChange={(event) => set("notifyWhenJoined", event.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-mk-cocoa"
        />
        M&apos;avertir par email dès que cette boutique rejoint 42 markets en Click &amp; Collect.
      </label>

      {submitError && (
        <p role="alert" className="border border-mk-red/40 bg-mk-red-soft px-4 py-3 text-sm font-semibold text-mk-red-ink">
          {submitError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={routes.main.epiceries}
          className="flex h-11 items-center justify-center border border-mk-line px-5 text-sm font-bold text-mk-brown hover:bg-mk-page"
        >
          Annuler
        </Link>
        <button
          type="submit"
          disabled={submit.isPending}
          className="flex h-11 items-center justify-center gap-2 bg-mk-cocoa px-6 text-sm font-bold text-white hover:bg-mk-brown focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-brown disabled:opacity-60"
        >
          <Icon name="arrow-right" size={14} />
          {submit.isPending ? "Envoi en cours…" : "Envoyer ma recommandation"}
        </button>
      </div>
    </form>
  );
}
