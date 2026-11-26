"use client";

import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { Input } from "@/src/components/atoms/Input/Input";
import { Container } from "@/src/components/layout/Container/Container";
import type { MerchantOrder } from "@/src/domain/merchant-orders";
import { routes } from "@/src/lib/routing/routes";

import { MerchantOrderSummaryCard } from "./MerchantOrderSummaryCard";
import { MerchantPageHeader } from "./MerchantPageHeader";

export interface MerchantOrderPickupTemplateProps {
  order: MerchantOrder;
  onValidate: () => void;
  isSaving: boolean;
}

/** No real camera/QR scanning exists (and adding one would mean a new dependency — out of scope this phase): the viewfinder below is a static placeholder, and "Saisie manuelle" (entering the order number) is the one functional path to validate a retrait. */
export function MerchantOrderPickupTemplate({ order, onValidate, isSaving }: MerchantOrderPickupTemplateProps) {
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const matches = draft.trim() === order.number;

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:max-w-2xl md:mx-auto md:pb-12">
      <MerchantPageHeader title="Scanner un retrait" backHref={routes.commercant.orderDetail(order.id)} />
      <MerchantOrderSummaryCard order={order} />

      <Card variant="elevated" className="flex flex-col items-center gap-3 !bg-foreground-strong py-12 text-center text-white">
        <Icon name="qr-code" size={64} className="text-white/70" decorative />
        <p className="text-sm font-semibold">En attente du scan…</p>
      </Card>

      {!manualEntryOpen ? (
        <Button variant="soft" onClick={() => setManualEntryOpen(true)}>
          Saisie manuelle
        </Button>
      ) : (
        <div className="flex flex-col gap-2">
          <Input
            variant="bordered"
            placeholder={`Numéro de commande (#${order.number})`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="Numéro de commande à valider"
          />
          <Button variant="primary-lg" onClick={onValidate} disabled={!matches || isSaving}>
            {isSaving ? "Validation…" : "Valider le retrait"}
          </Button>
        </div>
      )}
    </Container>
  );
}
