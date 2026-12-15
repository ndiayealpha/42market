import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { logoutAction } from "@/src/features/auth/api/auth.actions";
import { getSession } from "@/src/features/auth/api/session";
import { RestrictedAccessForm } from "@/src/features/site-access/RestrictedAccessForm";
import { isSiteRestricted } from "@/src/features/site-access/site-access.server";
import { ACCESS_TOKEN_COOKIE, isAccessTokenUsable } from "@/src/lib/backend/backend-tokens";
import { resolveCallbackUrl, routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Accès restreint | 42 Markets",
  robots: { index: false, follow: false },
};

/**
 * The gate shown while "Accès restreint" is on (admin settings): the proxy
 * sends every visitor but a signed-in admin here. Once the switch is off,
 * the page just forwards to where the visitor was going.
 */
export default async function RestrictedAccessPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;
  const destination = resolveCallbackUrl(callbackUrl ?? routes.home);
  if (!(await isSiteRestricted({ fresh: true }))) redirect(destination);

  const user = await getSession();
  const adminAlive = user?.role === "admin" && isAccessTokenUsable((await cookies()).get(ACCESS_TOKEN_COOKIE)?.value, 0);
  if (adminAlive) redirect(destination);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-[420px] rounded-2xl border border-border bg-surface p-8 shadow-card">
        <Image src="/logo.svg" alt="42 Markets" width={170} height={33} priority className="mx-auto mb-8 h-auto w-[150px]" />
        <h1 className="mb-2 text-center text-2xl font-bold text-foreground-strong">Accès restreint</h1>
        <p className="mb-6 text-center text-sm text-muted-foreground">
          Le site est momentanément réservé à l’équipe d’administration. Connectez-vous avec un compte administrateur pour y accéder.
        </p>

        {user && user.role !== "admin" ? (
          <div className="flex flex-col gap-4">
            <p className="rounded-lg bg-[#fff5f5] px-3 py-2 text-sm text-[#93000a]">
              Vous êtes connecté avec {user.email}, qui n’a pas accès au site pour le moment.
            </p>
            <form action={logoutAction}>
              <button type="submit" className="h-12 w-full rounded-xl border border-border bg-surface text-base font-bold text-foreground-strong hover:bg-catalog-chip">
                Se déconnecter
              </button>
            </form>
          </div>
        ) : (
          <>
            <RestrictedAccessForm callbackUrl={callbackUrl ? destination : undefined} />
            <p className="mt-4 text-center text-sm">
              <Link href={routes.auth.forgotPassword} className="text-muted-foreground underline underline-offset-2">
                Mot de passe oublié ?
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
