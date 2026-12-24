"use client";

import type {
  AdminAddressChangeDto,
  ShopAddressChangeStatusDto,
} from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { FormTextareaField } from "@/src/components/molecules/FormTextareaField/FormTextareaField";
import { formatFullAddress } from "@/src/domain/merchant-profile";
import { adminApi, AdminApiError } from "@/src/lib/backend/admin-api";
import { formatLongDate } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import {
  AdminEmpty,
  AdminError,
  AdminSkeletonBlock,
  FilterTabs,
} from "./ui/admin-ui";

const STATUS_TABS: Array<{
  status: ShopAddressChangeStatusDto;
  label: string;
}> = [
  { status: "PENDING", label: "À valider" },
  { status: "APPROVED", label: "Validés" },
  { status: "REJECTED", label: "Refusés" },
];

/**
 * A live shop moving to another postal code: same-postal-code edits apply on
 * their own (re-geocoded), a move to another area waits here. Approving
 * moves the shop on the map (geocoded, or coordinates given by the team).
 */
export function AdminAddressChangesSection() {
  const [status, setStatus] = useState<ShopAddressChangeStatusDto>("PENDING");
  const requests = useQuery({
    queryKey: ["admin", "address-changes", status],
    queryFn: async () =>
      (
        await adminApi<{ requests: AdminAddressChangeDto[] }>(
          `address-changes?status=${status}`,
        )
      ).requests,
  });

  return (
    <section
      aria-labelledby="admin-address-changes"
      className="flex flex-col gap-3"
    >
      <h2
        id="admin-address-changes"
        className="font-heading text-lg font-bold text-foreground-strong"
      >
        Changements d&apos;adresse
      </h2>
      <p className="text-sm text-muted-foreground">
        Une épicerie qui change de code postal change de quartier : sa nouvelle
        adresse attend votre validation. Les changements dans le même code
        postal s&apos;appliquent seuls.
      </p>
      <FilterTabs
        label="Statut des changements d'adresse"
        value={status}
        onChange={setStatus}
        options={STATUS_TABS.map((tab) => ({
          value: tab.status,
          label: tab.label,
        }))}
      />
      {requests.isPending && <AdminSkeletonBlock className="h-32" />}
      {requests.isError && (
        <AdminError onRetry={() => requests.refetch()}>
          Impossible de charger les changements d&apos;adresse.
        </AdminError>
      )}
      {requests.data?.length === 0 && (
        <div className="rounded-xl border border-(--merchant-line) bg-surface">
          <AdminEmpty title="Aucun changement d'adresse ici" icon="location" />
        </div>
      )}
      {requests.data?.map((request) => (
        <AddressChangeCard key={request.id} request={request} />
      ))}
    </section>
  );
}

function AddressChangeCard({ request }: { request: AdminAddressChangeDto }) {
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
      adminApi<AdminAddressChangeDto>(`address-changes/${request.id}/approve`, {
        method: "POST",
        body,
      }),
    onSuccess: () => {
      toast.show(
        `Nouvelle adresse de « ${request.shop.name} » validée : l'épicerie est déplacée sur la carte et le gérant est prévenu par e-mail.`,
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
      adminApi<AdminAddressChangeDto>(`address-changes/${request.id}/reject`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: () => {
      setIsRejecting(false);
      toast.show(
        "Changement d'adresse refusé. Le gérant a reçu le motif par e-mail.",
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

  const current = formatFullAddress({
    street: request.currentAddress.street ?? "",
    postalCode: request.currentAddress.postalCode ?? "",
    city: request.currentAddress.city,
  });
  const requested = formatFullAddress({
    street: request.requestedAddress.street ?? "",
    postalCode: request.requestedAddress.postalCode,
    city: request.requestedAddress.city,
  });

  return (
    <Card
      variant="elevated"
      className="flex flex-col gap-3 rounded-xl border border-(--merchant-line) shadow-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-heading text-base font-bold text-foreground-strong">
          <a
            href={routes.main.epicerieDetail(request.shop.slug)}
            target="_blank"
            rel="noreferrer"
            className="hover:underline"
          >
            {request.shop.name}
          </a>
        </h3>
        <span className="text-xs text-muted-foreground">
          Demandé le {formatLongDate(request.createdAtIso)}
          {request.requestedByName ? ` par ${request.requestedByName}` : ""}
        </span>
      </div>
      <dl className="grid gap-1 text-sm">
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted-foreground">Adresse actuelle :</dt>
          <dd className="font-medium text-foreground-strong">
            {current || "—"}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-muted-foreground">Nouvelle adresse :</dt>
          <dd className="font-semibold text-foreground-strong">{requested}</dd>
        </div>
      </dl>

      {request.status === "REJECTED" && request.rejectionReason && (
        <p className="text-sm text-danger">
          Motif du refus : {request.rejectionReason}
        </p>
      )}
      {request.status !== "PENDING" && request.reviewedAtIso && (
        <p className="text-xs text-muted-foreground">
          {request.status === "APPROVED" ? "Validé" : "Refusé"} le{" "}
          {formatLongDate(request.reviewedAtIso)}
        </p>
      )}

      {request.status === "PENDING" && (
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
                placeholder="48.1114"
                value={latitude}
                onChange={(event) => setLatitude(event.target.value)}
              />
              <FormField
                label="Longitude"
                inputMode="decimal"
                placeholder="-1.6800"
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
                ? "Validation…"
                : "Valider la nouvelle adresse"}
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
        title={`Refuser la nouvelle adresse de « ${request.shop.name} » ?`}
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
              {reject.isPending ? "Envoi…" : "Refuser le changement"}
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
