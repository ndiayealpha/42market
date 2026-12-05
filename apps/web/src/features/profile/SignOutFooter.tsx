"use client";

import Link from "next/link";

import { Button } from "@/src/components/atoms/Button/Button";
import { Icon } from "@/src/components/atoms/Icon/Icon";
import { ACCOUNT_DELETION_ANCHOR } from "@/src/features/account/account-anchors";
import { useSession } from "@/src/features/auth";
import { routes } from "@/src/lib/routing/routes";

/** Deletion itself lives on the Sécurité page (password confirmation, what's erased vs kept). */
export function SignOutFooter() {
  const session = useSession();

  return (
    <div className="flex flex-col items-center gap-3">
      <Button variant="soft" className="w-full" icon={<Icon name="log-out" size={16} decorative />} onClick={() => session.logout()}>
        Déconnexion
      </Button>
      <Link href={`${routes.main.security}#${ACCOUNT_DELETION_ANCHOR}`} className="flex items-center gap-1.5 text-xs font-medium text-danger hover:underline">
        <Icon name="trash" size={14} decorative />
        Supprimer mon compte et mes données
      </Link>
    </div>
  );
}
