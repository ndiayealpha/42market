"use client";

import type { InvitationPreviewDto } from "@42markets/contracts";
import { useState, useTransition } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";

import { acceptInvitationAction } from "./invitation.actions";
import { SHOP_ROLE_LABELS } from "./my-shops.types";

const STATE_MESSAGES: Record<Exclude<InvitationPreviewDto["state"], "pending">, string> = {
  accepted: "Cette invitation a déjà été acceptée.",
  expired: "Cette invitation a expiré. Demandez-en une nouvelle à l'épicerie.",
  revoked: "Cette invitation a été annulée par l'épicerie.",
};

export interface AcceptInvitationCardProps {
  token: string;
  invitation: InvitationPreviewDto;
  /** The signed-in account's e-mail — accepting only works with the invited one. */
  signedInEmail: string;
}

export function AcceptInvitationCard({ token, invitation, signedInEmail }: AcceptInvitationCardProps) {
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const isRightAccount = signedInEmail.toLowerCase() === invitation.email.toLowerCase();

  return (
    <Card variant="elevated" className="flex flex-col gap-3">
      <h1 className="font-heading text-xl font-extrabold text-foreground-strong">Rejoindre « {invitation.shopName} »</h1>
      <p className="text-sm text-muted-foreground">
        {invitation.invitedByName ?? "L'épicerie"} vous invite dans son équipe en tant que <strong>{SHOP_ROLE_LABELS[invitation.role].toLowerCase()}</strong>.
      </p>
      {invitation.state !== "pending" ? (
        <p role="status" className="text-sm font-semibold text-foreground-strong">
          {STATE_MESSAGES[invitation.state]}
        </p>
      ) : !isRightAccount ? (
        <p role="alert" className="text-sm text-danger">
          Cette invitation est destinée à {invitation.email}, mais vous êtes connecté avec {signedInEmail}. Déconnectez-vous puis reconnectez-vous avec la bonne adresse.
        </p>
      ) : (
        <>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button
            variant="primary-lg"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const result = await acceptInvitationAction(token);
                if (result) setError(result.error);
              })
            }
          >
            {isPending ? "Un instant…" : "Accepter et ouvrir l'espace épicier"}
          </Button>
        </>
      )}
    </Card>
  );
}
