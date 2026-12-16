"use client";

import { isValidSiret } from "@42markets/contracts";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Checkbox } from "@/src/components/atoms/Checkbox/Checkbox";
import { FileUpload } from "@/src/components/atoms/FileUpload/FileUpload";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import {
  communeErrors,
  hasMerchantApplicationErrors,
  MERCHANT_SERVICE_LABELS,
  MERCHANT_SPECIALTY_LABELS,
  normalizeSiret,
  SIRET_KEY_ERROR,
  siretRegistryError,
  validateMerchantApplication,
  type CommuneOption,
  type MerchantApplicationErrors,
  type MerchantService,
  type MerchantSpecialty,
} from "@/src/domain/merchant";
import { useSession } from "@/src/features/auth";
import { CommuneFields } from "@/src/features/merchant/CommuneFields";
import { MY_SHOPS_QUERY_KEY } from "@/src/features/merchant-space/useMyShops";
import { communesByPostalCodeQuery, siretCheckQuery, useCommunesByPostalCode, useSiretCheck } from "@/src/hooks/useMerchantApplicationChecks";
import { useSubmitMerchantApplication } from "@/src/hooks/useSubmitMerchantApplication";
import { buildLoginUrl, routes } from "@/src/lib/routing/routes";
import { MerchantApplicationError, SessionExpiredError } from "@/src/services/merchant.repository";

const KBIS_ACCEPT = "application/pdf,image/jpeg,image/png";
const KBIS_MAX_SIZE_BYTES = 10 * 1024 * 1024;

// F7 (2026-11-17 UAT): the pricing section (and its plan picker) is gone — every application now submits the one remaining "decouverte" plan rather than a UI-selected one.
const DEFAULT_PLAN = "decouverte" as const;

function toggleInSet<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

/**
 * The shop is created on the signed-in account (its creator becomes OWNER,
 * see apps/api ShopsService.apply) — so the form needs a session; a visitor
 * is invited to log in or sign up first and comes straight back here.
 */
export function MerchantApplicationForm() {
  const session = useSession();
  if (session.status === "loading") return null;
  if (!session.user) return <SignInFirst />;
  return <ApplicationForm defaultManagerName={session.user.name} defaultEmail={session.user.email} />;
}

function SignInFirst() {
  const callbackUrl = `${routes.main.merchantOnboarding}#formulaire`;
  return (
    <div id="formulaire" className="scroll-mt-24 flex flex-col items-center gap-3 rounded-2xl bg-surface px-6 py-10 text-center shadow-card">
      <Icon name="store" size={32} className="text-foreground-strong" decorative />
      <p className="text-lg font-bold text-foreground-strong">Ouvrez votre boutique avec votre compte 42 Markets</p>
      <p className="max-w-md text-sm text-ink-muted">
        Votre épicerie est rattachée à votre compte : un seul identifiant pour vos achats et pour gérer votre boutique.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={buildLoginUrl(callbackUrl)} className="rounded-full bg-foreground px-5 py-2 text-sm font-semibold text-white">
          Se connecter
        </Link>
        <Link href={routes.auth.createAccount} className="rounded-full border border-border px-5 py-2 text-sm font-semibold text-foreground-strong">
          Créer un compte
        </Link>
      </div>
    </div>
  );
}

