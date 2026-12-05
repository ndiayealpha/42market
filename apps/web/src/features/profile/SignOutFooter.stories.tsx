import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { SignOutFooter } from "./SignOutFooter";

const meta = {
  title: "Profile/SignOutFooter",
  component: SignOutFooter,
  tags: ["autodocs"],
} satisfies Meta<typeof SignOutFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Deletion happens on the Sécurité page, after a password confirmation. */
export const DeletionLinksToSecurityPage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const link = canvas.getByRole("link", { name: /Supprimer mon compte/i });
    await expect(link).toHaveAttribute("href", "/main/securite#suppression");
  },
};
