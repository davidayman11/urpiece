import { prisma } from "@/lib/prisma";
import { getSavedOrder, saveOrder } from "@/lib/section-order";

/**
 * Turning Spin Your Glow on puts it on the home page, right under "Shop by Category", unless it is already on a page.
 * From then on it is a normal section: Admin > Pages moves it, hides it or adds it to another page.
 */
export async function placeGlow(): Promise<void> {
  if (await prisma.siteSection.count({ where: { type: "glow" } })) return;
  const home = await prisma.siteSection.findMany({ where: { pageSlug: "home" }, select: { id: true, type: true, sortOrder: true } });
  const made = await prisma.siteSection.create({ data: { pageSlug: "home", type: "glow", isVisible: true, sortOrder: Math.max(0, ...home.map((s) => s.sortOrder)) + 1, content: JSON.stringify({ _label: "Spin Your Glow" }) } });
  const order = await getSavedOrder("home");
  if (!order) return; // the usual order has its own place for it (section-order.ts)
  const cats = home.find((s) => s.type === "categories");
  const at = cats ? order.indexOf(cats.id) : -1;
  await saveOrder("home", at < 0 ? [...order, made.id] : [...order.slice(0, at + 1), made.id, ...order.slice(at + 1)]);
}
