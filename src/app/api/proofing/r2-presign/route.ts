import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createR2PresignedUpload, isR2Configured } from "@/lib/r2";
import { getAdminSession } from "@/lib/server-auth";

const reqSchema = z
  .object({
    shootId: z.string().trim().min(1).optional(),
    targetId: z.string().trim().min(1).optional(),
    folderPrefix: z.enum(["shoots", "albums"]).default("shoots"),
    files: z
      .array(
        z.object({
          filename: z.string().trim().min(1),
          contentType: z.string().trim().default("image/jpeg"),
        })
      )
      .min(1)
      .max(60),
  })
  .refine((v) => Boolean(v.shootId || v.targetId), {
    message: "shootId or targetId is required",
  });

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ configured: isR2Configured() });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isR2Configured()) {
    return NextResponse.json({ configured: false, uploads: [] });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = reqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const entityId = parsed.data.targetId || parsed.data.shootId || "misc";
  const safeEntityId = entityId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);

  const uploads = await Promise.all(
    parsed.data.files.map(async (f) => {
      const safeName = f.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
      const id = crypto.randomBytes(6).toString("hex");
      const key = `${parsed.data.folderPrefix}/${session.studioId}/${safeEntityId}/${id}-${safeName}`;
      const signed = await createR2PresignedUpload({
        key,
        contentType: f.contentType,
      });
      return signed ? { ...signed, originalFilename: f.filename } : null;
    })
  );

  return NextResponse.json({
    configured: true,
    uploads: uploads.filter(Boolean),
  });
}
