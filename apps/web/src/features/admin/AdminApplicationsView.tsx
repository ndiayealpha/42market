"use client";

import type {
  AdminApplicationDto,
  MerchantApplicationStatusDto,
  ShopReadinessDto,
} from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { FormTextareaField } from "@/src/components/molecules/FormTextareaField/FormTextareaField";
import {
  MERCHANT_SERVICE_LABELS,
  MERCHANT_SPECIALTY_LABELS,
  type MerchantService,
  type MerchantSpecialty,
} from "@/src/domain/merchant";
import { adminApi, AdminApiError } from "@/src/lib/backend/admin-api";
import { formatLongDate } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { AdminAddressChangesSection } from "./AdminAddressChangesSection";
import { AdminPage } from "./AdminShell";
import {
  AdminEmpty,
  AdminError,
  AdminSkeletonBlock,
  FilterTabs,
} from "./ui/admin-ui";

const STATUS_TABS: Array<{
  status: MerchantApplicationStatusDto;
  label: string;
}> = [
  { status: "PENDING", label: "À vérifier" },
  { status: "APPROVED", label: "Acceptées" },
  { status: "REJECTED", label: "Refusées" },
];

/** The team's checklist before putting a shop online: identity (SIRET, Kbis), address (geocoded), contact. */
export function AdminApplicationsView() {
  const [status, setStatus] = useState<MerchantApplicationStatusDto>("PENDING");
  const applications = useQuery({
    queryKey: ["admin", "applications", status],
    queryFn: async () =>
      (
        await adminApi<{ applications: AdminApplicationDto[] }>(
          `applications?status=${status}`,
        )
      ).applications,
  });

  return (
    <AdminPage
      title="Demandes d'ouverture"
      back={{ href: routes.admin.shops, label: "Épiceries" }}
    >
      <FilterTabs
        label="Statut des demandes"
        value={status}
        onChange={setStatus}
        options={STATUS_TABS.map((tab) => ({
          value: tab.status,
          label: tab.label,
        }))}
      />
      {applications.isPending && <AdminSkeletonBlock className="h-64" />}
      {applications.isError && (
        <AdminError onRetry={() => applications.refetch()}>
          Impossible de charger les demandes.
        </AdminError>
      )}
      {applications.data?.length === 0 && (
        <div className="rounded-xl border border-(--merchant-line) bg-surface">
          <AdminEmpty title="Aucune demande ici" icon="store" />
        </div>
      )}
      {applications.data?.map((application) => (
        <ApplicationCard
          key={application.id}
          application={application}
          linkToDossier
        />
      ))}
      <AdminAddressChangesSection />
    </AdminPage>
  );
}

/** Figma "Dossier KYC": one opening request, its documents and the decision. */
export function AdminApplicationDossierView({
  applicationId,
}: {
  applicationId: string;
}) {
  const application = useQuery({
    queryKey: ["admin", "applications", "detail", applicationId],
    queryFn: () =>
      adminApi<AdminApplicationDto>(
        `applications/${encodeURIComponent(applicationId)}`,
      ),
    retry: (count, error) =>
      !(error instanceof AdminApiError && error.status === 404) && count < 2,
  });
  return (
    <AdminPage
      title={
        application.data
          ? `Dossier KYC — ${application.data.shop.name}`
          : "Dossier KYC"
      }
      back={{ href: routes.admin.applications, label: "Demandes" }}
    >
      {application.isPending && <AdminSkeletonBlock className="h-96" />}
      {application.isError &&
        (application.error instanceof AdminApiError &&
        application.error.status === 404 ? (
          <div className="rounded-xl border border-(--merchant-line) bg-surface">
            <AdminEmpty title="Dossier introuvable" icon="archive">
              Cette demande n&apos;existe pas ou plus.
            </AdminEmpty>
          </div>
        ) : (
          <AdminError onRetry={() => application.refetch()}>
            Impossible de charger le dossier.
          </AdminError>
        ))}
      {application.data && <ApplicationCard application={application.data} />}
    </AdminPage>
  );
}

