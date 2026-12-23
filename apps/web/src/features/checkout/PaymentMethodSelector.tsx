import { Icon } from "@/src/components/atoms/Icon/Icon";
import { PAYMENT_METHOD_CONFIG, type PaymentMethodId } from "@/src/domain/checkout";

export interface PaymentMethodSelectorProps {
  storeName: string;
  /** False while the API has no payment provider configured: the card option is shown, greyed out. */
  cardPaymentEnabled?: boolean;
  value: PaymentMethodId;
  onChange: (value: PaymentMethodId) => void;
}

const METHOD_ORDER: PaymentMethodId[] = ["online", "onsite"];

/** K7 — `<fieldset>` + 2 native radio cards, built from the finalized `PAYMENT_METHOD_CONFIG` table (never a switch). */
export function PaymentMethodSelector({ storeName, cardPaymentEnabled = false, value, onChange }: PaymentMethodSelectorProps) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-bold text-mk-brown">Mode de règlement :</legend>
      <div className="flex flex-col gap-3">
        {METHOD_ORDER.map((id) => {
          const config = PAYMENT_METHOD_CONFIG[id];
          const isDisabled = id === "online" && !cardPaymentEnabled;
          const isSelected = value === id && !isDisabled;
          return (
            <label
              key={id}
              className={`flex items-start gap-3 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-mk-brown ${
                isDisabled
                  ? "cursor-not-allowed border border-mk-line bg-mk-page opacity-60"
                  : isSelected
                    ? "cursor-pointer border-2 border-mk-cocoa bg-white p-[15px]"
                    : "cursor-pointer border border-mk-line bg-mk-page hover:border-mk-brown"
              }`}
            >
              <input
                type="radio"
                name="payment-method"
                value={id}
                checked={isSelected}
                disabled={isDisabled}
                onChange={() => onChange(id)}
                className="mt-0.5 size-4 shrink-0 accent-mk-cocoa"
              />
              <Icon name={config.icon} size={18} className="shrink-0 text-mk-brown" decorative />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="text-sm font-bold text-mk-brown">{config.label}</span>
                  <span className="text-xs font-semibold text-mk-muted">{isDisabled ? "Pas encore proposé par cette épicerie" : config.mention}</span>
                </span>
                <span className="mt-1 block text-xs leading-5 text-mk-muted">{config.description(storeName)}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
