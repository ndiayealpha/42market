/**
 * The brand's social accounts, shown as round icons in the desktop footer
 * (Figma "Nav - Réseaux sociaux"). An icon appears only once its real URL
 * is filled in here — none is published yet, so the row stays hidden.
 */
export type SocialNetwork = "instagram" | "tiktok" | "facebook" | "youtube" | "linkedin" | "x" | "pinterest" | "whatsapp";

export const SOCIAL_LINKS: Record<SocialNetwork, string | null> = {
  instagram: null,
  tiktok: null,
  facebook: null,
  youtube: null,
  linkedin: null,
  x: null,
  pinterest: null,
  whatsapp: null,
};

/** Display order and accessible names, as in the mockup. */
export const SOCIAL_NETWORKS: Array<{ network: SocialNetwork; label: string }> = [
  { network: "instagram", label: "Instagram" },
  { network: "tiktok", label: "TikTok" },
  { network: "facebook", label: "Facebook" },
  { network: "youtube", label: "YouTube" },
  { network: "linkedin", label: "LinkedIn" },
  { network: "x", label: "X" },
  { network: "pinterest", label: "Pinterest" },
  { network: "whatsapp", label: "WhatsApp" },
];