function ApplicationCard({
  application,
  linkToDossier = false,
}: {
  application: AdminApplicationDto;
  linkToDossier?: boolean;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [needsCoordinates, setNeedsCoordinates] = useState(false);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const approve = useMutation({
    mutationFn: (body: { latitude?: number; longitude?: number }) =>
      adminApi<AdminApplicationDto>(`applications/${application.id}/approve`, {
        method: "POST",
        body,
      }),
    onSuccess: () => {
      toast.show(
        `« ${application.shop.name} » est validée. Le gérant a été prévenu par e-mail : il ouvrira sa boutique une fois sa checklist complète.`,
        "success",
      );
      refresh();
    },
    onError: (error) => {
      if (error instanceof AdminApiError && error.code === "GEOCODING_FAILED")
        setNeedsCoordinates(true);
      toast.show(error.message, "error");
    },
  });
  const reject = useMutation({
    mutationFn: () =>
      adminApi<AdminApplicationDto>(`applications/${application.id}/reject`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: () => {
      setIsRejecting(false);
      toast.show(
        "Demande refusée. Le gérant a reçu le motif par e-mail.",
        "success",
      );
      refresh();
    },
    onError: (error) => {
      if (error instanceof AdminApiError)
        setReasonError(
          error.fieldErrors.find((fieldError) => fieldError.field === "reason")
            ?.message ?? error.message,
        );
    },
  });

  const { shop } = application;
  const address = [
    shop.street,
    [shop.postalCode, shop.city].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
  const specialties = application.specialties.map(
    (value) => MERCHANT_SPECIALTY_LABELS[value as MerchantSpecialty] ?? value,
  );
  const services = application.services.map(
    (value) => MERCHANT_SERVICE_LABELS[value as MerchantService] ?? value,
  );

  return (
    <Card
      variant="elevated"
      className="flex flex-col gap-3 rounded-xl border border-(--merchant-line) shadow-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-bold text-foreground-strong">
            {linkToDossier ? (
              <Link
                href={routes.admin.application(application.id)}
                className="hover:underline"
              >
                {shop.name}
              </Link>
            ) : (
              shop.name
            )}
          </h2>
          <p className="text-sm text-muted-foreground">{address}</p>
        </div>
        <span className="text-xs text-muted-foreground">
          Reçue le {formatLongDate(application.createdAtIso)}
        </span>
      </div>

      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Row label="Gérant" value={application.managerName} />
        <Row label="SIRET" value={application.siret} />
        <Row label="E-mail" value={application.email} />
        <Row label="Téléphone" value={application.phone} />
        <Row
          label="Références estimées"
          value={String(application.estimatedReferenceCount)}
        />
        <Row label="Spécialités" value={specialties.join(", ") || "—"} />
        {services.length > 0 && (
          <Row label="Services" value={services.join(", ")} />
        )}
      </dl>

      <p className="text-sm">
        {application.hasKbisFile ? (
          <a
            href={routes.admin.kbis(application.id)}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-foreground-strong underline underline-offset-2"
          >
            Ouvrir le Kbis ({application.kbisFileName})
          </a>
        ) : (
          <span className="text-muted-foreground">
            Kbis non transmis (demande antérieure à l&apos;envoi de fichiers) :
            « {application.kbisFileName} ». Demandez-le par e-mail.
          </span>
        )}
      </p>

      {application.status === "REJECTED" && application.rejectionReason && (
        <p className="text-sm text-danger">
          Motif du refus : {application.rejectionReason}
        </p>
      )}
      {application.status === "APPROVED" && application.readiness && (
        <ReadinessSummary
          readiness={application.readiness}
          reviewedAtIso={application.reviewedAtIso}
        />
      )}

      {application.status === "PENDING" && (
        <>
          {needsCoordinates && (
            <div className="grid gap-x-4 rounded-xl bg-catalog-chip p-3 sm:grid-cols-2">
              <p className="mb-2 text-sm text-foreground-strong sm:col-span-2">
                Adresse introuvable dans la Base Adresse Nationale. Vérifiez-la
                avec le gérant, ou indiquez la position de l&apos;épicerie (clic
                droit sur une carte → coordonnées).
              </p>
              <FormField
                label="Latitude"
                inputMode="decimal"
                placeholder="45.4397"
                value={latitude}
                onChange={(event) => setLatitude(event.target.value)}
              />
              <FormField
                label="Longitude"
                inputMode="decimal"
                placeholder="4.3872"
                value={longitude}
                onChange={(event) => setLongitude(event.target.value)}
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary-md"
              disabled={approve.isPending}
              onClick={() =>
                approve.mutate(
                  needsCoordinates && latitude && longitude
                    ? {
                        latitude: Number(latitude.replace(",", ".")),
                        longitude: Number(longitude.replace(",", ".")),
                      }
                    : {},
                )
              }
            >
              {approve.isPending
                ? "Mise en ligne…"
                : "Accepter et mettre en ligne"}
            </Button>
            <Button variant="soft" onClick={() => setIsRejecting(true)}>
              Refuser
            </Button>
          </div>
        </>
      )}

      <Dialog
        open={isRejecting}
        onClose={() => setIsRejecting(false)}
        title={`Refuser « ${shop.name} » ?`}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setReasonError(undefined);
            reject.mutate();
          }}
        >
          <FormTextareaField
            label="Motif (envoyé au gérant)"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            error={reasonError}
            rows={4}
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="soft"
              onClick={() => setIsRejecting(false)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="primary-md"
              disabled={reject.isPending || !reason.trim()}
            >
              {reject.isPending ? "Envoi…" : "Refuser la demande"}
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}

/** Approved shop: online or not, and what its checklist still misses. */
function ReadinessSummary({
  readiness,
  reviewedAtIso,
}: {
  readiness: ShopReadinessDto;
  reviewedAtIso: string | null;
}) {
  const missing = readiness.items.filter((item) => !item.done);
  const validated = reviewedAtIso
    ? `Validée le ${formatLongDate(reviewedAtIso)}`
    : "Validée";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Chip tone={readiness.isOnline ? "success" : "cream"} size="xs">
          {readiness.isOnline
            ? readiness.ordersPausedAtIso
              ? "En ligne — commandes en pause"
              : `En ligne${readiness.openedAtIso ? ` depuis le ${formatLongDate(readiness.openedAtIso)}` : ""}`
            : `${validated} — pas encore ouverte`}
        </Chip>
      </div>
      {missing.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {missing.map((item) => (
            <li
              key={item.key}
              className={item.required ? "text-danger" : "text-ink-muted"}
            >
              {item.required ? "À faire" : "Recommandé"} : {item.label} —{" "}
              {item.detail}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-muted-foreground">{label} :</dt>
      <dd className="min-w-0 break-words font-medium text-foreground-strong">
        {value}
      </dd>
    </div>
  );
}
