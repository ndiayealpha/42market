import { Icon } from "@/src/components/atoms/Icon/Icon";

export interface ConsigneNoticeProps {
  storeName: string;
}

/** Figma "Consigne de retrait en boutique" strip — the QR code really is how the counter checks a pickup (order tracking page). */
export function ConsigneNotice({ storeName }: ConsigneNoticeProps) {
  return (
    <div className="flex items-start gap-3 border border-mk-line/70 bg-mk-page p-3">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center border border-mk-line bg-white text-mk-brown">
        <Icon name="qr-code" size={18} decorative />
      </span>
      <p className="min-w-0 text-xs leading-5 text-mk-brown">
        <span className="font-bold">Consigne de retrait en boutique : </span>
        Présentez votre QR code au comptoir de {storeName} pour récupérer votre commande.
      </p>
    </div>
  );
}
