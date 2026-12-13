import { redirect } from "next/navigation";

import { routes } from "@/src/lib/routing/routes";

/** Old address of the contact messages: they now live under "Clients & Support". */
export default function AdminMessagesPage() {
  redirect(routes.admin.messages);
}
