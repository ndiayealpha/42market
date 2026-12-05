"use client";

import { useState, useTransition } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { DeleteAccountDialog } from "@/src/features/profile/DeleteAccountDialog";

import { ACCOUNT_DELETION_ANCHOR } from "./account-anchors";
import { deleteAccountAction } from "./account.actions";

/** RGPD: download everything stored about you, or erase the account. */
export function PrivacyCard() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function confirmDeletion(password: string) {
    setError(undefined);
    startTransition(async () => {
      // On success the action redirects (signed out) and never returns.
      const result = await deleteAccountAction(password);
      if (result) setError(result.error);
    });
  }

  return (
    <Card variant="elevated" id={ACCOUNT_DELETION_ANCHOR} className="scroll-mt-24">
      <h2 className="mb-1 font-heading text-base font-bold text-foreground-strong">Vos données</h2>
      <p className="mb-4 text-sm text-muted-foreground">Téléchargez tout ce que 42 Markets conserve sur vous (compte, commandes, favoris, notifications), au format JSON.</p>
      <a
        href="/api/account/export"
        download
        className="mb-6 inline-flex w-fit items-center rounded-full border border-border px-4 py-2 text-sm font-semibold text-foreground-strong hover:bg-catalog-chip"
      >
        Télécharger mes données
      </a>

      <h3 className="mb-1 font-heading text-sm font-bold text-danger">Supprimer mon compte</h3>
      <p className="mb-3 text-sm text-muted-foreground">Vos informations personnelles sont effacées immédiatement et vous êtes déconnecté de tous vos appareils.</p>
      <Button variant="soft" className="w-fit !text-danger" onClick={() => setIsDialogOpen(true)}>
        Supprimer mon compte
      </Button>
      <DeleteAccountDialog
        open={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setError(undefined);
        }}
        onConfirm={confirmDeletion}
        isPending={isPending}
        error={error}
      />
    </Card>
  );
}
