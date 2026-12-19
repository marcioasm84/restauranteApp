-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN     "needsKitchen" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "needsKitchen" BOOLEAN NOT NULL DEFAULT true;
