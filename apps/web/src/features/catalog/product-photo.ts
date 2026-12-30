/** How a product photo sits in its storefront frame — one rule for the cards and the admin's preview of them. */
export function productPhotoClass(fit: "cover" | "contain" | undefined): string {
  return fit === "contain" ? "object-contain p-3" : "object-cover";
}
