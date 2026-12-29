import { prisma } from "@/lib/prisma";
import { bestSale, floorDiscount, salesOf, storePercent } from "@/lib/pricing";
import { loadShipping, findFee } from "@/lib/shipping";
import { bundleKey, bundlePrice, allocateBundle } from "@/lib/bundles";
import type { PromoCode } from "@prisma/client";
import type { Lang } from "@/lib/lang";
import { L } from "@/lib/localize";
import { coverImage, parseImgs } from "@/lib/product-images";
import { giftIdsOf, givenGifts, type GiftOffer } from "@/lib/gift-options";
import { priceChosenPackaging } from "@/lib/packaging-price";
import { TEXT_DEFAULTS, formatText, type TFunction } from "@/lib/texts";
import { choicesOf, filtersOf, loadGlow, percentOf } from "@/lib/glow/server";
import { cleanName, glowUnits } from "@/lib/glow/settings";

/** A product offers a packaging option when its list is empty (= all) or contains it */
function packagingOffered(raw: unknown, id: string): boolean {
  try {
    const v = JSON.parse(String(raw || "[]"));
    return !Array.isArray(v) || v.length === 0 || v.includes(id);
  } catch { return true; }
}

export class QuoteError extends Error {}

/** A normal product line (variantId) or a bundle (bundleId + the variant chosen for each bundle item). */
export interface QuoteItemInput {
  variantId?: string;
  quantity: number;
  bundleId?: string;
  selections?: Record<string, string>;
  /** optional gift boxes / wrapping for a normal product line (one or more) */
  packagingIds?: string[];
  /** older carts stored a single choice */
  packagingId?: string;
  /** a match from Spin Your Glow: which spin, which of its matches, and the name for the gift card. The pieces and the
      discount are read from the saved spin, never from the cart */
  glow?: { spin: string; choice: number; to?: string };
}

/** What a match is called in Quote.matches */
export const matchKey = (g: { spin: string; choice: number }) => `${g.spin}:${g.choice}`;

export interface QuoteInput {
  items: QuoteItemInput[];
  promoCode?: string | null;
  city?: string | null;
  governorate?: string | null;
  /** Orders: the free gifts the customer picked. They are checked again here: in the offer, in stock, not too many */
  giftVariantIds?: string[] | null;
  /** Orders: throw on a bad promo code / unknown city instead of returning a message */
  strict?: boolean;
  /** is a customer signed in? (promo codes can require it) */
  signedIn?: boolean;
  /** language for names shown to the customer (defaults to English) */
  lang?: Lang;
}

export interface QuoteLine {
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  quantity: number;
  listPrice: number;
  unitPrice: number;
  costPrice: number;
  inventory: number;
  /** set when this line comes from a bundle, or from a Spin Your Glow match */
  bundleName?: string;
  /** a piece of a Spin Your Glow match (see matchKey). own = it has its own price, so it counts like any other product */
  match?: string;
  own?: boolean;
  /** a Spin Your Glow match while the store's discounts don't count for matches: no offer touches it or counts it */
  apart?: boolean;
  /** chosen packaging: each with the price that applies to this item (0 when its free-above rule is met) */
  packaging: { id: string; name: string; price: number; free: boolean }[];
  /** names joined for the customer / in English for the order, and the total per unit */
  packagingName?: string;
  packagingNameEn?: string;
  packagingPrice: number;
  /** a free gift added by a "free gift" discount (price 0) */
  gift?: boolean;
  /** set on the one piece of the cart that is free ("cheapest item free"): what it would have cost. unitPrice is 0 */
  freeItemPrice?: number;
  /** what the store shows for one piece right now (the cart page keeps its prices up to date with it) */
  shopPrice: number;
}

