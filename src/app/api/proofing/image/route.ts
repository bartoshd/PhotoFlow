import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hasGalleryAccess } from "@/lib/gallery-access";
import { getAdminSession } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const imageId = request.nextUrl.searchParams.get("id")?.trim();
  const token = request.nextUrl.searchParams.get("token")?.trim();
  const isDownload = request.nextUrl.searchParams.get("download") === "1";

  if (!imageId) {
    return NextResponse.json({ error: "Missing image id" }, { status: 400 });
  }

  const image = await db.proofingImage.findUnique({
    where: { id: imageId },
    select: {
      filename: true,
      previewUrl: true,
      downloadUrl: true,
      shoot: {
        select: {
          studioId: true,
          clientToken: true,
          allowGalleryDownload: true,
          galleryPassword: true,
        },
      },
    },
  });

  if (!image) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const adminSession = await getAdminSession();
  const isAdmin = Boolean(adminSession && adminSession.studioId === image.shoot.studioId);
  const tokenMatches = Boolean(token && token === image.shoot.clientToken);
  if (!isAdmin && !tokenMatches) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAdmin && image.shoot.galleryPassword?.trim()) {
    const unlocked = await hasGalleryAccess(
      image.shoot.clientToken,
      image.shoot.galleryPassword
    );
    if (!unlocked) {
      return NextResponse.json({ error: "Gallery password required" }, { status: 401 });
    }
  }

  if (isDownload && !isAdmin && !image.shoot.allowGalleryDownload) {
    return NextResponse.json(
      { error: "Завантаження заборонено фотографом" },
      { status: 403 }
    );
  }

  const targetUrl = isDownload
    ? image.downloadUrl || image.previewUrl
    : image.previewUrl;

  if (targetUrl.startsWith("data:image/")) {
    const match = targetUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return NextResponse.json({ error: "Invalid image data" }, { status: 400 });
    }
    const mime = match[1];
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const buf = Buffer.from(match[2], "base64");
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=3600",
        ...(isDownload
          ? {
              "Content-Disposition": `attachment; filename="${encodeURIComponent(image.filename)}.${ext}"`,
            }
          : {}),
      },
    });
  }

  if (!/^https?:\/\//i.test(targetUrl)) {
    return NextResponse.json({ error: "Unsupported image URL" }, { status: 400 });
  }

  try {
    const upstream = await fetch(targetUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PhotoFlow/1.0)" },
      redirect: "follow",
      signal: AbortSignal.timeout(25000),
    });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `Upstream failed (${upstream.status})` },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (contentType.includes("text/html")) {
      return NextResponse.json(
        { error: "Не вдалося отримати файл (перевірте публічний доступ)" },
        { status: 502 }
      );
    }

    const ext = contentType.includes("png")
      ? "png"
      : contentType.includes("webp")
        ? "webp"
        : "jpg";

    const arrayBuf = await upstream.arrayBuffer();
    return new NextResponse(new Uint8Array(arrayBuf), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
        ...(isDownload
          ? {
              "Content-Disposition": `attachment; filename="${encodeURIComponent(image.filename)}.${ext}"`,
            }
          : {}),
      },
    });
  } catch {
    return NextResponse.json({ error: "Upstream timeout" }, { status: 504 });
  }
}
