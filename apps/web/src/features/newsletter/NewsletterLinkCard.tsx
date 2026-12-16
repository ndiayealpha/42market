"use client";

import { useMutation } from "@tanstack/react-query";

import { Button } from "@/src/components/atoms/Button/Button";
import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Card } from "@/src/components/atoms/Card/Card";
import { Container } from "@/src/components/layout/Container/Container";
import { routes } from "@/src/lib/routing/routes";
import { newsletterRepository } from "@/src/services/newsletter.repository";

/**
 * The page behind a newsletter e-mail link. It acts only on a click, never on
 * page load: mail scanners that open links must not confirm or unsubscribe
 * anyone on their own (same rule as the waitlist).
 */
export function NewsletterLinkCard({ kind, token }: { kind: "confirm" | "unsubscribe"; token: string | null }) {
  const action = useMutation({
    mutationFn: async () => {
      if (!token) throw new Error("Ce lien est incomplet : ouvrez-le directement depuis l'e-mail reçu.");
      if (kind === "confirm") {
        await newsletterRepository.confirm(token);
        return "C'est noté : vous recevrez la newsletter Bons Plans de 42 Markets. Un lien de désinscription figure dans chaque envoi.";
      }
      await newsletterRepository.unsubscribe(token);
      return "Vous êtes désinscrit : vous ne recevrez plus la newsletter Bons Plans.";
    },
  });

  const copy =
    kind === "confirm"
      ? { title: "Confirmer mon inscription", intro: "Un clic pour recevoir les bons plans et nouveautés des épiceries près de chez vous.", button: "Confirmer mon inscription" }
      : { title: "Me désinscrire", intro: "Vous ne recevrez plus la newsletter Bons Plans de 42 Markets.", button: "Me désinscrire" };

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
