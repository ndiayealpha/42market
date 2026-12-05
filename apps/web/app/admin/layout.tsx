import type { Metadata } from "next";

import { AdminShell } from "@/src/features/admin/AdminShell";
import { verifyAdminSession } from "@/src/features/auth/server";
import { routes } from "@/src/lib/routing/routes";

export const metadata: Metadata = { title: "Administration | 42 Markets", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await verifyAdminSession(routes.admin.root);
  return <AdminShell>{children}</AdminShell>;
}
