"use client";

import type { AdminContactRequestDto, AdminContactRequestsPageResponse } from "@42markets/contracts";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/src/components/atoms/Button/Button";
import { Card } from "@/src/components/atoms/Card/Card";
import { CONTACT_MOTIF_LABELS } from "@/src/domain/contact";
import { LoadMore } from "@/src/features/catalog/LoadMore";
import { adminApi } from "@/src/lib/backend/admin-api";
import { formatLongDate, formatTime } from "@/src/lib/format";
import { useToast } from "@/src/providers/toast-provider";

/** The "Contactez-nous" inbox (also e-mailed to CONTACT_INBOX_EMAIL): oldest unhandled first, 20 at a time. */
export function AdminMessagesView() {
  const [status, setStatus] = useState<"NEW" | "HANDLED">("NEW");
  const queryClient = useQueryClient();
  const toast = useToast();
  const messages = useInfiniteQuery({
    queryKey: ["admin", "messages", status],
    queryFn: ({ pageParam }) => adminApi<AdminContactRequestsPageResponse>(`contact-requests?status=${status}&cursor=${pageParam}`),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const loaded = messages.data?.pages.flatMap((page) => page.requests) ?? [];
  const totalCount = messages.data?.pages[0]?.totalCount ?? 0;
  const setMessageStatus = useMutation({
    mutationFn: ({ id, next }: { id: string; next: "NEW" | "HANDLED" }) => adminApi<AdminContactRequestDto>(`contact-requests/${id}`, { method: "PATCH", body: { status: next } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
    onError: (error) => toast.show(error.message, "error"),
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-heading text-2xl font-extrabold text-foreground-strong">Messages de contact</h1>
      <div role="tablist" aria-label="Statut" className="flex gap-2">
        {(["NEW", "HANDLED"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={tab === status}
            onClick={() => setStatus(tab)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === status ? "bg-foreground-strong text-white" : "bg-catalog-chip text-foreground"}`}
          >
            {tab === "NEW" ? "À traiter" : "Traités"}
          </button>
        ))}
      </div>
      {messages.isLoading && <p className="text-sm text-muted-foreground">Chargement…</p>}
      {messages.isError && <p role="alert" className="text-sm text-danger">Impossible de charger les messages.</p>}
      {messages.isSuccess && loaded.length === 0 && <p className="text-sm text-muted-foreground">Aucun message ici.</p>}
      {loaded.map((message) => (
        <Card key={message.id} variant="elevated" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-heading text-base font-bold text-foreground-strong">{CONTACT_MOTIF_LABELS[message.motif]}</p>
              <p className="text-sm text-muted-foreground">
                {message.fullName} ·{" "}
                <a href={`tel:${message.phone.replace(/\s/g, "")}`} className="underline underline-offset-2">
                  {message.phone}
                </a>
                {message.shop && <> · à propos de {message.shop.name}</>}
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {formatLongDate(message.createdAtIso)} à {formatTime(message.createdAtIso)}
            </span>
          </div>
          <p className="whitespace-pre-line text-sm text-foreground">{message.message}</p>
          <Button
            variant={message.status === "NEW" ? "primary-md" : "soft"}
            className="w-fit"
            disabled={setMessageStatus.isPending}
            onClick={() => setMessageStatus.mutate({ id: message.id, next: message.status === "NEW" ? "HANDLED" : "NEW" })}
          >
            {message.status === "NEW" ? "Marquer comme traité" : "Remettre à traiter"}
          </Button>
        </Card>
      ))}
      {loaded.length > 0 && (
        <LoadMore
          displayedCount={loaded.length}
          totalCount={totalCount}
          hasMore={Boolean(messages.hasNextPage)}
          isLoading={messages.isFetchingNextPage}
          isError={false}
          onLoadMore={() => messages.fetchNextPage()}
          summaryLabel={`${loaded.length} message${loaded.length > 1 ? "s" : ""} affiché${loaded.length > 1 ? "s" : ""} sur ${totalCount}.`}
          loadMoreLabel="Afficher plus de messages"
        />
      )}
    </div>
  );
}
