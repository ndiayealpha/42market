import { AdminPage } from "@/src/features/admin/AdminShell";
import { AdminNewsletterView } from "@/src/features/admin/AdminNewsletterView";

export default function Page() {
  return (
    <AdminPage title="Newsletter">
      <AdminNewsletterView />
    </AdminPage>
  );
}
