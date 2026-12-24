import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { CheckoutReassuranceRow } from "./CheckoutReassuranceRow";

const meta = {
  title: "Checkout/CheckoutReassuranceRow",
  component: CheckoutReassuranceRow,
  tags: ["autodocs"],
} satisfies Meta<typeof CheckoutReassuranceRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PhoneVerified: Story = {
  args: { emailOnOrderReady: true, paymentMethod: "onsite" },
};

export const PhoneNotVerified: Story = {
  args: { emailOnOrderReady: false, paymentMethod: "online" },
};
