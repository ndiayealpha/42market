"use client";

import { useQuery } from "@tanstack/react-query";

import { catalogRepository } from "@/src/services/catalog.repository";

export function usePreorderCampaigns() {
  const query = useQuery({
    queryKey: ["preorders", "campaigns"],
    queryFn: () => catalogRepository.getPreorderCampaigns(),
  });
  return { campaigns: query.data ?? [], isLoading: query.isPending };
}
