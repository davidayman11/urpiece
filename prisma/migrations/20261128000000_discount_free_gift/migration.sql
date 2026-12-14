-- Order discounts can give a free gift (a chosen product variant) instead of a % / EGP discount
ALTER TABLE "DiscountRule" ADD COLUMN "giftVariantId" TEXT;
