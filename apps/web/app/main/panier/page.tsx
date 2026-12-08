import { verifySession } from "@/src/features/auth/server";
import { routes } from "@/src/lib/routing/routes";
import { CartView } from "@/src/components/cart/cart-view";

interface PageProps {
  searchParams: Promise<{ retrait?: string }>;
}

/** `?retrait=coordonnees`: sent back from checkout because the shop hasn't published its phone/address yet. */
export default async function CartPage({ searchParams }: PageProps) {
  await verifySession(routes.main.cart);
  const { retrait } = await searchParams;
  return <CartView checkoutUnavailable={retrait === "coordonnees"} />;
}