export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  /** packaging for all lines (not discounted, added to the total) */
  packagingTotal: number;
  saleSavings: number;
  bundleSavings: number;
  ruleName: string | null;
  ruleDiscount: number;
  promoCode: string | null;
  promoId: string | null;
  promoDiscount: number;
  promoMessage: string | null;
  /** the entered code only works for signed-in customers */
  promoNeedsLogin: boolean;
  /** a discount on the shipping fee (order reached a certain amount); shippingFee is already reduced by it */
  shippingDiscount: number;
  shippingRuleName: string | null;
  /** ruleDiscount + promoDiscount (stored on the order) */
  discount: number;
  shippingFee: number;
  freeShippingApplied: boolean;
  shippingPending: boolean;
  total: number;
  mode: "STACK" | "ONE";
  deposit: {
    /** a deposit rule applies to this order */
    enabled: boolean;
    /** amount to transfer now when paying the deposit */
    amount: number;
    /** left to pay on delivery */
    balance: number;
    /** customer may choose to pay everything now instead */
    allowFull: boolean;
    addShipping: boolean;
  };
  /** the free gift offer this order reached (if any) and every gift the customer can pick from */
  gift: GiftOffer | null;
  /** a free gift offer was reached, but it can't be used together with the promo code */
  giftNotWithPromo: boolean;
  /** the cheapest piece of the cart, free because of a "cheapest item free" discount (already taken off the subtotal) */
  freeItem: { name: string; variantId: string; productName: string; variantName: string; amount: number; /** it is a piece of this Spin Your Glow match */ match?: string } | null;
  /** what one of each Spin Your Glow match costs today, and the discount that is in it */
  matches: Record<string, { price: number; percent: number }>;
  /** what one of each bundle in the cart costs today (see bundleKey) */
  bundles: Record<string, number>;
  /** Human labels of the discounts that ended up applied */
  applied: string[];
}

interface Opts { sale: boolean; rule: boolean; promo: boolean; freeShip: boolean }

const round = (n: number) => Math.round(n * 100) / 100;

