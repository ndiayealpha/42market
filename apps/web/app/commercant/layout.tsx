import { MerchantBottomNav } from "@/src/components/organisms/MerchantBottomNav/MerchantBottomNav";
import { getCurrentUser } from "@/src/features/auth/server";
import { resolveActiveShop } from "@/src/features/merchant-space/server";
import { MerchantActivityWatcher } from "@/src/features/merchant-space/MerchantActivityWatcher";
import { MerchantOrderAlerts } from "@/src/features/merchant-space/MerchantOrderAlerts";
import { MerchantShell } from "@/src/features/merchant-space/MerchantShell";
import { PendingShopBanner } from "@/src/features/merchant-space/SpaceSwitcher";

/**
 * The merchant back-office's own shell (`MerchantShell`): sidebar at ≥lg
 * (drawer below), sticky top header that pages fill through
 * `MerchantPageHeader`. Mobile keeps the dedicated `MerchantBottomNav`
 * (`md:hidden`). Each page still runs `verifyMerchantSession` (membership
 * check) itself — this layout only reads the same memoized shop list to
 * render the chrome.
 */
export default async function MerchantLayout({ children }: { children: React.ReactNode }) {
  const [user, { shops, activeShop }] = await Promise.all([getCurrentUser(), resolveActiveShop()]);

  return (
    <>
      <MerchantShell userName={user?.name ?? ""} shops={shops} activeShop={activeShop}>
        {activeShop && <PendingShopBanner shop={activeShop} />}
        {/* Keyed by shop: switching shops starts a fresh "since". */}
        {activeShop && <MerchantActivityWatcher key={activeShop.id} shopId={activeShop.id} />}
        {activeShop && <MerchantOrderAlerts key={`alerts-${activeShop.id}`} />}
        {children}
      </MerchantShell>
      <MerchantBottomNav />
    </>
  );
}
