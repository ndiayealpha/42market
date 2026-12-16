"use client";

import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";

import { newsletterRepository } from "@/src/services/newsletter.repository";

/**
 * Footer "Newsletter Bons Plans" (Figma): one e-mail field and "S'inscrire".
 * Double opt-in — nothing counts until the e-mailed link is clicked, and
 * the answer is the same whether the address was already listed.
 */
export function NewsletterFooterForm() {
  const [email, setEmail] = useState("");
  const messageId = useId();
  const subscribe = useMutation({ mutationFn: (address: string) => newsletterRepository.subscribe({ email: address }) });

  if (subscribe.isSuccess) {
    return (
      <p role="status" className="text-xs leading-4 text-mk-ink">
        Vérifiez votre boîte mail : un lien de confirmation vient de vous être envoyé.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          subscribe.mutate(email);
        }}
        className="flex h-9 w-full overflow-hidden border border-mk-line p-px"
        aria-describedby={messageId}
      >
        <label htmlFor={`${messageId}-email`} className="sr-only">
          Votre adresse e-mail
        </label>
        <input
          id={`${messageId}-email`}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Votre adresse email..."
          className="min-w-0 flex-1 bg-mk-page px-3 text-xs text-mk-ink outline-none placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground-strong"
        />
        <button
          type="submit"
          disabled={subscribe.isPending}
          className="shrink-0 bg-foreground px-4 text-xs leading-4 font-semibold whitespace-nowrap text-white hover:bg-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white disabled:opacity-70"
        >
          {subscribe.isPending ? "Un instant…" : "S'inscrire ›"}
        </button>
      </form>
      <p id={messageId} role={subscribe.isError ? "alert" : undefined} className={`text-[10px] leading-[15px] ${subscribe.isError ? "text-mk-red" : "text-ink-muted"}`}>
        {subscribe.isError ? subscribe.error.message : "Désinscription en un clic dans chaque e-mail."}
      </p>
    </div>
  );
}
