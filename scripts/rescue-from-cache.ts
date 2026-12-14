/**
 * Rescue: Vercel Blob refuses downloads (plan limit), but the live site's image optimizer cache still holds
 * resized copies of many photos. Pull the biggest cached copy of every Blob image, upload it to the new
 * storage and rewrite the database links. Images with no cached copy are left untouched.
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { uploadPublic } from "../src/lib/storage";

const SITE = process.env.RESCUE_SITE || "https://urpiece.vercel.app";
const WIDTHS = [3840, 2048, 1920, 1200, 1080, 828, 750, 640, 384, 256, 128, 96, 64, 48, 32, 16];
const prisma = new PrismaClient();

async function fromCache(u: string): Promise<{ buf: Buffer; type: string } | null> {
  for (const w of WIDTHS) {
    for (const q of [75]) {
      try {
        const res = await fetch(`${SITE}/_next/image?url=${encodeURIComponent(u)}&w=${w}&q=${q}`, { headers: { Accept: "image/webp,image/*" } });
        if (res.ok && (res.headers.get("content-type") || "").startsWith("image/")) {
          return { buf: Buffer.from(await res.arrayBuffer()), type: res.headers.get("content-type")! };
        }
      } catch {}
    }
  }
  return null;
}

async function main() {
  const urls: string[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const map = new Map<string, string>();
  let i = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (i < urls.length) {
        const u = urls[i++];
        const got = await fromCache(u);
        if (!got) { console.log("no cached copy:", u.split(".com/")[1]); continue; }
        const path = decodeURIComponent(u.split(".com/")[1]);
        const ext = got.type.split("/")[1].replace("jpeg", "jpg");
        map.set(u, await uploadPublic(path.replace(/\.[a-z0-9]+$/i, "") + "." + ext, got.buf, got.type));
        console.log("rescued", path);
      }
    })
  );
  const cols = await prisma.$queryRawUnsafe<{ table_name: string; column_name: string }[]>(
    `select table_name, column_name from information_schema.columns where table_schema='public' and data_type in ('text','character varying')`
  );
  for (const [oldUrl, newUrl] of map)
    for (const c of cols)
      await prisma.$executeRawUnsafe(`update "${c.table_name}" set "${c.column_name}" = replace("${c.column_name}", $1, $2) where "${c.column_name}" like '%' || $1 || '%'`, oldUrl, newUrl);
  console.log(`Done. Rescued ${map.size} of ${urls.length}.`);
}
main().finally(() => prisma.$disconnect());
