import { notFound, redirect } from "next/navigation";
import { timingSafeEqual } from "crypto";
import { getCustomer } from "@/lib/customer-auth";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatPrice, parseJson } from "@/lib/utils";
import { formatAddress } from "@/lib/checkout-fields";
import { statusInfo, trackerSteps, paymentStatusLabel, paymentStatusKey, TRACKER_STEP_KEYS } from "@/lib/order-status";

import { getT } from "@/lib/texts/server";
import { getLang } from "@/lib/lang-server";
import { L } from "@/lib/localize";
import { fmtDate } from "@/lib/format-date";
import CopyButton from "@/components/store/CopyButton";
import { orderItemImage } from "@/lib/product-images";
import { FREE_LINE } from "@/lib/free-item";

import { Txt } from "@/components/store/TextsProvider";
export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ t?: string }>;
}

/** Compare two secret strings without leaking where they differ */
function sameSecret(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const card = "bg-[#FBF8F0] border border-[#E0D6BD] p-6";
const heading = "text-sm text-[var(--gold-ink)] mb-4";

export default async function OrderDetailPage({ params, searchParams }: Props) {
  const { orderNumber } = await params;
  const { t: token } = await searchParams;
  const t = await getT();
  const lang = await getLang();
  const customer = await getCustomer();
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: { include: { product: { select: { images: true, slug: true, nameAr: true, variants: { select: { images: true } } } }, variant: { select: { nameAr: true, images: true } } } },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) notFound();
  // Only the account that placed the order, or someone holding its private link, can see it
  const isOwner = !!customer && order.customerId === customer.id;
  const hasLink = !!token && !!order.accessToken && sameSecret(token, order.accessToken);
  if (!isOwner && !hasLink) {
    // guests are sent to the "find my order" page; a signed-in customer opening someone else's order gets a 404
    if (!customer) redirect("/orders");
    notFound();
  }

  const st = statusInfo(order.status, t);
  const shipping = parseJson<Record<string, string>>(order.shippingAddress, {});
  const custom = Object.entries(parseJson<Record<string, string>>(order.customData, {}));
  const addressLine = formatAddress(shipping);
  const isNew = order.status === "PENDING";

  return (
    <div data-font-area="orders" className="pt-28 pb-24 min-h-screen">
      <div className="max-w-4xl mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-10">
          {isNew && (
            <div className="mx-auto mb-5 w-14 h-14 rounded-full bg-[#A8975E] flex items-center justify-center">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F5EFE2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </div>
          )}
          <p className="text-sm text-[var(--gold-ink)] mb-2">
            {isNew ? <Txt k="orders.detail.thanks" /> : <Txt k="orders.detail.yourOrder" />}
          </p>
          <h1 className="font-serif text-3xl md:text-4xl font-light text-[#1C1711] break-all">{order.orderNumber}</h1>
          <div className="mt-3 flex items-center justify-center gap-3">
            <p className="text-[0.88rem] text-[var(--muted-ink)]"><Txt k="orders.detail.placed" vars={{ date: fmtDate(order.createdAt, "d MMMM yyyy, HH:mm", lang) }} /></p>
            <CopyButton text={order.orderNumber} />
          </div>
        </div>

        {/* Status + tracker */}
        <div className={`${card} mb-8`}>
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <span className={`text-[0.85rem] px-3 py-1 rounded-full ${st.tone}`}>{st.labelKey ? <Txt k={st.labelKey} /> : st.label}</span>
            <span className="text-[0.88rem] text-[var(--muted-ink)]">{paymentStatusKey(order.paymentStatus) ? <Txt k={paymentStatusKey(order.paymentStatus) as string} /> : paymentStatusLabel(order.paymentStatus, t)}</span>
          </div>
          <p className="text-sm text-[#5A5040]">{st.descKey ? <Txt k={st.descKey} /> : st.desc}</p>
          {order.rejectionReason && (
            <p className="mt-2 text-sm italic text-[#9A3328]"><Txt k="orders.detail.reason" vars={{ reason: order.rejectionReason }} /></p>
          )}

          {st.step !== null && (
            <ol className="mt-7 grid grid-cols-5 gap-1">
              {trackerSteps(t).map((label, i) => {
                const done = i <= (st.step as number) && !(i === 0 && order.status === "PAYMENT_REJECTED");
                return (
                  <li key={label} className="relative flex flex-col items-center text-center">
                    {i > 0 && (
                      <span className={`absolute top-[11px] right-1/2 w-full h-px ${i <= (st.step as number) ? "bg-[#A8975E]" : "bg-[#E0D8C4]"}`} />
                    )}
                    <span
                      className={`relative z-10 w-[23px] h-[23px] rounded-full flex items-center justify-center border ${
                        done ? "bg-[#A8975E] border-[#A8975E]" : "bg-[#F5EFE2] border-[#E0D8C4]"
                      }`}
                    >
                      {done && (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#F5EFE2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      )}
                    </span>
                    <span className={`mt-2 text-[0.85rem] leading-tight ${done ? "text-[#1C1711]" : "text-[#A59C88]"}`}>{TRACKER_STEP_KEYS[i] ? <Txt k={TRACKER_STEP_KEYS[i]} /> : label}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          {/* Items */}
          <div className="md:col-span-3 space-y-8">
            <div className={card}>
              <h2 className={heading}><Txt k="orders.detail.items" /></h2>
              <div className="divide-y divide-[#EDE6D4]">
                {order.items.map((item) => {
                  const img = orderItemImage(item.product, item.variant);
                  return (
                    <div key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                      <div className="relative w-16 h-20 shrink-0 bg-[#EDE6D4] overflow-hidden">
                        {img && <Image src={img} alt={L(lang, item.productName, item.product?.nameAr)} fill sizes="64px" className="object-cover" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link href={`/product/${item.product?.slug}`} className="font-serif text-base text-[#1C1711] hover:text-[var(--gold-ink)] transition-colors">
                          {L(lang, item.productName, item.product?.nameAr)}
                        </Link>
                        {item.variantName && <p className="text-[0.88rem] text-[var(--muted-ink)] mt-0.5">{L(lang, item.variantName, item.variant?.nameAr)}</p>}
                        {item.bundleName && <p className="text-sm text-[var(--gold-ink)] mt-0.5">{item.bundleName === FREE_LINE ? <Txt k="orders.detail.freeItem" /> : <Txt k="orders.detail.bundle" vars={{ name: item.bundleName }} />}</p>}
                        {item.packagingName && <p className="text-[0.88rem] text-[var(--muted-ink)] mt-0.5"><Txt k="orders.detail.packaging" />: {item.packagingName}</p>}
                        <p className="text-[0.88rem] text-[var(--muted-ink)] mt-1">
                          {formatPrice(item.price)} × {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm text-[#1C1711] shrink-0">{formatPrice(item.price * item.quantity)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {parseJson<string[]>(order.customerPhotos, []).length > 0 && (
              <div className={card}>
                <h2 className={heading}><Txt k="orders.detail.photos" /></h2>
                <div className="flex flex-wrap gap-3">
                  {parseJson<string[]>(order.customerPhotos, []).map((u) => (
                    <a key={u} href={u} target="_blank" rel="noreferrer" className="relative w-24 h-24 border border-[#E0D6BD] overflow-hidden block">
                      <Image src={u} alt="" fill sizes="96px" className="object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {order.statusHistory.length > 0 && (
              <div className={card}>
                <h2 className={heading}><Txt k="orders.detail.history" /></h2>
                <ul className="space-y-5">
                  {order.statusHistory.map((h, i) => (
                    <li key={h.id} className="flex gap-4">
                      <span className="flex flex-col items-center">
                        <span className={`w-2.5 h-2.5 rounded-full mt-1.5 ${i === 0 ? "bg-[#A8975E]" : "bg-[#D6CEBC]"}`} />
                        {i < order.statusHistory.length - 1 && <span className="flex-1 w-px bg-[#E0D8C4] mt-1" />}
                      </span>
                      <div className="pb-1">
                        <p className="text-sm text-[#1C1711]">{statusInfo(h.status, t).labelKey ? <Txt k={statusInfo(h.status, t).labelKey as string} /> : statusInfo(h.status, t).label}</p>
                        {h.note && <p className="text-[0.88rem] text-[var(--muted-ink)] mt-0.5">{h.note}</p>}
                        <p className="text-[0.85rem] text-[#A59C88] mt-0.5">{fmtDate(h.createdAt, "d MMM yyyy, HH:mm", lang)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Summary + shipping */}
          <div className="md:col-span-2 space-y-8">
            <div className={card}>
              <h2 className={heading}><Txt k="orders.detail.summary" /></h2>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--muted-ink)]"><Txt k="orders.detail.subtotal" /></span>
                  <span>{formatPrice(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-green-700">
                    <span><Txt k="orders.detail.discount" />{order.promoCodeUsed ? ` (${order.promoCodeUsed})` : ""}</span>
                    <span>−{formatPrice(order.discount)}</span>
                  </div>
                )}
                {order.packagingTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--muted-ink)]"><Txt k="orders.detail.packaging" /></span>
                    <span>{formatPrice(order.packagingTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[var(--muted-ink)]"><Txt k="orders.detail.shipping" /></span>
                  <span>{order.shippingFee > 0 ? formatPrice(order.shippingFee) : <Txt k="orders.detail.free" />}</span>
                </div>
                <div className="flex justify-between font-medium pt-3 mt-1 border-t border-[#EDE6D4] text-base">
                  <span><Txt k="orders.detail.total" /></span>
                  <span className="text-[var(--gold-ink)]">{formatPrice(order.total)}</span>
                </div>
                {order.paymentType === "DEPOSIT" && (
                  <div className="pt-3 mt-1 border-t border-[#EDE6D4] space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[var(--muted-ink)]"><Txt k="orders.detail.depositPaid" /></span>
                      <span>{formatPrice(order.amountDue)}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span><Txt k="orders.detail.dueOnDelivery" /></span>
                      <span className="text-[var(--gold-ink)]">{formatPrice(order.balanceDue)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={card}>
              <h2 className={heading}><Txt k="orders.detail.shippingTo" /></h2>
              <div className="text-sm text-[#5A5040] space-y-1.5">
                <p className="text-[#1C1711]">{order.customerName}</p>
                {addressLine && <p>{addressLine}</p>}
                {order.customerPhone && <p>{order.customerPhone}</p>}
                {order.customerEmail && <p className="break-all">{order.customerEmail}</p>}
              </div>
              {custom.length > 0 && (
                <div className="mt-4 pt-4 border-t border-[#EDE6D4] space-y-2 text-sm">
                  {custom.map(([k, v]) => (
                    <div key={k}>
                      <p className="text-[0.85rem] text-[var(--muted-ink)]">{k}</p>
                      <p className="text-[#5A5040] whitespace-pre-wrap">{v}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Link href="/shop" className="btn w-full">
                <Txt k="orders.detail.continue" />
              </Link>
              <Link href="/orders" className="block text-center border border-[#CFC4A6] bg-white/50 text-[#5A5040] py-3 text-sm hover:border-[#A8975E] transition-colors">
                <Txt k="orders.detail.allOrders" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
