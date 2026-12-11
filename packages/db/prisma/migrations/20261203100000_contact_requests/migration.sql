-- CreateEnum
CREATE TYPE "contact_motif" AS ENUM ('PANIER', 'PRODUIT_INTROUVABLE', 'COMMANDE', 'PROBLEME', 'PARTENARIAT', 'AUTRE');

-- CreateEnum
CREATE TYPE "contact_request_status" AS ENUM ('NEW', 'HANDLED');


-- CreateTable
CREATE TABLE "contact_requests" (
    "id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "motif" "contact_motif" NOT NULL,
    "shop_id" TEXT,
    "message" TEXT NOT NULL,
    "status" "contact_request_status" NOT NULL DEFAULT 'NEW',
    "handled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_requests_status_created_at_idx" ON "contact_requests"("status", "created_at");

-- AddForeignKey
ALTER TABLE "contact_requests" ADD CONSTRAINT "contact_requests_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;

