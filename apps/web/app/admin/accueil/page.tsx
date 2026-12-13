import { AdminPage } from "@/src/features/admin/AdminShell";
import { AdminHomePromosView } from "@/src/features/admin/home-promos/AdminHomePromosView";

export default function Page() {
  return (
    <AdminPage title="Page d'accueil">
      <AdminHomePromosView />
    </AdminPage>
  );
}
