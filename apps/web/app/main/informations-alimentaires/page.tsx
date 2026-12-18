import type { Metadata } from "next";

import { FoodInformationContent } from "@/src/features/legal/content/FoodInformationContent";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = {
  title: "Informations alimentaires, allergènes & traçabilité | 42 Markets",
  description: "Les 14 allergènes majeurs (INCO), traçabilité, chaîne du froid et allégations Halal, Bio et terroir chez les épiceries 42 Markets.",
  alternates: { canonical: routes.main.foodInformation },
};

export default function FoodInformationPage() {
  return <FoodInformationContent />;
}
