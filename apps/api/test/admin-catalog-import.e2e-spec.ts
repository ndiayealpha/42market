import { inflateRawSync } from "node:zlib";

import { INestApplication } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { catalogImportReportSchema } from "@42markets/contracts";
import request from "supertest";

import { AppModule } from "../src/app.module.js";
import { buildXlsx } from "../src/common/xlsx.js";
import { MailerService } from "../src/auth/mailer.service.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { StorageService } from "../src/storage/storage.service.js";
import { registerAndLogin, type SentEmail } from "./helpers/auth-test-helper.js";
import { deleteTestUsers } from "./helpers/shop-fixture.js";

/** A real (1×1) PNG: the upload sniffs the bytes, not the name. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const TAG = `E2E import ${Date.now().toString(36)}`;

/**
 * Admin CSV import into the global product base. Runs on the shared dev
 * database: every sheet it creates carries TAG in its name and is removed
 * (with its stored photos) at the end.
 */
describe("Admin catalogue import (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentEmails: SentEmail[] = [];
  const emails = { admin: "e2e-admin-import@example.com", customer: "e2e-admin-import-customer@example.com" };
  let admin: { accessToken: string; userId: string };
  let customer: { accessToken: string; userId: string };
  const as = (user: { accessToken: string }) => ({ Authorization: `Bearer ${user.accessToken}` });
  const server = () => app.getHttpServer();

  const csv = (lines: string[]) => Buffer.from(`\uFEFFnom;marque;categorie;sous_categorie;conditionnement;unite_stock;code_barres;origine;description;image\r\n${lines.join("\r\n")}\r\n`, "utf8");
  const importXlsx = (body: Buffer, fields: Record<string, string>) => {
    let call = request(server())
      .post("/api/v1/admin/catalog/import")
      .set(as(admin))
      .attach("file", body, { filename: "catalogue.xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    for (const [key, value] of Object.entries(fields)) call = call.field(key, value);
    return call;
  };
  const downloadXlsx = () =>
    request(server())
      .get("/api/v1/admin/catalog/import/template.xlsx")
      .set(as(admin))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
  const importCsv = (body: Buffer, fields: Record<string, string>) => {
    let call = request(server()).post("/api/v1/admin/catalog/import").set(as(admin)).attach("file", body, { filename: "catalogue.csv", contentType: "text/csv" });
    for (const [key, value] of Object.entries(fields)) call = call.field(key, value);
    return call;
  };

  beforeAll(async () => {
    const mailerMock: Partial<MailerService> = { sendVerificationEmail: async (to, _firstName, token) => void sentEmails.push({ to, token, kind: "verify" }) };
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(MailerService).useValue(mailerMock).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    await deleteTestUsers(prisma, Object.values(emails));
    admin = await registerAndLogin(app, sentEmails, { email: emails.admin });
    await prisma.client.user.update({ where: { id: admin.userId }, data: { role: "ADMIN" } });
    customer = await registerAndLogin(app, sentEmails, { email: emails.customer });
  });

  afterAll(async () => {
    const sheets = await prisma.client.catalogProduct.findMany({ where: { name: { startsWith: TAG } }, select: { imageUrl: true } });
    const storage = app.get(StorageService);
    for (const sheet of sheets) if (sheet.imageUrl?.startsWith("/media/")) await storage.delete(sheet.imageUrl.slice("/media/".length)).catch(() => undefined);
    await prisma.client.catalogProduct.deleteMany({ where: { name: { startsWith: TAG } } });
    await deleteTestUsers(prisma, Object.values(emails));
    await app.close();
  });

  it("is for the platform team only", async () => {
    await request(server()).get("/api/v1/admin/catalog/import/template.csv").expect(401);
    await request(server()).get("/api/v1/admin/catalog/import/template.csv").set(as(customer)).expect(404);
    await request(server()).get("/api/v1/admin/catalog/import/template.xlsx").set(as(customer)).expect(404);
    await request(server()).post("/api/v1/admin/catalog/import").set(as(customer)).attach("file", csv([]), "c.csv").expect(404);
    await request(server()).post("/api/v1/admin/catalog/images").set(as(customer)).attach("file", PNG, "p.png").expect(404);
  });

  it("serves the template as an Excel workbook too", async () => {
    const response = await request(server())
      .get("/api/v1/admin/catalog/import/template.xlsx")
      .set(as(admin))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(response.headers["content-type"]).toContain("spreadsheetml.sheet");
    expect(response.headers["content-disposition"]).toContain("modele-import-catalogue.xlsx");
    const parts = unzip(response.body as Buffer);
    expect(Object.keys(parts)).toEqual(
      expect.arrayContaining(["[Content_Types].xml", "xl/workbook.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"])
    );
    expect(parts["xl/workbook.xml"]).toContain('<sheet name="Produits"');
    const sheet = parts["xl/worksheets/sheet1.xml"]!;
    // Every column header, in order, then the examples (accents intact), widths, frozen header, category list.
    const headers = [...sheet.matchAll(/<c r="([A-J])1"[^>]*><is><t[^>]*>([^<]*)<\/t>/g)].map((match) => match[2]);
    expect(headers).toEqual(["nom", "marque", "categorie", "sous_categorie", "conditionnement", "unite_stock", "code_barres", "origine", "description", "image"]);
    expect(sheet).toContain("Attiéké");
    expect(sheet).toContain('state="frozen"');
    expect(sheet).toContain('<col min="1" max="1" width="36" customWidth="1"/>');
    expect(sheet).toMatch(/<dataValidation type="list"[^>]*sqref="C2:C1001"><formula1>"fruits,epices,feculents,viandes,epicerie-fine,boissons,legumes"<\/formula1>/);
  });

  it("serves a template the importer itself accepts", async () => {
    const template = await request(server()).get("/api/v1/admin/catalog/import/template.csv").set(as(admin)).expect(200);
    expect(template.headers["content-type"]).toContain("text/csv");
    const text = template.text;
    expect(text.startsWith("\uFEFFnom;marque;categorie")).toBe(true);
    const dry = await importCsv(Buffer.from(text, "utf8"), { dryRun: "true", imageNames: JSON.stringify(["gombo-frais.jpg", "attieke-500g.jpg"]) }).expect(200);
    const report = catalogImportReportSchema.parse(dry.body.data);
    expect(report.fileErrors).toEqual([]);
    expect(report.totals.rows).toBe(3);
    expect(report.totals.errors).toBe(0);
  });

  it("refuses a file without its required columns", async () => {
    const response = await request(server()).post("/api/v1/admin/catalog/import").set(as(admin)).attach("file", Buffer.from("nom;prix\nRiz;2\n"), "c.csv").expect(200);
    expect(response.body.data.fileErrors.join(" ")).toContain("categorie");
    expect(response.body.data.rows).toEqual([]);
  });

  it("checks every line on a dry run, then imports the valid ones with their photos", async () => {
    const lines = [
      `${TAG} Gombo;;Légumes;;barquette 250 g;;;Côte d'Ivoire;Frais;gombo.png`,
      `${TAG} Attiéké;;feculents;Semoule;sachet 500 g;pièces;;;;`,
      `${TAG} Sans rayon;;inconnu;;sachet;;;;;`,
      `${TAG} Mauvais EAN;;epices;;pot;;1234567890123;;;`,
      `${TAG} Photo absente;;epices;;pot 100 g;;;;;absente.jpg`,
      `${TAG} Photo interne;;boissons;;bouteille 1 L;;;;;https://127.0.0.1/bissap.jpg`,
      `${TAG} Attiéké;;feculents;Semoule;sachet 500 g;;;;;`,
    ];
    const fields = { imageNames: JSON.stringify(["gombo.png"]) };
    const dry = await importCsv(csv(lines), { ...fields, dryRun: "true" }).expect(200);
    const report = catalogImportReportSchema.parse(dry.body.data);
    expect(report.dryRun).toBe(true);
    expect(report.rows.map((row) => [row.line, row.status])).toEqual([
      [2, "created"],
      [3, "created"],
      [4, "error"],
      [5, "error"],
      [6, "error"],
      [7, "created"],
      [8, "error"],
    ]);
    expect(report.rows[0]!.imageFile).toBe("gombo.png");
    expect(report.rows[6]!.messages.join()).toContain("ligne 3");
    expect(await prisma.client.catalogProduct.count({ where: { name: { startsWith: TAG } } })).toBe(0);

    const photo = await request(server()).post("/api/v1/admin/catalog/images").set(as(admin)).attach("file", PNG, "gombo.png").expect(201);
    const url: string = photo.body.data.url;
    expect(url).toMatch(/^\/media\/public\/catalog\/.+\.png$/);

    const real = await importCsv(csv(lines), { ...fields, dryRun: "false", images: JSON.stringify({ "gombo.png": url }) }).expect(200);
    const done = catalogImportReportSchema.parse(real.body.data);
    expect(done.totals).toMatchObject({ created: 3, errors: 4 });
    const internal = done.rows.find((row) => row.line === 7)!;
    expect(internal.status).toBe("created");
    expect(internal.messages.join()).toContain("adresse non publique");

    const gombo = await prisma.client.catalogProduct.findFirstOrThrow({ where: { name: `${TAG} Gombo` } });
    expect(gombo).toMatchObject({ categorySlug: "legumes", imageUrl: url, createdByShopId: null, stockUnit: "pièces" });
    expect(gombo.reference).toBe(done.rows[0]!.reference);
    expect((await prisma.client.catalogProduct.findFirstOrThrow({ where: { name: `${TAG} Photo interne` } })).imageUrl).toBeNull();

    // Imported again: nothing duplicated.
    const again = catalogImportReportSchema.parse((await importCsv(csv(lines.slice(0, 2)), { dryRun: "false" }).expect(200)).body.data);
    expect(again.rows.map((row) => row.status)).toEqual(["existing", "existing"]);
    expect(await prisma.client.catalogProduct.count({ where: { name: { startsWith: TAG } } })).toBe(3);
  });

  it("imports the filled-in Excel template as is", async () => {
    const template = (await downloadXlsx()).body as Buffer;
    const report = catalogImportReportSchema.parse(
      (await importXlsx(template, { imageNames: JSON.stringify(["gombo-frais.jpg", "attieke-500g.jpg"]) }).expect(200)).body.data
    );
    expect(report.fileErrors).toEqual([]);
    expect(report.rows.map((row) => [row.line, row.name])).toEqual([
      [2, "Gombo frais"],
      [3, "Attiéké"],
      [4, "Fleurs d'hibiscus séchées (bissap)"],
    ]);
    // Created or already in the shared base: never an error.
    expect(report.rows.filter((row) => row.status === "error")).toEqual([]);
  });

  it("reads the \"Produits\" sheet of any workbook, with its real row numbers", async () => {
    const header = ["nom", "marque", "categorie", "sous_categorie", "conditionnement", "unite_stock", "code_barres", "origine", "description", "image"];
    const workbook = buildXlsx([
      { name: "Notes", columns: [{ width: 10 }], rows: [["pas un produit"]] },
      {
        name: "Produits",
        columns: header.map(() => ({ width: 12 })),
        rows: [
          header,
          [`${TAG} Excel Fonio`, "", "Féculents", "", "sachet 1 kg", "", "", "Mali", "", ""],
          [],
          [`${TAG} Excel Ligne fausse`, "", "chaussures", "", "", "", "", "", "", ""],
          [`${TAG} Excel Poivre de Penja`, "", "epices", "", "sachet 50 g", "", "", "Cameroun", "", ""],
        ],
      },
    ]);
    const dry = catalogImportReportSchema.parse((await importXlsx(workbook, {}).expect(200)).body.data);
    expect(dry.rows.map((row) => [row.line, row.status])).toEqual([
      [2, "created"],
      [4, "error"],
      [5, "created"],
    ]);
    const done = catalogImportReportSchema.parse((await importXlsx(workbook, { dryRun: "false" }).expect(200)).body.data);
    expect(done.totals.created).toBe(2);
    const fonio = await prisma.client.catalogProduct.findFirstOrThrow({ where: { name: `${TAG} Excel Fonio` } });
    expect([fonio.categorySlug, fonio.packagingLabel, fonio.origin]).toEqual(["feculents", "sachet 1 kg", "Mali"]);
  });

  it("explains files it can't read", async () => {
    const xls = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(512)]);
    const old = catalogImportReportSchema.parse((await importXlsx(xls, {}).expect(200)).body.data);
    expect(old.fileErrors[0]).toContain(".xls");
    const broken = catalogImportReportSchema.parse((await importXlsx(Buffer.from("PK\u0003\u0004 pas vraiment un zip"), {}).expect(200)).body.data);
    expect(broken.fileErrors[0]).toContain("illisible");
  });

  it("adds a photo to a sheet that has none", async () => {
    const sheet = await prisma.client.catalogProduct.findFirstOrThrow({ where: { name: `${TAG} Attiéké` } });
    expect(sheet.imageUrl).toBeNull();
    const photo = await request(server()).post("/api/v1/admin/catalog/images").set(as(admin)).attach("file", PNG, "a.png").expect(201);
    await request(server()).patch(`/api/v1/admin/catalog/sheets/${sheet.id}/image`).set(as(admin)).send({ imageUrl: "https://evil.example/x.png" }).expect(400);
    await request(server()).patch(`/api/v1/admin/catalog/sheets/${sheet.id}/image`).set(as(admin)).send({ imageUrl: photo.body.data.url }).expect(200);
    expect((await prisma.client.catalogProduct.findUniqueOrThrow({ where: { id: sheet.id } })).imageUrl).toBe(photo.body.data.url);
    await request(server()).post("/api/v1/admin/catalog/images").set(as(admin)).attach("file", Buffer.from("not an image"), "x.png").expect(400);
  });
});

/** Zip entries (deflate or stored) → their text, by name. */
function unzip(zip: Buffer): Record<string, string> {
  const files: Record<string, string> = {};
  for (let offset = 0; zip.readUInt32LE(offset) === 0x04034b50; ) {
    const method = zip.readUInt16LE(offset + 8);
    const size = zip.readUInt32LE(offset + 18);
    const nameLength = zip.readUInt16LE(offset + 26);
    const extraLength = zip.readUInt16LE(offset + 28);
    const name = zip.toString("utf8", offset + 30, offset + 30 + nameLength);
    const start = offset + 30 + nameLength + extraLength;
    const data = zip.subarray(start, start + size);
    files[name] = (method === 8 ? inflateRawSync(data) : data).toString("utf8");
    offset = start + size;
  }
  return files;
}
