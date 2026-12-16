import type { Metadata } from "next";

import { NewsletterLinkCard } from "@/src/features/newsletter/NewsletterLinkCard";

export const metadata: Metadata = {
  title: "Me désinscrire de la newsletter | 42 Markets",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ token?: string }>;
}

/** Public — the unsubscribe link carried by every newsletter e-mail (no account). */
export default async function NewsletterUnsubscribePage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  return <NewsletterLinkCard kind="unsubscribe" token={typeof token === "string" ? token : null} />;
}
