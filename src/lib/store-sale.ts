import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { storePercent, type StoreSales } from "@/lib/pricing";

/** The sales switched on for the whole store right now (read once per page). */
export const getStoreSales = cache(async (): Promise<StoreSales> => {
  const [settings, rules] = await Promise.all([
    prisma.paymentSettings.findFirst({ select: { salesEnabled: true } }),
    prisma.discountRule.findMany({ where: { type: "STORE", isActive: true } }),
  ]);
  return { own: settings?.salesEnabled !== false, percent: storePercent(rules) };
});
