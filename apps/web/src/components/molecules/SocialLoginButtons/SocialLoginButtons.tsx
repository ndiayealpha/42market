"use client";

import type { CSSProperties } from "react";

import { TextLink } from "@/src/components/atoms/Link/Link";
import { SocialButton } from "@/src/components/molecules/SocialButton/SocialButton";
import { routes } from "@/src/lib/routing/routes";

// Real brand colors and a plain white pill — an inline style (not Tailwind
// classes) so it can't lose a specificity race against the shared
// storybook-button.css rules (pill radius, disabled opacity).
const SOCIAL_BUTTON_STYLE: CSSProperties = {
  backgroundColor: "#ffffff",
  color: "var(--auth-ink)",
  border: "1px solid var(--auth-input-border)",
  borderRadius: 10,
  height: "clamp(38px, 4.8vh, 44px)",
  fontSize: 15,
  fontWeight: 500,
  opacity: 1,
  justifyContent: "center",
};

/** A provider not available yet must look unavailable, not just say so in a tooltip. */
const SOCIAL_BUTTON_DISABLED_STYLE: CSSProperties = {
  ...SOCIAL_BUTTON_STYLE,
  backgroundColor: "var(--auth-input-border)",
  color: "var(--auth-ink-muted)",
  opacity: 0.6,
  cursor: "not-allowed",
};

export interface SocialLoginButtonsProps {
  /** True once the server has Google sign-in configured (`GET /auth/oauth/providers`). */
  googleEnabled?: boolean;
  /** Where to land after signing in (already validated same-site path). */
  callbackUrl?: string;
}

/**
 * Google / Apple sign-in buttons. Google starts the real OAuth flow when the
 * server has it configured; otherwise (and Apple, not wired up yet) the
 * button is disabled, greyed out and labelled "bientôt".
 */
export function SocialLoginButtons({ googleEnabled = false, callbackUrl }: SocialLoginButtonsProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        <SocialButton
          provider="google"
          label={googleEnabled ? "Google" : "Google · bientôt"}
          disabled={!googleEnabled}
          title={googleEnabled ? "Se connecter avec Google" : "Connexion Google bientôt disponible"}
          onClick={googleEnabled ? () => window.location.assign(routes.auth.googleStart(callbackUrl)) : undefined}
          style={googleEnabled ? SOCIAL_BUTTON_STYLE : SOCIAL_BUTTON_DISABLED_STYLE}
        />
        <SocialButton
          provider="apple"
          label="Apple · bientôt"
          disabled
          title="Connexion Apple bientôt disponible"
          style={SOCIAL_BUTTON_DISABLED_STYLE}
        />
      </div>
      {googleEnabled && (
        // Signing in with Google can create the account: the terms are accepted here.
        <p className="text-xs text-auth-ink-muted">
          Avec Google, vous acceptez les{" "}
          <TextLink href={routes.main.termsOfSale} target="_blank" rel="noopener noreferrer">
            conditions générales
          </TextLink>{" "}
          et la{" "}
          <TextLink href={routes.main.privacyPolicy} target="_blank" rel="noopener noreferrer">
            politique de confidentialité
          </TextLink>
          .
        </p>
      )}
    </div>
  );
}
