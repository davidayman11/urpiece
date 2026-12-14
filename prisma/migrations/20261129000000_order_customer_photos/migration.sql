-- Customers can attach photos to an order (gift card design, reference picture...)
ALTER TABLE "Order" ADD COLUMN "customerPhotos" TEXT NOT NULL DEFAULT '[]';
