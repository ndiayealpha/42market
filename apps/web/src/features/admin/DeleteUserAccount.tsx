"use client";

import type { AdminUserDetail } from "@42markets/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useId, useState } from "react";

import { adminApi } from "@/src/lib/backend/admin-api";
import { useToast } from "@/src/providers/toast-provider";

import { confirmsEmail, deletionBlocker } from "./account-deletion";
import { adminButtonClass, ConfirmDialog } from "./ui/admin-ui";

/** "Supprimer le compte" on an account's sheet: the RGPD erasure, on the person's behalf. */
export function DeleteUserAccount({ user }: { user: AdminUserDetail }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  // Stable: the dialog's focus trap restarts (and steals the field's focus) whenever this changes.
  const close = useCallback(() => {
    setOpen(false);
    setTyped("");
  }, []);
  const remove = useMutation({
    mutationFn: () => adminApi<{ id: string }>(`users/${encodeURIComponent(user.id)}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.show("Compte supprimé : les données personnelles sont effacées.", "success");
      close();
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.show(error.message, "error"),
  });
  const blocker = deletionBlocker(user);
  const confirmed = confirmsEmail(typed, user.email);

  return (
    <div className="border-t border-(--merchant-line-soft) px-6 py-5">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">Suppression du compte</h3>
      {blocker && <p className="mb-3 text-xs text-ink-muted">{blocker}</p>}
      <button type="button" onClick={() => setOpen(true)} disabled={blocker !== null} className={adminButtonClass("danger-outline", "md", "w-full")}>
        Supprimer le compte
      </button>
      <ConfirmDialog
        open={open}
        title="Supprimer définitivement ce compte ?"
        confirmLabel="Supprimer définitivement"
        pending={remove.isPending}
        confirmDisabled={!confirmed}
        onClose={close}
        onConfirm={() => confirmed && remove.mutate()}
      >
        <div className="flex max-h-[55vh] flex-col gap-3 overflow-y-auto">
          <p>Cette action est irréversible.</p>
          <div>
            <p className="font-semibold text-foreground-strong">Supprimé</p>
            <ul className="list-disc pl-5">
              <li>Nom, e-mail, téléphone, mot de passe, connexion Google</li>
              <li>Sessions, cabas, favoris, notifications, appareils abonnés</li>
              <li>Commentaires d’avis, réponses des épiceries, avis sur les recettes</li>
              <li>Newsletter, liste d’attente, invitations (même e-mail)</li>
              <li>Coordonnées sur les demandes d’ouverture et recommandations d’épiceries</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground-strong">Conservé, sans identité</p>
            <ul className="list-disc pl-5">
              <li>Commandes et paiements, pour la comptabilité des épiceries</li>
              <li>Notes (étoiles) données aux épiceries</li>
              <li>SIRET et Kbis des demandes d’ouverture</li>
            </ul>
          </div>
          <p>Une commande pas encore préparée est annulée. La personne reçoit un e-mail de confirmation.</p>
          <div className="flex flex-col gap-1">
            <label htmlFor={inputId} className="font-semibold text-foreground-strong">
              Saisissez <span className="break-all">{user.email}</span> pour confirmer
            </label>
            <input
              id={inputId}
              type="email"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className="h-10 rounded-md border border-(--merchant-line,#e5dbda) bg-[#fffbfa] px-3 text-sm text-foreground-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground-strong"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
