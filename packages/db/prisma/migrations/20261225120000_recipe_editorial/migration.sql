-- Recipe page (Figma "Détail recette"): optional preparation/cooking split and
-- customers' recipe reviews. Additive only: nothing is dropped or rewritten,
-- the new recipe columns are nullable, the reviews table starts empty.

-- AlterTable
ALTER TABLE "recipes" ADD COLUMN     "cook_minutes" INTEGER,
ADD COLUMN     "prep_minutes" INTEGER;

-- CreateTable
CREATE TABLE "recipe_reviews" (
    "id" TEXT NOT NULL,
    "recipe_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "status" "review_status" NOT NULL DEFAULT 'PUBLISHED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recipe_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recipe_reviews_recipe_id_status_created_at_idx" ON "recipe_reviews"("recipe_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_reviews_user_id_recipe_id_key" ON "recipe_reviews"("user_id", "recipe_id");

-- AddForeignKey
ALTER TABLE "recipe_reviews" ADD CONSTRAINT "recipe_reviews_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_reviews" ADD CONSTRAINT "recipe_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