export async function quoteOrder(input: QuoteInput, t?: TFunction): Promise<Quote> {
  const tr: TFunction = t ?? ((k, v) => formatText(TEXT_DEFAULTS[k] ?? k, v));
  const now = new Date();
  const [settings, rules, shipping, depositRules] = await Promise.all([
    prisma.paymentSettings.findFirst(),
    prisma.discountRule.findMany({ where: { isActive: true } }),
    loadShipping(),
    prisma.depositRule.findMany({ where: { isActive: true } }),
  ]);
  const mode: "STACK" | "ONE" = settings?.discountMode === "ONE" ? "ONE" : "STACK";
  const salesEnabled = settings?.salesEnabled !== false;
  const promosEnabled = settings?.promosEnabled !== false;
  const freeMin = settings?.freeShippingMin || 0;
  // the price on the product page: the product's own sale or the one on the whole store, whichever is better
  const storeSales = { own: salesEnabled, percent: storePercent(rules, now) };
  const shopPriceOf = (v: { price: number; product: Parameters<typeof salesOf>[0] }, sales = storeSales) => bestSale(v.price, salesOf(v.product, sales, now)).price;

  // ---- items
  if (!input.items.length) throw new QuoteError(tr("checkout.msg.cartEmpty"));
  // a Spin Your Glow match becomes what it is made of: a bundle, or some pieces that belong together
  type Match = { key: string; label: string; percent: number; pack?: { name: string; nameEn: string } };
  type Item = QuoteItemInput & { pieces?: string[]; match?: Match };
  const spinIds = [...new Set(input.items.flatMap((i) => (typeof i.glow?.spin === "string" ? [i.glow.spin] : [])))];
  const [spins, glow] = spinIds.length ? await Promise.all([prisma.glowSpin.findMany({ where: { id: { in: spinIds } } }), loadGlow()]) : [[], null];
  // unless the admin switched it on, the discounts of Admin > Discounts leave matches alone (Admin > Spin Your Glow)
  const apart = (x: { match?: unknown }) => !!x.match && !glow?.offers;
  let matchNo = 0;
  const cart: Item[] = input.items.map((i) => {
    if (!i.glow) return i;
    const row = spins.find((s) => s.id === i.glow!.spin);
    const choice = row && choicesOf(row)[i.glow.choice];
    if (!row || !choice || !glow) throw new QuoteError(tr("glow.msg.gone"));
    const percent = percentOf(row);
    const to = cleanName(i.glow.to);
    const pack = filtersOf(row).purpose !== "gift" ? undefined : {
      nameEn: [glow.pack.title, to && formatText(TEXT_DEFAULTS["glow.note.to"], { name: to })].filter(Boolean).join(" · "),
      name: [L(input.lang ?? "en", glow.pack.title, glow.pack.titleAr), to && tr("glow.note.to", { name: to })].filter(Boolean).join(" · "),
    };
    return { quantity: i.quantity, bundleId: choice.b, selections: choice.s, pieces: choice.v, match: { key: matchKey(i.glow), label: `Spin Your Glow #${++matchNo}${percent > 0 ? `, ${percent}% off` : pack ? ", gift" : ""}`, percent, pack } };
  });
  const plainIds = cart.filter((i) => !i.bundleId).flatMap((i) => i.pieces ?? [i.variantId || ""]);
  const bundleIds = [...new Set(cart.filter((i) => i.bundleId).map((i) => i.bundleId as string))];
  const bundles = bundleIds.length
    ? await prisma.bundle.findMany({ where: { id: { in: bundleIds }, isActive: true }, include: { items: { orderBy: { sortOrder: "asc" } } } })
    : [];
  const bundleVariantIds = cart.flatMap((i) =>
    i.bundleId
      ? Object.values(i.selections || {}).concat(bundles.find((b) => b.id === i.bundleId)?.items.map((bi) => bi.variantId || "") || [])
      : []
  );
  const variants = await prisma.variant.findMany({
    where: { id: { in: [...plainIds, ...bundleVariantIds].filter(Boolean) } },
    include: { product: true },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  type Pack = { id: string; name: string; nameEn: string; price: number; freeAbove: number | null };
  type BaseLine = { v: (typeof variants)[number]; quantity: number; fixedUnit?: number; bundleName?: string; packs: Pack[]; match?: Match };
  const idsOf = (i: QuoteItemInput) => {
    const raw = Array.isArray(i.packagingIds) ? i.packagingIds : i.packagingId ? [i.packagingId] : [];
    return [...new Set(raw.filter((x) => typeof x === "string" && x))];
  };
  const packIds = [...new Set(cart.filter((i) => !i.bundleId && !i.match).flatMap(idsOf))];
  const packs = packIds.length ? await prisma.packagingOption.findMany({ where: { id: { in: packIds }, isActive: true } }) : [];
  const baseLines: BaseLine[] = [];
  const bundlePrices: Quote["bundles"] = {};
  for (const i of cart) {
    const quantity = Math.max(1, Math.floor(Number(i.quantity) || 1));
    if (i.match && !i.bundleId) {
      const vs = (i.pieces ?? []).map((id) => byId.get(id));
      if (!vs.length || vs.some((v) => !v || !v.isActive || !v.product.isActive)) throw new QuoteError(tr("glow.msg.gone"));
      vs.forEach((v) => baseLines.push({ v: v!, quantity, bundleName: i.match!.label, packs: [], match: i.match }));
      continue;
    }
    if (!i.bundleId) {
      const v = byId.get(i.variantId || "");
      if (!v) throw new QuoteError(tr("checkout.msg.itemUnavailable"));
      // the price the customer sees on the product page (used for the "only on items that cost at least" rule)
      const shownPrice = shopPriceOf(v);
      const chosen: Pack[] = [];
      for (const pid of idsOf(i)) {
        const po = packs.find((x) => x.id === pid);
        if (po && v.product.packagingEnabled && packagingOffered(v.product.packagingIds, po.id) && (!po.minItemPrice || shownPrice >= po.minItemPrice)) {
          chosen.push({ id: po.id, name: L(input.lang ?? "en", po.name, po.nameAr), nameEn: po.name, price: po.price, freeAbove: po.freeAbove ?? null });
        } else if (input.strict) throw new QuoteError(tr("checkout.msg.packagingUnavailable"));
      }
      baseLines.push({ v, quantity, packs: chosen });
      continue;
    }
    const bundle = bundles.find((b) => b.id === i.bundleId);
    if (!bundle || bundle.items.length === 0) throw new QuoteError(tr(i.match ? "glow.msg.gone" : "checkout.msg.bundleUnavailable"));
    if (bundle.mode === "PICK") {
      // build-your-own: the customer chose some of the listed products; the price is the fixed bundle price
      const chosen = Object.entries(i.selections || {});
      if (chosen.length < Math.max(1, bundle.pickMin) || chosen.length > bundle.pickMax) {
        throw new QuoteError(tr("checkout.msg.bundlePickCount", { name: bundle.name, min: bundle.pickMin, max: bundle.pickMax }));
      }
      const picked = chosen.map(([itemId, variantId]) => {
        const bi = bundle.items.find((x) => x.id === itemId);
        const v = byId.get(variantId);
        if (!bi || !v || v.productId !== bi.productId || !v.isActive || (bi.variantId && bi.variantId !== v.id)) {
          throw new QuoteError(tr("checkout.msg.bundleChooseOption", { name: bundle.name }));
        }
        return v;
      });
      const listTotalPick = picked.reduce((s2, v) => s2 + v.price, 0);
      const totalPick = bundlePrice("FIXED", bundle.priceValue, listTotalPick);
      bundlePrices[bundleKey(bundle.id, i.selections)] = totalPick;
      const allocPick = allocateBundle(picked.map((v) => v.price), totalPick);
      picked.forEach((v, idx) => baseLines.push({ v, quantity, fixedUnit: allocPick[idx], bundleName: bundle.name, packs: [] }));
      continue;
    }
    const parts = bundle.items.map((bi) => {
      const v = byId.get(bi.variantId || (i.selections || {})[bi.id] || "");
      if (!v || v.productId !== bi.productId || !v.isActive) {
        throw new QuoteError(tr("checkout.msg.bundleChooseOption", { name: bundle.name }));
      }
      return v;
    });
    const listTotal = parts.reduce((s2, v) => s2 + v.price, 0);
    const total = bundlePrice(bundle.priceType, bundle.priceValue, listTotal);
    if (!i.match) bundlePrices[bundleKey(bundle.id, i.selections)] = total;
    const alloc = allocateBundle(parts.map((v) => v.price), total);
    parts.forEach((v, idx) => baseLines.push({ v, quantity, fixedUnit: alloc[idx], bundleName: i.match ? `${bundle.name} (${i.match.label})` : bundle.name, packs: [], match: i.match }));
  }

  // ---- shipping city
  let cityFee = 0;
  let shippingPending = false;
  if (shipping.hasZones) {
    const fee = findFee(shipping, input.governorate, input.city);
    if (fee !== null) cityFee = fee;
    else {
      shippingPending = true;
      if (input.strict) throw new QuoteError(shipping.adminDriven ? tr("checkout.msg.invalidGovCity") : tr("checkout.msg.invalidCity"));
    }
  }

  // ---- promo code (validity independent of the scenario)
  let promo: PromoCode | null = null;
  let promoMessage: string | null = null;
  let promoInvalid = false;
  let promoNeedsLogin = false;
  const code = (input.promoCode || "").trim().toUpperCase();
  if (code) {
    if (!promosEnabled) { promoMessage = tr("checkout.msg.promoUnavailable"); promoInvalid = true; }
    else {
      const rec = await prisma.promoCode.findUnique({ where: { code } });
      if (!rec) { promoMessage = tr("checkout.msg.promoInvalid"); promoInvalid = true; }
      else if (!rec.isActive) { promoMessage = tr("checkout.msg.promoInactive"); promoInvalid = true; }
      else if (rec.startsAt && rec.startsAt > now) { promoMessage = tr("checkout.msg.promoNotYet"); promoInvalid = true; }
      else if (rec.expiresAt && rec.expiresAt < now) { promoMessage = tr("checkout.msg.promoExpired"); promoInvalid = true; }
      else if (rec.usageLimit && rec.usedCount >= rec.usageLimit) { promoMessage = tr("checkout.msg.promoLimit"); promoInvalid = true; }
      else if (rec.requiresLogin && !input.signedIn) { promoMessage = tr("checkout.msg.promoLoginRequired"); promoInvalid = true; promoNeedsLogin = true; }
      else promo = rec;
    }
  }

  const activeRules = rules.filter(
    (r) => (!r.startsAt || r.startsAt <= now) && (!r.endsAt || r.endsAt >= now)
  );

  // ---- free-gift rules: a gift must be active and in stock (on top of what's already in the cart)
  const giftRules = activeRules.filter((r) => r.type === "GIFT").map((r) => ({ r, ids: giftIdsOf(r.giftVariantId) }));
  const giftVariants = giftRules.length
    ? await prisma.variant.findMany({ where: { id: { in: giftRules.flatMap((x) => x.ids) }, isActive: true }, include: { product: true } })
    : [];
  const pickedGifts = [...new Set((input.giftVariantIds ?? []).filter((x) => typeof x === "string" && x))];
  const inCart = (variantId: string) => baseLines.filter((b) => b.v.id === variantId).reduce((s, b) => s + b.quantity, 0);

  /** What one piece of every line costs, with the sales of the shop or without. The pieces of a match are priced together. */
  const unitsOf = (sale: boolean): number[] => {
    const units = baseLines.map(({ v, fixedUnit, match }) =>
      fixedUnit !== undefined ? fixedUnit : sale ? shopPriceOf(v, apart({ match }) ? { ...storeSales, percent: 0 } : storeSales) : v.price);
    for (const match of new Set(baseLines.flatMap((b) => b.match ?? []))) {
      const at = baseLines.flatMap((b, i) => (b.match === match ? [i] : []));
      glowUnits(at.map((i) => units[i]), match.percent).forEach((u, k) => { units[at[k]] = u; });
    }
    return units;
  };
  const shopUnits = unitsOf(true), plainUnits = unitsOf(false);

  const build = (o: Opts) => {
    const units = o.sale ? shopUnits : plainUnits;
    const lines: QuoteLine[] = baseLines.map((base, at) => {
      const { v, quantity, fixedUnit, bundleName, packs: chosenPacks, match } = base;
      const unitPrice = units[at];
      // the gift box of a match goes on its first piece: one box for all of them
      const box = match?.pack && baseLines[at - 1]?.match !== match ? match.pack : undefined;
      // free-above rule (same function the product page uses)
      const priced = priceChosenPackaging(chosenPacks, unitPrice);
      const packaging = chosenPacks.map((pk) => {
        const pr = priced.items.find((x) => x.id === pk.id)!;
        return { id: pk.id, name: pk.name, nameEn: pk.nameEn, price: pr.price, free: pr.free };
      });
      return {
      variantId: v.id,
      productId: v.productId,
      productName: v.product.name,
      variantName: v.name,
      quantity,
      listPrice: v.price,
      unitPrice,
      shopPrice: shopUnits[at],
      costPrice: v.costPrice,
      inventory: v.inventory,
      bundleName,
      match: match?.key,
      apart: apart(base) || undefined,
      own: !bundleName || (!!match && fixedUnit === undefined),
      packaging: packaging.map((x) => ({ id: x.id, name: x.name, price: x.price, free: x.free })),
      packagingName: box ? box.name : packaging.length ? packaging.map((x) => x.name).join(", ") : undefined,
      packagingNameEn: box ? box.nameEn : packaging.length ? packaging.map((x) => (x.free ? `${x.nameEn} (free)` : x.nameEn)).join(", ") : undefined,
      packagingPrice: priced.total,
      };
    });
    const packagingTotal = round(lines.reduce((s, l) => s + l.packagingPrice * l.quantity, 0));
    let subtotal = round(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
    const listSubtotal = round(lines.reduce((s, l) => s + l.listPrice * l.quantity, 0));

    // what the offers look at: everything except matches they don't count for
    const counted = lines.filter((l) => !l.apart);
    const apartTotal = round(lines.reduce((s, l) => s + (l.apart ? l.unitPrice * l.quantity : 0), 0));
    const itemCount = counted.reduce((s, l) => s + l.quantity, 0);
    const forOffers = round(subtotal - apartTotal);

    let ruleDiscount = 0;
    let ruleName: string | null = null;
    let ruleNameEn: string | null = null;
    let gift: Quote["gift"] = null;
    let giftWorth = 0;
    let giftNotWithPromo = false;
    let freeItem: Quote["freeItem"] = null;
    if (o.rule && itemCount > 0) {
      for (const r of activeRules) {
        if (r.type !== "PERCENT" && r.type !== "FIXED") continue;
        if (forOffers < r.minAmount) continue;
        if (r.minItems > 0 && itemCount < r.minItems) continue; // e.g. "buy 5 pieces, get 25% off"
        const d = floorDiscount(subtotal, Math.min(forOffers, r.type === "FIXED" ? r.value : (forOffers * r.value) / 100));
        if (d > ruleDiscount) { ruleDiscount = d; ruleName = L(input.lang ?? "en", r.name, r.nameAr); ruleNameEn = r.name; }
      }
      // free gifts: the offer with the highest requirement wins (one offer per order)
      const giftOffers = giftRules
        .filter(({ r }) => forOffers >= r.minAmount && !(r.minItems > 0 && itemCount < r.minItems))
        .sort((a, b) => b.r.minAmount - a.r.minAmount)
        .map(({ r, ids }) => ({ r, choices: ids.flatMap((id) => giftVariants.filter((x) => x.id === id && x.inventory >= inCart(id) + 1)) }))
        .filter((x) => x.choices.length > 0);
      const promoUsed = !!(o.promo && promo && !(promo.minOrderAmount && round(subtotal - ruleDiscount) < promo.minOrderAmount));
      const gr = giftOffers.find((x) => x.r.giftWithPromo !== false || !promoUsed);
      giftNotWithPromo = giftOffers.length > 0 && !gr;
      const giftLimit = Math.max(1, gr?.r.giftLimit ?? 1);
      // the offer is worth its most expensive gifts, so what the customer picks never swaps it for another offer
      const grWorth = gr ? gr.choices.map((x) => x.price).sort((a, b) => b - a).slice(0, giftLimit).reduce((a, b) => a + b, 0) : 0;
      // "buy 2, get 1 free": the cheapest piece already in the cart is free (one per order). The number of products
      // counts the free one too. Bundles have their own price, so they don't count and are never the free piece.
      const own = counted.filter((l) => l.own);
      const ownCount = own.reduce((s, l) => s + l.quantity, 0);
      const fr = activeRules.find((r) => r.type === "CHEAPEST" && forOffers >= r.minAmount && ownCount >= Math.max(2, r.minItems));
      const cheapest = own.filter((l) => l.unitPrice > 0).sort((a, b) => a.unitPrice - b.unitPrice)[0];
      // never on top of the other order offers: the customer gets whichever is worth more
      if (fr && cheapest && cheapest.unitPrice > ruleDiscount + grWorth) {
        const amount = cheapest.unitPrice;
        const freeLine: QuoteLine = { ...cheapest, quantity: 1, unitPrice: 0, freeItemPrice: amount };
        lines.splice(lines.indexOf(cheapest), 1, ...(cheapest.quantity > 1 ? [{ ...cheapest, quantity: cheapest.quantity - 1 }] : []), freeLine);
        subtotal = round(subtotal - amount);
        ruleDiscount = 0; ruleName = null; ruleNameEn = null;
        freeItem = { name: L(input.lang ?? "en", fr.name, fr.nameAr), variantId: cheapest.variantId, productName: cheapest.productName, variantName: cheapest.variantName, amount, match: cheapest.match };
      } else if (gr) {
        const options = gr.choices.map((x) => ({
          variantId: x.id, price: x.price, productName: x.product.name, productNameAr: x.product.nameAr ?? undefined, variantName: x.name, variantNameAr: x.nameAr ?? undefined,
          image: parseImgs(x.images)[0] || coverImage(x.product.images),
        }));
        giftWorth = grWorth;
        gift = { ruleId: gr.r.id, name: L(input.lang ?? "en", gr.r.name, gr.r.nameAr), limit: giftLimit, auto: options.length <= giftLimit, options };
        for (const { variantId } of givenGifts(gift, pickedGifts)) {
          const v = gr.choices.find((x) => x.id === variantId)!;
          lines.push({
            variantId: v.id, productId: v.productId, productName: v.product.name, variantName: v.name,
            quantity: 1, listPrice: v.price, unitPrice: 0, shopPrice: 0, costPrice: v.costPrice, inventory: v.inventory,
            packaging: [], packagingPrice: 0, gift: true,
          });
        }
      }
    }

    let promoDiscount = 0;
    let promoNote: string | null = null;
    if (o.promo && promo) {
      const base = subtotal - ruleDiscount;
      if (promo.minOrderAmount && base < promo.minOrderAmount) {
        promoNote = tr("checkout.msg.promoMinOrder", { amount: promo.minOrderAmount });
      } else {
        let d = promo.discountType === "PERCENTAGE" ? (base * promo.discountValue) / 100 : promo.discountValue;
        if (promo.discountType === "PERCENTAGE" && promo.maxDiscount) d = Math.min(d, promo.maxDiscount);
        promoDiscount = floorDiscount(base, Math.min(base, d));
      }
    }

    const after = round(subtotal - ruleDiscount - promoDiscount);
    const freeShippingApplied = o.freeShip && freeMin > 0 && after >= freeMin && cityFee > 0;
    // "orders over N get a discount on shipping" rules: the biggest saving wins
    let shippingDiscount = 0;
    let shippingRuleName: string | null = null;
    let shippingRuleNameEn: string | null = null;
    if (o.rule && itemCount > 0 && !freeShippingApplied && cityFee > 0) {
      // (a promo code takes its share off the matches too)
      const paid = subtotal - ruleDiscount;
      const afterOffers = apartTotal > 0 && paid > 0 ? round((paid - apartTotal) * (after / paid)) : after;
      for (const r of activeRules) {
        if (r.type !== "SHIP_PERCENT" && r.type !== "SHIP_FIXED") continue;
        if (afterOffers < r.minAmount || (r.minItems > 0 && itemCount < r.minItems)) continue;
        const d = floorDiscount(cityFee, Math.min(cityFee, r.type === "SHIP_FIXED" ? r.value : (cityFee * r.value) / 100));
        if (d > shippingDiscount) { shippingDiscount = d; shippingRuleName = L(input.lang ?? "en", r.name, r.nameAr); shippingRuleNameEn = r.name; }
      }
    }
    const shippingFee = freeShippingApplied ? 0 : round(cityFee - shippingDiscount);
    const total = round(after + shippingFee + packagingTotal);
    // a free gift counts as savings (its normal price) when comparing discounts in "only the best one" mode
    const savings = round(listSubtotal + giftWorth + cityFee - total);
    return { lines, subtotal, packagingTotal, listSubtotal, ruleDiscount, ruleName, ruleNameEn, gift, giftNotWithPromo, freeItem, shippingDiscount, shippingRuleName, shippingRuleNameEn, promoDiscount, promoNote, shippingFee, freeShippingApplied, total, savings };
  };

  let opts: Opts;
  let notChosenPromo = false;
  if (mode === "STACK") {
    opts = { sale: true, rule: true, promo: !!promo, freeShip: true };
  } else {
    // Customer gets only the single best discount
    const candidates: { key: string; o: Opts }[] = [
      { key: "sale", o: { sale: true, rule: false, promo: false, freeShip: false } },
      { key: "rule", o: { sale: false, rule: true, promo: false, freeShip: false } },
      { key: "promo", o: { sale: false, rule: false, promo: !!promo, freeShip: false } },
      { key: "ship", o: { sale: false, rule: false, promo: false, freeShip: true } },
    ];
    let best = { key: "none", o: { sale: false, rule: false, promo: false, freeShip: false } as Opts };
    let bestSavings = -1;
    for (const c of candidates) {
      const s = build(c.o).savings;
      if (s > bestSavings) { bestSavings = s; best = c; }
    }
    opts = best.o;
    if (promo && !opts.promo) notChosenPromo = true;
  }

  const r = build(opts);
  if (promo && opts.promo && r.promoDiscount === 0) {
    promoMessage = r.promoNote;
    if (input.strict && promoMessage) throw new QuoteError(promoMessage);
  }
  if (notChosenPromo) promoMessage = tr("checkout.msg.promoBetterDiscount");
  if (promoInvalid && input.strict) throw new QuoteError(promoMessage || tr("checkout.msg.promoInvalid"));
  // the gifts must be exactly the ones the customer saw: one that sold out, an offer that ended or too many of them = say so
  const given = r.lines.filter((l) => l.gift).map((l) => l.variantId);
  if (input.strict && pickedGifts.length > 0 && (pickedGifts.length !== given.length || pickedGifts.some((id) => !given.includes(id)))) throw new QuoteError(tr("checkout.msg.giftChanged"));

  const applied: string[] = [];
  const saved = (pred: (l: QuoteLine) => boolean) =>
    round(r.lines.filter(pred).reduce((s, l) => s + (l.listPrice - (l.freeItemPrice ?? l.unitPrice)) * l.quantity, 0));
  const saleSavings = opts.sale ? saved((l) => !!l.own && !l.gift) : 0;
  const bundleSavings = saved((l) => !l.own && !l.gift);
  if (bundleSavings > 0) applied.push("Bundle savings");
  if (saleSavings > 0) applied.push("Sale prices");
  if (r.ruleDiscount > 0 && r.ruleName) applied.push(r.ruleNameEn || r.ruleName);
  for (const l of r.lines) if (l.gift) applied.push(`Free gift: ${l.productName}`);
  if (r.freeItem) applied.push(`Free item: ${r.freeItem.productName}`);
  if (r.promoDiscount > 0 && promo) applied.push(`Promo ${promo.code}`);
  if (r.freeShippingApplied) applied.push("Free shipping");
  if (r.shippingDiscount > 0) applied.push(r.shippingRuleNameEn || "Shipping discount");

  const matches: Quote["matches"] = {};
  const counted = new Set<Match>(); // the same match can be in the cart twice (for two people)
  baseLines.forEach(({ match }, at) => {
    if (!match || (matches[match.key] && !counted.has(match))) return;
    counted.add(match);
    matches[match.key] = { percent: match.percent, price: round((matches[match.key]?.price ?? 0) + (opts.sale ? shopUnits : plainUnits)[at]) };
  });

  // ---- deposit: matched on the order amount WITHOUT shipping (after discounts)
  const orderAmount = round(r.subtotal - r.ruleDiscount - r.promoDiscount);
  const addShipping = !!settings?.depositAddShipping;
  let deposit = { enabled: false, amount: r.total, balance: 0, allowFull: settings?.depositAllowFull !== false, addShipping };
  if (settings?.depositEnabled) {
    const match = depositRules
      .filter((d) => orderAmount >= d.minAmount && (d.maxAmount == null || orderAmount < d.maxAmount))
      .sort((a, b) => b.minAmount - a.minAmount || (a.maxAmount ?? Infinity) - (b.maxAmount ?? Infinity))[0];
    if (match) {
      const base = match.type === "PERCENT" ? (orderAmount * match.value) / 100 : match.value;
      const amount = round(Math.min(r.total, base + (addShipping ? r.shippingFee : 0)));
      if (amount > 0 && amount < r.total) {
        deposit = { enabled: true, amount, balance: round(r.total - amount), allowFull: deposit.allowFull, addShipping };
      }
    }
  }

  return {
    lines: r.lines,
    subtotal: r.subtotal,
    packagingTotal: r.packagingTotal,
    saleSavings,
    bundleSavings,
    ruleName: r.ruleDiscount > 0 ? r.ruleName : null,
    ruleDiscount: r.ruleDiscount,
    promoCode: r.promoDiscount > 0 && promo ? promo.code : null,
    promoId: r.promoDiscount > 0 && promo ? promo.id : null,
    promoDiscount: r.promoDiscount,
    promoMessage,
    promoNeedsLogin,
    shippingDiscount: r.shippingDiscount,
    shippingRuleName: r.shippingDiscount > 0 ? r.shippingRuleName : null,
    discount: round(r.ruleDiscount + r.promoDiscount),
    shippingFee: r.shippingFee,
    freeShippingApplied: r.freeShippingApplied,
    shippingPending,
    total: r.total,
    mode,
    deposit,
    gift: r.gift,
    giftNotWithPromo: r.giftNotWithPromo,
    freeItem: r.freeItem,
    matches,
    bundles: bundlePrices,
    applied,
  };
}
