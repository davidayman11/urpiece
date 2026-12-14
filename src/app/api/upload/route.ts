import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { uploadPublic } from "@/lib/storage";
import { prepareImage, IMAGE_TYPES, MAX_IMAGE_SIZE } from "@/lib/image-prep";


export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const fd = await req.formData();
  const file = fd.get("file") as File | null;

  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (!IMAGE_TYPES.includes(file.type)) return NextResponse.json({ error: "Invalid file type" }, { status: 400 });
  if (file.size > MAX_IMAGE_SIZE) return NextResponse.json({ error: "File too large (max 10MB)" }, { status: 400 });

  const folder = (fd.get("folder") as string) || "general";
  // payment / QR images stay sharper (2400px); other photos are 1600px
  const { body, ext, contentType } = await prepareImage(file, folder === "payments" ? 2400 : 1600);
  const filename = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  try {
    const url = await uploadPublic(filename, body, contentType);
    return NextResponse.json({ url });
  } catch (e) {
    console.error("upload failed", e);
    return NextResponse.json({ error: "Could not save the photo (storage error). Please try again or check the storage settings." }, { status: 500 });
  }
}
