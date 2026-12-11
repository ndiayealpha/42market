import type { Metadata } from "next";

import { OrdersHistoryPageView } from "@/src/features/orders/OrdersHistoryPageView";
import { verifySession } from "@/src/features/auth/server";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Mes commandes | 42 Markets",
  robots: { index: false, follow: false },
};

/** Previously 404 — `routes.main.orders` was only ever linked to, never built (see Profile's "Voir toutes mes commandes"). */
export default async function OrdersHistoryPage() {
  const user = await verifySession(routes.main.orders);
  return <OrdersHistoryPageView userId={user.id} />;
}
