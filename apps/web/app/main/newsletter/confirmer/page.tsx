import type { Metadata } from "next";

import { NewsletterLinkCard } from "@/src/features/newsletter/NewsletterLinkCard";

export const metadata: Metadata = {
  title: "Confirmer mon inscription à la newsletter | 42 Markets",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ token?: string }>;
}

/** Public — opened from the newsletter confirmation e-mail (no account). */
export default async function NewsletterConfirmPage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  return <NewsletterLinkCard kind="confirm" token={typeof token === "string" ? token : null} />;
}
