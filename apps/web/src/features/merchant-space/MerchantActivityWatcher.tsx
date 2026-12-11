"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { describeActivity } from "@/src/domain/merchant-activity";
import { merchantOrderRepository } from "@/src/services/merchant-orders.repository";
import { useToast } from "@/src/providers/toast-provider";

/** While the back-office is open — hidden tab included: the counter is often in another tab or window. */
const POLL_EVERY_MS = 20_000;

/**
 * Mounted once by the merchant layout (keyed by the active shop): asks
 * apps/api what happened since the last poll, alerts the team (toast) about
 * new orders and customer cancellations, and refreshes every order list and
 * count. The owner and managers also get an e-mail, for when nobody has the
 * back-office open. Renders nothing.
 */
export function MerchantActivityWatcher({ shopId }: { shopId: string }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const since = useRef<string | undefined>(undefined);
  const seen = useRef(new Set<string>());

  const activity = useQuery({
    queryKey: ["merchant-activity", shopId],
    // Never replay a previous mount's events.
    gcTime: 0,
    queryFn: async () => {
      const response = await merchantOrderRepository.getActivity(since.current);
      since.current = response.untilIso;
      // Polls overlap a little on purpose (see apps/api): drop what was already shown.
      const fresh = response.events.filter((event) => !seen.current.has(event.id));
      fresh.forEach((event) => seen.current.add(event.id));
      return fresh;
    },
    refetchInterval: POLL_EVERY_MS,
    refetchIntervalInBackground: true,
    // A stale "since" after an error is fine: the next success catches up.
    retry: false,
  });

  useEffect(() => {
    const events = activity.data;
    if (!events || events.length === 0) return;
    for (const message of describeActivity(events)) toast.show(message, "info");
    queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
    queryClient.invalidateQueries({ queryKey: ["merchant-stock"] });
  }, [activity.data, queryClient, toast]);

  return null;
}
