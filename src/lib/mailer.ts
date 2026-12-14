import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/utils";

/**
 * Order emails to customers. Works with any SMTP account (Gmail app password, Brevo, Resend SMTP...).
 * Set SMTP_HOST, SMTP_USER, SMTP_PASS (and optionally SMTP_PORT, MAIL_FROM). Without them nothing is sent and nothing breaks.
 */
export type OrderMailKind = "RECEIVED" | "CONFIRMED" | "PAYMENT_REJECTED" | "PROCESSING" | "SHIPPED" | "COMPLETED" | "CANCELLED";

const COPY: Record<OrderMailKind, { en: [string, string]; ar: [string, string] }> = {
  RECEIVED: { en: ["We received your order", "Thank you! We got your order and will check your payment shortly."], ar: ["استلمنا طلبك", "شكراً لكِ! استلمنا طلبك وسنراجع الدفع قريباً."] },
  CONFIRMED: { en: ["Your order is confirmed", "Your payment was verified and your order is confirmed."], ar: ["تم تأكيد طلبك", "تم التحقق من الدفع وتأكيد طلبك."] },
  PAYMENT_REJECTED: { en: ["There is a problem with your payment", "We could not verify your payment. Please open your order and send a new payment screenshot."], ar: ["هناك مشكلة في الدفع", "لم نتمكن من التحقق من الدفع. يرجى فتح طلبك وإرسال صورة جديدة للتحويل."] },
  PROCESSING: { en: ["We are preparing your order", "Your order is being prepared."], ar: ["نقوم بتجهيز طلبك", "طلبك قيد التجهيز."] },
  SHIPPED: { en: ["Your order is on its way", "Your order has been shipped."], ar: ["طلبك في الطريق إليك", "تم شحن طلبك."] },
  COMPLETED: { en: ["Your order is complete", "Your order was delivered. We hope you love it!"], ar: ["اكتمل طلبك", "تم تسليم طلبك. نتمنى أن ينال إعجابك!"] },
  CANCELLED: { en: ["Your order was cancelled", "Your order has been cancelled. Contact us if this is a surprise."], ar: ["تم إلغاء طلبك", "تم إلغاء طلبك. تواصلي معنا إن لم يكن ذلك متوقعاً."] },
};

/** Order statuses that send an email (others are silent) */
export const MAIL_STATUSES: Record<string, OrderMailKind> = {
  CONFIRMED: "CONFIRMED", PAYMENT_REJECTED: "PAYMENT_REJECTED", PROCESSING: "PROCESSING",
  SHIPPED: "SHIPPED", COMPLETED: "COMPLETED", CANCELLED: "CANCELLED",
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

export function mailReady() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transport: nodemailer.Transporter | null = null;

export async function notifyOrder(orderId: string, kind: OrderMailKind) {
  try {
    if (!mailReady()) return;
    const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order || !order.customerEmail || !/^\S+@\S+\.\S+$/.test(order.customerEmail)) return;
    const base = (process.env.NEXTAUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")).replace(/\/$/, "");
    const link = base ? `${base}/orders/${encodeURIComponent(order.orderNumber)}${order.accessToken ? `?t=${order.accessToken}` : ""}` : "";
    const c = COPY[kind];
    const rows = order.items
      .map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #EDE6D4">${esc(i.productName)}${i.variantName && i.variantName !== "Default" ? ` <span style="color:#8A7E6E">(${esc(i.variantName)})</span>` : ""} &times; ${i.quantity}</td><td style="padding:6px 0;border-bottom:1px solid #EDE6D4;text-align:right">${esc(formatPrice(i.price * i.quantity))}</td></tr>`)
      .join("");
    const reason = kind === "PAYMENT_REJECTED" && order.rejectionReason ? `<p style="color:#9A3328"><em>${esc(order.rejectionReason)}</em></p>` : "";
    const html = `<div style="background:#F5EFE2;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#1C1711">
  <div style="max-width:560px;margin:0 auto;background:#FBF8F0;border:1px solid #E0D6BD;padding:28px">
    <p style="letter-spacing:4px;font-size:11px;color:#A8975E;margin:0 0 8px">URPIECE</p>
    <h2 style="font-weight:normal;margin:0 0 12px">${c.en[0]}</h2>
    <p style="margin:0 0 6px">Hi ${esc(order.customerName)}, ${c.en[1]}</p>
    ${reason}
    <p style="margin:14px 0 6px;color:#8A7E6E;font-size:13px">Order ${esc(order.orderNumber)}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
      <tr><td style="padding:10px 0;font-weight:bold">Total</td><td style="padding:10px 0;text-align:right;font-weight:bold">${esc(formatPrice(order.total))}</td></tr></table>
    ${link ? `<p style="margin:18px 0"><a href="${link}" style="background:#A8975E;color:#F5EFE2;padding:12px 22px;text-decoration:none;font-size:13px;letter-spacing:2px">VIEW MY ORDER</a></p>` : ""}
    <hr style="border:none;border-top:1px solid #E0D6BD;margin:20px 0">
    <div dir="rtl" style="text-align:right"><h3 style="font-weight:normal;margin:0 0 6px">${c.ar[0]}</h3><p style="margin:0;font-size:14px">${c.ar[1]}</p></div>
  </div></div>`;
    transport ??= nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (Number(process.env.SMTP_PORT) || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM || `UrPiece <${process.env.SMTP_USER}>`,
      to: order.customerEmail,
      subject: `${c.en[0]} - ${order.orderNumber}`,
      html,
    });
  } catch (e) {
    console.error("order email failed:", e);
  }
}
