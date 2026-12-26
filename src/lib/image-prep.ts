import sharp from "sharp";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

/**
 * Shrink a photo so the site stays fast and inside the free hosting limits: at most `max` px wide, turned upright,
 * saved as WebP. Animated GIFs are kept as they are. If anything goes wrong, or it does not get smaller, the original is used.
 */
export async function prepareImage(file: File, max = 1600): Promise<{ body: Blob | Buffer; ext: string; contentType: string }> {
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  if (file.type === "image/gif") return { body: file, ext, contentType: file.type };
  try {
    const original = Buffer.from(await file.arrayBuffer());
    const small = await sharp(original).rotate().resize({ width: max, height: max, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    if (small.length < original.length) return { body: small, ext: "webp", contentType: "image/webp" };
    return { body: original, ext, contentType: file.type };
  } catch (e) {
    console.error("image shrink failed, using the original", e);
    return { body: file, ext, contentType: file.type };
  }
}
