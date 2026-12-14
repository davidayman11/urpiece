import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { put } from "@vercel/blob";
import { createHash } from "crypto";

/**
 * Public image storage.
 * Priority: Cloudinary (free, no card needed) when CLOUDINARY_* env vars are set, then Cloudflare R2, then Vercel Blob.
 * R2: (free: 10 GB storage, NO download/bandwidth charges) when the R2_* env vars are set,
 * otherwise falls back to Vercel Blob.
 */
let r2: S3Client | null = null;

function r2Ready() {
  return !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET && process.env.R2_PUBLIC_URL);
}

function cloudinaryReady() {
  return !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

export async function uploadPublic(filename: string, body: Buffer | Blob, contentType?: string): Promise<string> {
  if (cloudinaryReady()) {
    const publicId = filename.replace(/\.[a-z0-9]+$/i, "");
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHash("sha1").update(`public_id=${publicId}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`).digest("hex");
    const blob = body instanceof Blob ? body : new Blob([new Uint8Array(body)], { type: contentType || "application/octet-stream" });
    const fd = new FormData();
    fd.append("file", blob);
    fd.append("public_id", publicId);
    fd.append("timestamp", timestamp);
    fd.append("api_key", process.env.CLOUDINARY_API_KEY!);
    fd.append("signature", signature);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) throw new Error(`Cloudinary upload failed: ${json?.error?.message || res.status}`);
    return json.secure_url as string;
  }
  if (r2Ready()) {
    r2 ??= new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
    });
    const bytes = body instanceof Blob ? Buffer.from(await body.arrayBuffer()) : body;
    await r2.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET!,
        Key: filename,
        Body: bytes,
        ContentType: contentType || (body instanceof Blob ? body.type : undefined),
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
    return `${process.env.R2_PUBLIC_URL!.replace(/\/$/, "")}/${filename}`;
  }
  const blob = await put(filename, body, { access: "public", contentType });
  return blob.url;
}
