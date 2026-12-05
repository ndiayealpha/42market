"use client";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useToast } from "@/src/providers/toast-provider";

/** "Partager" copies the real URL; "Imprimer" calls the real browser print dialog. No "Sauvegarder": the API has no "article" favorite kind, and a toggle lost on reload would only pretend to save. */
export function ArticleActionBar() {
  const toast = useToast();

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.show("Lien de l'article copié.", "success");
    } catch {
      toast.show("Impossible de copier le lien.", "error");
    }
  }

  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Partager l'article" onClick={handleShare} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-catalog-chip">
        <Icon name="share" size={16} className="text-muted-foreground" decorative />
      </button>
      <button type="button" aria-label="Imprimer l'article" onClick={() => window.print()} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-catalog-chip">
        <Icon name="printer" size={16} className="text-muted-foreground" decorative />
      </button>
    </div>
  );
}
