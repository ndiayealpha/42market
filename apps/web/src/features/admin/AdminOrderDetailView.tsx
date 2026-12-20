"use client";

import type { AdminOrderDetail } from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { formatPrice } from "@/src/lib/format";
import { isOptimizableSrc } from "@/src/lib/images/image-src";
import { adminApi, AdminApiError } from "@/src/lib/backend/admin-api";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { ACTOR_LABELS, formatDateTime, ORDER_EVENT_LABELS, ORDER_INCIDENT_LABELS, orderPill, PAYMENT_STATUS_LABELS, REFUSAL_REASON_LABELS } from "./admin-labels";
import { ADMIN_SUMMARY_KEY, AdminPage } from "./AdminShell";
import { AdminCard, AdminCardHeader, AdminEmpty, AdminError, AdminPill, AdminSkeletonBlock, adminButtonClass } from "./ui/admin-ui";

const cents = (value: number | null) => (value === null ? "—" : formatPrice(value / 100));

/**
 * Figma "Arbitrage litige", on the data the platform really has: what was
 * ordered and handed over, the packing photo, the payment trail and every
 * event — plus the shop's and customer's contacts to settle it. Refunds
 * are done in the Stripe dashboard (no refund flow in the app).
 */
export function AdminOrderDetailView({ orderId }: { orderId: string }) {
  const order = useQuery({
    queryKey: ["admin", "orders", "detail", orderId],
    queryFn: () => adminApi<AdminOrderDetail>(`orders/${encodeURIComponent(orderId)}`),
    retry: (count, error) => !(error instanceof AdminApiError && error.status === 404) && count < 2,
  });
  const data = order.data;

  return (
    <AdminPage title={data ? `Commande ${data.reference}` : "Commande"} back={{ href: routes.admin.orders, label: "Commandes" }}>
      {order.isPending && (
        <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
          <AdminSkeletonBlock className="h-96" />
          <AdminSkeletonBlock className="h-96" />
        </div>
      )}
      {order.isError &&
        (order.error instanceof AdminApiError && order.error.status === 404 ? (
          <div className="rounded-xl border border-(--merchant-line) bg-surface">
            <AdminEmpty title="Commande introuvable" icon="package" />
          </div>
        ) : (
          <AdminError onRetry={() => order.refetch()}>Impossible de charger la commande.</AdminError>
        ))}
      {data && <OrderDetailBody order={data} />}
    </AdminPage>
  );
}

