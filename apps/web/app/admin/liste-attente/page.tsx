import { AdminPage } from "@/src/features/admin/AdminShell";
import { AdminWaitlistView } from "@/src/features/admin/AdminWaitlistView";

export default function Page() {
  return (
    <AdminPage title="Liste d'attente">
      <AdminWaitlistView />
    </AdminPage>
  );
}
