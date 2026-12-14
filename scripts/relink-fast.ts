/** Fast relink: swap every remaining Blob image link in the DB for its Cloudinary copy (matched by file path). */
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const COLS = [["Popup","image"],["SiteSection","content"],["Product","images"],["Variant","images"],["Category","image"],["Order","paymentScreenshot"],["CustomerCart","items"],["PackagingOption","image"],["Bundle","image"]];

async function main() {
  const auth = "Basic " + Buffer.from(`${process.env.CLOUDINARY_API_KEY}:${process.env.CLOUDINARY_API_SECRET}`).toString("base64");
  const byId = new Map<string, string>();
  let next = "";
  do {
    const r = await (await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/resources/image/upload?max_results=500${next ? "&next_cursor=" + next : ""}`, { headers: { Authorization: auth } })).json();
    for (const x of r.resources || []) byId.set(x.public_id, x.secure_url);
    next = r.next_cursor || "";
  } while (next);
  console.log("cloudinary files:", byId.size);
  const re = /https:\/\/[a-z0-9.-]*blob\.vercel-storage\.com\/([^"\s,\]\\)]+)/g;
  let changed = 0, left = 0;
  for (const [t, c] of COLS) {
    const rows: any[] = await prisma.$queryRawUnsafe(`select id, "${c}"::text v from "${t}" where "${c}"::text like '%blob.vercel-storage.com%'`);
    for (const row of rows) {
      let any = false;
      const nv = row.v.replace(re, (m: string, path: string) => {
        const id = decodeURIComponent(path).replace(/\.[a-z0-9]+$/i, "");
        const u = byId.get(id);
        if (u) { any = true; return u; }
        left++; return m;
      });
      if (any) { await prisma.$executeRawUnsafe(`update "${t}" set "${c}" = $1 where id = $2`, nv, row.id); changed++; }
    }
    console.log(t + "." + c, "rows checked:", rows.length);
  }
  console.log(`Done. rows updated: ${changed}; links still on Blob (no copy): ${left}`);
}
main().finally(() => prisma.$disconnect());
