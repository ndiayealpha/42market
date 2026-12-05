import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GazetteCta } from "./GazetteCta";

const meta = {
  title: "Molecules/GazetteCta",
  component: GazetteCta,
} satisfies Meta<typeof GazetteCta>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Light: Story = {};
export const Dark: Story = { args: { tone: "dark" }, parameters: { backgrounds: { default: "dark" } } };
