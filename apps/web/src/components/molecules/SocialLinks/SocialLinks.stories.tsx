import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SocialLinks } from "./SocialLinks";

const meta = {
  title: "Molecules/SocialLinks",
  component: SocialLinks,
  tags: ["autodocs"],
} satisfies Meta<typeof SocialLinks>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Example handles only (the real accounts are still to be provided). */
export const Default: Story = {
  args: {
    links: [
      { label: "Instagram", href: "https://instagram.com/exemple", icon: "instagram" },
      { label: "Facebook", href: "https://facebook.com/exemple", icon: "facebook" },
    ],
  },
};
