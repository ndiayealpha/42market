"use client";

import { type AdminPlatformDto, PLATFORM_RULE_BOUNDS, type PlatformRules, platformRulesSchema } from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useState } from "react";

import { formatDuration, formatNumber } from "@/src/lib/format";
import { adminApi, AdminApiError } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { formatDateTime, formatShortDate } from "./admin-labels";
import { AdminPage } from "./AdminShell";
import { AdminZonesSection } from "./AdminZonesSection";
import { AdminCard, AdminCardHeader, AdminEmpty, AdminError, AdminPill, AdminSkeletonBlock, AdminTable, adminButtonClass, ConfirmDialog, Initials, Td, Th } from "./ui/admin-ui";

/**
 * Figma "Paramètres": the order rules are edited here (`platform_settings`,
 * new orders only); services, cities and the team are shown as they are —
 * services depend on the server's secrets, cities and admins on real data; the launch zones are edited below.
 */
export function AdminSettingsView() {
  const platform = useQuery({ queryKey: ["admin", "platform"], queryFn: () => adminApi<AdminPlatformDto>("platform") });
  const data = platform.data;

  return (
    <AdminPage title="Paramètres de la plateforme">
      <p className="-mt-2 text-sm text-ink-muted">
        Les règles des commandes se modifient ici et s&apos;appliquent aux nouvelles commandes. Les services dépendent de la configuration du serveur (clés Stripe, Google, notifications) :
        leur activation passe par un déploiement.
      </p>
      {platform.isError && <AdminError onRetry={() => platform.refetch()}>Impossible de charger les paramètres.</AdminError>}
      {platform.isPending && (
        <div className="grid gap-6 xl:grid-cols-2">
          <AdminSkeletonBlock className="h-72" />
          <AdminSkeletonBlock className="h-72" />
        </div>
      )}
      {data && (
        <>
          <SiteAccessCard platform={data} />

          <div className="grid items-start gap-6 xl:grid-cols-2">
            <RulesForm key={JSON.stringify(data.rules)} platform={data} />

            <AdminCard aria-labelledby="services-title">
              <AdminCardHeader id="services-title" title="Services" />
              <dl className="divide-y divide-(--merchant-line-soft)">
                <ServiceRow label="Vérification de l'e-mail à l'inscription" enabled={data.services.emailVerificationRequired} />
                <ServiceRow label="Paiement par carte (Stripe)" enabled={data.services.cardPayments} />
                <ServiceRow label="Notifications push" enabled={data.services.webPush} />
                <ServiceRow label="Connexion avec Google" enabled={data.services.googleSignIn} />
              </dl>
            </AdminCard>
          </div>

          <AdminZonesSection />

          <AdminCard aria-labelledby="zones-title">
            <AdminCardHeader
              id="zones-title"
              title="Villes"
              subtitle={
                <>
                  Villes avec au moins une épicerie ou une inscription confirmée sur la{" "}
                  <a href={routes.admin.waitlist} className="underline underline-offset-2">
                    liste d&apos;attente
                  </a>
                  .
                </>
              }
            />
            {data.zones.length === 0 ? (
              <AdminEmpty title="Aucune ville pour l'instant" icon="location" />
            ) : (
              <AdminTable caption="Villes" minWidth={560}>
                <thead>
                  <tr>
                    <Th>Ville</Th>
                    <Th align="right">Épiceries en ligne</Th>
                    <Th align="right">En attente KYC</Th>
                    <Th align="right">Liste d&apos;attente</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.zones.map((zone) => (
                    <tr key={zone.city} className="border-t border-(--merchant-line-soft)">
                      <Td className="font-semibold text-(--merchant-ink)">{zone.city}</Td>
                      <Td align="right" className="tabular-nums">
                        {zone.listedShops}
                      </Td>
                      <Td align="right" className="tabular-nums">
                        {zone.pendingShops}
                      </Td>
                      <Td align="right" className="tabular-nums">
                        {zone.waitlistEntries}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </AdminCard>

          <AdminCard aria-labelledby="admins-title">
            <AdminCardHeader
              id="admins-title"
              title="Équipe d'administration"
              subtitle="Comptes avec le rôle administrateur. Pour nommer ou retirer un administrateur, ouvrez sa fiche dans Clients."
              action={
                <Link href={`${routes.admin.customers}?filtre=admins`} className={adminButtonClass("outline", "sm")}>
                  Gérer
                </Link>
              }
            />
            <ul className="divide-y divide-(--merchant-line-soft)">
              {data.admins.map((admin) => (
                <li key={admin.id} className="flex flex-wrap items-center gap-3 px-6 py-4">
                  <Initials name={admin.name} />
                  <div className="min-w-0 flex-1">
                    <Link href={`${routes.admin.customers}?client=${encodeURIComponent(admin.id)}`} className="font-semibold text-(--merchant-ink) hover:underline">
                      {admin.name}
                    </Link>
                    <p className="break-all text-xs text-ink-muted">{admin.email}</p>
                  </div>
                  <span className="text-xs text-ink-muted">Depuis le {formatShortDate(admin.createdAtIso)}</span>
                </li>
              ))}
            </ul>
          </AdminCard>
        </>
      )}
    </AdminPage>
  );
}

function ServiceRow({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 px-6 py-4">
      <dt className="font-medium text-(--merchant-ink)">{label}</dt>
      <dd>
        <AdminPill tone={enabled ? "success" : "neutral"} dot>
          {enabled ? "Activé" : "Désactivé"}
        </AdminPill>
      </dd>
    </div>
  );
}

type RuleKey = keyof PlatformRules;

const RULE_FIELDS: Array<{ key: RuleKey; label: string; hint: string; unit: string; step: number }> = [
  { key: "commissionPercent", label: "Commission plateforme", hint: "Prélevée sur chaque paiement par carte encaissé. Le taux est figé sur la commande au moment où elle est passée.", unit: "%", step: 0.01 },
  { key: "acceptanceMinutes", label: "Délai d'acceptation", hint: "Temps d'ouverture laissé à l'épicerie pour accepter une commande avant son annulation automatique.", unit: "min", step: 1 },
  { key: "acceptanceReminderMinutes", label: "Rappel avant la fin du délai", hint: "Seconde alerte (push + e-mail) à l'épicerie, ce temps avant l'annulation.", unit: "min", step: 1 },
  { key: "pickupLeadMinutes", label: "Délai minimum avant retrait", hint: "Le premier créneau proposé commence au plus tôt ce temps après la commande.", unit: "min", step: 5 },
  { key: "slotDurationMinutes", label: "Durée d'un créneau de retrait", hint: "Longueur de chaque créneau proposé au client.", unit: "min", step: 5 },
  { key: "expressReadyMinutes", label: "Préparation express", hint: "Commande express prête en ce temps, proposée tant que l'épicerie reste ouverte au moins aussi longtemps.", unit: "min", step: 5 },
  { key: "maxDaysAhead", label: "Réservation à l'avance", hint: "Jusqu'à combien de jours à l'avance un créneau peut être réservé.", unit: "jours", step: 1 },
];

const toText = (rules: PlatformRules) => Object.fromEntries(RULE_FIELDS.map(({ key }) => [key, String(rules[key]).replace(".", ",")])) as Record<RuleKey, string>;
const formatRule = (key: RuleKey, value: number) => (key === "commissionPercent" ? `${formatNumber(value)} %` : key === "maxDaysAhead" ? `${value} jour${value > 1 ? "s" : ""}` : formatDuration(value));

/** "Accès restreint": while on, only signed-in admins reach the site; everyone else gets the sign-in gate. */
function SiteAccessCard({ platform }: { platform: AdminPlatformDto }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const { restricted, updatedAtIso, updatedBy } = platform.access;

  const save = useMutation({
    mutationFn: (next: boolean) => adminApi<AdminPlatformDto>("platform/access", { method: "PUT", body: { restricted: next } }),
    onSuccess: (saved, next) => {
      setConfirming(false);
      queryClient.setQueryData(["admin", "platform"], saved);
      toast.show(next ? "Accès restreint activé : seuls les administrateurs connectés accèdent au site." : "Le site est de nouveau ouvert à tous.", "success");
    },
    onError: (error) => toast.show(error.message, "error"),
  });

  return (
    <AdminCard aria-labelledby="access-title" className={restricted ? "border-[#ffdad6]" : undefined}>
      <AdminCardHeader
        id="access-title"
        title="Accès au site"
        subtitle={
          updatedAtIso
            ? `Dernier changement le ${formatDateTime(updatedAtIso)}${updatedBy ? ` par ${updatedBy}` : ""}.`
            : "Le site est ouvert à tous tant que l’accès restreint n’est pas activé."
        }
        action={
          <AdminPill tone={restricted ? "danger" : "success"} dot>
            {restricted ? "Accès restreint" : "Ouvert à tous"}
          </AdminPill>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <p className="max-w-2xl text-sm text-ink-muted">
          {restricted
            ? "Seuls les administrateurs connectés voient le site. Les autres visiteurs, clients et épiciers compris, arrivent sur une page qui leur demande de se connecter avec un compte administrateur."
            : "En activant l’accès restreint, tout le site (boutique, espace client, espace épicier) n’est plus visible que par les administrateurs connectés. Les autres visiteurs voient une page de connexion."}
        </p>
        <button type="button" onClick={() => setConfirming(true)} className={adminButtonClass(restricted ? "dark" : "danger-outline", "md")}>
          {restricted ? "Rouvrir le site à tous" : "Activer l’accès restreint"}
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        title={restricted ? "Rouvrir le site à tous ?" : "Activer l’accès restreint ?"}
        confirmLabel={restricted ? "Rouvrir le site" : "Activer"}
        tone={restricted ? "dark" : "danger"}
        pending={save.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() => save.mutate(!restricted)}
      >
        {restricted ? (
          <p>Clients et épiciers retrouvent l’accès au site dans les secondes qui suivent.</p>
        ) : (
          <p>
            Dans les secondes qui suivent, clients et épiciers ne pourront plus utiliser le site, y compris pour suivre ou retirer une commande en cours. Vous restez connecté et
            gardez l’accès. Pensez à prévenir les épiceries si des commandes sont en cours.
          </p>
        )}
      </ConfirmDialog>
    </AdminCard>
  );
}

/** The order rules, editable: validated like apps/api does, confirmed with a summary of the changes. */
function RulesForm({ platform }: { platform: AdminPlatformDto }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const formId = useId();
  const [text, setText] = useState(() => toText(platform.rules));
  const [errors, setErrors] = useState<Partial<Record<RuleKey, string>>>({});
  const [pending, setPending] = useState<PlatformRules | null>(null);

  const save = useMutation({
    mutationFn: (rules: PlatformRules) => adminApi<AdminPlatformDto>("platform/rules", { method: "PUT", body: rules }),
    onSuccess: (saved) => {
      setPending(null);
      queryClient.setQueryData(["admin", "platform"], saved);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.show("Règles enregistrées : elles s'appliquent dès maintenant aux nouvelles commandes.", "success");
    },
    onError: (error) => {
      setPending(null);
      if (error instanceof AdminApiError && error.fieldErrors.length > 0) {
        setErrors(Object.fromEntries(error.fieldErrors.map((fieldError) => [fieldError.field, fieldError.message])) as Partial<Record<RuleKey, string>>);
      }
      toast.show(error.message, "error");
    },
  });

  const parsed = (): PlatformRules | null => {
    const values = Object.fromEntries(RULE_FIELDS.map(({ key }) => [key, text[key].trim() === "" ? Number.NaN : Number(text[key].replace(",", ".").trim())]));
    const result = platformRulesSchema.safeParse(values);
    if (result.success) {
      setErrors({});
      return result.data;
    }
    const next: Partial<Record<RuleKey, string>> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0] as RuleKey;
      next[key] ??= Number.isNaN(values[key]) ? "Indiquez une valeur." : issue.message;
    }
    setErrors(next);
    return null;
  };

  const changes = pending ? RULE_FIELDS.filter(({ key }) => pending[key] !== platform.rules[key]) : [];
  const dirty = RULE_FIELDS.some(({ key }) => text[key] !== toText(platform.rules)[key]);

  return (
    <AdminCard aria-labelledby="rules-title">
      <AdminCardHeader
        id="rules-title"
        title="Règles des commandes"
        subtitle={
          platform.rulesUpdatedAtIso
            ? `Modifiées le ${formatDateTime(platform.rulesUpdatedAtIso)}${platform.rulesUpdatedBy ? ` par ${platform.rulesUpdatedBy}` : ""}`
            : "Valeurs d'origine, jamais modifiées."
        }
      />
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const rules = parsed();
          if (rules) setPending(rules);
        }}
        className="flex flex-col"
      >
        <div className="divide-y divide-(--merchant-line-soft)">
          {RULE_FIELDS.map((field) => {
            const inputId = `${formId}-${field.key}`;
            const bounds = PLATFORM_RULE_BOUNDS[field.key];
            const error = errors[field.key];
            return (
              <div key={field.key} className="grid gap-2 px-6 py-4 sm:grid-cols-[minmax(0,1fr)_160px] sm:items-center">
                <div>
                  <label htmlFor={inputId} className="font-medium text-(--merchant-ink)">
                    {field.label}
                  </label>
                  <p id={`${inputId}-hint`} className="text-xs text-ink-muted">
                    {field.hint} ({formatNumber(bounds.min)} à {formatNumber(bounds.max)} {field.unit})
                  </p>
                  {error && (
                    <p id={`${inputId}-error`} className="mt-1 text-xs font-semibold text-[#93000a]">
                      {error}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id={inputId}
                    inputMode={field.key === "commissionPercent" ? "decimal" : "numeric"}
                    value={text[field.key]}
                    onChange={(event) => setText((current) => ({ ...current, [field.key]: event.target.value }))}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ""}`}
                    className={`h-10 w-full rounded-md border bg-[#fffbfa] px-3 text-right text-sm font-semibold tabular-nums text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong ${error ? "border-[#ba1a1a]" : "border-(--merchant-line)"}`}
                  />
                  <span className="w-10 shrink-0 text-sm text-ink-muted">{field.unit}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-(--merchant-line-soft) px-6 py-4">
          <p className="text-xs text-ink-muted">Les commandes déjà passées gardent leur délai d&apos;acceptation et leur taux de commission.</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!dirty || save.isPending}
              onClick={() => {
                setText(toText(platform.rules));
                setErrors({});
              }}
              className={adminButtonClass("outline")}
            >
              Annuler
            </button>
            <button type="submit" disabled={!dirty || save.isPending} className={adminButtonClass("dark")}>
              Enregistrer
            </button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={pending !== null}
        title="Appliquer les nouvelles règles ?"
        confirmLabel="Appliquer"
        tone="dark"
        pending={save.isPending}
        onClose={() => setPending(null)}
        onConfirm={() => pending && save.mutate(pending)}
      >
        {changes.length === 0 ? (
          <p>Aucune valeur n&apos;a changé.</p>
        ) : (
          <>
            <ul className="mb-3 flex flex-col gap-1">
              {changes.map(({ key, label }) => (
                <li key={key}>
                  <strong className="font-semibold text-foreground-strong">{label}</strong> : {formatRule(key, platform.rules[key])} → <strong className="font-semibold text-foreground-strong">{formatRule(key, pending![key])}</strong>
                </li>
              ))}
            </ul>
            <p>
              Elles s&apos;appliquent immédiatement aux nouvelles commandes, aux créneaux proposés aux clients et aux textes du site. Les commandes déjà passées ne changent pas.
            </p>
          </>
        )}
      </ConfirmDialog>
    </AdminCard>
  );
}
