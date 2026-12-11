"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Switch } from "@/src/components/atoms/Switch/Switch";
import { useNotificationPreferences, useToggleNotificationPreference } from "@/src/hooks/useNotificationPreferences";
import { useWebPush } from "@/src/hooks/useWebPush";
import { setChimeEnabled, useChimeEnabled } from "@/src/lib/alerts/chime-preference";
import { isChimeSupported, playChime, unlockChime } from "@/src/lib/alerts/order-chime";
import { useToast } from "@/src/providers/toast-provider";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";

import { useChimeUnlocked } from "./MerchantOrderAlerts";

const ROW = "flex items-center justify-between gap-4 py-3";
const TITLE = "text-sm font-semibold text-(--merchant-ink)";
const HINT = "text-xs text-catalog-text-secondary";
const SOFT_BUTTON = "border border-catalog-line-strong bg-[#faf2f1] px-4 py-2 text-sm font-semibold text-(--merchant-ink) transition-colors hover:bg-catalog-chip disabled:opacity-50";

/** What the test reached, in one sentence for the toast. */
function describeTestResult(result: { email: string; emailSent: boolean; pushDevices: number; pushDelivered: number }): string {
  const email = result.emailSent ? `E-mail envoyé à ${result.email}.` : `L'e-mail à ${result.email} n'a pas pu partir.`;
  const push =
    result.pushDevices === 0
      ? "Aucun appareil n'a les notifications activées pour votre compte."
      : `Notification envoyée sur ${result.pushDelivered} appareil${result.pushDelivered > 1 ? "s" : ""} sur ${result.pushDevices}.`;
  return `${email} ${push}`;
}

/**
 * "Alertes de nouvelles commandes" on the dashboard: the ring in this
 * browser, notifications on this device, and a test that sends the member
 * the same push and e-mail as a real new order.
 */
export function MerchantAlertSettingsCard({ userId }: { userId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const chimeEnabled = useChimeEnabled();
  const chimeUnlocked = useChimeUnlocked();
  const webPush = useWebPush();
  const { preferences } = useNotificationPreferences(userId);
  const togglePreference = useToggleNotificationPreference(userId);
  const [isSwitchingPush, setIsSwitchingPush] = useState(false);

  const testAlert = useMutation({
    mutationFn: () => merchantOrderRepository.sendTestAlert(),
    onSuccess: (result) => {
      // The readiness checklist's "Alerte test reçue".
      void queryClient.invalidateQueries({ queryKey: ["merchant-readiness"] });
      toast.show(describeTestResult(result), result.emailSent && result.pushDelivered > 0 ? "success" : "info");
    },
    onError: (error) => toast.show(error instanceof Error ? error.message : "L'alerte test n'a pas pu être envoyée.", "error"),
  });

  async function handleChimeChange(checked: boolean) {
    setChimeEnabled(checked);
    if (checked && (await unlockChime())) playChime();
  }

  async function handlePushChange(checked: boolean) {
    if (!preferences) return;
    setIsSwitchingPush(true);
    try {
      if (checked) await webPush.enable();
      else await webPush.disable();
      togglePreference.mutate({ ...preferences, webPushEnabled: checked });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "Les notifications n'ont pas pu être activées.", "error");
    } finally {
      setIsSwitchingPush(false);
    }
  }

  const pushUnavailable = !webPush.isAvailable || webPush.permission === "unsupported";
  const pushDenied = webPush.permission === "denied";
  const pushHint = !webPush.isAvailable
    ? "Les notifications ne sont pas encore disponibles sur ce serveur."
    : webPush.permission === "unsupported"
      ? webPush.needsHomeScreen
        ? "Sur iPhone et iPad : Partager, puis « Sur l'écran d'accueil », et ouvrez 42 Markets depuis cette icône."
        : "Ce navigateur ne les prend pas en charge."
      : pushDenied
        ? "Autorisation refusée : activez-la dans les réglages du navigateur."
        : "Même téléphone verrouillé ou back-office fermé.";
  const chimeHint = !isChimeSupported()
    ? "Ce navigateur ne peut pas jouer la sonnerie."
    : chimeEnabled && !chimeUnlocked
      ? "Le navigateur attend un clic sur la page pour jouer le son."
      : "Sonne toutes les 30 secondes tant qu'une commande attend, back-office ouvert.";

  return (
    <section aria-labelledby="dashboard-alerts" className="flex flex-col border border-(--merchant-line) bg-surface p-6">
      <h3 id="dashboard-alerts" className="font-heading text-xl font-semibold text-(--merchant-ink)">
        Alertes de nouvelles commandes
      </h3>
      <p className={`mt-1 ${HINT}`}>Une commande non acceptée avant son échéance est annulée : réglez au moins un appareil qui sonne à la boutique.</p>

      <ul role="list" className="mt-3 flex flex-col divide-y divide-(--merchant-line)">
        <li className={ROW}>
          <span className="flex flex-col gap-0.5">
            <span className={TITLE}>Sonnerie sur ce navigateur</span>
            <span className={HINT}>{chimeHint}</span>
          </span>
          <Switch checked={chimeEnabled} onChange={handleChimeChange} disabled={!isChimeSupported()} aria-label="Activer la sonnerie des nouvelles commandes" />
        </li>
        <li className={ROW}>
          <span className="flex flex-col gap-0.5">
            <span className={TITLE}>Notifications sur cet appareil</span>
            <span className={HINT}>{pushHint}</span>
          </span>
          <Switch
            checked={Boolean(preferences?.webPushEnabled) && webPush.permission === "granted" && !pushUnavailable}
            onChange={handlePushChange}
            disabled={!preferences || pushUnavailable || pushDenied || webPush.isLoading || isSwitchingPush || togglePreference.isPending}
            aria-label="Activer les notifications des nouvelles commandes sur cet appareil"
          />
        </li>
      </ul>

      <div className="mt-3 flex flex-wrap gap-2.5">
        <button type="button" className={SOFT_BUTTON} disabled={!chimeEnabled || !chimeUnlocked} onClick={() => playChime()}>
          Tester la sonnerie
        </button>
        <button type="button" className={SOFT_BUTTON} disabled={testAlert.isPending} onClick={() => testAlert.mutate()}>
          {testAlert.isPending ? "Envoi…" : "Envoyer une alerte test"}
        </button>
      </div>
    </section>
  );
}
