"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { buildLoginUrl } from "@/src/lib/routing/routes";

/** Sends a visitor whose action needs an account to the login page, coming back to the page they were on. */
export function useSignInRedirect() {
  const router = useRouter();
  return useCallback(() => {
    const here = `${window.location.pathname}${window.location.search}`;
    router.push(buildLoginUrl(here));
  }, [router]);
}
