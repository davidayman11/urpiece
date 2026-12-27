import { parseJson } from "@/lib/utils";
import { spaceClass } from "@/lib/section-space";
import CustomLists from "@/components/store/sections/CustomLists";
import { countdownState } from "@/lib/countdown";

/**
 * The product / bundle / category lists the admin added UNDER a section (any section type except Custom,
 * which has its own). They are picked in Admin > Pages > the section > "Lists under this section".
 */
export default async function SectionLists({ section }: { section?: { type: string; content: string } | null }) {
  if (!section || section.type === "custom") return null;
  const content = parseJson<Record<string, string>>(section.content, {});
  let keys: string[] = [];
  try { const v = JSON.parse(content._lists || "[]"); keys = Array.isArray(v) ? v : []; } catch { keys = []; }
  if (keys.length === 0) return null;
  // the products under a countdown leave together with it
  if (section.type === "countdown" && !(await countdownState(content))) return null;
  const lists = await CustomLists({ content, fields: keys });
  return lists ? <section className={`${spaceClass(content)} sec-join`}>{lists}</section> : null;
}
