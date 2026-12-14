/**
 * One-off: copy every file from Vercel Blob to the new storage and rewrite the links in the database.
 * Needs env: BLOB_READ_WRITE_TOKEN, DATABASE_URL, CLOUDINARY_* or R2_* (same as the site).
 * Run: npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/migrate-blob.ts
 * Vercel blocks downloads while the plan limit is reached, so files that fail are skipped and
 * their links are left untouched; just run it again after the limit resets (or after upgrading once).
 */
import { list } from "@vercel/blob";
import { PrismaClient } from "@prisma/client";
import { uploadPublic } from "../src/lib/storage";

const prisma = new PrismaClient();

async function main() {
  const map = new Map<string, string>();
  let cursor: string | undefined;
  do {
    const page = await list({ cursor, limit: 1000 });
    for (const b of page.blobs) {
      try {
        const res = await fetch(b.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const newUrl = await uploadPublic(b.pathname, buf, res.headers.get("content-type") || undefined);
        map.set(b.url, newUrl);
        console.log("copied", b.pathname);
      } catch (e) {
        console.error("SKIPPED", b.pathname, (e as Error).message);
      }
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  const cols = await prisma.$queryRawUnsafe<{ table_name: string; column_name: string }[]>(
    `select table_name, column_name from information_schema.columns where table_schema='public' and data_type in ('text','character varying')`
  );
  for (const [oldUrl, newUrl] of map) {
    for (const c of cols) {
      await prisma.$executeRawUnsafe(
        `update "${c.table_name}" set "${c.column_name}" = replace("${c.column_name}", $1, $2) where "${c.column_name}" like '%' || $1 || '%'`,
        oldUrl,
        newUrl
      );
    }
  }
  console.log(`Done. ${map.size} files moved and links updated.`);
}
main().finally(() => prisma.$disconnect());