function OrderDetailBody({ order }: { order: AdminOrderDetail }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const resolve = useMutation({
    mutationFn: (resolved: boolean) => adminApi<AdminOrderDetail>(`orders/${encodeURIComponent(order.id)}/incident`, { method: "PUT", body: { resolved } }),
    onSuccess: (saved, resolved) => {
      queryClient.setQueryData(["admin", "orders", "detail", order.id], saved);
      // The sidebar badge, the overview queue and the lists drop it right away.
      void queryClient.invalidateQueries({ queryKey: ADMIN_SUMMARY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"], predicate: (query) => query.queryKey[2] !== "detail" });
      toast.show(resolved ? "Incident marqué comme traité." : "Incident rouvert : il réapparaît dans les incidents à traiter.", "success");
    },
    onError: (error) => toast.show(error.message, "error"),
  });
  const resolved = order.incidentResolvedAtIso !== null;
  const pill = orderPill(order);
  const payment = PAYMENT_STATUS_LABELS[order.paymentStatus];
  const handedOver = order.orderedAmount - order.missingAmount;
  return (
    <>
      <div
        className={`flex flex-wrap items-center gap-3 rounded-xl border px-6 py-4 ${order.incident && !resolved ? "border-[#ffdad6] bg-[#fff5f5]" : "border-(--merchant-line) bg-surface"}`}
      >
        <AdminPill tone={pill.tone} dot>
          {pill.label}
        </AdminPill>
        <p className="text-sm text-ink-muted">
          Passée le {formatDateTime(order.createdAtIso)} • retrait prévu {formatDateTime(order.pickupStartIso)}
        </p>
        {order.incident && (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${resolved ? "text-(--merchant-ink)" : "text-[#93000a]"}`}>
                Incident : {ORDER_INCIDENT_LABELS[order.incident]}
                {order.refusalReason && <> — motif donné par l&apos;épicerie : {REFUSAL_REASON_LABELS[order.refusalReason]}</>}
              </p>
              {resolved && (
                <p className="text-xs text-ink-muted">
                  Traité le {formatDateTime(order.incidentResolvedAtIso!)}
                  {order.incidentResolvedBy && <> par {order.incidentResolvedBy}</>}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={resolve.isPending}
              onClick={() => resolve.mutate(!resolved)}
              className={adminButtonClass(resolved ? "outline" : "dark", "sm", "disabled:opacity-60")}
            >
              {resolve.isPending ? "Enregistrement…" : resolved ? "Rouvrir l’incident" : "Marquer comme traité"}
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-6">
          <AdminCard aria-labelledby="items-title">
            <AdminCardHeader id="items-title" title="Articles" subtitle={`${order.items.length} ligne${order.items.length > 1 ? "s" : ""}`} />
            <ul className="divide-y divide-(--merchant-line-soft)">
              {order.items.map((item, index) => (
                <li key={index} className={`flex items-center gap-4 px-6 py-3 ${item.isAvailable ? "" : "bg-[#fff5f5]"}`}>
                  <span className="w-8 shrink-0 text-sm font-semibold tabular-nums text-ink-muted">{item.quantity}×</span>
                  <div className="min-w-0 flex-1">
                    <p className={`font-medium ${item.isAvailable ? "text-(--merchant-ink)" : "text-[#93000a] line-through"}`}>{item.name}</p>
                    <p className="text-xs text-ink-muted">
                      {item.packagingLabel} • {formatPrice(item.unitPrice)} l&apos;unité
                      {!item.isAvailable && <> • indisponible, non facturé</>}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-(--merchant-ink)">{formatPrice(item.unitPrice * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="flex flex-col gap-1 border-t border-(--merchant-line-soft) px-6 py-4 text-sm">
              <SummaryRow label="Commandé">{formatPrice(order.orderedAmount)}</SummaryRow>
              {order.missingAmount > 0 && <SummaryRow label="Manquants (non facturés)">−{formatPrice(order.missingAmount)}</SummaryRow>}
              <SummaryRow label="Montant dû" strong>
                {formatPrice(handedOver)}
              </SummaryRow>
            </dl>
            {order.note && <p className="border-t border-(--merchant-line-soft) px-6 py-4 text-sm text-ink-muted">Note du client : « {order.note} »</p>}
          </AdminCard>

          <AdminCard aria-labelledby="timeline-title">
            <AdminCardHeader id="timeline-title" title="Chronologie" />
            {order.events.length === 0 ? (
              <AdminEmpty title="Aucun événement enregistré" icon="clock" />
            ) : (
              <ol className="flex flex-col gap-0 px-6 py-5">
                {order.events.map((event, index) => (
                  <li key={index} className="relative flex gap-4 pb-5 last:pb-0">
                    <span aria-hidden className="relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-(--merchant-ink)" />
                    {index < order.events.length - 1 && <span aria-hidden className="absolute left-[4.5px] top-4 h-full w-px bg-(--merchant-line)" />}
                    <div>
                      <p className="text-sm font-semibold text-(--merchant-ink)">{ORDER_EVENT_LABELS[event.type]}</p>
                      <p className="text-xs text-ink-muted">
                        {formatDateTime(event.createdAtIso)} • {ACTOR_LABELS[event.actor]}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </AdminCard>
        </div>

        <div className="flex flex-col gap-6">
          <AdminCard aria-labelledby="payment-title">
            <AdminCardHeader id="payment-title" title="Paiement" action={<AdminPill tone={payment.tone}>{payment.label}</AdminPill>} />
            <dl className="flex flex-col gap-2 px-6 py-5 text-sm">
              <SummaryRow label="Mode">{order.paymentMethod === "ONLINE" ? "Carte (Stripe)" : "Sur place, au retrait"}</SummaryRow>
              {order.paymentMethod === "ONLINE" && (
                <>
                  <SummaryRow label="Empreinte autorisée">{cents(order.authorizedAmountCents)}</SummaryRow>
                  <SummaryRow label="Encaissé">{cents(order.capturedAmountCents)}</SummaryRow>
                  <SummaryRow label="Commission plateforme">{cents(order.platformFeeCents)}</SummaryRow>
                </>
              )}
            </dl>
            {order.paymentMethod === "ONLINE" && (
              <p className="border-t border-(--merchant-line-soft) px-6 py-4 text-xs text-ink-muted">
                Un remboursement se fait depuis le tableau de bord Stripe : l&apos;application n&apos;en émet pas.
              </p>
            )}
          </AdminCard>

          <AdminCard aria-labelledby="photo-title">
            <AdminCardHeader id="photo-title" title="Photo du panier" subtitle={order.packingPhotoAtIso ? `Prise le ${formatDateTime(order.packingPhotoAtIso)}` : undefined} />
            {order.packingPhotoUrl ? (
              <a href={order.packingPhotoUrl} target="_blank" rel="noreferrer" className="block p-4">
                {isOptimizableSrc(order.packingPhotoUrl) ? (
                  // Resized copy here; the link above still opens the original.
                  <Image
                    src={order.packingPhotoUrl}
                    alt={`Panier préparé pour la commande ${order.reference}`}
                    width={1200}
                    height={900}
                    sizes="(min-width: 1024px) 720px, 100vw"
                    className="h-auto max-h-80 w-full rounded-lg object-cover"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- source next/image can't fetch
                  <img src={order.packingPhotoUrl} alt={`Panier préparé pour la commande ${order.reference}`} loading="lazy" className="max-h-80 w-full rounded-lg object-cover" />
                )}
              </a>
            ) : (
              <AdminEmpty title="Pas de photo" icon="package">
                L&apos;épicerie n&apos;a pas photographié ce panier.
              </AdminEmpty>
            )}
          </AdminCard>

          <AdminCard aria-labelledby="contacts-title">
            <AdminCardHeader id="contacts-title" title="Contacts" />
            <div className="flex flex-col divide-y divide-(--merchant-line-soft)">
              <Contact
                label="Client"
                name={
                  <Link href={`${routes.admin.customers}?client=${order.customer.id}`} className="hover:underline">
                    {order.customer.name}
                  </Link>
                }
                email={order.customer.email}
                phone={order.customer.phone}
              />
              <Contact
                label="Épicerie"
                name={
                  <Link href={`${routes.admin.shops}?q=${encodeURIComponent(order.shop.name)}`} className="hover:underline">
                    {order.shop.name} ({order.shop.city})
                  </Link>
                }
                phone={order.shop.phone}
              />
            </div>
          </AdminCard>
        </div>
      </div>
    </>
  );
}

function SummaryRow({ label, children, strong = false }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={strong ? "font-semibold text-(--merchant-ink)" : "text-ink-muted"}>{label}</dt>
      <dd className={`tabular-nums ${strong ? "font-bold text-(--merchant-ink)" : "font-medium text-(--merchant-ink)"}`}>{children}</dd>
    </div>
  );
}

function Contact({ label, name, email, phone }: { label: string; name: ReactNode; email?: string; phone: string | null }) {
  return (
    <div className="flex flex-col gap-2 px-6 py-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">{label}</p>
      <p className="font-semibold text-(--merchant-ink)">{name}</p>
      <div className="flex flex-wrap gap-2">
        {email && (
          <a href={`mailto:${email}`} className={adminButtonClass("outline", "sm")}>
            E-mail<span className="sr-only"> : {email}</span>
          </a>
        )}
        {phone ? (
          <a href={`tel:${phone.replace(/\s+/g, "")}`} className={adminButtonClass("outline", "sm")}>
            Appeler {phone}
          </a>
        ) : (
          <span className="text-xs text-ink-muted">Pas de téléphone renseigné</span>
        )}
      </div>
    </div>
  );
}
