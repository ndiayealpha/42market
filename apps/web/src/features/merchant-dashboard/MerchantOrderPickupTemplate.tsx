"use client";

import { useState } from "react";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import { computeOrderTotal, formatOrderDayTime, merchantPaymentLabel, pluralize, type MerchantOrder } from "@/src/domain/merchant-orders";
import { formatPrice, formatTime } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderIcon } from "./MerchantOrderIcons";
import { PackingPhotoPreview } from "./MerchantOrderPackingTemplate";
import { MerchantButton, MerchantButtonLink, MerchantPanel, OrderAvatar, OrderPill, OrderSuccessBadge } from "./MerchantOrderUi";
import { MerchantPageHeader } from "./MerchantPageHeader";

export type MerchantOrderPickupStep = "code" | "check" | "done";

export interface MerchantOrderPickupTemplateProps {
  step: MerchantOrderPickupStep;
  /** Ready orders, next pickup first ("Prochains retraits"). */
  readyOrders: MerchantOrder[];
  readyCount: number;
  isLoadingReady: boolean;
  /** The order picked in the list (or opened from its page); null = the code alone finds it. */
  selectedOrder: MerchantOrder | null;
  onSelectOrder: (order: MerchantOrder | null) => void;
  onCheckCode: (pin: string) => void;
  isChecking: boolean;
  /** The API's message for a wrong, unknown or locked code. */
  checkError?: string;
  /** The order the code unlocked, and the code itself (sent again with the handover). */
  verified: { order: MerchantOrder; pin: string } | null;
  onConfirmHandover: () => void;
  isConfirming: boolean;
  confirmError?: string;
  onRestart: () => void;
  now: Date;
}

const PIN_PATTERN = /^\d{6}$/;

/** "482 910" — the code as the customer's screen shows it. */
export function formatPin(pin: string): string {
  return pin.length === 6 ? `${pin.slice(0, 3)} ${pin.slice(3)}` : pin;
}

function totalLabel(order: MerchantOrder): string {
  if (order.paymentMethod !== "ONLINE") return order.status === "termine" ? "Total réglé sur place" : "Total à régler sur place";
  if (order.paymentStatus === "CAPTURED") return "Total réglé par carte";
  if (order.paymentStatus === "AUTHORIZED") return "Total débité à la remise";
  return "Total à régler sur place";
}

function CustomerCard({ order, label }: { order: MerchantOrder; label: string }) {
  return (
    <MerchantPanel className="flex flex-col gap-6 p-5">
      <div className="flex items-center gap-4">
        <OrderAvatar name={order.customerName} size={48} className="border border-(--merchant-line) bg-surface" />
        <div className="min-w-0">
          <p className="truncate font-heading text-xl font-semibold text-foreground-strong">{order.customerName}</p>
          <p className="text-xs text-ink-muted">
            Retrait prévu à {formatTime(order.pickupAtIso)} • #{order.number}
          </p>
        </div>
      </div>
      <p className="flex items-center justify-between gap-2">
        <span className="text-[15px] text-foreground">{label}</span>
        <span className="font-heading text-2xl font-bold text-foreground-strong">{formatPrice(computeOrderTotal(order))}</span>
      </p>
    </MerchantPanel>
  );
}

