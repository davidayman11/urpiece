-- Free gift offers: how many gifts the customer can choose, and whether a promo code can be used with them
ALTER TABLE "DiscountRule" ADD COLUMN "giftLimit" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "DiscountRule" ADD COLUMN "giftWithPromo" BOOLEAN NOT NULL DEFAULT true;
