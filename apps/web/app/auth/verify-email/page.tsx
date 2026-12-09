import { Icon } from "@/src/components/atoms/Icon/Icon";
import { TextLink } from "@/src/components/atoms/Link/Link";
import { routes } from "@/src/lib/routing/routes";
import { clientIpHeaders } from "@/src/lib/backend/client-ip";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

async function verifyEmail(token: string): Promise<{ success: boolean; message: string }> {
  const response = await fetch(`${BACKEND_URL}/api/v1/auth/verify-email?token=${encodeURIComponent(token)}`, {
    headers: await clientIpHeaders(),
    cache: "no-store",
  });
  const json: unknown = await response.json().catch(() => null);
  const message =
    json && typeof json === "object" && "message" in json && typeof json.message === "string"
      ? json.message
      : "Une erreur est survenue. Réessayez.";
  return { success: response.ok, message };
}

/** Landed on from the verification email's link (see apps/api's MailerService) — a one-shot server-side call, no client interactivity needed. */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const result = token ? await verifyEmail(token) : { success: false, message: "Lien de vérification invalide." };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-auth-input-border bg-white p-8 text-center shadow-sm">
        <Icon
          name={result.success ? "check-circle" : "help-circle"}
          size={40}
          decorative
          className={`mx-auto ${result.success ? "text-foreground" : "text-danger"}`}
        />
        <h1 className="mt-4 text-lg font-semibold text-foreground">
          {result.success ? "Adresse e-mail vérifiée" : "Vérification impossible"}
        </h1>
        <p className="mt-2 text-sm text-auth-ink-muted">{result.message}</p>
        <TextLink href={routes.auth.login} className="mt-6 inline-block">
          Retour à la connexion
        </TextLink>
      </div>
    </div>
  );
}
