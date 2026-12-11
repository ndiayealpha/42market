import { Injectable } from "@nestjs/common";
import type { ContactMotifDto, ContactRequestInput, ContactRequestResponse } from "@42markets/contracts";
import type { ContactMotif } from "@42markets/db";
import { createId } from "@paralleldrive/cuid2";

import { MailerService } from "../auth/mailer.service.js";
import { AppError } from "../common/app-error.js";
import { PrismaService } from "../prisma/prisma.service.js";

/** Same labels as apps/web's `CONTACT_MOTIF_LABELS` — used in the team email. */
export const CONTACT_MOTIF_LABELS: Record<ContactMotifDto, string> = {
  panier: "Question sur un panier Click & Collect",
  "produit-introuvable": "Produit introuvable",
  commande: "Suivi de commande",
  probleme: "Signaler un problème",
  partenariat: "Devenir partenaire",
  autre: "Autre demande",
};

/** `produit-introuvable` ↔ Prisma's `PRODUIT_INTROUVABLE`. */
export function toDbMotif(motif: ContactMotifDto): ContactMotif {
  return motif.toUpperCase().replaceAll("-", "_") as ContactMotif;
}

@Injectable()
export class ContactService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService
  ) {}

  /** Saved first, emailed second: an SMTP outage never loses a message (the future admin page reads the table, not the inbox). */
  async submit(input: ContactRequestInput): Promise<ContactRequestResponse> {
    const shop = input.storeSlug
      ? await this.prisma.client.shop.findUnique({ where: { slug: input.storeSlug }, select: { id: true, name: true } })
      : null;
    if (input.storeSlug && !shop) {
      throw AppError.badRequest("SHOP_NOT_FOUND", "Cette épicerie est introuvable.", [{ field: "storeSlug", message: "Épicerie introuvable." }]);
    }

    const request = await this.prisma.client.contactRequest.create({
      data: {
        id: createId(),
        fullName: input.fullName,
        phone: input.phone,
        motif: toDbMotif(input.motif),
        shopId: shop?.id ?? null,
        message: input.message,
      },
    });

    await this.mailer.sendContactRequest({
      id: request.id,
      fullName: request.fullName,
      phone: request.phone,
      motifLabel: CONTACT_MOTIF_LABELS[input.motif],
      shopName: shop?.name ?? null,
      message: request.message,
      createdAt: request.createdAt,
    });

    return { id: request.id, createdAtIso: request.createdAt.toISOString() };
  }
}
