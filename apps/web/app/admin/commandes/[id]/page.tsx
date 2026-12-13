import { AdminOrderDetailView } from "@/src/features/admin/AdminOrderDetailView";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminOrderDetailView orderId={id} />;
}
