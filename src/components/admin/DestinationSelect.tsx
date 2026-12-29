import type { LinkTargets } from "@/lib/link-targets";

const PAGES = [
  { label: "Home", value: "/" },
  { label: "Shop (all pieces)", value: "/shop" },
  { label: "Bundles page", value: "/bundles" },
  { label: "Spin Your Glow page", value: "/spin" },
  { label: "About", value: "/about" },
  { label: "Contact", value: "/contact" },
  { label: "My Orders", value: "/orders" },
];

/** Where a button leads: the fixed pages, plus whatever collections and bundles the shop has right now. */
export default function DestinationSelect({
  id, value, onChange, targets, products = [], placeholder = "— Select a destination page —",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  targets: LinkTargets;
  products?: { slug: string; name: string }[];
  placeholder?: string;
}) {
  const groups = [
    { label: "Pages", options: PAGES },
    { label: "Collections", options: targets.collections.filter((o) => o.live) },
    { label: "Bundles", options: targets.bundles.filter((o) => o.live) },
    { label: "Products", options: products.map((p) => ({ label: p.name, value: `/product/${p.slug}` })) },
  ].filter((g) => g.options.length > 0);

  // A saved link whose collection or bundle was hidden or deleted since: keep showing it, so it is not silently replaced
  const lost = value && !groups.some((g) => g.options.some((o) => o.value === value));
  const hidden = lost ? [...targets.collections, ...targets.bundles].find((o) => o.value === value) : undefined;
  const gone = lost && !hidden && /^\/(shop\?category=|bundle\/|product\/)/.test(value);

  return (
    <div>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="w-full border border-gray-200 rounded px-3 py-2 text-sm">
        <option value="">{placeholder}</option>
        {lost && <option value={value}>{hidden ? `${hidden.label} (hidden now)` : gone ? `${value} (no longer exists)` : value}</option>}
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </optgroup>
        ))}
      </select>
      {(hidden || gone) && <p className="text-xs text-red-500 mt-1">This was hidden or deleted, so the button no longer leads there. Please choose another destination.</p>}
    </div>
  );
}
