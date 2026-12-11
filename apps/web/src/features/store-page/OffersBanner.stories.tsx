import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { OFFERS, OFFERS_TOTAL_COUNT } from "@/src/data/store-detail.mock";

import { OffersBanner } from "./OffersBanner";

const meta = {
  title: "StorePage/OffersBanner",
  component: OffersBanner,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
  args: {
    offers: OFFERS,
    totalCount: OFFERS_TOTAL_COUNT,
    isLoading: false,
    isError: false,
    onRetry: fn(),
    onAdd: fn(),
  },
} satisfies Meta<typeof OffersBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = {
  args: { isLoading: true },
};

export const ErrorState: Story = {
  args: { isError: true },
};
