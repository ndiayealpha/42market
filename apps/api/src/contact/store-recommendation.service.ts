import { Injectable } from "@nestjs/common";
import type { StoreRecommendationParsed, StoreRecommendationResponse, StoreRecommendationSpecialtyDto } from "@42markets/contracts";
import { createId } from "@paralleldrive/cuid2";

import { MailerService } from "../auth/mailer.service.js";
import { PrismaService } from "../prisma/prisma.service.js";

/** Same labels as apps/web's `STORE_RECOMMENDATION_SPECIALTY_LABELS` — used in the team email. */
export const STORE_RECOMMENDATION_SPECIALTY_LABELS: Record<StoreRecommendationSpecialtyDto, string> = {
  "afrique-ouest": "Afrique de l'Ouest",
  "afrique-centrale": "Afrique Centrale",
  "maghreb-orient": "Maghreb & Orient",
  "antilles-creole": "Antilles & Créole",
  "asie-monde": "Asie & Monde",
  "frais-boucherie": "Produits frais & Boucherie",
  "epices-vrac": "Épices & Vrac",
  traiteur: "Traiteur & Plats maison",
};

/** Empty strings from optional form fields are stored as NULL. */
function orNull(value: string | undefined): string | null {
  return value ? value : null;
}

@Injectable()
export class StoreRecommendationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService
  ) {}

  /** Saved first, emailed second — same rule as `ContactService.submit`: an SMTP outage never loses a recommendation. */
  async submit(input: StoreRecommendationParsed): Promise<StoreRecommendationResponse> {
    const specialties = Array.from(new Set(input.specialties));
    const email = orNull(input.email);
    const recommendation = await this.prisma.client.storeRecommendation.create({
      data: {
        id: createId(),
        shopName: input.shopName,
        area: input.area,
        address: orNull(input.address),
        specialties,
        reason: orNull(input.reason),
        shopContact: orNull(input.shopContact),
        email,
        // No address, no way to tell the visitor: never store a promise we can't keep.
        notifyWhenJoined: Boolean(email) && input.notifyWhenJoined,
      },
    });

    await this.mailer.sendStoreRecommendation({
      id: recommendation.id,
      shopName: recommendation.shopName,
      area: recommendation.area,
      address: recommendation.address,
      specialties: specialties.map((specialty) => STORE_RECOMMENDATION_SPECIALTY_LABELS[specialty]),
      reason: recommendation.reason,
      shopContact: recommendation.shopContact,
      email: recommendation.email,
      notifyWhenJoined: recommendation.notifyWhenJoined,
      createdAt: recommendation.createdAt,
    });

    return { id: recommendation.id, createdAtIso: recommendation.createdAt.toISOString() };
  }
}
