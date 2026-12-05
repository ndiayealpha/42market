"use client";

import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Dialog } from "@/src/components/molecules/Dialog/Dialog";
import { PasswordField } from "@/src/components/molecules/PasswordField/PasswordField";

export interface DeleteAccountDialogProps {
  open: boolean;
  onClose: () => void;
  /** Receives the password typed to confirm — apps/api checks it. */
  onConfirm: (password: string) => void;
  isPending: boolean;
  /** The API's message (wrong password, an order in progress, a shop to hand over…). */
  error?: string;
}

/** Says exactly what apps/api's `AccountDeletionService` erases and what it keeps — no more, no less. */
export function DeleteAccountDialog({ open, onClose, onConfirm, isPending, error }: DeleteAccountDialogProps) {
  const [password, setPassword] = useState("");

  return (
    <Dialog open={open} onClose={onClose} title="Supprimer définitivement mon compte ?">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (password) onConfirm(password);
        }}
      >
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Cette action est irréversible. Seront effacés : votre nom, votre e-mail, votre téléphone, votre cabas, vos favoris et vos notifications.</p>
          <p>Vos commandes passées restent dans la comptabilité des épiceries, sans aucune donnée vous identifiant. Une commande pas encore préparée est annulée.</p>
        </div>
        <div className="mt-4">
          <PasswordField label="Confirmez avec votre mot de passe" value={password} onChange={(event) => setPassword(event.target.value)} error={error} autoComplete="current-password" />
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <Button type="button" variant="soft" onClick={onClose} disabled={isPending}>
            Annuler
          </Button>
          <Button type="submit" variant="primary-md" className="!bg-danger hover:!bg-danger/90" disabled={isPending || !password}>
            {isPending ? "Suppression…" : "Supprimer définitivement"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
