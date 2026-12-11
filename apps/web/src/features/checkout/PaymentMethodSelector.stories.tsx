import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";

import type { PaymentMethodId } from "@/src/domain/checkout";

import { PaymentMethodSelector, type PaymentMethodSelectorProps } from "./PaymentMethodSelector";

function Controlled(props: PaymentMethodSelectorProps) {
  const [value, setValue] = useState(props.value);
  return <PaymentMethodSelector {...props} value={value} onChange={setValue} />;
}

const meta = {
  title: "Checkout/PaymentMethodSelector",
  component: PaymentMethodSelector,
  tags: ["autodocs"],
  args: { storeName: "LoirIvoire" },
  render: (args) => <Controlled {...args} />,
} satisfies Meta<typeof PaymentMethodSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnsiteSelected: Story = {
  args: { value: "onsite" as PaymentMethodId, onChange: () => {} },
};

/** The shop has no active Stripe account: the card option is shown greyed out ("Pas encore proposé par cette épicerie"). */
export const CardComingSoon: Story = {
  args: { value: "onsite" as PaymentMethodId, cardPaymentEnabled: false, onChange: () => {} },
};

export const CardEnabled: Story = {
  args: { value: "online" as PaymentMethodId, cardPaymentEnabled: true, onChange: () => {} },
};
