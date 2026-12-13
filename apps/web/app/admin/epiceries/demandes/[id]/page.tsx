import { AdminApplicationDossierView } from "@/src/features/admin/AdminApplicationsView";

export default async function AdminApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminApplicationDossierView applicationId={id} />;
}