function CodeStep({ readyOrders, readyCount, isLoadingReady, selectedOrder, onSelectOrder, onCheckCode, isChecking, checkError }: MerchantOrderPickupTemplateProps) {
  const [pin, setPin] = useState("");
  const isComplete = PIN_PATTERN.test(pin);

  return (
    <div className="flex flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader title="Valider un retrait" backHref={`${routes.commercant.orders}?filtre=pret`} backLabel="Retour aux commandes prêtes" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_304px]">
        <MerchantPanel className="flex flex-col gap-6 p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-[420px]">
              <h2 className="font-heading text-[32px] font-bold leading-10 text-(--merchant-ink)">Saisir le code de retrait</h2>
              <p className="mt-2 text-[17px] text-foreground">Entrez le code à 6 chiffres présenté par le client au comptoir.</p>
            </div>
            <OrderPill tone="neutral" icon={<MerchantOrderIcon name="keyboard" size={14} />} className="bg-catalog-chip text-foreground">
              Saisie ordinateur
            </OrderPill>
          </div>

          <form
            className="flex flex-col gap-3 bg-auth-input-tint p-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (isComplete) onCheckCode(pin);
            }}
          >
            <label htmlFor="pickup-code" className="text-[15px] font-semibold text-foreground-strong">
              Code de retrait client
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="pickup-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                placeholder="123 456"
                value={formatPin(pin)}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                aria-invalid={checkError ? true : undefined}
                aria-describedby={checkError ? "pickup-code-hint pickup-code-error" : "pickup-code-hint"}
                className="h-[62px] min-w-0 flex-1 border border-(--merchant-line) bg-surface px-4 font-heading text-2xl font-semibold tracking-[0.15em] text-foreground-strong placeholder:text-ink-muted/50"
              />
              <MerchantButton type="submit" tone="dark" size="lg" className="h-[62px]" icon={<MerchantOrderIcon name="check" size={18} />} disabled={!isComplete || isChecking} aria-busy={isChecking}>
                {isChecking ? "Vérification…" : "Vérifier le code"}
              </MerchantButton>
            </div>
            <p id="pickup-code-hint" className="text-xs text-ink-muted">
              Le code figure sur le récapitulatif de commande du client (application 42 Markets ou e-mail « commande prête »).
              {selectedOrder ? ` Vérification pour la commande #${selectedOrder.number}.` : ""}
            </p>
            {checkError && (
              <p id="pickup-code-error" role="alert" className="text-sm font-semibold text-catalog-danger">
                {checkError}
              </p>
            )}
          </form>

          {selectedOrder && (
            <div className="flex flex-col gap-4 px-2">
              <div className="flex flex-wrap items-center gap-4">
                <OrderAvatar name={selectedOrder.customerName} size={44} className="border border-(--merchant-line) bg-surface" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-heading text-xl font-semibold text-foreground-strong">
                    {selectedOrder.customerName}
                    <OrderPill tone="neutral" className="bg-catalog-chip font-sans text-foreground">
                      Commande sélectionnée
                    </OrderPill>
                  </p>
                  <p className="text-xs text-ink-muted">
                    #{selectedOrder.number} • Retrait prévu à {formatTime(selectedOrder.pickupAtIso)} • {pluralize(selectedOrder.items.length, "article")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-ink-muted">{totalLabel(selectedOrder).replace("Total", "Montant")}</p>
                  <p className="font-heading text-2xl font-bold text-foreground-strong">{formatPrice(computeOrderTotal(selectedOrder))}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
                <span className="flex items-center gap-2 text-foreground">
                  <Icon name="archive" size={16} decorative />
                  {selectedOrder.readyAtIso ? `Colis prêt depuis ${formatTime(selectedOrder.readyAtIso)}` : "Colis prêt en zone Click & Collect"}
                </span>
                <span className="flex items-center gap-1.5 font-semibold text-catalog-success">
                  <Icon name="check-circle" size={16} decorative />
                  {merchantPaymentLabel(selectedOrder)}
                </span>
              </div>
            </div>
          )}
        </MerchantPanel>

        <div className="flex flex-col gap-6">
          <MerchantPanel className="flex flex-col gap-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-xl font-semibold text-foreground-strong">Prochains retraits</h2>
              <OrderPill tone="neutral" className="bg-catalog-chip text-foreground">
                {pluralize(readyCount, "prêt")}
              </OrderPill>
            </div>
            {isLoadingReady ? (
              <p className="text-sm text-ink-muted">Chargement…</p>
            ) : readyOrders.length === 0 ? (
              <p className="text-sm text-ink-muted">Aucune commande prête pour le moment.</p>
            ) : (
              <ul className="flex flex-col gap-5">
                {readyOrders.map((order) => {
                  const isSelected = selectedOrder?.id === order.id;
                  return (
                    <li key={order.id} className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-foreground-strong">{order.customerName}</p>
                        <p className="text-xs text-ink-muted">
                          #{order.number} • {formatTime(order.pickupAtIso)} • {pluralize(order.items.length, "article")}
                        </p>
                      </div>
                      <MerchantButton tone={isSelected ? "dark" : "soft"} size="sm" aria-pressed={isSelected} onClick={() => onSelectOrder(isSelected ? null : order)}>
                        {isSelected ? "Sélectionnée" : "Sélectionner"}
                      </MerchantButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </MerchantPanel>

          <div className="flex flex-col gap-2 border border-catalog-line-promo bg-auth-input-tint p-5">
            <p className="flex items-center gap-2 text-[15px] font-semibold text-foreground-strong">
              <MerchantOrderIcon name="info" size={16} />
              Client sans son code ?
            </p>
            <p className="text-[13px] text-foreground">
              Le code est dans l&apos;application 42 Markets (Mes commandes) et dans l&apos;e-mail « commande prête ». Sans ce code, la remise ne peut pas être validée : il protège la commande du client.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function CheckStep({ verified, onConfirmHandover, isConfirming, confirmError, onRestart }: MerchantOrderPickupTemplateProps) {
  if (!verified) return null;
  const { order, pin } = verified;
  const handedOver = order.items.filter((item) => item.isAvailable);
  const packed = handedOver.filter((item) => item.isPacked).length;

  return (
    <div className="flex flex-col gap-6 px-4 py-6 sm:px-6 xl:px-0 xl:py-8">
      <MerchantPageHeader
        title={`Vérification du colis #${order.number}`}
        onBack={onRestart}
        backLabel="Changer de commande"
        pill={{ label: `Code ${formatPin(pin)} validé`, tone: "highlight", icon: "check-circle" }}
      />
      <div>
        <h2 className="font-heading text-[28px] font-bold leading-tight text-(--merchant-ink) md:text-[32px]">Contrôle avant remise</h2>
        <p className="mt-1 text-[17px] text-foreground">Vérifiez les sacs et le contenu avec le client avant de confirmer la remise définitive.</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_304px]">
        <MerchantPanel className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-auth-input-tint px-6 py-5">
            <h3 className="font-heading text-xl font-semibold text-(--merchant-ink)">Contenu à remettre ({pluralize(handedOver.length, "article")})</h3>
            <span className="flex items-center gap-1 text-xs font-semibold text-catalog-success">
              <MerchantOrderIcon name="check-double" size={14} />
              {packed} / {handedOver.length} prêts dans le colis
            </span>
          </div>
          <ul>
            {order.items.map((item) => (
              <li key={item.id} className={`flex items-center gap-4 px-6 py-4 ${item.isAvailable ? "" : "opacity-60"}`}>
                <span
                  aria-hidden
                  className={`flex h-7 w-7 shrink-0 items-center justify-center ${item.isAvailable && item.isPacked ? "bg-catalog-success text-white" : "border border-(--merchant-line) bg-catalog-chip text-ink-muted"}`}
                >
                  {item.isAvailable && item.isPacked ? <MerchantOrderIcon name="check" size={14} /> : <Icon name="minus" size={14} decorative />}
                </span>
                <ProductImage src={item.image.src} alt={item.image.alt} aspectRatio="1/1" sizes="48px" className="h-12 w-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-heading text-[17px] font-semibold text-foreground-strong ${item.isAvailable ? "" : "line-through"}`}>
                    {item.name} (x{item.quantity})
                  </p>
                  <p className="truncate text-xs text-ink-muted">{item.isAvailable ? item.unitLabel : "Indisponible : non remis, non facturé"}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className={`font-heading text-[17px] font-semibold text-foreground-strong ${item.isAvailable ? "" : "line-through"}`}>{formatPrice(item.quantity * item.unitPrice)}</p>
                  <p className="text-xs text-ink-muted">Qté : {item.quantity}</p>
                </div>
              </li>
            ))}
          </ul>
        </MerchantPanel>

        <div className="flex flex-col gap-6">
          <CustomerCard order={order} label={totalLabel(order)} />
          <MerchantPanel className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-[17px] font-semibold text-foreground-strong">Photo du colis préparé</h3>
              {order.packingPhoto && <span className="whitespace-nowrap text-xs font-semibold text-catalog-success">Prise à {formatTime(order.packingPhoto.takenAtIso)}</span>}
            </div>
            {order.packingPhoto ? (
              <PackingPhotoPreview photo={order.packingPhoto} order={order} />
            ) : (
              <p className="text-[13px] text-ink-muted">Aucune photo n&apos;a été prise à la préparation (étape facultative).</p>
            )}
          </MerchantPanel>
          <div className="flex flex-col gap-3">
            <MerchantButton tone="dark" size="lg" className="h-[52px] w-full" icon={<MerchantOrderIcon name="handover" size={18} />} onClick={onConfirmHandover} disabled={isConfirming} aria-busy={isConfirming}>
              {isConfirming ? "Validation…" : "Confirmer la remise au client"}
            </MerchantButton>
            {order.paymentMethod === "ONLINE" && order.paymentStatus === "AUTHORIZED" && (
              <p className="text-center text-xs text-ink-muted">La carte du client est débitée des articles remis en confirmant.</p>
            )}
            {confirmError && (
              <p role="alert" className="text-sm font-semibold text-catalog-danger">
                {confirmError}
              </p>
            )}
            <MerchantButton tone="outline" size="lg" className="w-full" onClick={onRestart} disabled={isConfirming}>
              Changer de commande
            </MerchantButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function DoneStep({ verified, onRestart, now }: MerchantOrderPickupTemplateProps) {
  if (!verified) return null;
  const { order, pin } = verified;
  return (
    <div className="flex w-full flex-col items-center px-4 py-10 sm:px-6 xl:px-0 xl:py-20">
      <MerchantPageHeader title="Validation de remise" backHref={routes.commercant.orders} backLabel="Retour aux commandes" />
      <MerchantPanel className="flex w-full max-w-[672px] flex-col items-center gap-6 px-6 py-8 text-center md:px-8">
        <OrderSuccessBadge>
          <MerchantOrderIcon name="check" size={32} />
        </OrderSuccessBadge>
        <div className="flex flex-col gap-2">
          <h2 className="font-heading text-[32px] font-bold leading-10 text-(--merchant-ink)">Retrait validé</h2>
          <p className="text-[17px] text-foreground">
            La commande <strong className="font-semibold text-foreground-strong">#{order.number}</strong> a été remise avec succès par saisie du code{" "}
            <strong className="font-semibold text-foreground-strong">{formatPin(pin)}</strong>.
          </p>
        </div>

        <div className="flex w-full flex-col gap-4 border border-(--merchant-line) bg-auth-input-tint p-6 text-left">
          <div className="flex flex-wrap items-center gap-4">
            <OrderAvatar name={order.customerName} size={48} className="border border-(--merchant-line) bg-surface" />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-xl font-semibold text-foreground-strong">{order.customerName}</p>
              <p className="flex flex-wrap items-center gap-2 text-[15px] text-foreground">
                {pluralize(order.items.filter((item) => item.isAvailable).length, "article")} •
                <span className="flex items-center gap-1 font-semibold text-catalog-success">
                  <Icon name="check-circle" size={15} decorative />
                  {merchantPaymentLabel(order)} ({formatPrice(computeOrderTotal(order))})
                </span>
              </p>
            </div>
            {order.closedAtIso && (
              <div className="text-right">
                <p className="text-xs text-ink-muted">Horodatage remise</p>
                <p className="text-[15px] font-semibold text-foreground-strong">{formatOrderDayTime(order.closedAtIso, now).replace(", ", " à ")}</p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-y border-(--merchant-line) py-4 text-[13px] text-foreground">
            <span className="flex items-center gap-2">
              <MerchantOrderIcon name="keyboard" size={15} />
              Validation par code de retrait
            </span>
            {order.handedOverBy && (
              <span className="flex items-center gap-2">
                <MerchantOrderIcon name="user-check" size={15} />
                Remis par {order.handedOverBy}
              </span>
            )}
          </div>
          <MerchantButtonLink href={routes.commercant.orderReceipt(order.id)} tone="outline" icon={<Icon name="printer" size={16} decorative />}>
            Imprimer le reçu
          </MerchantButtonLink>
        </div>

        <div className="grid w-full gap-3 sm:grid-cols-2">
          <MerchantButton tone="soft" size="lg" icon={<MerchantOrderIcon name="keyboard" size={18} />} onClick={onRestart}>
            Valider un autre retrait
          </MerchantButton>
          <MerchantButtonLink href={routes.commercant.orders} tone="dark" size="lg" icon={<MerchantOrderIcon name="grid" size={18} />}>
            Retour aux commandes
          </MerchantButtonLink>
        </div>
      </MerchantPanel>
    </div>
  );
}

/** Figma "Scanner un retrait" → "Contrôle avant remise" → "Confirmation de remise validée", as three steps of one page. */
export function MerchantOrderPickupTemplate(props: MerchantOrderPickupTemplateProps) {
  if (props.step === "done") return <DoneStep {...props} />;
  if (props.step === "check") return <CheckStep {...props} />;
  return <CodeStep {...props} />;
}
