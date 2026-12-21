import { BottomNav } from "@/src/components/organisms/BottomNav/BottomNav";
import { Footer } from "@/src/components/organisms/Footer/Footer";
import { HeaderLive } from "@/src/components/organisms/Header/HeaderLive";
import { getCurrentUser } from "@/src/features/auth/server";
import { CartSync } from "@/src/lib/cart/CartSync";
import { LocationAutoDetect } from "@/src/lib/location/LocationAutoDetect";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col">
      <CartSync />
      <LocationAutoDetect />
      <HeaderLive user={user ? { name: user.name } : undefined} />
      {/* Bottom padding clears BottomNav (72px + safe area) on mobile only — BottomNav itself is md:hidden. `mk-type`: the home's type scale on every page's content from 1024px (globals.scss). */}
      <main className="mk-type mk-rounded flex-1 pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">{children}</main>
      <Footer />
      <BottomNav />
    </div>
  );
}
