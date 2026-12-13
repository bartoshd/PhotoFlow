import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const photoId = request.nextUrl.searchParams.get("id")?.trim();
  const studentToken = request.nextUrl.searchParams.get("st")?.trim();
  const classToken = request.nextUrl.searchParams.get("ct")?.trim();
  const isDownload = request.nextUrl.searchParams.get("download") === "1";

  if (!photoId) {
    return NextResponse.json({ error: "Missing image id" }, { status: 400 });
  }

  const photo = await db.albumPhoto.findUnique({
    where: { id: photoId },
    select: {
      id: true,
      kind: true,
      studentId: true,
      projectId: true,
      filename: true,
      previewUrl: true,
      downloadUrl: true,
      project: {
        select: { studioId: true, classToken: true, allowDownload: true },
      },
    },
  });

  if (!photo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const adminSession = await getAdminSession();
  const isAdmin = Boolean(adminSession && adminSession.studioId === photo.project.studioId);
  let authorized = isAdmin;

  if (!authorized && studentToken) {
    const student = await db.albumStudent.findUnique({
      where: { accessToken: studentToken },
      select: { id: true, projectId: true },
    });
    if (
      student &&
      student.projectId === photo.projectId &&
      (photo.kind === "COMMON" || photo.studentId === student.id)
    ) {
      authorized = true;
    }
  }

  if (!authorized && classToken) {
    if (photo.kind === "COMMON" && classToken === photo.project.classToken) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isDownload && !isAdmin && !photo.project.allowDownload) {
    return NextResponse.json(
      { error: "Завантаження заборонено фотографом" },
      { status: 403 }
    );
  }

  const targetUrl = isDownload
    ? photo.downloadUrl || photo.previewUrl
    : photo.previewUrl;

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
        "Cache-Control": "private, max-age=3600",
        ...(isDownload
          ? {
              "Content-Disposition": `attachment; filename="${encodeURIComponent(photo.filename)}.${ext}"`,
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
        "Cache-Control": "private, max-age=3600",
        ...(isDownload
          ? {
              "Content-Disposition": `attachment; filename="${encodeURIComponent(photo.filename)}.${ext}"`,
            }
          : {}),
      },
    });
  } catch {
    return NextResponse.json({ error: "Upstream timeout" }, { status: 504 });
  }
}
