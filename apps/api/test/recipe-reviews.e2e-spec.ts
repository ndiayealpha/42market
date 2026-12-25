import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { recipeDtoSchema, recipeReviewsPageResponseSchema } from "@42markets/contracts";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { deleteTestUsers } from "./helpers/shop-fixture.js";

const SLUG = "e2e-avis-recette";
const DRAFT = "e2e-avis-recette-brouillon";

/** Customers' reviews of a recipe: public list, signed-in write (one per customer), rating on the recipe, no review until a customer writes one. */
describe("Recipe reviews (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = { jane: "e2e-recipe-reviews-jane@example.com", paul: "e2e-recipe-reviews-paul@example.com" };
  type Session = { userId: string; accessToken: string };
  let jane: Session;
  let paul: Session;

  const auth = (user: Session) => ({ Authorization: `Bearer ${user.accessToken}` });
  const post = (slug: string, body: Record<string, unknown>, by?: Session) => {
    const call = request(app.getHttpServer()).post(`/api/v1/recipes/${slug}/reviews`);
    return (by ? call.set(auth(by)) : call).send(body);
  };
  const reviews = (query = "") => request(app.getHttpServer()).get(`/api/v1/recipes/${SLUG}/reviews${query}`);
  const detail = async () => (await request(app.getHttpServer()).get(`/api/v1/recipes/${SLUG}`).expect(200)).body.data.recipe;

  async function createRecipe(slug: string, isPublished: boolean) {
    await prisma.client.recipe.create({
      data: {
        id: `rcp_${slug}`,
        slug,
        title: "Recette avis",
        countries: ["Sénégal"],
        region: "afrique-ouest",
        durationMinutes: 30,
        servings: 4,
        difficulty: "facile",
        description: "Une recette de test.",
        imageAlt: "Plat",
        content: { chefTipAuthor: "Chef Test", chefTip: "Goûtez.", steps: [] },
        isPublished,
      },
    });
  }

  async function cleanup() {
    await prisma.client.recipe.deleteMany({ where: { slug: { in: [SLUG, DRAFT] } } });
    await deleteTestUsers(prisma, Object.values(emails));
  }

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = {
      sendVerificationEmail: async (to, _firstName, token) => {
        sentEmails.push({ to, token, kind: "verify" });
      },
      sendPasswordResetEmail: async () => {},
      sendOrderNotice: async () => true,
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await cleanup();
    jane = await registerAndLogin(app, sentEmails, { email: emails.jane, firstName: "Jane", lastName: "Doe" });
    paul = await registerAndLogin(app, sentEmails, { email: emails.paul, firstName: "Paul", lastName: "Martin" });
    await createRecipe(SLUG, true);
    await createRecipe(DRAFT, false);
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it("starts with no rating and no review: nothing is invented", async () => {
    const recipe = await detail();
    expect(recipeDtoSchema.safeParse(recipe).success).toBe(true);
    expect(recipe).toMatchObject({ ratingAverage: null, reviewCount: 0, prepMinutes: null, cookMinutes: null });

    const page = await reviews().expect(200);
    expect(recipeReviewsPageResponseSchema.safeParse(page.body.data).success).toBe(true);
    expect(page.body.data).toMatchObject({ reviews: [], ratingAverage: null, reviewCount: 0, totalCount: 0, nextCursor: null });
  });

  it("needs a signed-in customer, a 1-5 integer rating and a reasonable comment", async () => {
    await post(SLUG, { rating: 5 }).expect(401);
    await post(SLUG, { rating: 0 }, jane).expect(400);
    await post(SLUG, { rating: 6 }, jane).expect(400);
    await post(SLUG, { rating: 3.5 }, jane).expect(400);
    await post(SLUG, {}, jane).expect(400);
    await post(SLUG, { rating: 4, comment: "x".repeat(1001) }, jane).expect(400);
    expect(await prisma.client.recipeReview.count({ where: { recipeId: `rcp_${SLUG}` } })).toBe(0);
  });

  it("publishes a review, shows it with the author's first name and initial, and rates the recipe", async () => {
    const created = await post(SLUG, { rating: 4, comment: "  Délicieux, le riz est parfait.  " }, jane).expect(200);
    expect(created.body.data).toMatchObject({
      review: { authorName: "Jane D.", rating: 4, comment: "Délicieux, le riz est parfait." },
      ratingAverage: 4,
      reviewCount: 1,
    });

    const page = await reviews().expect(200);
    expect(recipeReviewsPageResponseSchema.safeParse(page.body.data).success).toBe(true);
    expect(page.body.data).toMatchObject({ ratingAverage: 4, reviewCount: 1, totalCount: 1 });
    expect(page.body.data.reviews).toHaveLength(1);
    // The reviewer's e-mail and id never leave the API.
    expect(JSON.stringify(page.body)).not.toContain(emails.jane);
    expect(JSON.stringify(page.body)).not.toContain(jane.userId);

    expect(await detail()).toMatchObject({ ratingAverage: 4, reviewCount: 1 });
    const listing = await request(app.getHttpServer()).get(`/api/v1/recipes?slugs=${SLUG}`).expect(200);
    expect(listing.body.data.recipes[0]).toMatchObject({ slug: SLUG, ratingAverage: 4, reviewCount: 1 });
  });

  it("keeps one review per customer and recipe: submitting again edits it", async () => {
    await post(SLUG, { rating: 5, comment: null }, jane).expect(200);
    expect(await prisma.client.recipeReview.count({ where: { recipeId: `rcp_${SLUG}`, userId: jane.userId } })).toBe(1);
    expect(await detail()).toMatchObject({ ratingAverage: 5, reviewCount: 1 });
    const page = await reviews().expect(200);
    expect(page.body.data.reviews[0]).toMatchObject({ rating: 5, comment: null });
  });

  it("averages the published reviews (one decimal), newest first, and pages", async () => {
    await post(SLUG, { rating: 4, comment: "Très bien." }, paul).expect(200);
    expect(await detail()).toMatchObject({ ratingAverage: 4.5, reviewCount: 2 });

    const first = await reviews("?limit=1").expect(200);
    expect(first.body.data).toMatchObject({ totalCount: 2, nextCursor: 1, ratingAverage: 4.5 });
    expect(first.body.data.reviews.map((entry: { authorName: string }) => entry.authorName)).toEqual(["Paul M."]);
    const second = await reviews("?limit=1&cursor=1").expect(200);
    expect(second.body.data.nextCursor).toBeNull();
    expect(second.body.data.reviews.map((entry: { authorName: string }) => entry.authorName)).toEqual(["Jane D."]);
  });

  it("leaves a review the team hid out of the list and the rating, and doesn't let it be republished", async () => {
    await prisma.client.recipeReview.updateMany({ where: { recipeId: `rcp_${SLUG}`, userId: paul.userId }, data: { status: "HIDDEN" } });
    expect(await detail()).toMatchObject({ ratingAverage: 5, reviewCount: 1 });
    const page = await reviews().expect(200);
    expect(page.body.data.reviews.map((entry: { authorName: string }) => entry.authorName)).toEqual(["Jane D."]);

    const blocked = await post(SLUG, { rating: 1 }, paul);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe("REVIEW_HIDDEN");
  });

  it("treats an unknown or unpublished recipe as not found", async () => {
    await request(app.getHttpServer()).get("/api/v1/recipes/e2e-avis-inconnue/reviews").expect(404);
    await post("e2e-avis-inconnue", { rating: 5 }, jane).expect(404);
    await request(app.getHttpServer()).get(`/api/v1/recipes/${DRAFT}/reviews`).expect(404);
    await post(DRAFT, { rating: 5 }, jane).expect(404);
  });

  it("deletes a customer's reviews with their account", async () => {
    await deleteTestUsers(prisma, [emails.paul]);
    expect(await prisma.client.recipeReview.count({ where: { recipeId: `rcp_${SLUG}`, userId: paul.userId } })).toBe(0);
  });
});
