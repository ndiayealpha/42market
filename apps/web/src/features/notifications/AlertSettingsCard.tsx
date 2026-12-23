"use client";

import { useState } from "react";

import { ButtonLink } from "@/src/components/atoms/Button/ButtonLink";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { SettingsListItem } from "@/src/components/molecules/SettingsListItem/SettingsListItem";
import { Switch } from "@/src/components/atoms/Switch/Switch";
import { PREFERENCES_SECTION_ID } from "@/src/features/profile/preferences-section-id";
import { useNotificationPreferences, useToggleNotificationPreference } from "@/src/hooks/useNotificationPreferences";
import { useWebPush } from "@/src/hooks/useWebPush";
import { useToast } from "@/src/providers/toast-provider";
import { routes } from "@/src/lib/routing/routes";

export interface AlertSettingsCardProps {
  userId: string;
  isPhoneVerified: boolean;
}

/** N6 — "Alertes e-mail de retrait" is the exact same preference/mutation as the Profile's "Notifications" switch (rule 7): toggling either one updates both. */
export function AlertSettingsCard({ userId, isPhoneVerified }: AlertSettingsCardProps) {
  const { preferences } = useNotificationPreferences(userId);
  const toggle = useToggleNotificationPreference(userId);
  const webPush = useWebPush();
  const toast = useToast();
  const [isSwitchingPush, setIsSwitchingPush] = useState(false);

  if (!preferences) return null;

  // Captured once narrowed — a nested closure can't keep TS's `!preferences` narrowing otherwise.
  const currentPreferences = preferences;
  const webPushDenied = webPush.permission === "denied";
  const webPushUnsupported = webPush.permission === "unsupported";
  const webPushOff = !webPush.isAvailable || webPushUnsupported;
  const webPushDescription = !webPush.isAvailable
    ? "Notifications navigateur bientôt disponibles."
    : webPushUnsupported
      ? webPush.needsHomeScreen
        ? "Sur iPhone et iPad : touchez Partager, puis « Sur l'écran d'accueil », et ouvrez 42 Markets depuis cette icône."
        : "Ce navigateur ne les prend pas en charge."
      : webPushDenied
        ? "Autorisation refusée — activez-la dans les réglages du navigateur."
        : "Commande prête, rappel de retrait, ventes flash — sur cet appareil";

  /** On: permission + subscription for this browser, then the account preference. Off: the reverse. */
  async function handleWebPushChange(checked: boolean) {
    setIsSwitchingPush(true);
    try {
      if (checked) await webPush.enable();
      else await webPush.disable();
      toggle.mutate({ ...currentPreferences, webPushEnabled: checked });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "Les notifications n'ont pas pu être activées.", "error");
    } finally {
      setIsSwitchingPush(false);
    }
  }

  return (
    <section aria-labelledby="alert-settings-title" className="flex flex-col gap-1 border border-mk-line bg-white p-2">
      <div className="mx-2 flex items-center justify-between gap-2 border-b border-mk-line pt-2 pb-3">
        <h2 id="alert-settings-title" className="font-heading text-lg font-bold text-mk-brown">
          Réglages des alertes
        </h2>
        <Icon name="sliders" size={16} className="text-mk-muted" decorative />
      </div>

      <ul role="list" className="flex flex-col divide-y divide-catalog-line">
        <li>
          <SettingsListItem
            title="Notifications Web"
            description={webPushDescription}
            trailing="switch"
          >
            <Switch
              checked={currentPreferences.webPushEnabled && !webPushDenied && !webPushOff}
              onChange={handleWebPushChange}
              disabled={webPushOff || webPushDenied || webPush.isLoading || isSwitchingPush || toggle.isPending}
              aria-label="Activer les notifications web"
            />
          </SettingsListItem>
        </li>
        <li>
          <SettingsListItem
            title="Alertes e-mail de retrait"
            description={isPhoneVerified ? "Quand la commande est au comptoir" : "Numéro non vérifié — voir Informations personnelles"}
            trailing="switch"
          >
            <Switch
              checked={currentPreferences.emailOnOrderReady}
              onChange={(checked) => toggle.mutate({ ...currentPreferences, emailOnOrderReady: checked })}
              disabled={!isPhoneVerified || toggle.isPending}
              aria-label="Activer les alertes e-mail de retrait"
            />
          </SettingsListItem>
        </li>
        <li>
          <SettingsListItem title="Gazette des terroirs" description="Résumé hebdo des recettes et arrivages" trailing="switch">
            <Switch
              checked={currentPreferences.terroirNewsletter}
              onChange={(checked) => toggle.mutate({ ...currentPreferences, terroirNewsletter: checked })}
              disabled={toggle.isPending}
              aria-label="S'abonner à la gazette des terroirs"
            />
          </SettingsListItem>
        </li>
      </ul>

      <ButtonLink
        href={`${routes.main.profile}#${PREFERENCES_SECTION_ID}`}
        variant="soft"
        className="mx-2 mb-2 justify-center border border-mk-line !bg-mk-page hover:!bg-mk-sand"
      >
        Gérer toutes mes préférences
      </ButtonLink>
    </section>
  );
}
