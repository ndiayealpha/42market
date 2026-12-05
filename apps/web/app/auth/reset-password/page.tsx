import { ResetPasswordForm } from "@/src/features/auth";
import { resetPasswordAction } from "@/src/features/auth/server";

/** Landed on from the reset-password email's link (see apps/api's MailerService). */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <ResetPasswordForm token={token ?? null} action={resetPasswordAction} />;
}
