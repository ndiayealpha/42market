"use client";

import { type MerchantPayoutsResponse, STRIPE_DASHBOARD_URL, type StripeAccountStatusDto, type StripeCapabilityStatus, type StripeRequirementDto } from "@42markets/contracts";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { MerchantHeaderPill, MerchantPageHeader } from "@/src/features/merchant-dashboard/MerchantPageHeader";
import { useMerchantPayouts } from "@/src/hooks/useMerchantPayouts";
import { useToast } from "@/src/providers/toast-provider";
import { merchantPayoutsRepository } from "@/src/services/merchant-payouts.repository";

/** Same surfaces as the other back-office cards (MerchantProfileTemplate). */
const CARD = "border border-(--merchant-line) bg-surface p-5 sm:p-6";
const CARD_TITLE = "font-heading text-xl font-semibold text-(--merchant-ink)";
const PRIMARY_BUTTON =
  "flex h-[42px] items-center justify-center gap-2 bg-foreground px-4 text-sm font-semibold text-white transition-colors hover:bg-catalog-cta-hover disabled:opacity-60";
const SOFT_BUTTON =
  "flex h-[42px] items-center justify-center gap-2 border border-catalog-line-strong bg-[#faf2f1] px-4 text-sm font-semibold text-(--merchant-ink) transition-colors hover:bg-catalog-chip disabled:opacity-50";

const STATUS_COPY: Record<StripeAccountStatusDto, { pill: string; tone: "success" | "danger" | "neutral"; title: string; text: string; cta: string | null }> = {
  NOT_CONNECTED: {
    pill: "Non connecté",
    tone: "neutral",
    title: "Activez le paiement par carte",
    text: "Vos clients paient leur commande en ligne et l'argent arrive sur votre compte bancaire, via votre propre compte Stripe. Stripe vous demande quelques informations sur votre commerce et son représentant légal : elles sont saisies chez Stripe, jamais chez 42 Markets.",
    cta: "Connecter mon compte Stripe",
  },
  ONBOARDING_REQUIRED: {
    pill: "Inscription à terminer",
    tone: "neutral",
    title: "Votre inscription Stripe n'est pas terminée",
    text: "Reprenez-la là où vous l'avez laissée : le paiement par carte sera proposé à vos clients dès que Stripe aura validé votre compte.",
    cta: "Reprendre l'inscription Stripe",
  },
  PENDING: {
    pill: "Vérification en cours",
    tone: "neutral",
    title: "Stripe vérifie vos informations",
    text: "Rien à faire pour l'instant. La vérification prend en général quelques minutes, parfois quelques jours. Le paiement par carte sera activé automatiquement.",
    cta: "Compléter mon compte Stripe",
  },
  RESTRICTED: {
    pill: "Action requise",
    tone: "danger",
    title: "Stripe a besoin d'informations",
    text: "Tant qu'elles ne sont pas fournies, le paiement par carte n'est pas proposé à vos clients (ou vos virements sont suspendus).",
    cta: "Compléter la vérification Stripe",
  },
  ENABLED: {
    pill: "Compte activé",
    tone: "success",
    title: "Le paiement par carte est actif",
    text: "Vos clients peuvent payer par carte. Les ventes arrivent sur votre compte Stripe puis sont virées sur votre compte bancaire.",
    cta: null,
  },
  DISABLED: {
    pill: "Compte désactivé",
    tone: "danger",
    title: "Stripe a désactivé ce compte",
    text: "Le paiement par carte n'est plus proposé. Connectez-vous à votre tableau de bord Stripe pour en connaître la raison ou contacter Stripe.",
    cta: null,
  },
};

const CAPABILITY_COPY: Record<StripeCapabilityStatus, { label: string; className: string }> = {
  active: { label: "Actif", className: "bg-catalog-success/15 text-catalog-success" },
  pending: { label: "En attente", className: "bg-catalog-chip text-ink-muted" },
  inactive: { label: "Suspendu", className: "bg-catalog-danger/10 text-catalog-danger" },
  unrequested: { label: "Non demandé", className: "bg-catalog-chip text-ink-muted" },
};