function ApplicationForm({ defaultManagerName, defaultEmail }: { defaultManagerName: string; defaultEmail: string }) {
  const queryClient = useQueryClient();
  const [managerName, setManagerName] = useState(defaultManagerName);
  const [storeName, setStoreName] = useState("");
  const [siret, setSiret] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [specialties, setSpecialties] = useState<Set<MerchantSpecialty>>(new Set());
  const [services, setServices] = useState<Set<MerchantService>>(new Set());
  const [estimatedReferenceCount, setEstimatedReferenceCount] = useState("");
  const [kbisFile, setKbisFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<MerchantApplicationErrors>({});
  const submitApplication = useSubmitMerchantApplication();

  const siretDigits = normalizeSiret(siret);
  const siretCheck = useSiretCheck(siretDigits);
  const postalCommunes = useCommunesByPostalCode(postalCode);
  // The latest postal code (set by every handler below), for lookups that resolve after the applicant typed on.
  const postalCodeRef = useRef(postalCode);

  function clearError(field: keyof MerchantApplicationErrors) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function changeSiret(value: string) {
    setSiret(value);
    clearError("siret");
    const digits = normalizeSiret(value);
    if (!isValidSiret(digits)) return;
    // A Sirene match with a public address pre-fills an empty postal code (which in turn fills the town).
    void queryClient.fetchQuery(siretCheckQuery(digits)).then((check) => {
      if (check.status !== "active" || !check.postalCode || postalCodeRef.current) return;
      changePostalCode(check.postalCode);
    }, () => {});
  }

  function changePostalCode(value: string) {
    setPostalCode(value);
    postalCodeRef.current = value;
    clearError("postalCode");
    clearError("city");
    if (!/^\d{5}$/.test(value)) return;
    // One commune for this code: it is the town, unless one was already typed.
    void queryClient.fetchQuery(communesByPostalCodeQuery(value)).then((lookup) => {
      if (postalCodeRef.current !== value || lookup.communes.length !== 1) return;
      setCity((current) => (current.trim() ? current : lookup.communes[0].name));
    });
  }

  function pickCommune(option: CommuneOption) {
    setCity(option.city);
    setPostalCode(option.postalCode);
    postalCodeRef.current = option.postalCode;
    clearError("city");
    clearError("postalCode");
  }

  const siretLiveError = isValidSiret(siretDigits) ? siretRegistryError(siretCheck.data) : siretDigits.length === 14 ? SIRET_KEY_ERROR : undefined;
  const sessionExpired = siretCheck.error instanceof SessionExpiredError;
  const siretHint = sessionExpired ? (
    <Link href={buildLoginUrl(`${routes.main.merchantOnboarding}#formulaire`)} className="font-semibold text-danger underline">
      Session expirée : reconnectez-vous pour vérifier le SIRET.
    </Link>
  ) : (
    siretFeedback(siretDigits, siretCheck.isFetching, siretCheck.data)
  );
  const sirenePostalCode = siretCheck.data?.status === "active" ? siretCheck.data.postalCode : null;
  const postalCodeHint =
    sirenePostalCode && /^\d{5}$/.test(postalCode) && postalCode !== sirenePostalCode && siretCheck.data?.status === "active"
      ? `Sirene indique ${sirenePostalCode} ${siretCheck.data.city ?? ""} pour ce SIRET.`
      : undefined;

  function handleSubmit() {
    const input = {
      managerName,
      storeName,
      siret: siretDigits,
      address,
      city,
      postalCode,
      phone,
      email,
      specialties: Array.from(specialties),
      services: Array.from(services),
      estimatedReferenceCount: Number(estimatedReferenceCount) || 0,
      plan: DEFAULT_PLAN,
      kbisFileName: kbisFile?.name ?? "",
    };
    const nextErrors: MerchantApplicationErrors = {
      ...validateMerchantApplication(input),
      ...communeErrors({ city, postalCode }, postalCommunes.data),
    };
    nextErrors.siret ??= siretRegistryError(siretCheck.data);
    setErrors(nextErrors);
    if (hasMerchantApplicationErrors(nextErrors) || !kbisFile) return;

    submitApplication.mutate({ input, kbisFile }, {
      // The new shop now shows up in "Espace épicier" (account menu, profile).
      onSuccess: () => queryClient.invalidateQueries({ queryKey: MY_SHOPS_QUERY_KEY }),
      // Server-side checks the client can't do itself (e.g. a SIRET already registered) land on their own field.
      onError: (error) => {
        if (error instanceof MerchantApplicationError) setErrors(error.fieldErrors);
      },
    });
  }

  if (submitApplication.isSuccess) {
    return (
      <div id="formulaire" className="scroll-mt-24 flex flex-col items-center gap-3 rounded-2xl bg-surface px-6 py-10 text-center shadow-card">
        <Icon name="check-circle" size={32} className="text-success" decorative />
        <p className="text-lg font-bold text-foreground-strong">Demande d&apos;adhésion transmise !</p>
        <p className="max-w-sm text-sm text-ink-muted">
          Merci {managerName || ""}. {storeName || "Votre épicerie"} est créée sur votre compte : notre équipe vérifie votre Kbis
          et l&apos;active sous 24h. Vous pouvez déjà préparer votre catalogue.
        </p>
        <Link href={routes.commercant.root} className="mt-2 rounded-full bg-foreground px-5 py-2 text-sm font-semibold text-white">
          Accéder à mon espace épicier
        </Link>
      </div>
    );
  }

  return (
    <form
      id="formulaire"
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
      noValidate
      className="scroll-mt-24 flex flex-col gap-6 rounded-2xl bg-surface p-6 shadow-card sm:p-8"
    >
      <div>
        <p className="text-[13px] font-bold uppercase text-ink-muted">Demande d&apos;adhésion commerçant</p>
        <h2 className="mt-1 font-heading text-xl font-extrabold text-foreground-strong sm:text-2xl">Ouvrir ma boutique 42 Markets</h2>
        <p className="mt-1 text-sm text-ink-muted">Remplissez ce formulaire court pour être contacté sous 24h par votre responsable de secteur dédié.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField label="Nom & Prénom du gérant" placeholder="Ex: Amadou Diallo" value={managerName} onChange={(e) => setManagerName(e.target.value)} error={errors.managerName} />
        <FormField label="Nom de l'épicerie / Enseigne" placeholder="Ex: Loirivoire Marché Exotique" value={storeName} onChange={(e) => setStoreName(e.target.value)} error={errors.storeName} />
        <FormField
          label="Numéro SIRET (14 chiffres)"
          placeholder="Ex: 89412345600010"
          inputMode="numeric"
          autoComplete="off"
          value={siret}
          onChange={(e) => changeSiret(e.target.value)}
          error={errors.siret ?? siretLiveError}
          hint={siretHint}
        />
        <FormField label="Adresse complète du magasin" placeholder="Ex: 14 rue du Général Leclerc" value={address} onChange={(e) => setAddress(e.target.value)} error={errors.address} />
        <CommuneFields
          city={city}
          postalCode={postalCode}
          onCityChange={(value) => {
            setCity(value);
            clearError("city");
          }}
          onPostalCodeChange={changePostalCode}
          onPick={pickCommune}
          postalCommunes={postalCommunes.data}
          errors={{ city: errors.city, postalCode: errors.postalCode }}
          postalCodeHint={postalCodeHint}
        />
        <FormField label="Téléphone (WhatsApp / SMS)" type="tel" placeholder="06 12 34 56 78" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} />
        <FormField label="Email professionnel" type="email" placeholder="contact@mon-epicerie.fr" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-foreground">Spécialités de votre étal</legend>
          {Object.entries(MERCHANT_SPECIALTY_LABELS).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm text-foreground-strong">
              <Checkbox checked={specialties.has(value as MerchantSpecialty)} onChange={() => setSpecialties((current) => toggleInSet(current, value as MerchantSpecialty))} />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-foreground">Services annexes au comptoir</legend>
          {Object.entries(MERCHANT_SERVICE_LABELS).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm text-foreground-strong">
              <Checkbox checked={services.has(value as MerchantService)} onChange={() => setServices((current) => toggleInSet(current, value as MerchantService))} />
              {label}
            </label>
          ))}
        </fieldset>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          label="Nombre estimé de références en rayon"
          placeholder="Ex: 300 (Magasin de proximité complet)"
          inputMode="numeric"
          value={estimatedReferenceCount}
          onChange={(e) => setEstimatedReferenceCount(e.target.value)}
        />
        <FileUpload
          label="Extrait Kbis ou attestation INSEE (< 3 mois)"
          accept={KBIS_ACCEPT}
          hint="PDF, JPEG, PNG (moins de 10 Mo)"
          maxSizeBytes={KBIS_MAX_SIZE_BYTES}
          file={kbisFile}
          onChange={setKbisFile}
          error={errors.kbisFileName}
        />
      </div>

      <div className="flex flex-col items-center gap-3 border-t border-catalog-line pt-5">
        <Button variant="primary-lg" type="submit" disabled={submitApplication.isPending} className="w-full sm:w-auto">
          {submitApplication.isPending ? "Envoi…" : "Transmettre ma demande d'adhésion complète"}
        </Button>
        <p className="text-center text-xs text-ink-muted">Conforme RGPD &amp; contrôle DGCCRF garantis. Vos données d&apos;entreprise restent protégées.</p>
        {submitApplication.isError && (
          <p role="alert" className="text-sm text-danger">
            {submitApplication.error instanceof MerchantApplicationError
              ? submitApplication.error.message
              : "Une erreur est survenue. Réessayez dans un instant."}
          </p>
        )}
      </div>
    </form>
  );
}

/** The SIRET field's message slot while there is no error: checking, found, or "can't check now". */
function siretFeedback(siret: string, checking: boolean, check: ReturnType<typeof useSiretCheck>["data"]): ReactNode {
  if (!isValidSiret(siret)) return undefined;
  if (checking && !check) return "Vérification au répertoire Sirene…";
  if (check?.status === "active") {
    const place = [check.postalCode, check.city].filter(Boolean).join(" ");
    return <span className="text-success">✓ Établissement actif : {check.name}{place ? ` · ${place}` : ""}</span>;
  }
  if (check?.status === "unavailable") return "Répertoire Sirene injoignable : nous vérifierons via votre Kbis.";
  return undefined;
}
