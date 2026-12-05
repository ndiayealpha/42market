"use client";

import { useMutation } from "@tanstack/react-query";

import type { MerchantApplicationInput } from "@/src/domain/merchant";
import { MerchantApplicationError, merchantRepository } from "@/src/services/merchant.repository";
import { UploadError, uploadsRepository } from "@/src/services/uploads.repository";

/** Uploads the Kbis first (stored privately, only the platform team reads it), then sends the application pointing at it. */
export function useSubmitMerchantApplication() {
  return useMutation({
    mutationFn: async ({ input, kbisFile }: { input: MerchantApplicationInput; kbisFile: File }) => {
      let kbis;
      try {
        kbis = await uploadsRepository.uploadKbis(kbisFile);
      } catch (error) {
        const message = error instanceof UploadError ? error.message : "L'envoi du Kbis a échoué.";
        throw new MerchantApplicationError(message, { kbisFileName: message });
      }
      return merchantRepository.submit({ ...input, kbisFileName: kbis.fileName, kbisStorageKey: kbis.key });
    },
  });
}
