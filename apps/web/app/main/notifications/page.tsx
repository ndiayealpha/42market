import type { Metadata } from "next";

import { parseNotificationCategoryFilter, parseNotificationStatusFilter } from "@/src/domain/notifications";
import { verifySession } from "@/src/features/auth/server";
import { NotificationsView } from "@/src/features/notifications/NotificationsView";
import { routes } from "@/src/lib/routing/routes";

interface PageProps {
  searchParams: Promise<{ statut?: string; categorie?: string }>;
}

export const metadata: Metadata = {
  title: "Notifications | 42 Markets",
  robots: { index: false, follow: false },
};

/** Protected (rule 7), same `verifySession` pattern as the Favoris page. */
export default async function NotificationsPage({ searchParams }: PageProps) {
  const user = await verifySession(routes.main.notifications);
  const { statut, categorie } = await searchParams;

  return (
    <NotificationsView
      // Real time: notifications come from the database now, so "Aujourd'hui"/"Hier" must follow the real clock.
      now={new Date()}
      userId={user.id}
      statusFilter={parseNotificationStatusFilter(statut)}
      categoryFilter={parseNotificationCategoryFilter(categorie)}
    />
  );
}
