import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import {
  recipeDtoSchema,
  recipesPageResponseSchema,
} from "@42markets/contracts";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import {
  createTestShop,
  deleteTestShop,
  type FixtureProduct,
} from "./helpers/shop-fixture.js";

const SHOP = "e2e-recipes-shop";
const PREFIX = "e2e-recette-";
const DAY = 86_400_000;

/** Editorial recipes from the database: listing (filters, sort, paging), detail with live products. */
describe("Recipes (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let products: FixtureProduct[];

  const list = (query: string) =>
    request(app.getHttpServer()).get(`/api/v1/recipes?${query}`).expect(200);
  /** Only this suite's recipes (the database may hold real ones). */
  const mine = (recipes: Array<{ slug: string }>) =>
    recipes
      .filter((recipe) => recipe.slug.startsWith(PREFIX))
      .map((recipe) => recipe.slug);
  const slugsParam = (...names: string[]) =>
    `slugs=${names.map((name) => PREFIX + name).join(",")}`;

  async function createRecipe(
    name: string,
    fields: {
      region: string;
      durationMinutes: number;
      publishedDaysAgo: number;
      isPublished?: boolean;
      title?: string;
      productId?: string | null;
    },
  ) {
    await prisma.client.recipe.create({
      data: {
        id: `rcp_${PREFIX}${name}`,
        slug: PREFIX + name,
        title: fields.title ?? `Recette ${name}`,
        countries: ["Sénégal"],
        region: fields.region,
        durationMinutes: fields.durationMinutes,
        servings: 4,
        difficulty: "facile",
        description: "Une recette de test.",
        imageAlt: "Plat",
        content: {
          chefTipAuthor: "Chef Test",
          chefTip: "Goûtez.",
          steps: [
            {
              order: 1,
              title: "Cuire",
              description: "Cuire 10 min.",
              durationLabel: "10 min",
            },
          ],
        },
        isPublished: fields.isPublished ?? true,
        publishedAt: new Date(Date.now() - fields.publishedDaysAgo * DAY),
        ingredients: {
          create: [
            {
              id: `ing_${PREFIX}${name}_1`,
              position: 0,
              label: "Riz brisé",
              quantityLabel: "1 kg",
              productId: fields.productId ?? null,
            },
            {
              id: `ing_${PREFIX}${name}_2`,
              position: 1,
              label: "Sel",
              quantityLabel: "1 pincée",
            },
          ],
        },
      },
    });
  }

  async function cleanup() {
    await prisma.client.recipe.deleteMany({
      where: { slug: { startsWith: PREFIX } },
    });
    await deleteTestShop(prisma, SHOP);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailerService)
      .useValue({})
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);

    await cleanup();
    ({ products } = await createTestShop(prisma, {
      slug: SHOP,
      products: [
        { slug: "riz", price: 2, stockQuantity: 10, compareAtPrice: 3 },
        { slug: "epuise", price: 1, stockQuantity: 0 },
      ],
    }));
    await createRecipe("thieb", {
      region: "afrique-ouest",
      durationMinutes: 75,
      publishedDaysAgo: 1,
      title: "Thiéboudienne",
      productId: products[0].id,
    });
    await createRecipe("yassa", {
      region: "afrique-ouest",
      durationMinutes: 45,
      publishedDaysAgo: 3,
      productId: products[1].id,
    });
    await createRecipe("colombo", {
      region: "caraibes",
      durationMinutes: 30,
      publishedDaysAgo: 2,
    });
    await createRecipe("brouillon", {
      region: "caraibes",
      durationMinutes: 10,
      publishedDaysAgo: 1,
      isPublished: false,
    });
    await createRecipe("futur", {
      region: "caraibes",
      durationMinutes: 10,
      publishedDaysAgo: -2,
    });
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it("lists published recipes only, most recent first, matching the contract", async () => {
    const response = await list(
      `${slugsParam("thieb", "yassa", "colombo", "brouillon", "futur")}&limit=50`,
    );
    expect(
      recipesPageResponseSchema.safeParse(response.body.data).success,
    ).toBe(true);
    expect(mine(response.body.data.recipes)).toEqual([
      `${PREFIX}thieb`,
      `${PREFIX}colombo`,
      `${PREFIX}yassa`,
    ]);
    expect(response.body.data.regionCounts).toEqual([
      { region: "afrique-ouest", count: 2 },
      { region: "caraibes", count: 1 },
    ]);
  });

  it("filters by region and by an accent-insensitive search, sorts by duration, and pages", async () => {
    const west = await list(
      `${slugsParam("thieb", "yassa", "colombo")}&region=afrique-ouest&sort=duration-asc`,
    );
    expect(mine(west.body.data.recipes)).toEqual([
      `${PREFIX}yassa`,
      `${PREFIX}thieb`,
    ]);
    // The region chips still count every region.
    expect(west.body.data.regionCounts).toHaveLength(2);

    const search = await list(
      `${slugsParam("thieb", "yassa", "colombo")}&q=THIEBOUDIENNE`,
    );
    expect(mine(search.body.data.recipes)).toEqual([`${PREFIX}thieb`]);

    const first = await list(
      `${slugsParam("thieb", "yassa", "colombo")}&limit=2`,
    );
    expect(first.body.data).toMatchObject({ totalCount: 3, nextCursor: 2 });
    const second = await list(
      `${slugsParam("thieb", "yassa", "colombo")}&limit=2&cursor=2`,
    );
    expect(mine(second.body.data.recipes)).toEqual([`${PREFIX}yassa`]);
    expect(second.body.data.nextCursor).toBeNull();

    await request(app.getHttpServer())
      .get("/api/v1/recipes?sort=price-asc")
      .expect(400);
  });

  it("returns a recipe with its steps and the live product behind a linked ingredient", async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/recipes/${PREFIX}thieb`)
      .expect(200);
    const recipe = response.body.data.recipe;
    expect(recipeDtoSchema.safeParse(recipe).success).toBe(true);
    expect(recipe.steps).toEqual([
      {
        order: 1,
        title: "Cuire",
        description: "Cuire 10 min.",
        durationLabel: "10 min",
      },
    ]);
    expect(recipe.ingredients[0].product).toMatchObject({
      id: products[0].id,
      price: 2,
      shopSlug: SHOP,
      isAvailable: true,
    });
    expect(recipe.ingredients[1].product).toBeNull();

    // Price and stock are read live from the product row.
    await prisma.client.product.update({
      where: { id: products[0].id },
      data: { price: 2.5, stockQuantity: 0 },
    });
    const after = await request(app.getHttpServer())
      .get(`/api/v1/recipes/${PREFIX}thieb`)
      .expect(200);
    expect(after.body.data.recipe.ingredients[0].product).toMatchObject({
      price: 2.5,
      isAvailable: false,
    });

    const soldOut = await request(app.getHttpServer())
      .get(`/api/v1/recipes/${PREFIX}yassa`)
      .expect(200);
    expect(soldOut.body.data.recipe.ingredients[0].product).toMatchObject({
      isAvailable: false,
    });
  });

  it("hides a product whose shop is not public", async () => {
    await prisma.client.shop.update({
      where: { slug: SHOP },
      data: { status: "PENDING" },
    });
    try {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/recipes/${PREFIX}thieb`)
        .expect(200);
      expect(response.body.data.recipe.ingredients[0].product).toBeNull();
    } finally {
      await prisma.client.shop.update({
        where: { slug: SHOP },
        data: { status: "ACTIVE" },
      });
    }
  });

  it("404s an unknown, unpublished or not-yet-published recipe", async () => {
    for (const slug of ["nope-nope", `${PREFIX}brouillon`, `${PREFIX}futur`]) {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/recipes/${slug}`)
        .expect(404);
      expect(response.body.code).toBe("RECIPE_NOT_FOUND");
    }
  });
});
