import type { NewArrivalProduct } from "@/src/domain/new-arrival";
import { ProductTile } from "@/src/features/catalog/ProductTile";
import { useAddProductToCart } from "@/src/hooks/useAddProductToCart";
import { useFavorites } from "@/src/hooks/useFavorites";
import { routes } from "@/src/lib/routing/routes";

export interface NewArrivalCardProps {
  product: NewArrivalProduct;
  storeName: string;
}

const STATUS_TEXT_CLASSES: Record<NewArrivalProduct["status"]["tone"], string> = {
  success: "text-mk-forest",
  danger: "text-mk-red",
};

/** A new arrival as the home's `ProductTile`: its vignette ("Avion Jeudi", "Stock limité") on the photo, the unit after the price, origin · detail, then the stock status. */
export function NewArrivalCard({ product, storeName }: NewArrivalCardProps) {
  const { addToCart, dialog } = useAddProductToCart();
  const { favoriteIds } = useFavorites();

  return (
    <>
      <ProductTile
        id={product.id}
        name={product.name}
        href={routes.main.epicerieProduit(product.storeSlug, product.productSlug)}
        storeSlug={product.storeSlug}
        image={product.image}
        price={product.price}
        priceSuffix={product.unit}
        badge={product.badge ? { label: product.badge.label, tone: product.badge.tone === "danger" ? "promo" : "light" } : null}
        meta={[product.origin, product.detail].filter(Boolean).join(" · ")}
        foot={<span className={STATUS_TEXT_CLASSES[product.status.tone]}>{product.status.label} · {storeName}</span>}
        isFavorite={favoriteIds.has(product.id)}
        onAdd={() =>
          addToCart({
            id: product.id,
            name: product.name,
            packagingLabel: product.unit.replace(/^\/\s*/, ""),
            price: product.price,
            image: product.image,
            storeSlug: product.storeSlug,
            storeName,
          })
        }
      />
      {dialog}
    </>
  );
}
