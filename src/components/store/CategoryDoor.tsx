import Link from "next/link";
import Image from "next/image";
import { L } from "@/lib/localize";
import type { Lang } from "@/lib/lang";
import type { Category } from "@prisma/client";

/** One category: its photo, with the name under it (never printed over the photo). */
export default function CategoryDoor({ category: c, lang }: { category: Category; lang: Lang }) {
  const name = L(lang, c.name, c.nameAr);
  return (
    <Link href={`/shop?category=${c.slug}`} className="door card-press">
      <span className="door-pic">
        <span>{c.image && <Image src={c.image} alt="" fill sizes="(min-width: 768px) 430px, 62vw" className="object-cover" />}</span>
        <span className="shade" />
      </span>
      <span className="door-name">{name}</span>
    </Link>
  );
}
