"use client";

import { useRouter } from "next/navigation";

import { routes } from "@/src/lib/routing/routes";

import { CatalogAdderActions, CatalogAdderBody, useCatalogAdder } from "./MerchantProductAddSheet";
import { MerchantPageHeader } from "./MerchantPageHeader";

/** "Ajouter des produits" as a page (deep link, phones) — the same search → price flow as the Stocks overlay. */
export function MerchantProductCreateView({ canWrite = true }: { canWrite?: boolean }) {
  const adder = useCatalogAdder();
  const router = useRouter();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6 pb-24 md:px-6 md:pb-12 xl:px-0">
      <MerchantPageHeader title="Ajouter des produits" backHref={routes.commercant.stocks} />
      <div className="bg-(--merchant-canvas,var(--background))">
        <CatalogAdderBody adder={adder} canWrite={canWrite} />
      </div>
      <div className="sticky bottom-0 flex gap-3 border-t border-(--merchant-line-soft,var(--catalog-line)) bg-surface py-3 md:static md:border-0 md:bg-transparent">
        <CatalogAdderActions adder={adder} onClose={() => router.push(routes.commercant.stocks)} closeLabel="Terminer" />
      </div>
    </div>
  );
}
