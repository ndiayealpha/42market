-- CreateTable: "Recommander une épicerie de quartier" submissions (additive).
CREATE TABLE "store_recommendations" (
    "id" TEXT NOT NULL,
    "shop_name" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "address" TEXT,
    "specialties" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reason" TEXT,
    "shop_contact" TEXT,
    "email" TEXT,
    "notify_when_joined" BOOLEAN NOT NULL DEFAULT false,
    "status" "contact_request_status" NOT NULL DEFAULT 'NEW',
    "handled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "store_recommendations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "store_recommendations_status_created_at_idx" ON "store_recommendations"("status", "created_at");
