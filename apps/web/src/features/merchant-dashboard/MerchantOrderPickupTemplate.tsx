"use client";

import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Input } from "@/src/components/atoms/Input/Input";
import { Container } from "@/src/components/layout/Container/Container";
import { merchantPaymentLabel, type MerchantOrder } from "@/src/domain/merchant-orders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderSummaryCard } from "./MerchantOrderSummaryCard";
import { MerchantPageHeader } from "./MerchantPageHeader";

export interface MerchantOrderPickupTemplateProps {
  order: MerchantOrder;
  onValidate: (pin: string) => void;
  isSaving: boolean;
  /** The API's message for a wrong or locked code — shown under the field. */
  error?: string;
}

const PIN_PATTERN = /^\d{6}$/;

/** The customer shows a 6-digit pickup code (under their QR code): apps/api checks it — no code, no handover. No camera scanning yet, so the code is typed in. */
export function MerchantOrderPickupTemplate({ order, onValidate, isSaving, error }: MerchantOrderPickupTemplateProps) {
  const [pin, setPin] = useState("");
  const isComplete = PIN_PATTERN.test(pin);

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
      <MerchantPageHeader title="Valider un retrait" backHref={routes.commercant.orderDetail(order.id)} />
      <MerchantOrderSummaryCard order={order} />

      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (isComplete) onValidate(pin);
        }}
      >
        <label htmlFor="pickup-code" className="text-sm font-semibold text-foreground-strong">
          Code de retrait du client
        </label>
        <p className="text-xs text-muted-foreground">Demandez au client les 6 chiffres affichés sous son QR code (commande #{order.number}).</p>
        <p className="text-xs font-semibold text-foreground-strong">
          {merchantPaymentLabel(order)}
          {order.paymentMethod === "ONLINE" && order.paymentStatus === "AUTHORIZED" ? " : la carte du client est débitée des articles remis en validant." : ""}
        </p>
        <Input
          id="pickup-code"
          variant="bordered"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "pickup-code-error" : undefined}
        />
        {error && (
          <p id="pickup-code-error" role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary-lg" disabled={!isComplete || isSaving}>
          {isSaving ? "Validation…" : "Valider le retrait"}
        </Button>
      </form>
    </Container>
  );
}
