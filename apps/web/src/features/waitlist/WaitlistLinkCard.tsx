"use client";

import { useMutation } from "@tanstack/react-query";

import { Button } from "@/src/components/atoms/Button/Button";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Card } from "@/src/components/atoms/Card/Card";
import { Container } from "@/src/components/layout/Container/Container";
import { routes } from "@/src/lib/routing/routes";
import { waitlistRepository } from "@/src/services/waitlist.repository";

/**
 * The page behind a waitlist e-mail link. It acts only on a click, never on
 * page load: mail scanners that open links must not confirm or unsubscribe
 * anyone on their own.
 */
export function WaitlistLinkCard({ kind, token }: { kind: "confirm" | "unsubscribe"; token: string | null }) {
  const action = useMutation({
    mutationFn: async () => {
      if (!token) throw new Error("Ce lien est incomplet : ouvrez-le directement depuis l'e-mail reçu.");
      if (kind === "confirm") {
        const confirmed = await waitlistRepository.confirm(token);
        return `C'est noté : nous vous écrirons dès qu'une épicerie 42 Markets ouvre près de ${confirmed.city} (${confirmed.postalCode}).`;
      }
      await waitlistRepository.unsubscribe(token);
      return "Vous êtes désinscrit : nous ne vous écrirons plus à ce sujet.";
    },
  });

  const copy =
    kind === "confirm"
      ? { title: "Confirmer mon inscription", intro: "Un clic pour être prévenu quand une épicerie ouvre près de chez vous.", button: "Confirmer mon inscription" }
      : { title: "Me désinscrire", intro: "Vous ne recevrez plus d'e-mail quand une épicerie ouvre près de chez vous.", button: "Me désinscrire" };

  return (
    <Container className="flex justify-center py-12">
      <Card variant="elevated" className="flex w-full max-w-lg flex-col gap-4">
        <h1 className="text-xl font-bold text-foreground-strong">{copy.title}</h1>
        {action.isSuccess ? (
          <>
            <p role="status" className="text-sm text-foreground-strong">
              {action.data}
            </p>
            <ButtonLink href={routes.main.home} variant="soft" className="w-fit">
              Retour à l&apos;accueil
            </ButtonLink>
          </>
        ) : (
          <>
            <p className="text-sm text-ink-muted">{copy.intro}</p>
            {action.isError && <p className="text-sm text-danger">{action.error.message}</p>}
            <Button variant="primary-md" type="button" className="w-fit" disabled={action.isPending} onClick={() => action.mutate()}>
              {action.isPending ? "Un instant…" : copy.button}
            </Button>
          </>
        )}
      </Card>
    </Container>
  );
}
