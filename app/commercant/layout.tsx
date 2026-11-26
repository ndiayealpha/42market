import { MerchantBottomNav } from "@/src/components/organisms/MerchantBottomNav/MerchantBottomNav";
import { MerchantFooter } from "@/src/components/organisms/MerchantFooter/MerchantFooter";
import { MerchantHeader } from "@/src/components/organisms/MerchantHeader/MerchantHeader";
import { getCurrentUser } from "@/src/features/auth/server";

/**
 * The merchant back-office's own shell. Mobile keeps the dedicated
 * `MerchantBottomNav` (`md:hidden`); desktop instead gets its own web site
 * chrome (`MerchantHeader`/`MerchantFooter`, both `hidden md:block`) so the
 * journey reads as a real web back-office there, not a mobile layout simply
 * stretched wide — still deliberately distinct from `app/main/layout.tsx`'s
 * customer `HeaderLive`/`Footer` (different destinations, no cart/favorites).
 */
export default async function MerchantLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MerchantHeader merchantName={user?.name} />
      {/* Bottom padding clears MerchantBottomNav (72px + safe area) on mobile only — it's md:hidden. */}
      <main className="flex-1 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
      <MerchantFooter />
      <MerchantBottomNav />
    </div>
  );
}
