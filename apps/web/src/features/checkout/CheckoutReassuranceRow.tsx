import { Icon, type IconName } from "@/src/components/atoms/Icon/Icon";
import type { PaymentMethodId } from "@/src/domain/checkout";

export interface CheckoutReassuranceRowProps {
  /**
   * The e-mail alert tile only shows when `isPhoneVerified` is true — kept
   * as-is (N4 only asked to replace the SMS wording, not the gate): this
   * flag was never really about SMS capability specifically, it mirrors
   * whatever "verified contact info" check the Notifications page already
   * uses. Flagged in the mission report as worth a real "has a usable
   * e-mail" check instead, out of scope here.
   */
  isPhoneVerified: boolean;
  /** The payment tile follows the selected method — same wording as the order-tracking `PickupPassCard`. */
  paymentMethod: PaymentMethodId;
}

interface ReassuranceTile {
  icon: IconName;
  title: string;
  subtitle: string;
}

const EMAIL_ALERT_TILE: ReassuranceTile = { icon: "bell", title: "Alerte e-mail en direct", subtitle: "Dès que le sac est prêt" };

// Card payments are only authorized at checkout (Stripe `capture_method:
// "manual"`) and captured at pickup for the real amount; on-site payments
// take nothing online.
const PAYMENT_TILES: Record<PaymentMethodId, ReassuranceTile> = {
  online: { icon: "package", title: "Carte autorisée", subtitle: "Débitée au retrait du montant réel" },
  onsite: { icon: "package", title: "Paiement au retrait", subtitle: "Rien n'est débité en ligne" },
};

// The customer can cancel until the shop starts preparing (apps/api OrderLifecycleService.cancelByCustomer).
const CANCEL_TILE: ReassuranceTile = { icon: "check-circle", title: "Annulable", subtitle: "Tant que la préparation n'a pas commencé" };

/** K5 — Figma's row of 3 bordered tiles, from a small local config table (the e-mail tile only when `isPhoneVerified`). */
export function CheckoutReassuranceRow({ isPhoneVerified, paymentMethod }: CheckoutReassuranceRowProps) {
  const alwaysOn = [PAYMENT_TILES[paymentMethod], CANCEL_TILE];
  const tiles = isPhoneVerified ? [EMAIL_ALERT_TILE, ...alwaysOn] : alwaysOn;

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {tiles.map((tile) => (
        <li key={tile.title} className="flex items-center gap-3 border border-mk-line bg-white px-4 py-3">
          <Icon name={tile.icon} size={18} className="shrink-0 text-mk-brown" decorative />
          <span className="min-w-0">
            <span className="block text-[13px] font-bold text-mk-brown">{tile.title}</span>
            <span className="block text-xs text-mk-muted">{tile.subtitle}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