export interface MerchantPayoutsViewProps {
  /** Back from Stripe's onboarding: the status is re-read from Stripe (never assumed done). */
  returnedFromStripe?: boolean;
  /** The refresh route couldn't get a new onboarding link. */
  linkError?: boolean;
}

/** "Paiements": the shop's Stripe account — status, capabilities, what Stripe still needs, onboarding. */
export function MerchantPayoutsView({ returnedFromStripe = false, linkError = false }: MerchantPayoutsViewProps) {
  const { payouts, isLoading, isError, refetch, sync } = useMerchantPayouts();
  const toast = useToast();
  const [isRedirecting, setIsRedirecting] = useState(false);

  // Once per visit back from Stripe: ask apps/api to re-read the account.
  const syncedOnReturn = useRef(false);
  useEffect(() => {
    if (!returnedFromStripe || syncedOnReturn.current) return;
    syncedOnReturn.current = true;
    sync.mutate();
  }, [returnedFromStripe, sync]);

  const linkErrorShown = useRef(false);
  useEffect(() => {
    if (!linkError || linkErrorShown.current) return;
    linkErrorShown.current = true;
    toast.show("Le lien Stripe a expiré et n'a pas pu être renouvelé : réessayez.", "error");
  }, [linkError, toast]);

  async function goToOnboarding() {
    setIsRedirecting(true);
    try {
      window.location.assign(await merchantPayoutsRepository.onboardingUrl());
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "Stripe ne répond pas pour le moment.", "error");
      setIsRedirecting(false);
    }
  }

  function refreshStatus() {
    sync.mutate(undefined, {
      onSuccess: () => toast.show("Statut actualisé auprès de Stripe.", "success"),
      onError: (error) => toast.show(error instanceof Error ? error.message : "Stripe ne répond pas pour le moment.", "error"),
    });
  }

  return (
    <Container className="flex flex-col gap-6 py-6 pb-24 md:mx-auto md:max-w-3xl md:pb-6 xl:py-8">
      <MerchantPageHeader title="Paiements" backHref={null} />
      <AsyncSection
        isLoading={isLoading}
        isError={isError}
        onRetry={refetch}
        skeleton={
          <div className="flex flex-col gap-6">
            <Skeleton width="100%" height={220} />
            <Skeleton width="100%" height={160} />
          </div>
        }
      >
        {payouts &&
          (payouts.cardPaymentEnabled ? (
            <PayoutsContent
              payouts={payouts}
              isSyncing={sync.isPending}
              isRedirecting={isRedirecting}
              onOnboarding={() => void goToOnboarding()}
              onRefresh={refreshStatus}
            />
          ) : (
            <section className={CARD}>
              <h2 className={CARD_TITLE}>Paiement par carte</h2>
              <p className="mt-3 text-sm text-catalog-text-secondary">Le paiement par carte n&apos;est pas encore activé sur 42 Markets : vos clients règlent sur place.</p>
            </section>
          ))}
      </AsyncSection>
    </Container>
  );
}

interface PayoutsContentProps {
  payouts: MerchantPayoutsResponse;
  isSyncing: boolean;
  isRedirecting: boolean;
  onOnboarding: () => void;
  onRefresh: () => void;
}

