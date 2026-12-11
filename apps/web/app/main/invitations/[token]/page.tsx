import type { InvitationPreviewDto } from "@42markets/contracts";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { verifySession } from "@/src/features/auth/server";
import { AcceptInvitationCard } from "@/src/features/merchant-space/AcceptInvitationCard";
import { publicApiUrl } from "@/src/lib/backend/public-fetch";

export const metadata: Metadata = { title: "Invitation", robots: { index: false, follow: false } };

/** The link e-mailed by "Inviter quelqu'un" — sign in first (the callback brings the person back here), then accept. */
export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await verifySession(`/main/invitations/${encodeURIComponent(token)}`);
  const response = await fetch(publicApiUrl(`/invitations/${encodeURIComponent(token)}`), { cache: "no-store" });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Impossible de charger l'invitation.");
  const { data }: { data: InvitationPreviewDto } = await response.json();

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <AcceptInvitationCard token={token} invitation={data} signedInEmail={user.email} />
    </div>
  );
}
