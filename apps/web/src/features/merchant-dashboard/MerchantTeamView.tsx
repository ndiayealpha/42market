"use client";

import type { CreateInvitationRequest, ShopMemberRoleDto, TeamDto } from "@42markets/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { Chip } from "@/src/components/atoms/Chip/Chip";
import { AsyncSection } from "@/src/components/layout/AsyncSection/AsyncSection";
import { Container } from "@/src/components/layout/Container/Container";
import { Skeleton } from "@/src/components/atoms/Skeleton/Skeleton";
import { FormField } from "@/src/components/molecules/FormField/FormField";
import { FormSelectField } from "@/src/components/molecules/FormSelectField/FormSelectField";
import { SHOP_ROLE_LABELS } from "@/src/features/merchant-space/my-shops.types";
import { merchantApi, MerchantApiError } from "@/src/lib/backend/merchant-api";
import { formatLongDate } from "@/src/lib/format";
import { routes } from "@/src/lib/routing/routes";
import { useToast } from "@/src/providers/toast-provider";

import { MerchantPageHeader } from "./MerchantPageHeader";

const TEAM_KEY = ["merchant-team"] as const;

const ROLE_HINTS: Record<"MANAGER" | "MEMBER", string> = {
  MANAGER: "Gère le catalogue, les commandes, le profil et l'équipe.",
  MEMBER: "Prépare et remet les commandes ; consulte les stocks.",
};

/** Who can act in the shop: members, pending invitations (7-day links), and the invite form for owners/managers. */
export function MerchantTeamView() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"MANAGER" | "MEMBER">("MEMBER");
  const [emailError, setEmailError] = useState<string>();

  const team = useQuery({ queryKey: TEAM_KEY, queryFn: () => merchantApi<TeamDto>("team") });
  const onTeamChange = (next: TeamDto) => queryClient.setQueryData(TEAM_KEY, next);
  const onError = (error: Error) => toast.show(error.message, "error");

  const invite = useMutation({
    mutationFn: (body: CreateInvitationRequest) => merchantApi<TeamDto>("team/invitations", { method: "POST", body }),
    onSuccess: (next) => {
      onTeamChange(next);
      toast.show(`Invitation envoyée à ${email}.`, "success");
      setEmail("");
    },
    onError: (error) => {
      if (error instanceof MerchantApiError) setEmailError(error.fieldErrors.find((fieldError) => fieldError.field === "email")?.message);
      onError(error);
    },
  });
  const revoke = useMutation({ mutationFn: (id: string) => merchantApi<TeamDto>(`team/invitations/${encodeURIComponent(id)}`, { method: "DELETE" }), onSuccess: onTeamChange, onError });
  const remove = useMutation({ mutationFn: (id: string) => merchantApi<TeamDto>(`team/members/${encodeURIComponent(id)}`, { method: "DELETE" }), onSuccess: onTeamChange, onError });

  const myRole: ShopMemberRoleDto | undefined = team.data?.members.find((member) => member.isMe)?.role;
  const canRemove = (target: ShopMemberRoleDto) => target !== "OWNER" && (myRole === "OWNER" || (myRole === "MANAGER" && target === "MEMBER"));

  return (
    <Container className="flex flex-col gap-4 py-2 pb-24 md:mx-auto md:max-w-2xl md:pb-12">
      <MerchantPageHeader title="Équipe" backHref={routes.commercant.root} />
      <AsyncSection
        isLoading={team.isLoading}
        isError={team.isError}
        onRetry={() => team.refetch()}
        skeleton={<Skeleton width="100%" height={180} radius="xl" />}
      >
        {team.data && (
          <>
            <Card variant="elevated">
              <h2 className="mb-3 font-heading text-base font-bold text-foreground-strong">Membres ({team.data.members.length})</h2>
              <ul className="flex flex-col divide-y divide-border">
                {team.data.members.map((member) => (
                  <li key={member.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground-strong">
                        {member.firstName} {member.lastName}
                        {member.isMe && <span className="font-normal text-muted-foreground"> (vous)</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{member.email || `Depuis le ${formatLongDate(member.joinedAtIso)}`}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Chip tone={member.role === "OWNER" ? "gold" : "cream"} size="xs">
                        {SHOP_ROLE_LABELS[member.role]}
                      </Chip>
                      {team.data.canManage && !member.isMe && canRemove(member.role) && (
                        <Button
                          variant="soft"
                          onClick={() => {
                            if (window.confirm(`Retirer ${member.firstName} ${member.lastName} de l'équipe ?`)) remove.mutate(member.id);
                          }}
                          disabled={remove.isPending}
                        >
                          Retirer
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>

            {team.data.canManage && (
              <Card variant="elevated">
                <h2 className="mb-1 font-heading text-base font-bold text-foreground-strong">Inviter quelqu&apos;un</h2>
                <p className="mb-3 text-sm text-muted-foreground">La personne reçoit un lien valable 7 jours. Elle se connecte (ou crée son compte) avec cette adresse, puis accepte.</p>
                <form
                  className="flex flex-col gap-1"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    setEmailError(undefined);
                    invite.mutate({ email: email.trim(), role });
                  }}
                >
                  <FormField label="Adresse e-mail" type="email" value={email} onChange={(event) => setEmail(event.target.value)} error={emailError} autoComplete="off" />
                  <FormSelectField
                    label="Rôle"
                    value={role}
                    onChange={(value) => setRole(value as "MANAGER" | "MEMBER")}
                    options={(myRole === "OWNER" ? (["MEMBER", "MANAGER"] as const) : (["MEMBER"] as const)).map((value) => ({ value, label: `${SHOP_ROLE_LABELS[value]} — ${ROLE_HINTS[value]}` }))}
                  />
                  <Button type="submit" variant="primary-lg" disabled={invite.isPending || !email.trim()}>
                    {invite.isPending ? "Envoi…" : "Envoyer l'invitation"}
                  </Button>
                </form>

                {team.data.invitations.length > 0 && (
                  <>
                    <h3 className="mt-5 mb-2 text-sm font-bold text-foreground-strong">Invitations en attente</h3>
                    <ul className="flex flex-col divide-y divide-border">
                      {team.data.invitations.map((invitation) => (
                        <li key={invitation.id} className="flex items-center justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm text-foreground-strong">{invitation.email}</p>
                            <p className="text-xs text-muted-foreground">
                              {SHOP_ROLE_LABELS[invitation.role]} · expire le {formatLongDate(invitation.expiresAtIso)}
                            </p>
                          </div>
                          <Button variant="soft" onClick={() => revoke.mutate(invitation.id)} disabled={revoke.isPending}>
                            Annuler
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </Card>
            )}
          </>
        )}
      </AsyncSection>
    </Container>
  );
}
