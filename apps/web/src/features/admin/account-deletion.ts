import type { AdminUserDetail } from "@42markets/contracts";

/** Why this account can't be deleted from the back-office — apps/api enforces the same rules. */
export function deletionBlocker(user: Pick<AdminUserDetail, "role" | "shops">): string | null {
  // Covers one's own account: whoever reads this screen is an administrator.
  if (user.role === "ADMIN") return "Un compte administrateur (dont le vôtre) ne se supprime pas depuis cet écran : le rôle doit d'abord être retiré par un autre administrateur.";
  const owned = user.shops.filter((shop) => shop.role === "OWNER");
  if (owned.length > 0) return `Ce compte est propriétaire de ${owned.map((shop) => `« ${shop.name} »`).join(", ")} : transférez ou fermez l'épicerie avant de supprimer le compte.`;
  return null;
}

export function confirmsEmail(typed: string, email: string): boolean {
  return typed.trim().toLowerCase() === email.toLowerCase();
}
