"use client";

import { Icon } from "@/src/components/atoms/Icon/Icon";
import { useToast } from "@/src/providers/toast-provider";

/** "Partager" copies the real URL. No "Sauvegarder": the API has no "article" favorite kind, and a toggle lost on reload would only pretend to save. */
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
    <button
      type="button"
      aria-label="Partager l'article"
      onClick={handleShare}
      className="flex size-8 shrink-0 items-center justify-center rounded-full border border-mk-line/60 text-mk-brown hover:bg-mk-page"
    >
      <Icon name="share" size={14} decorative />
    </button>
  );
}
