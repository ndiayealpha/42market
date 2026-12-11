import { ForgotPasswordForm } from "@/src/features/auth";
import { forgotPasswordAction } from "@/src/features/auth/server";

/** The dead "Mot de passe oublié ?" link in LoginForm now points here. */
export default function ForgotPasswordPage() {
  return <ForgotPasswordForm action={forgotPasswordAction} />;
}