function PayoutsContent({ payouts, isSyncing, isRedirecting, onOnboarding, onRefresh }: PayoutsContentProps) {
  const copy = STATUS_COPY[payouts.status];
  const connected = payouts.status !== "NOT_CONNECTED";
  const { pastDue, currentlyDue, pendingVerification, eventuallyDue } = payouts.requirements;
  const labelsOf = (entries: StripeRequirementDto[]) => new Set(entries.map((entry) => entry.label));
  const pastDueLabels = labelsOf(pastDue);
  const dueNow = currentlyDue.filter((entry) => !pastDueLabels.has(entry.label));
  const dueSoonLabels = labelsOf([...pastDue, ...currentlyDue]);
  const dueLater = eventuallyDue.filter((entry) => !dueSoonLabels.has(entry.label));
  const syncedAt = payouts.syncedAt ? new Date(payouts.syncedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : null;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="payouts-status" className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="payouts-status" className={CARD_TITLE}>
            {copy.title}
          </h2>
          <MerchantHeaderPill label={copy.pill} tone={copy.tone} />
        </div>
        <p className="mt-3 text-sm text-catalog-text-secondary">{copy.text}</p>
        {payouts.disabledReason && <p className="mt-2 text-sm font-semibold text-catalog-danger">{payouts.disabledReason}</p>}
        <p className="mt-3 text-xs text-catalog-text-secondary">
          Commission 42 Markets : {payouts.commissionPercent.toLocaleString("fr-FR")} % par commande payée par carte. Les frais de paiement Stripe sont prélevés par
          Stripe sur vos ventes.
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {copy.cta &&
            (payouts.canManage ? (
              <button type="button" className={PRIMARY_BUTTON} disabled={isRedirecting} onClick={onOnboarding}>
                <Icon name="credit-card" size={16} decorative />
                {isRedirecting ? "Redirection vers Stripe…" : copy.cta}
              </button>
            ) : (
              <p className="text-xs text-catalog-text-secondary">Seul le propriétaire de l&apos;épicerie peut compléter le compte Stripe.</p>
            ))}
          {connected && (
            <button type="button" className={SOFT_BUTTON} disabled={isSyncing} onClick={onRefresh}>
              <Icon name="refresh" size={16} decorative />
              {isSyncing ? "Actualisation…" : "Actualiser le statut"}
            </button>
          )}
          {connected && payouts.canManage && (payouts.status === "ENABLED" || payouts.status === "DISABLED") && (
            <a href={STRIPE_DASHBOARD_URL} target="_blank" rel="noopener noreferrer" className={SOFT_BUTTON}>
              Ouvrir mon tableau de bord Stripe
            </a>
          )}
        </div>
        {syncedAt && <p className="mt-3 text-xs text-catalog-text-secondary">Dernière vérification auprès de Stripe : {syncedAt}</p>}
      </section>

      {payouts.capabilities && (
        <section aria-labelledby="payouts-capabilities" className={CARD}>
          <h2 id="payouts-capabilities" className={CARD_TITLE}>
            Fonctionnalités
          </h2>
          <ul className="mt-4 divide-y divide-(--merchant-line-soft)">
            <CapabilityRow label="Paiements par carte" status={payouts.capabilities.cardPayments} />
            <CapabilityRow label="Transferts" status={payouts.capabilities.transfers} />
            <CapabilityRow label="Virements vers votre banque" status={payouts.capabilities.payouts ? "active" : "inactive"} />
          </ul>
        </section>
      )}

      {(pastDue.length > 0 || dueNow.length > 0 || pendingVerification.length > 0 || dueLater.length > 0) && (
        <section aria-labelledby="payouts-requirements" className={CARD}>
          <h2 id="payouts-requirements" className={CARD_TITLE}>
            Informations demandées par Stripe
          </h2>
          <p className="mt-2 text-xs text-catalog-text-secondary">Elles se renseignent sur Stripe, via le bouton ci-dessus.</p>
          <RequirementList title="En retard — paiements suspendus" entries={pastDue} tone="danger" />
          <RequirementList title="À fournir" entries={dueNow} tone="danger" />
          <RequirementList title="En cours de vérification par Stripe" entries={pendingVerification} tone="neutral" />
          <RequirementList title="À prévoir plus tard" entries={dueLater} tone="neutral" />
        </section>
      )}
    </div>
  );
}

function CapabilityRow({ label, status }: { label: string; status: StripeCapabilityStatus }) {
  const copy = CAPABILITY_COPY[status];
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-sm text-(--merchant-ink)">{label}</span>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${copy.className}`}>{copy.label}</span>
    </li>
  );
}

function RequirementList({ title, entries, tone }: { title: string; entries: StripeRequirementDto[]; tone: "danger" | "neutral" }) {
  if (entries.length === 0) return null;
  return (
    <div className="mt-4">
      <h3 className={`text-sm font-semibold ${tone === "danger" ? "text-catalog-danger" : "text-(--merchant-ink)"}`}>{title}</h3>
      <ul className="mt-2 flex flex-col gap-1.5">
        {entries.map((entry) => (
          <li key={entry.key} className="flex items-start gap-2 text-sm text-catalog-text-secondary">
            <span aria-hidden className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${tone === "danger" ? "bg-catalog-danger" : "bg-ink-muted"}`} />
            {entry.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
