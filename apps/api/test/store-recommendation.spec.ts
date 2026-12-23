import { storeRecommendationSchema } from "@42markets/contracts";

import type { MailerService } from "../src/auth/mailer.service.js";
import type { StoreRecommendationEmail } from "../src/auth/mailer.templates.js";
import { storeRecommendationEmailHtml } from "../src/auth/mailer.templates.js";
import { StoreRecommendationService } from "../src/contact/store-recommendation.service.js";
import type { PrismaService } from "../src/prisma/prisma.service.js";

const valid = { shopName: "Épicerie Soleil d'Or", area: "Bellevue" };

describe("storeRecommendationSchema", () => {
  it("accepts the two required fields alone, with defaults", () => {
    expect(storeRecommendationSchema.parse(valid)).toEqual({ ...valid, specialties: [], notifyWhenJoined: false });
  });

  it("rejects a missing shop name or area", () => {
    expect(storeRecommendationSchema.safeParse({ area: "Bellevue" }).success).toBe(false);
    expect(storeRecommendationSchema.safeParse({ shopName: "Soleil", area: " " }).success).toBe(false);
  });

  it("rejects an unknown specialty and an invalid email", () => {
    expect(storeRecommendationSchema.safeParse({ ...valid, specialties: ["inconnu"] }).success).toBe(false);
    expect(storeRecommendationSchema.safeParse({ ...valid, email: "pas-un-email" }).success).toBe(false);
  });

  it("requires an email to be told when the shop joins", () => {
    const result = storeRecommendationSchema.safeParse({ ...valid, notifyWhenJoined: true });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["email"]);
    expect(storeRecommendationSchema.safeParse({ ...valid, notifyWhenJoined: true, email: " Awa@Example.fr " }).data?.email).toBe("awa@example.fr");
  });
});

describe("StoreRecommendationService", () => {
  function setup(options: { smtpUp?: boolean } = {}) {
    const created: Record<string, unknown>[] = [];
    const sent: StoreRecommendationEmail[] = [];
    const prisma = {
      client: {
        storeRecommendation: {
          create: async ({ data }: { data: Record<string, unknown> }) => {
            const row = { ...data, status: "NEW", handledAt: null, createdAt: new Date("2026-12-23T10:00:00Z") };
            created.push(row);
            return row;
          },
        },
      },
    } as unknown as PrismaService;
    const mailer = {
      sendStoreRecommendation: async (email: StoreRecommendationEmail) => {
        if (options.smtpUp === false) return false;
        sent.push(email);
        return true;
      },
    } as unknown as MailerService;
    return { service: new StoreRecommendationService(prisma, mailer), created, sent };
  }

  it("saves the recommendation, then emails the team with French specialty labels", async () => {
    const { service, created, sent } = setup();
    const input = storeRecommendationSchema.parse({
      ...valid,
      address: "",
      specialties: ["afrique-ouest", "epices-vrac", "afrique-ouest"],
      email: "awa@example.fr",
      notifyWhenJoined: true,
    });

    const response = await service.submit(input);

    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ shopName: valid.shopName, address: null, specialties: ["afrique-ouest", "epices-vrac"], notifyWhenJoined: true });
    expect(sent[0]).toMatchObject({ id: response.id, specialties: ["Afrique de l'Ouest", "Épices & Vrac"], email: "awa@example.fr" });
    expect(response.createdAtIso).toBe("2026-12-23T10:00:00.000Z");
  });

  it("keeps the recommendation when the email can't be sent", async () => {
    const { service, created } = setup({ smtpUp: false });
    await expect(service.submit(storeRecommendationSchema.parse(valid))).resolves.toHaveProperty("id");
    expect(created).toHaveLength(1);
  });

  it("escapes user input in the team email", () => {
    const html = storeRecommendationEmailHtml("42 Markets", {
      id: "r1",
      shopName: "<script>x</script>",
      area: "Bellevue",
      address: null,
      specialties: [],
      reason: null,
      shopContact: null,
      email: null,
      notifyWhenJoined: false,
      createdAt: new Date("2026-12-23T10:00:00Z"),
    });
    expect(html).not.toContain("<script>x</script>");
  });
});
