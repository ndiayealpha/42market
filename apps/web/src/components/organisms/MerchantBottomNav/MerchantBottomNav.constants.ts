import type { BottomNavTabConfig } from "@/src/components/organisms/BottomNav/BottomNav.constants";
import { routes } from "@/src/lib/routing/routes";

export const MERCHANT_BOTTOM_NAV_TABS: BottomNavTabConfig[] = [
  { key: "tableau", label: "Tableau", icon: "home", href: routes.commercant.root },
  { key: "commandes", label: "Commandes", icon: "package", href: routes.commercant.orders },
  { key: "stocks", label: "Stocks", icon: "archive", href: routes.commercant.stocks },
  { key: "equipe", label: "Équipe", icon: "user-plus", href: routes.commercant.team },
  { key: "profil", label: "Profil", icon: "user", href: routes.commercant.profile },
];
