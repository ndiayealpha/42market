-- Home page "Offres en cours & Arrivages": promos managed from the admin
-- space, plus the rail's settings. Additive only. The three banners that
-- were hard-coded in apps/web are carried over as published promos, so the
-- home page looks the same right after this migration.
CREATE TYPE "home_promo_template" AS ENUM ('DEALS', 'ANTI_GASPI', 'NEW_ARRIVALS', 'CUSTOM');
CREATE TYPE "home_promo_status" AS ENUM ('DRAFT', 'PUBLISHED');

CREATE TABLE "home_promos" (
    "id" TEXT NOT NULL,
    "template" "home_promo_template" NOT NULL,
    "status" "home_promo_status" NOT NULL DEFAULT 'DRAFT',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "content" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "home_promos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "home_promos_status_is_active_position_idx" ON "home_promos"("status", "is_active", "position");

CREATE TABLE "home_promo_settings" (
    "id" TEXT NOT NULL DEFAULT 'home',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "title" TEXT NOT NULL DEFAULT 'Offres en cours & Arrivages',
    "see_all_label" TEXT NOT NULL DEFAULT 'Voir tout',
    "see_all_href" TEXT NOT NULL DEFAULT '/main/bons-plans',
    "auto_scroll" BOOLEAN NOT NULL DEFAULT true,
    "speed_px_per_second" INTEGER NOT NULL DEFAULT 30,
    "pause_on_hover" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "home_promo_settings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "home_promo_settings" ("id") VALUES ('home') ON CONFLICT DO NOTHING;

INSERT INTO "home_promos" ("id", "template", "status", "is_active", "position", "content") VALUES
('promo_bons_plans', 'DEALS', 'PUBLISHED', true, 0, '{"badgeLabel":"Bons plans de vos épiceries","badgeIcon":null,"title":"Promotions en cours","highlight":null,"description":"Arrivages frais & épicerie du monde, à prix réduit","tag":"Click & Collect gratuit","ctaEnabled":true,"ctaLabel":"Voir les promotions en cours","href":"/main/bons-plans","imageUrl":"/login-info-thumbnail.jpg","imageAlt":"Étal de fruits et légumes frais","layout":"media-framed","theme":"ciel","colors":{},"liveFigures":true}'),
('promo_nouveaux_arrivages', 'NEW_ARRIVALS', 'PUBLISHED', true, 1, '{"badgeLabel":"Nouveaux arrivages","badgeIcon":"zap","title":"Tout juste arrivé","highlight":null,"description":"Les produits ajoutés ces derniers jours par vos épiceries.","tag":"Quantités limitées au stock en rayon","ctaEnabled":true,"ctaLabel":"Voir les nouveaux arrivages","href":"/main/nouveaux-arrivages","imageUrl":null,"imageAlt":null,"layout":"text","theme":"bordeaux","colors":{},"liveFigures":false}'),
('promo_anti_gaspi', 'ANTI_GASPI', 'PUBLISHED', true, 2, '{"badgeLabel":"Anti-gaspi","badgeIcon":"leaf","title":"Dates courtes à prix réduit","highlight":null,"description":"Sauvez de bons produits avant leur date, au comptoir de vos commerçants.","tag":"Promotions des épiceries","ctaEnabled":true,"ctaLabel":"Voir les produits anti-gaspi","href":"/main/bons-plans","imageUrl":null,"imageAlt":null,"layout":"text","theme":"pierre","colors":{},"liveFigures":false}')
ON CONFLICT DO NOTHING;
