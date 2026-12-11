import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { PhotoPickButton } from "./PhotoPickButton";

const meta = {
  title: "Molecules/PhotoPickButton",
  component: PhotoPickButton,
  tags: ["autodocs"],
  args: { onPick: fn(), children: "Ajouter une photo", className: "rounded-full border px-4 py-2 text-sm" },
} satisfies Meta<typeof PhotoPickButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Disabled: Story = { args: { disabled: true, children: "Envoi…" } };
