import { MerchantBottomNav } from "@/src/components/organisms/MerchantBottomNav/MerchantBottomNav";
import { MerchantFooter } from "@/src/components/organisms/MerchantFooter/MerchantFooter";
import { MerchantHeader } from "@/src/components/organisms/MerchantHeader/MerchantHeader";
import { getCurrentUser } from "@/src/features/auth/server";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { MerchantActivityWatcher } from "@/src/features/merchant-space/MerchantActivityWatcher";
import { PendingShopBanner, SpaceSwitcher } from "@/src/features/merchant-space/SpaceSwitcher";

/**
 * The merchant back-office's own shell. Mobile keeps the dedicated
 * `MerchantBottomNav` (`md:hidden`) plus a slim space-switcher strip;
 * desktop gets `MerchantHeader`/`MerchantFooter` (`hidden md:block`).
 * Each page still runs `verifyMerchantSession` (membership check) itself —
 * this layout only reads the same memoized shop list to render the chrome.
 */
export default async function MerchantLayout({ children }: { children: React.ReactNode }) {
  const [user, { shops, activeShop }] = await Promise.all([getCurrentUser(), resolveActiveShop()]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MerchantHeader merchantName={user?.name} switcher={activeShop ? <SpaceSwitcher shops={shops} activeShopId={activeShop.id} /> : undefined} />
      {activeShop && (
        <div className="border-b border-border bg-surface px-4 py-2 md:hidden">
          <SpaceSwitcher shops={shops} activeShopId={activeShop.id} variant="bar" />
        </div>
      )}
      {activeShop && <PendingShopBanner shop={activeShop} />}
      {/* Keyed by shop: switching shops starts a fresh "since". */}
      {activeShop && <MerchantActivityWatcher key={activeShop.id} shopId={activeShop.id} />}
      {/* Bottom padding clears MerchantBottomNav (72px + safe area) on mobile only — it's md:hidden. */}
      <main className="flex-1 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
      <MerchantFooter />
      <MerchantBottomNav />
    </div>
  );
}
