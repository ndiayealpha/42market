import { CartView } from "@/src/components/cart/cart-view";

interface PageProps {
  searchParams: Promise<{ retrait?: string }>;
}

/**
 * Public: a visitor fills and reviews a cart without an account; the
 * checkout ("Commander", `/main/panier/retrait`) is where the session is
 * required, so the proxy sends them to log in and back there.
 * `?retrait=coordonnees`: sent back from checkout because the shop hasn't published its phone/address yet.
 */
export default async function CartPage({ searchParams }: PageProps) {
  const { retrait } = await searchParams;
  return <CartView checkoutUnavailable={retrait === "coordonnees"} />;
}
