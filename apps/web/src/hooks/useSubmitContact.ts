"use client";

import { useMutation } from "@tanstack/react-query";

import type { ContactRequestInput } from "@/src/domain/contact";
import { contactRepository } from "@/src/services/contact.repository";

export function useSubmitContact() {
  return useMutation({
    mutationFn: (input: ContactRequestInput) => contactRepository.submit(input),
  });
}
