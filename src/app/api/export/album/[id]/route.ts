import { NextResponse, type NextRequest } from "next/server";
import { buildAlbumWorkbookBuffer } from "@/lib/album-excel";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/server-auth";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Очікує",
  IN_PROGRESS: "Обирає",
  CONFIRMED: "Підтверджено",
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const project = await db.albumProject.findFirst({
    where: { id, studioId: session.studioId },
    include: {
      students: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          choices: {
            include: {
              photo: { select: { id: true, filename: true, kind: true } },
            },
          },
        },
      },
      photos: {
        where: { kind: "COMMON" },
        orderBy: [{ sortOrder: "asc" }, { filename: "asc" }],
        include: {
          choices: {
            include: {
              student: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const origin =
    process.env.APP_URL?.trim().replace(/\/+$/, "") ||
    request.nextUrl.origin ||
    "";

  const studentRows = project.students.map((s, idx) => {
    const individualChoices = s.choices.filter(
      (c) => c.photo.kind === "INDIVIDUAL"
    );
    const collectByTag = (tag: string) =>
      individualChoices
        .filter((c) => c.tags.includes(tag))
        .map((c) => c.photo.filename)
        .join(", ");

    const commonLikesCount = s.choices.filter(
      (c) => c.photo.kind === "COMMON" && c.isLiked
    ).length;

    const photoNotes = individualChoices
      .filter((c) => c.comment?.trim())
      .map((c) => `${c.photo.filename}: ${c.comment?.trim()}`)
      .join(" | ");

    const combinedComment = [s.parentComment?.trim(), photoNotes]
      .filter(Boolean)
      .join(" — ");

    const contactParts = [s.parentName?.trim(), s.parentContact?.trim()]
      .filter(Boolean)
      .join(" · ");

    return {
      index: idx + 1,
      name: s.name,
      bookCaption: s.bookCaption || s.name,
      pinCode: s.pinCode,
      statusLabel: STATUS_LABELS[s.status] || s.status,
      coverFilenames: collectByTag("COVER"),
      spreadFilenames: collectByTag("SPREAD"),
      retouchFilenames: collectByTag("RETOUCH"),
      printFilenames: collectByTag("PRINT"),
      commonLikesCount,
      parentComment: combinedComment,
      parentContact: contactParts,
      personalLink: origin ? `${origin}/s/album/s/${s.accessToken}` : `/s/album/s/${s.accessToken}`,
    };
  });

  const sortedCommon = [...project.photos]
    .map((photo) => {
      const likedChoices = photo.choices.filter((c) => c.isLiked);
      const commentLines = photo.choices
        .filter((c) => c.comment?.trim())
        .map((c) => `${c.student.name}: ${c.comment?.trim()}`);
      return {
        filename: photo.filename,
        likesCount: likedChoices.length,
        likedByStudents: likedChoices.map((c) => c.student.name).join(", "),
        comments: commentLines.join(" | "),
        downloadUrl: photo.downloadUrl || photo.previewUrl,
      };
    })
    .sort((a, b) => b.likesCount - a.likesCount || a.filename.localeCompare(b.filename));

  const buffer = await buildAlbumWorkbookBuffer({
    projectTitle: project.title,
    schoolName: project.schoolName,
    className: project.className,
    students: studentRows,
    commonPhotos: sortedCommon.map((row, idx) => ({
      rank: idx + 1,
      ...row,
    })),
  });

  const safeSlug =
    project.title
      .replace(/[^a-zA-Z0-9\u0400-\u04FF_-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "album";

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`album-${safeSlug}.xlsx`)}`,
      "Cache-Control": "no-store",
    },
  });
}
