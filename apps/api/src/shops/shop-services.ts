import { merchantServiceSchema, type MerchantServiceDto } from "@42markets/contracts";

/** The shop's stored services, minus any value the contract no longer knows, in the contract's order and without duplicates. */
export function toShopServices(raw: readonly string[]): MerchantServiceDto[] {
  const known = new Set(raw);
  return merchantServiceSchema.options.filter((service) => known.has(service));
}
