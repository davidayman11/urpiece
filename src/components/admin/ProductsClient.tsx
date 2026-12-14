"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { formatPrice, parseJson, slugify } from "@/lib/utils";
import { salePrice, saleLabel, saleStatus, activeSaleValue } from "@/lib/pricing";
import { parseImgs, coverImage, mergePhotos, type PhotoForm } from "@/lib/product-images";

// ISO <-> <input type="datetime-local"> (local time)
const toLocalInput = (d?: Date | string | null) => {
  if (!d) return "";
  const x = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
import type { Product, Variant, Category } from "@prisma/client";

type ProductWithVariants = Product & { variants: Variant[]; category: Category | null };

interface VariantPreset {
  id: string;
  name: string;
  values: string[];
}

interface Props {
  products: ProductWithVariants[];
  categories: Category[];
  lowStockThreshold?: number;
  lowStockCount?: number;
  initialLow?: boolean;
  presets?: VariantPreset[];
  packagingOptions?: { id: string; name: string; price: number; isActive: boolean }[];
}

interface VariantForm {
  nameAr: string;
  id?: string;
  /** temporary id used to link photos to a variant before it is saved */
  key: string;
  name: string;
  price: string;
  costPrice: string;
  inventory: string;
  options: string;
  sku: string;
}

interface ProductForm {
  nameAr: string;
  descriptionAr: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  categoryIds: string[];
  isActive: boolean;
  isFeatured: boolean;
  packagingEnabled: boolean;
  packagingIds: string[];
  salePercent: string;
  saleType: "PERCENT" | "FIXED";
  saleStartsAt: string;
  saleEndsAt: string;
  images: PhotoForm[];
  variants: VariantForm[];
}



const emptyVariant = (): VariantForm => ({
  key: `new-${Math.random().toString(36).slice(2)}`,
  nameAr: "", name: "", price: "", costPrice: "", inventory: "0", options: "", sku: "",
});

const emptyForm = (): ProductForm => ({
  name: "", nameAr: "", descriptionAr: "", slug: "", description: "", categoryId: "", categoryIds: [], isActive: true, isFeatured: false, packagingEnabled: false, packagingIds: [], salePercent: "", saleType: "PERCENT", saleStartsAt: "", saleEndsAt: "",
  images: [], variants: [emptyVariant()],
});

export default function ProductsClient({ products: initial, categories, lowStockThreshold = 5, lowStockCount = 0, initialLow = false, presets: initialPresets = [], packagingOptions = [] }: Props) {
  const router = useRouter();
  // always the latest data from the server (router.refresh() after a save updates it)
  const products = initial;
  const [modal, setModal] = useState<"create" | "edit" | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm());
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [onlyLow, setOnlyLow] = useState(initialLow);
  const [threshold, setThreshold] = useState(String(lowStockThreshold));
  const [thresholdSaved, setThresholdSaved] = useState(false);
  const [presets] = useState(initialPresets);
  const [exporting, setExporting] = useState(false);
  const [autocompleteFor, setAutocompleteFor] = useState<number | null>(null);
  const allPresetValues = useMemo(() => Array.from(new Set(presets.flatMap((p) => p.values))), [presets]);
  const isLow = (p: ProductWithVariants) => p.variants.some((v) => v.isActive && v.inventory <= lowStockThreshold);

  const saveThreshold = async () => {
    const res = await fetch("/api/admin/low-stock-settings", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ threshold }),
    });
    if (res.ok) { setThresholdSaved(true); setTimeout(() => setThresholdSaved(false), 2000); router.refresh(); }
    else { const d = await res.json().catch(() => ({})); alert(d.error || "Could not save"); }
  };

  const openCreate = () => { setForm(emptyForm()); setEditId(null); setModal("create"); };
  const openEdit = (p: ProductWithVariants) => {
    setEditId(p.id);
    setForm({
      name: p.name, nameAr: p.nameAr || "", descriptionAr: p.descriptionAr || "", slug: p.slug, description: p.description || "",
      categoryId: p.categoryId || "",
      categoryIds: (() => { try { const ids = JSON.parse((p as ProductWithVariants & { categoryIds?: string }).categoryIds || "[]"); return Array.isArray(ids) ? ids : (p.categoryId ? [p.categoryId] : []); } catch { return p.categoryId ? [p.categoryId] : []; } })(),
      isActive: p.isActive, isFeatured: p.isFeatured, packagingEnabled: p.packagingEnabled,
      packagingIds: (() => { try { const v = JSON.parse(p.packagingIds || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } })(),
      salePercent: p.salePercent ? String(p.salePercent) : "",
      saleType: p.saleType === "FIXED" ? "FIXED" : "PERCENT",
      saleStartsAt: toLocalInput(p.saleStartsAt),
      saleEndsAt: toLocalInput(p.saleEndsAt),
      images: mergePhotos(
        parseImgs(p.images).map((url) => ({ url, variantKeys: [] as string[] })),
        p.variants.flatMap((v) => parseImgs(v.images).map((url) => ({ url, variantKeys: [v.id] }))),
      ),
      variants: p.variants.map((v) => ({
        id: v.id, key: v.id, name: v.name, nameAr: v.nameAr || "", price: String(v.price), costPrice: String(v.costPrice),
        inventory: String(v.inventory), options: v.options, sku: v.sku || "",
      })),
    });
    setModal("edit");
  };

  /** Upload photos. `forKey` = a variant key to attach them to, or "" for general (all variants) photos. */
  const uploadImages = async (files: FileList, forKey = "") => {
    setUploading(true);
    const urls: string[] = [];
    let failed = "";
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "products");
      try {
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (data.url) urls.push(data.url);
        else failed = data.error || "Upload failed";
      } catch { failed = "Upload failed (network error)"; }
    }
    if (failed) alert(`${failed}${urls.length ? ` — ${urls.length} photo(s) were uploaded.` : ""}`);
    setForm((f) => ({ ...f, images: [...f.images, ...urls.map((url) => ({ url, variantKeys: forKey ? [forKey] : [] }))] }));
    setUploading(false);
  };

  /** Tick / untick a product photo for one variant. Unticking the last variant returns it to "all variants". */
  const togglePhotoForVariant = (url: string, key: string) =>
    setForm((f) => ({
      ...f,
      images: f.images.map((p) =>
        p.url !== url ? p : { ...p, variantKeys: p.variantKeys.includes(key) ? p.variantKeys.filter((k) => k !== key) : [...p.variantKeys, key] }
      ),
    }));

  const moveImage = (from: number, to: number) =>
    setForm((f) => {
      const imgs = [...f.images];
      const [item] = imgs.splice(from, 1);
      imgs.splice(to, 0, item);
      return { ...f, images: imgs };
    });

  /** The cover is the first photo that shows for every variant (that is what cards and lists use). */
  const coverIndex = (imgs: PhotoForm[]) => imgs.findIndex((p) => p.variantKeys.length === 0);
  /** Make this photo the cover: it becomes a photo for all variants and goes first. */
  const makeCover = (from: number) =>
    setForm((f) => {
      const imgs = [...f.images];
      const [item] = imgs.splice(from, 1);
      imgs.unshift({ ...item, variantKeys: [] });
      return { ...f, images: imgs };
    });

  const applyToAll = (sourceIdx: number, field: "price" | "costPrice" | "inventory") =>
    setForm((f) => {
      const val = f.variants[sourceIdx][field];
      return { ...f, variants: f.variants.map((v) => ({ ...v, [field]: val })) };
    });

  const applyPreset = (preset: VariantPreset) => {
    const newVariants = preset.values.map((name) => ({ ...emptyVariant(), name }));
    setForm((f) => {
      const existing = f.variants.filter((v) => v.name.trim() !== "");
      return { ...f, variants: existing.length > 0 ? [...existing, ...newVariants] : newVariants };
    });
  };

  const duplicateProduct = async (p: ProductWithVariants) => {
    if (!confirm(`Duplicate "${p.name}"?`)) return;
    const payload = {
      name: p.name + " (Copy)",
      nameAr: p.nameAr || "",
      descriptionAr: p.descriptionAr || "",
      slug: p.slug + "-copy-" + Date.now(),
      description: p.description || "",
      categoryId: p.categoryId || "",
      categoryIds: p.categoryId ? [p.categoryId] : [],
      isActive: false,
      isFeatured: false,
      packagingEnabled: p.packagingEnabled,
      packagingIds: (() => { try { const v = JSON.parse(p.packagingIds || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } })(),
      salePercent: 0,
      saleType: "PERCENT",
      saleStartsAt: null,
      saleEndsAt: null,
      images: parseImgs(p.images).map((url) => ({ url, variantKeys: [] as string[] })),
      variants: p.variants.map((v) => ({
        key: `new-${Math.random().toString(36).slice(2)}`,
        name: v.name, nameAr: v.nameAr || "",
        price: v.price, costPrice: v.costPrice,
        inventory: v.inventory, options: v.options, sku: "",
      })),
    };
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) router.refresh();
    else { const d = await res.json().catch(() => ({})); alert(d.error || "Duplicate failed"); }
  };

  const exportExcel = async () => {
    setExporting(true);
    const res = await fetch("/api/admin/products/export");
    if (res.ok) {
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "products.xlsx";
      a.click();
    } else {
      alert("Export failed");
    }
    setExporting(false);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      ...form,
      slug: form.slug || slugify(form.name),
      categoryId: form.categoryIds[0] || form.categoryId || null,
      categoryIds: form.categoryIds,
      salePercent: parseFloat(form.salePercent) || 0,
      saleType: form.saleType,
      saleStartsAt: form.saleStartsAt ? new Date(form.saleStartsAt).toISOString() : null,
      saleEndsAt: form.saleEndsAt ? new Date(form.saleEndsAt).toISOString() : null,
      variants: form.variants.map((v) => ({
        ...v,
        price: parseFloat(v.price) || 0,
        costPrice: parseFloat(v.costPrice) || 0,
        inventory: parseInt(v.inventory) || 0,
      })),
    };
    const url = editId ? `/api/admin/products/${editId}` : "/api/admin/products";
    const method = editId ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) { setModal(null); router.refresh(); }
    else { const d = await res.json(); alert(d.error || "Save failed"); }
  };

  const deleteProduct = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    router.refresh();
  };

  const filtered = products.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) && (!onlyLow || isLow(p))
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-800">Products</h1>
        <div className="flex items-center gap-2">
          <button onClick={exportExcel} disabled={exporting} className="border border-gray-200 bg-white text-gray-600 px-3 py-2 text-sm rounded-md hover:bg-gray-50 disabled:opacity-60">
            {exporting ? "Exporting..." : "⬇ Excel"}
          </button>
          <button onClick={openCreate} className="bg-[#A8975E] text-white px-4 py-2 text-sm rounded-md hover:bg-[#8A7A4A] transition-colors">
            + Add Product
          </button>
        </div>
      </div>

      {/* Low-stock alert */}
      <div className={`flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 text-sm ${lowStockCount > 0 ? "bg-amber-50 border-amber-200" : "bg-white border-gray-100"}`}>
        <span className={lowStockCount > 0 ? "text-amber-900" : "text-gray-500"}>
          {lowStockCount > 0 ? `⚠ ${lowStockCount} variant${lowStockCount === 1 ? "" : "s"} low or out of stock` : "No low-stock items"}
        </span>
        {lowStockCount > 0 && (
          <button onClick={() => setOnlyLow((v) => !v)} className="text-xs text-[#A8975E] hover:underline">
            {onlyLow ? "Show all products" : "Show only these"}
          </button>
        )}
        <span className="ml-auto flex items-center gap-2 text-xs text-gray-500">
          Alert when stock is
          <input
            type="number" min="0" value={threshold} onChange={(e) => setThreshold(e.target.value)}
            className="w-16 border border-gray-200 rounded px-2 py-1 text-sm bg-white"
          />
          or fewer
          <button onClick={saveThreshold} className="text-[#A8975E] hover:underline">{thresholdSaved ? "✓ Saved" : "Save"}</button>
        </span>
      </div>

      <input
        type="text"
        placeholder="Search products..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-sm border border-gray-200 rounded-md px-4 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
      />

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-50 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="text-left p-4 text-xs text-gray-500 font-medium">Product</th>
              <th className="text-left p-4 text-xs text-gray-500 font-medium">Category</th>
              <th className="text-left p-4 text-xs text-gray-500 font-medium">Variants</th>
              <th className="text-left p-4 text-xs text-gray-500 font-medium">Stock</th>
              <th className="text-left p-4 text-xs text-gray-500 font-medium">Price</th>
              <th className="text-left p-4 text-xs text-gray-500 font-medium">Status</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr><td colSpan={7} className="p-8 text-center text-gray-400">No products found</td></tr>
            ) : (
              filtered.map((p) => {
                const cover = coverImage(p.images, p.variants);
                const totalStock = p.variants.reduce((a, v) => a + v.inventory, 0);
                const minPrice = p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : 0;
                return (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded bg-[#EDE6D4] overflow-hidden shrink-0">
                          {cover && <Image src={cover} alt={p.name} width={40} height={40} className="object-cover w-full h-full" />}
                        </div>
                        <div>
                          <p className="font-medium text-gray-800">{p.name}</p>
                          <p className="text-xs text-gray-400">{p.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-gray-500">{p.category?.name || "—"}</td>
                    <td className="p-4 text-gray-500">{p.variants.length}</td>
                    <td className="p-4">
                      <span className={totalStock === 0 ? "text-red-600" : "text-gray-700"}>{totalStock}</span>
                      {isLow(p) && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">Low</span>}
                    </td>
                    <td className="p-4 text-gray-700">
                      {activeSaleValue(p) > 0 ? (
                        <>
                          <span className="line-through text-gray-400 mr-1">{formatPrice(minPrice)}</span>
                          {formatPrice(salePrice(minPrice, p.salePercent, p.saleType))}
                          <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-600">{saleLabel(p.salePercent, p.saleType)}</span>
                        </>
                      ) : formatPrice(minPrice)}
                      {saleStatus(p) === "SCHEDULED" && <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-600">Sale scheduled</span>}
                      {saleStatus(p) === "ENDED" && <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">Sale ended</span>}
                    </td>
                    <td className="p-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${p.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                        {p.isActive ? "Active" : "Hidden"}
                      </span>
                      {p.isFeatured && (
                        <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-[#A8975E]/10 text-[#A8975E]">Featured</span>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2 justify-end">
                        <button onClick={() => openEdit(p)} className="text-xs text-[#A8975E] hover:underline">Edit</button>
                        <button onClick={() => duplicateProduct(p)} className="text-xs text-gray-400 hover:underline">Copy</button>
                        <button onClick={() => deleteProduct(p.id)} className="text-xs text-red-500 hover:underline">Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black/40 overflow-y-auto">
          <div className="bg-white rounded-lg w-full max-w-2xl my-8 shadow-xl">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-lg font-semibold">{editId ? "Edit Product" : "Add Product"}</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
              {/* Basic info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Name *</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value, slug: slugify(e.target.value) }))}
                    className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Name (Arabic)</label>
                  <input
                    dir="rtl"
                    value={form.nameAr}
                    onChange={(e) => setForm((f) => ({ ...f, nameAr: e.target.value }))}
                    placeholder="بالعربية (optional)"
                    className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Slug</label>
                  <input
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                    className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-500 mb-1 block">Description (Arabic)</label>
                <textarea
                  dir="rtl"
                  value={form.descriptionAr}
                  onChange={(e) => setForm((f) => ({ ...f, descriptionAr: e.target.value }))}
                  placeholder="بالعربية (optional)"
                  rows={3}
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                />
              </div>

              <div>
                <label className="text-xs text-gray-500 mb-1 block">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={3}
                  className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Categories</label>
                  <div className="border border-gray-200 rounded px-3 py-2 space-y-1.5 max-h-36 overflow-y-auto">
                    {categories.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.categoryIds.includes(c.id)}
                          onChange={(e) => setForm((f) => ({
                            ...f,
                            categoryIds: e.target.checked
                              ? [...f.categoryIds, c.id]
                              : f.categoryIds.filter((id) => id !== c.id),
                          }))}
                        />
                        <span>{c.name}</span>
                        {form.categoryIds[0] === c.id && <span className="text-[10px] text-[#A8975E]">(primary)</span>}
                      </label>
                    ))}
                    {categories.length === 0 && <p className="text-xs text-gray-400">No categories yet</p>}
                  </div>
                  {form.categoryIds.length > 1 && (
                    <p className="text-[10px] text-gray-400 mt-1">First checked = primary category for display</p>
                  )}
                </div>
                <div className="flex items-center gap-6 pt-5">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
                    Active
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm((f) => ({ ...f, isFeatured: e.target.checked }))} />
                    Featured
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={form.packagingEnabled} onChange={(e) => setForm((f) => ({
                      ...f,
                      packagingEnabled: e.target.checked,
                      // switching it on starts with every packaging selected; untick the ones you do not want
                      packagingIds: e.target.checked && f.packagingIds.length === 0 ? packagingOptions.filter((o) => o.isActive).map((o) => o.id) : f.packagingIds,
                    }))} />
                    Offer packaging
                  </label>
                </div>
                {form.packagingEnabled && (
                  <div className="mt-3 border border-gray-100 rounded p-3">
                    <p className="text-xs text-gray-500 mb-2">Packaging customers can choose for this product</p>
                    {packagingOptions.length === 0 ? (
                      <p className="text-xs text-gray-400">No packaging yet. Add some in the Packaging page.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {packagingOptions.map((o) => {
                          // an empty list means "all of them"
                          const checked = form.packagingIds.length === 0 ? o.isActive : form.packagingIds.includes(o.id);
                          return (
                            <label key={o.id} className="flex items-center gap-2 text-sm cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => setForm((f) => {
                                  const base = f.packagingIds.length === 0 ? packagingOptions.filter((x) => x.isActive).map((x) => x.id) : f.packagingIds;
                                  const next = e.target.checked ? [...new Set([...base, o.id])] : base.filter((id) => id !== o.id);
                                  return { ...f, packagingIds: next };
                                })}
                              />
                              <span className={o.isActive ? "" : "text-gray-400"}>{o.name}{o.price > 0 ? ` (+${o.price} EGP)` : " (free)"}{o.isActive ? "" : " — turned off"}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sale */}
              <div className="border border-gray-100 rounded p-3 space-y-1">
                <label className="text-xs text-gray-500 block">Sale discount — leave empty for no sale</label>
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="inline-flex rounded border border-gray-200 overflow-hidden text-sm">
                    {(["PERCENT", "FIXED"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, saleType: t }))}
                        className={`px-3 py-2 ${form.saleType === t ? "bg-[#A8975E] text-white" : "bg-white text-gray-600 hover:bg-gray-50"}`}
                      >
                        {t === "PERCENT" ? "% Percent" : "EGP Amount"}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={form.saleType === "PERCENT" ? 100 : undefined}
                    value={form.salePercent}
                    onChange={(e) => setForm((f) => ({ ...f, salePercent: e.target.value }))}
                    placeholder={form.saleType === "PERCENT" ? "e.g. 20" : "e.g. 50"}
                    className="w-32 border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                  />
                  {parseFloat(form.salePercent) > 0 && form.variants[0]?.price && (
                    <span className="text-xs text-emerald-600">
                      {formatPrice(parseFloat(form.variants[0].price))} → {formatPrice(salePrice(parseFloat(form.variants[0].price), parseFloat(form.salePercent), form.saleType))}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Starts (optional — empty = now)</label>
                    <input
                      type="datetime-local"
                      value={form.saleStartsAt}
                      onChange={(e) => setForm((f) => ({ ...f, saleStartsAt: e.target.value }))}
                      className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400 block mb-1">Ends (optional — empty = no end)</label>
                    <input
                      type="datetime-local"
                      value={form.saleEndsAt}
                      min={form.saleStartsAt || undefined}
                      onChange={(e) => setForm((f) => ({ ...f, saleEndsAt: e.target.value }))}
                      className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#A8975E]"
                    />
                  </div>
                </div>
              </div>

              {/* Images */}
              <div>
                <label className="text-xs text-gray-500 mb-2 block">Images</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => e.target.files && uploadImages(e.target.files)}
                  className="text-sm text-gray-500"
                />
                {uploading && <p className="text-xs text-[#A8975E] mt-1">Uploading...</p>}
                {form.images.length > 0 && (
                  <div className="flex gap-3 mt-3 flex-wrap">
                    {form.images.map((img, i) => (
                      <div key={i} className="w-24">
                        <div className="relative w-24 h-24">
                          <Image src={img.url} alt="" fill className="object-cover rounded" />
                          {i === coverIndex(form.images) && (
                            <span className="absolute bottom-0 left-0 right-0 text-center text-[9px] bg-[#A8975E]/80 text-white py-0.5">Cover</span>
                          )}
                          <button
                            onClick={() => setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }))}
                            className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[10px] flex items-center justify-center"
                            aria-label="Remove photo"
                          >×</button>
                        </div>
                        <div className="flex items-center justify-between mt-1 gap-1">
                          <div className="flex gap-0.5">
                            {i > 0 && (
                              <button type="button" onClick={() => moveImage(i, i - 1)} className="text-[10px] text-gray-400 hover:text-gray-600 px-1" title="Move left">←</button>
                            )}
                            {i < form.images.length - 1 && (
                              <button type="button" onClick={() => moveImage(i, i + 1)} className="text-[10px] text-gray-400 hover:text-gray-600 px-1" title="Move right">→</button>
                            )}
                          </div>
                          {i !== coverIndex(form.images) && (
                            <button type="button" onClick={() => makeCover(i)} className="text-[9px] text-[#A8975E] hover:underline" title="Use this photo as the product cover (shows for all variants)">Cover</button>
                          )}
                        </div>
                        <p className="text-[10px] leading-tight text-gray-500">
                          {img.variantKeys.length === 0
                            ? "All variants"
                            : img.variantKeys.map((k) => form.variants.find((v) => v.key === k)?.name || "Variant").join(", ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-gray-400 mt-2">
                  Photos here show for every variant. To show a photo only for one variant (e.g. Gold), pick it inside that variant below.
                </p>
              </div>

              {/* Variants */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs text-gray-500">Variants (Price / Cost Price / Stock)</label>
                  <div className="flex items-center gap-3">
                    {presets.length > 0 && (
                      <select
                        className="text-xs border border-gray-200 rounded px-2 py-1 text-gray-600 focus:outline-none"
                        value=""
                        onChange={(e) => {
                          const p = presets.find((x) => x.id === e.target.value);
                          if (p) applyPreset(p);
                        }}
                      >
                        <option value="">Use preset…</option>
                        {presets.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    )}
                    <button
                      onClick={() => setForm((f) => ({ ...f, variants: [...f.variants, emptyVariant()] }))}
                      className="text-xs text-[#A8975E] hover:underline"
                    >
                      + Add Variant
                    </button>
                  </div>
                </div>
                <div className="space-y-3">
                  {form.variants.map((v, i) => (
                    <div key={i} className="border border-gray-100 rounded p-3 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <label className="text-[10px] text-gray-400">Variant Name</label>
                          <input
                            value={v.name}
                            onChange={(e) => setForm((f) => { const vs = [...f.variants]; vs[i] = { ...vs[i], name: e.target.value }; return { ...f, variants: vs }; })}
                            onFocus={() => setAutocompleteFor(i)}
                            onBlur={() => setTimeout(() => setAutocompleteFor(null), 150)}
                            placeholder="e.g. Small / Gold"
                            className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none"
                          />
                          {autocompleteFor === i && allPresetValues.length > 0 && (() => {
                            const q = v.name.trim().toLowerCase();
                            const suggestions = allPresetValues.filter((val) =>
                              val.toLowerCase().includes(q) && val !== v.name
                            );
                            if (suggestions.length === 0) return null;
                            return (
                              <div className="absolute z-20 left-0 right-0 bg-white border border-gray-200 rounded shadow-md mt-0.5 max-h-40 overflow-y-auto">
                                {suggestions.map((val) => (
                                  <button
                                    key={val}
                                    type="button"
                                    onMouseDown={() => setForm((f) => { const vs = [...f.variants]; vs[i] = { ...vs[i], name: val }; return { ...f, variants: vs }; })}
                                    className="w-full text-left px-3 py-2 text-sm hover:bg-[#A8975E]/10 hover:text-[#A8975E]"
                                  >
                                    {val}
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </div>
                        <div>
                          <label className="text-[10px] text-gray-400">Variant Name (Arabic)</label>
                          <input
                            dir="rtl"
                            value={v.nameAr}
                            onChange={(e) => setForm((f) => { const vs = [...f.variants]; vs[i] = { ...vs[i], nameAr: e.target.value }; return { ...f, variants: vs }; })}
                            placeholder="بالعربية (optional)"
                            className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-gray-400">SKU (optional)</label>
                          <input
                            value={v.sku}
                            onChange={(e) => setForm((f) => { const vs = [...f.variants]; vs[i] = { ...vs[i], sku: e.target.value }; return { ...f, variants: vs }; })}
                            className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] text-gray-400">Selling Price (EGP) *</label>
                          <input
                            type="number"
                            value={v.price}
                            onChange={(e) => setForm((f) => { const vs = [...f.variants]; vs[i] = { ...vs[i], price: e.target.value }; return { ...f, variants: vs }; })}
                            className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[#A8975E]">Cost Price (EGP) *</label>
                          <input
                            type="number"
                            value={v.costPrice}
                            onChange={(e) => setForm((f) => { const vs = [...f.variants]; vs[i] = { ...vs[i], costPrice: e.target.value }; return { ...f, variants: vs }; })}
                            className="w-full border border-[#A8975E]/30 rounded px-2 py-1.5 text-sm focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-gray-400">Stock</label>
                          <input
                            type="number"
                            value={v.inventory}
                            onChange={(e) => setForm((f) => { const vs = [...f.variants]; vs[i] = { ...vs[i], inventory: e.target.value }; return { ...f, variants: vs }; })}
                            className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none"
                          />
                        </div>
                      </div>
                      {v.price && v.costPrice && (
                        <p className="text-xs text-emerald-600">
                          Profit: {formatPrice(parseFloat(v.price) - parseFloat(v.costPrice))} / unit
                        </p>
                      )}
                      {form.variants.length > 1 && (
                        <div className="flex gap-3 text-[10px] text-gray-400">
                          {v.price && <button type="button" onClick={() => applyToAll(i, "price")} className="hover:text-[#A8975E]">Apply price to all</button>}
                          {v.costPrice && <button type="button" onClick={() => applyToAll(i, "costPrice")} className="hover:text-[#A8975E]">Apply cost to all</button>}
                          {v.inventory && <button type="button" onClick={() => applyToAll(i, "inventory")} className="hover:text-[#A8975E]">Apply stock to all</button>}
                        </div>
                      )}
                      {/* Photos for this variant */}
                      <div className="pt-2 border-t border-gray-50">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <label className="text-[10px] text-gray-400">Photos for this variant</label>
                          <div className="flex items-center gap-3 text-xs">
                            {form.images.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setPickerFor(pickerFor === v.key ? null : v.key)}
                                className="text-[#A8975E] hover:underline"
                              >
                                {pickerFor === v.key ? "Done" : "Choose from product photos"}
                              </button>
                            )}
                            <label className="text-[#A8975E] hover:underline cursor-pointer">
                              + Upload new
                              <input
                                type="file" accept="image/*" multiple className="hidden"
                                onChange={(e) => { if (e.target.files) uploadImages(e.target.files, v.key); e.target.value = ""; }}
                              />
                            </label>
                          </div>
                        </div>

                        {/* this variant's photos */}
                        {form.images.some((p) => p.variantKeys.includes(v.key)) ? (
                          <div className="flex gap-2 flex-wrap">
                            {form.images.filter((p) => p.variantKeys.includes(v.key)).map((p) => (
                              <div key={p.url} className="relative w-14 h-14">
                                <Image src={p.url} alt="" fill className="object-cover rounded" />
                                <button
                                  type="button"
                                  onClick={() => togglePhotoForVariant(p.url, v.key)}
                                  className="absolute -top-1 -right-1 w-4 h-4 bg-gray-700 text-white rounded-full text-[10px] flex items-center justify-center"
                                  aria-label="Remove photo from this variant"
                                >×</button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-gray-400">No special photos — customers see the product&apos;s general photos.</p>
                        )}
                        {uploading && <p className="text-xs text-[#A8975E] mt-1">Uploading...</p>}

                        {/* picker: pick from the photos already uploaded for this product */}
                        {pickerFor === v.key && (
                          <div className="mt-3 p-2 bg-gray-50 rounded">
                            <p className="text-[11px] text-gray-500 mb-2">Tap photos to use them for {v.name || "this variant"}. A photo can be used by more than one variant.</p>
                            <div className="flex gap-2 flex-wrap">
                              {form.images.map((p) => {
                                const on = p.variantKeys.includes(v.key);
                                return (
                                  <button
                                    type="button"
                                    key={p.url}
                                    onClick={() => togglePhotoForVariant(p.url, v.key)}
                                    className={`relative w-16 h-16 rounded overflow-hidden border-2 ${on ? "border-[#A8975E]" : "border-transparent opacity-70 hover:opacity-100"}`}
                                    aria-pressed={on}
                                  >
                                    <Image src={p.url} alt="" fill className="object-cover" />
                                    {on && (
                                      <span className="absolute inset-0 bg-[#A8975E]/30 flex items-center justify-center text-white text-lg">✓</span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                      {form.variants.length > 1 && (
                        <button
                          onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((_, j) => j !== i), images: f.images.map((x) => ({ ...x, variantKeys: x.variantKeys.filter((k) => k !== v.key) })) }))}
                          className="text-xs text-red-500 hover:underline"
                        >
                          Remove variant
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 border-t flex gap-3 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded hover:bg-gray-50">
                Cancel
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="px-6 py-2 text-sm bg-[#A8975E] text-white rounded hover:bg-[#8A7A4A] disabled:opacity-60"
              >
                {saving ? "Saving..." : editId ? "Update Product" : "Create Product"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
