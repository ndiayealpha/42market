import type { Metadata } from "next";

import { WaitlistLinkCard } from "@/src/features/waitlist/WaitlistLinkCard";

export const metadata: Metadata = {
  title: "Confirmer mon inscription | 42 Markets",
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ token?: string }>;
}

/** Public — opened from a waitlist e-mail (no account). */
export default async function WaitlistPage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  return <WaitlistLinkCard kind="confirm" token={typeof token === "string" ? token : null} />;
}
