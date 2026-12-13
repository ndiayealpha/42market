import { AdminPage } from "@/src/features/admin/AdminShell";
import { AdminReviewsView } from "@/src/features/admin/AdminReviewsView";

export default function Page() {
  return (
    <AdminPage title="Avis clients">
      <AdminReviewsView />
    </AdminPage>
  );
}
