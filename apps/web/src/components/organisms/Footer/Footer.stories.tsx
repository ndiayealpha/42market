import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { Footer } from "./Footer";

const meta = {
  title: "Organisms/Footer",
  component: Footer,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: { year: 2026 },
} satisfies Meta<typeof Footer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Desktop: the newsletter form (double opt-in, nothing counts before the e-mailed link). Mobile keeps the Gazette link to the profile preference. */
export const Newsletter: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByPlaceholderText("Votre adresse email...")).toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "S'inscrire ›" })).toBeInTheDocument();
    await expect(canvas.getByRole("link", { name: /Activer la Gazette/ })).toHaveAttribute("href", "/main/profile/modifier");
  },
};

// No viewport addon is installed in this project, so responsive states
// are demonstrated with a constrained container instead of a device frame.
export const Mobile: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 400 }}>
        <Story />
      </div>
    ),
  ],
};

export const Desktop: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 1280 }}>
        <Story />
      </div>
    ),
  ],
};
